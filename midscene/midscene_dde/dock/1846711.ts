/**
 * 用例 PMSID: 1846711
 * 用例标题: 【任务栏】【托盘区域】高效模式-右下角显示桌面
 * 生成时间: 2026-10-22
 * 用例编写人: UT002485（卢燕）
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 测试开始前已存在的窗口 ID，用于结束时只关闭测试新开的窗口，避免影响用户已打开的窗口 */
let baselineWindows = [];

/** 列出当前所有窗口 ID */
async function listWindowIds(system) {
  const r = await system.exec('wmctrl -l');
  const ids = [];
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/^(0x[0-9a-fA-F]+)/);
    if (m) ids.push(m[1]);
  }
  return ids;
}

/** 关闭测试过程中新打开、且不属于 baseline 的窗口 */
async function closeNewWindows(system) {
  const now = await listWindowIds(system);
  for (const id of now) {
    if (baselineWindows.indexOf(id) < 0) {
      await system.exec(`wmctrl -ic ${id} 2>/dev/null || true`);
      await sleep(300);
    }
  }
}

/** 最小化所有应用窗口（排除桌面壁纸窗口和任务栏自身），确保AI截图中只有桌面和任务栏 */
async function hideAllWindows(system) {
  const r = await system.exec('wmctrl -l');
  const lines = String(r.stdout || '').split('\n');
  for (const line of lines) {
    const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
    if (!m) continue;
    const title = m[2] || '';
    if (title === '桌面' || title.indexOf('org.deepin.ds.dock') >= 0) continue;
    await system.exec('xdotool windowminimize ' + m[1]);
  }
  await sleep(800);
}

/** 读取任务栏窗口几何信息，返回 { w, h, x, y }，失败返回 null */
async function tryGetDockRect(system) {
  const r = await system.exec('xwininfo -root -tree | grep \'"org.deepin.ds.dock"\' | head -1');
  const m = String(r.stdout || '').match(/(\d+)x(\d+)[-+]\d+[-+]\d+\s+([-+]?\d+)[-+]([-+]?\d+)\s*$/);
  if (!m) return null;
  return { w: parseInt(m[1], 10), h: parseInt(m[2], 10), x: parseInt(m[3], 10), y: parseInt(m[4], 10) };
}

/** 读取 dock 的 dconfig 配置项 */
async function getDockConfig(system, key) {
  const r = await system.exec(`dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key}`);
  return String(r.stdout || '').replace(/"/g, '').trim();
}

/** 设置 dock 的 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key} -v ${value}`);
  await sleep(1500);
}

/**
 * 切换任务栏显示模式（1=经典/高效模式 0=居中模式），切换后重启 dde-shell 使其生效。
 * 实测：Item_Alignment=left 为经典/高效模式，Item_Alignment=center 为居中模式。
 */
async function setDisplayMode(system, mode) {
  const alignment = mode === 1 ? 'left' : 'center';
  await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v ${alignment}`);
  await sleep(3000);
  await system.exec('systemctl --user restart dde-shell@DDE.service');
  for (let i = 0; i < 15; i++) {
    await sleep(2000);
    const rect = await tryGetDockRect(system);
    if (rect) { await sleep(3000); return; }
  }
  throw new Error('重启 dde-shell 后任务栏窗口未出现');
}

/** 将鼠标从别处移动到任务栏最右端的“显示桌面”热区（高效模式下的细竖线），确保产生移动事件触发悬停 */
async function moveToShowDesktop(device, rect) {
  const pcService = device.getPCService();
  const hotX = rect.x + rect.w - 5;
  const hotY = Math.round(rect.y + rect.h / 2);
  await pcService.mouse.move([{ x: hotX - 120, y: hotY }]);
  await sleep(300);
  await pcService.mouse.move([{ x: hotX, y: hotY }]);
  await sleep(1500);
  return { x: hotX, y: hotY };
}

/** 将鼠标移动到任务栏最右端的“显示桌面”热区（高效模式下的细竖线） */
async function hoverShowDesktop(device, system) {
  const rect = await tryGetDockRect(system);
  if (!rect) throw new Error('无法获取任务栏窗口几何信息');
  await moveToShowDesktop(device, rect);
  return rect;
}

/** 点击任务栏最右端的“显示桌面”热区 */
async function clickShowDesktop(device, system) {
  const rect = await tryGetDockRect(system);
  if (!rect) throw new Error('无法获取任务栏窗口几何信息');
  const pos = await moveToShowDesktop(device, rect);
  const pcService = device.getPCService();
  await pcService.mouse.pressButton(0);
  await sleep(150);
  await pcService.mouse.releaseButton(0);
  await sleep(3000);
  return pos;
}

describe('1846711-【任务栏】【托盘区域】高效模式-右下角显示桌面', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 前置处理，任务栏设置为高效（经典）模式、底部位置、默认大小');
    await setDisplayMode(system, 1);
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Dock_Size', '48');
    await sleep(2000);
    await hideAllWindows(system);
    await sleep(1500);
    baselineWindows = await listWindowIds(system);
  });

  beforeEach(async ({ device }) => {
    console.log('beforeEach: 每个测试前的准备');
    await device.pressKey('esc');
    await sleep(800);
  });

  test('1846711-【任务栏】【托盘区域】高效模式-右下角显示桌面', async ({ device, uos, agent, system }) => {
    // 步骤1: 切换任务栏为高效模式，查看右下角是否存在显示桌面的图标
    console.log('步骤1: 检查高效模式下任务栏右下角是否存在显示桌面图标');
    const align = await getDockConfig(system, 'Item_Alignment');
    if (align !== 'left') throw new Error(`前置条件不满足，当前不是高效（经典）模式，Item_Alignment=${align}`);

    const rect = await tryGetDockRect(system);
    if (!rect) throw new Error('无法获取任务栏窗口几何信息');
    console.log(`任务栏: ${rect.w}x${rect.h}+${rect.x}+${rect.y}，显示桌面热区 x=${rect.x + rect.w - 5}`);

    await hoverShowDesktop(device, system);
    await agent.aiAssert('鼠标悬停在任务栏最右端时，显示了“显示桌面”的文字提示');
    console.log('步骤1验证完成：任务栏右下角存在显示桌面图标');

    // 步骤2: 打开多个程序窗口，然后点击显示桌面的图标
    console.log('步骤2: 打开多个程序窗口并点击显示桌面图标');
    await uos.openApp('文件管理器', { waitAfterOpen: 3000, maximizeWindow: false });
    await uos.openApp('终端', { waitAfterOpen: 3000, maximizeWindow: false });
    await sleep(1500);
    await agent.aiAssert('屏幕上存在多个应用窗口，至少可以看到文件管理器窗口和终端窗口');
    console.log('已打开多个应用窗口');

    await clickShowDesktop(device, system);

    // 检查: 显示桌面成功
    await agent.aiAssert('桌面已显示，屏幕上没有可见的应用窗口，应用窗口已全部隐藏或最小化，桌面图标可见');
    await agent.aiAssert('屏幕底部仍然显示任务栏，任务栏中的应用图标排列在任务栏左侧');
    console.log('步骤2验证完成：点击显示桌面图标后显示桌面成功');
  }, { timeout: 600000, tags: ['1846711', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await closeNewWindows(system);
    await sleep(1000);
    await device.pressKey('esc');
  });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏默认设置');
    await closeNewWindows(system);
    await setDisplayMode(system, 1);
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Dock_Size', '48');
    await sleep(1000);
    await uos.showDesktop();
  });
});
