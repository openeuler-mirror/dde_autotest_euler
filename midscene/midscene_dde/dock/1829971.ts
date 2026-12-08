/**
 * 用例 PMSID: 1829971
 * 用例标题: 【任务栏】【位置】任务栏右键菜单中，设置与当前相同的位置“右”时无反馈
 * 生成时间: 2026-11-16
 * 用例编写人: UT001924(李鹤)
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 读取任务栏窗口几何信息，返回 { w, h, x, y }，失败返回 null */
async function tryGetDockRect(system) {
  const r = await system.exec('xwininfo -root -tree | grep \'"org.deepin.ds.dock"\' | head -1');
  const m = String(r.stdout || '').match(/(\d+)x(\d+)[-+]\d+[-+]\d+\s+([-+]?\d+)[-+]([-+]?\d+)\s*$/);
  if (!m) return null;
  return { w: parseInt(m[1], 10), h: parseInt(m[2], 10), x: parseInt(m[3], 10), y: parseInt(m[4], 10) };
}

/** 设置 dock 的 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key} -v ${value}`);
  await sleep(1500);
}

/** 读取 dock 的 dconfig 配置项 */
async function getDockConfig(system, key) {
  const r = await system.exec(`dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key}`);
  return String(r.stdout || '').replace(/"/g, '').trim();
}

/**
 * 切换任务栏位置并闭环校验几何生效：
 * dde-shell 长时间运行后 dde-dconfig 写入可能不再实时生效，轮询无效时重启 dde-shell@DDE 服务兜底。
 */
async function setPositionWithVerify(system, value, checkFn) {
  await setDockConfig(system, 'Position', value);
  for (let i = 0; i < 5; i++) {
    const rect = await tryGetDockRect(system);
    if (rect && checkFn(rect)) return rect;
    await sleep(2000);
  }
  console.log(`Position=${value} 配置写入后几何未生效，重启 dde-shell 兜底`);
  await system.exec('systemctl --user restart dde-shell@DDE.service');
  await sleep(10000);
  for (let i = 0; i < 8; i++) {
    const rect = await tryGetDockRect(system);
    if (rect && checkFn(rect)) return rect;
    await sleep(2000);
  }
  throw new Error(`任务栏未切换到目标位置 ${value}`);
}

// 按任务栏窗口几何取空白点右键（右侧任务栏为竖条，空白点取垂直 62.5% 处，避开托盘图标）
async function rightClickDock(system) {
  const out = (await system.exec('wmctrl -lG')).stdout;
  const line = out.split('\n').find(item => item.includes('org.deepin.ds.dock'));
  if (!line) {
    throw new Error(`未找到任务栏窗口: ${out}`);
  }
  const p = line.trim().split(/\s+/);
  const x = parseInt(p[2], 10);
  const y = parseInt(p[3], 10);
  const w = parseInt(p[4], 10);
  const h = parseInt(p[5], 10);
  const cx = Math.round(x + w / 2);
  const cy = Math.round(y + h * 0.625);
  await system.exec(`xdotool mousemove ${cx} ${cy}`);
  await new Promise(resolve => setTimeout(resolve, 800));
  await system.exec('xdotool click 3');
  await new Promise(resolve => setTimeout(resolve, 1200));
}

describe('1829971-【任务栏】【位置】任务栏右键菜单中，设置与当前相同的位置“右”时无反馈', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 前置处理，确保任务栏位置为右（右侧）');
    await setPositionWithVerify(system, 'right', (r) => r.x >= 1800);
  });

  test('1829971-【任务栏】【位置】任务栏右键菜单中，设置与当前相同的位置“右”时无反馈', async ({ device, uos, agent, system }) => {
    // 场景1: 任务栏在右侧时，右键菜单中再次选择"位置"-"右"
    console.log('场景1: 任务栏右侧时右键选择 位置-右');
    await rightClickDock(system);
    await sleep(1000);
    await agent.aiAssert('屏幕上弹出了任务栏的右键菜单，菜单中包含"位置"、"模式"、"状态"等选项');
    await agent.aiTap('右键菜单中的"位置"选项', { deepThink: true });
    await sleep(1000);
    await agent.aiTap('"位置"子菜单中的"右"选项', { deepThink: true });
    await sleep(1000);
    // 检查1: 无反馈，任务栏无更新，右键菜单即时消失
    const pos1 = await getDockConfig(system, 'Position');
    const rect1 = await tryGetDockRect(system);
    console.log(`选择"右"后 Position=${pos1}, 任务栏位置: ${JSON.stringify(rect1)}`);
    if (pos1 !== 'right') throw new Error(`任务栏位置配置应保持right，实际为${pos1}`);
    if (!rect1 || rect1.x < 1800) throw new Error('任务栏应保持显示在屏幕右侧');
    await agent.aiAssert('桌面上没有显示任何右键菜单，右键菜单已即时消失，任务栏仍然显示在屏幕右侧，位置和外观没有任何变化');

    // 场景2: 更改为其它位置后再切回为"右"，再次选择"位置"-"右"
    console.log('场景2: 切换任务栏到左侧，再切回右侧，再右键选择 位置-右');
    await setPositionWithVerify(system, 'left', (r) => r.x <= 100);
    await agent.aiAssert('任务栏当前显示在屏幕左侧');
    await setPositionWithVerify(system, 'right', (r) => r.x >= 1800);
    await sleep(1000);
    await rightClickDock(system);
    await sleep(1000);
    await agent.aiAssert('屏幕上弹出了任务栏的右键菜单，菜单中包含"位置"选项');
    await agent.aiTap('右键菜单中的"位置"选项', { deepThink: true });
    await sleep(1000);
    await agent.aiTap('"位置"子菜单中的"右"选项', { deepThink: true });
    await sleep(1000);
    // 检查2: 无反馈，任务栏无更新，右键菜单即时消失
    const pos2 = await getDockConfig(system, 'Position');
    const rect2 = await tryGetDockRect(system);
    console.log(`场景2选择"右"后 Position=${pos2}, 任务栏位置: ${JSON.stringify(rect2)}`);
    if (pos2 !== 'right') throw new Error(`任务栏位置配置应保持right，实际为${pos2}`);
    if (!rect2 || rect2.x < 1800) throw new Error('任务栏应保持显示在屏幕右侧');
    await agent.aiAssert('桌面上没有显示任何右键菜单，右键菜单已即时消失，任务栏仍然显示在屏幕右侧，位置和外观没有任何变化');
  }, { timeout: 600000, tags: ['1829971', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏位置为底部，关闭残留菜单');
    await device.pressKey('ESC');
    await setDockConfig(system, 'Position', 'bottom');
    await sleep(500);
  });
});
