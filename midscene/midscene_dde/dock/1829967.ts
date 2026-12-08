/**
 * 用例 PMSID: 1829967
 * 用例标题: 【任务栏】【位置】任务栏右键菜单中，设置与当前相同的位置“下”时无反馈
 * 生成时间: 2026-11-09
 * 用例编写人: UT002485（卢燕 ）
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
 * dde-shell 长时间运行后 dde-dconfig 写入可能不再实时生效（配置值正确但窗口不动），
 * 轮询无效时重启 dde-shell@DDE 服务兜底。
 * checkFn: 几何校验函数，如 left 用 rect.x<=100，bottom 用 rect.y>=500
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

describe('1829967-【任务栏】【位置】任务栏右键菜单中，设置与当前相同的位置“下”时无反馈', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 前置处理，确保任务栏位置为下（底部）');
    await setPositionWithVerify(system, 'bottom', (r) => r.y >= 500);
  });

  test('1829967-【任务栏】【位置】任务栏右键菜单中，设置与当前相同的位置“下”时无反馈', async ({ device, uos, agent, system }) => {
    // 场景1: 任务栏在底部时，右键菜单中再次选择"位置"-"下"
    console.log('场景1: 任务栏底部时右键选择 位置-下');
    await agent.aiRightClick('底部任务栏中间偏左的空白区域（没有图标的空白处）', { deepThink: true });
    await sleep(1000);
    await agent.aiAssert('屏幕上弹出了任务栏的右键菜单，菜单中包含"位置"、"模式"、"状态"等选项');
    await agent.aiTap('右键菜单中的"位置"选项', { deepThink: true });
    await sleep(1000);
    await agent.aiTap('"位置"子菜单中的"下"选项', { deepThink: true });
    await sleep(1000);
    // 检查1: 无反馈，任务栏无更新，右键菜单即时消失
    const pos1 = await getDockConfig(system, 'Position');
    const rect1 = await tryGetDockRect(system);
    console.log(`选择"下"后 Position=${pos1}, 任务栏位置: ${JSON.stringify(rect1)}`);
    if (pos1 !== 'bottom') throw new Error(`任务栏位置配置应保持bottom，实际为${pos1}`);
    if (!rect1 || rect1.y < 500) throw new Error('任务栏应保持显示在屏幕底部');
    await agent.aiAssert('桌面上没有显示任何右键菜单，右键菜单已即时消失，任务栏仍然显示在屏幕底部，位置和外观没有任何变化');

    // 场景2: 更改为其它位置后再切回为"下"，再次选择"位置"-"下"
    console.log('场景2: 切换任务栏到左侧，再切回底部，再右键选择 位置-下');
    await setPositionWithVerify(system, 'left', (r) => r.x <= 100);
    await agent.aiAssert('任务栏当前显示在屏幕左侧');
    await setPositionWithVerify(system, 'bottom', (r) => r.y >= 500);
    await sleep(1000);
    await agent.aiRightClick('底部任务栏中间偏左的空白区域（没有图标的空白处）', { deepThink: true });
    await sleep(1000);
    await agent.aiAssert('屏幕上弹出了任务栏的右键菜单，菜单中包含"位置"选项');
    await agent.aiTap('右键菜单中的"位置"选项', { deepThink: true });
    await sleep(1000);
    await agent.aiTap('"位置"子菜单中的"下"选项', { deepThink: true });
    await sleep(1000);
    // 检查2: 无反馈，任务栏无更新，右键菜单即时消失
    const pos2 = await getDockConfig(system, 'Position');
    const rect2 = await tryGetDockRect(system);
    console.log(`场景2选择"下"后 Position=${pos2}, 任务栏位置: ${JSON.stringify(rect2)}`);
    if (pos2 !== 'bottom') throw new Error(`任务栏位置配置应保持bottom，实际为${pos2}`);
    if (!rect2 || rect2.y < 500) throw new Error('任务栏应保持显示在屏幕底部');
    await agent.aiAssert('桌面上没有显示任何右键菜单，右键菜单已即时消失，任务栏仍然显示在屏幕底部，位置和外观没有任何变化');
  }, { timeout: 600000, tags: ['1829967', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏位置为底部，关闭残留菜单');
    await device.pressKey('ESC');
    await setDockConfig(system, 'Position', 'bottom');
    await sleep(500);
  });
});
