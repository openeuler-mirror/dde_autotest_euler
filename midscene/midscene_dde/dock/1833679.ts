/**
 * 用例 PMSID: 1833679
 * 用例标题: 【任务栏】【状态】【智能隐藏】任务栏智能隐藏后，再拖动托盘窗口应用图标移动过程会一直保持展示
 * 生成时间: 2026-11-26 17:55:00
 * 用例编写人: UT002485（卢燕）
 */

const CASE_DIR = process.env.TESTCASE_DIR || '/home/uos/Desktop/midscene-uos-latest-x86_64/';

// 托盘窗口公共方法（AT-SPI 探测、拖拽、收纳区种子、假 SNI 启停、注销/重启登录）
const T = require(`${CASE_DIR}midscene_dde/common/tray_window_common.ts`);
const {
  sleep, installProbe, probe, panelGeo, gridOf, cellAt, dragInFromDock, blankPoint, releaseMouse,
  closePanel, openPanelByEntry, pressAndMove, dragPath, dragAndDrop, centerOf, pickAppTrayItem,
  stashList, setStashList, startTrayApps, stopTrayApps, holdOnEntry, waitPanel, waitPanelGone,
  panelIconCount, ensureStashCount, ensureStashExact, dragOutToDock, dropOnEntry, pickStashIcon,
  ensureDockSource, TRAY_IDS, ourStashIds, appTrayXs, pickOurDockItem, fakeTrayAlive, seedStashIds,
  startFakeTrays, relogin, rebootLogin,
} = T;

let stashBaseline = [];
let hideModeBaseline = null;

/** 读取任务栏隐藏模式（0=一直显示 1=一直隐藏 2=智能隐藏） */
async function getHideMode(system) {
  const r = await system.exec('busctl --user get-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 HideMode 2>/dev/null');
  const m = String(r.stdout || '').match(/i\s+(\d+)/);
  return m ? +m[1] : null;
}

/** 设置任务栏隐藏模式 */
async function setHideMode(system, v) {
  await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 HideMode i ${v}`);
  await sleep(2500);
}
describe('1833679-【任务栏】【状态】【智能隐藏】任务栏智能隐藏后，再拖动托盘窗口应用图标移动过程会一直保持展示', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 设置任务栏智能隐藏，并打开与任务栏区域重叠的应用窗口');
    await uos.showDesktop();
    // 远程环境：开启任务栏无障碍；启动内置 SNI 托盘应用构造收纳区图标
    const { enableDockAccessibility, startSniTrayApps, waitRegisteredSni } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    await enableDockAccessibility(system);
    await startSniTrayApps(system, ['tray-a', 'tray-b', 'tray-c', 'tray-d']);
    await waitRegisteredSni(system, 3);
    await sleep(2000);

    await releaseMouse(system);
    await installProbe(system);
    stashBaseline = await stashList(system);
    hideModeBaseline = await getHideMode(system);
    console.log(`任务栏隐藏模式基线=${hideModeBaseline}`);
    const c = await ensureStashCount(system, 2);
    console.log(`收纳区图标数=${c}`);
    await uos.openApp('文件管理器', { maximizeWindow: true });
    await sleep(2000);
    await setHideMode(system, 2);
    const mode = await getHideMode(system);
    assertEqual(mode, 2, '前置: 任务栏未成功设置为智能隐藏');
    await closePanel(system);
  });

  beforeEach(async ({ uos, system, device }) => {
    console.log('2. beforeEach: 关闭面板、释放鼠标');
    await releaseMouse(system);
    await device.pressKey('Escape');
    await closePanel(system);
    await sleep(600);
  });

  test('1833679-【任务栏】【状态】【智能隐藏】任务栏智能隐藏后，再拖动托盘窗口应用图标移动过程会一直保持展示', async ({ device, agent, uos, system }) => {
    // 步骤 1: 鼠标移入屏幕底边触发任务栏展现（智能隐藏下任务栏初始隐藏于屏幕外）
    await system.exec('xdotool mousemove 960 1079 sleep 1.2 mousemove 900 1075 sleep 1.2 mousemove 1100 1075 sleep 1.0');
    let p = await probe(system);
    const dock = p.dock;
    assertTrue(!!dock, '前置: 未获取到任务栏几何');
    assertTrue(dock.y < 1060, `步骤1: 鼠标移入屏幕底部后任务栏未展现（当前 y=${dock.y}，应上移到屏幕内）`);
    const dockMidY = dock.y + Math.floor(dock.h / 2);
    console.log(`步骤1: 鼠标移入任务栏后，任务栏 y=${dock.y}，项数=${p.items.length}，入口=${JSON.stringify(p.entry)}`);
    assertTrue(p.items.length >= 3, '步骤1: 智能隐藏状态下鼠标移入任务栏后，任务栏未正常展现');
    await agent.aiAssert('屏幕底部显示任务栏，任务栏上可见系统托盘图标');

    // 步骤 2: 打开托盘窗口面板，拖动面板内任意图标在面板内移动（不松开）→ 任务栏与面板一直保持展示
    p = await probe(system);
    assertTrue(!!p.entry, '前置: 托盘窗口入口未展示（收纳区为空）');
    if (!p.panel) {
      await openPanelByEntry(system, p.entry);
      p = await probe(system);
    }
    assertTrue(!!p.panel, '步骤2前置: 托盘窗口面板未打开');
    assertTrue(p.stashItems.length >= 1, '步骤2前置: 面板内无图标可拖动');
    console.log(`步骤2: 面板 ${p.panel.w}x${p.panel.h}，面板内图标数=${p.stashItems.length}`);
    const icon = centerOf(p.stashItems[0]);
    const panel = p.panel;
    const innerTarget = { x: panel.x + panel.w - 20, y: panel.y + panel.h - 20 };
    await system.exec(`xdotool mousemove ${icon.x} ${icon.y} sleep 0.45 mousedown 1 sleep 0.55 mousemove ${icon.x + 8} ${icon.y + 6} sleep 0.35 mousemove ${innerTarget.x} ${innerTarget.y} sleep 0.6`);
    let g = await panelGeo(system);
    let pi = await probe(system);
    console.log(`步骤2: 面板内拖动未松开，面板=${g ? `${g.w}x${g.h}` : '消失'}，任务栏项数=${pi.items.length}`);
    assertTrue(!!g, '步骤2: 智能隐藏状态下在面板内拖动图标（未松开）时，托盘窗口面板消失');
    assertTrue(pi.items.length >= 3, '步骤2: 智能隐藏状态下拖动过程中任务栏消失');
    await agent.aiAssert('屏幕右下角保持展示托盘窗口面板，面板内可见应用图标，底部任务栏正常显示');

    // 步骤 3: 继续拖动任意图标在面板外的桌面区域移动（不松开）→ 两者保持展示
    const blank = await blankPoint(system);
    await system.exec(`xdotool mousemove ${blank.x} ${blank.y} sleep 0.7`);
    g = await panelGeo(system);
    pi = await probe(system);
    console.log(`步骤3: 拖到桌面未松开，面板=${g ? `${g.w}x${g.h}` : '消失'}，任务栏项数=${pi.items.length}`);
    assertTrue(!!g, '步骤3: 智能隐藏状态下拖动到面板外桌面区域（未松开）时，托盘窗口面板消失');
    assertTrue(pi.items.length >= 3, '步骤3: 智能隐藏状态下拖动到桌面区域时任务栏消失');
    await agent.aiAssert('屏幕右下角保持展示托盘窗口面板，面板内可见应用图标，底部任务栏正常显示');

    // 步骤 4: 继续拖动任意图标在面板外的托盘区域移动（不松开）→ 两者保持展示
    await system.exec(`xdotool mousemove ${dock.x + dock.w - 260} ${dockMidY} sleep 0.8`);
    g = await panelGeo(system);
    pi = await probe(system);
    console.log(`步骤4: 拖到托盘区域未松开，面板=${g ? `${g.w}x${g.h}` : '消失'}，任务栏项数=${pi.items.length}`);
    assertTrue(!!g, '步骤4: 智能隐藏状态下拖动到面板外托盘区域（未松开）时，托盘窗口面板消失');
    assertTrue(pi.items.length >= 3, '步骤4: 智能隐藏状态下拖动到托盘区域时任务栏消失');
    await agent.aiAssert('屏幕右下角保持展示托盘窗口面板，面板内可见应用图标，底部任务栏正常显示');

    // 步骤 5: 继续拖动任意图标在面板外的应用区域移动（不松开）→ 两者保持展示
    await system.exec(`xdotool mousemove ${Math.round(blank.x + 120)} ${Math.round(blank.y - 60)} sleep 0.8`);
    g = await panelGeo(system);
    pi = await probe(system);
    console.log(`步骤5: 拖到应用区域未松开，面板=${g ? `${g.w}x${g.h}` : '消失'}，任务栏项数=${pi.items.length}`);
    assertTrue(!!g, '步骤5: 智能隐藏状态下拖动到面板外应用区域（未松开）时，托盘窗口面板消失');
    assertTrue(pi.items.length >= 3, '步骤5: 智能隐藏状态下拖动到应用区域时任务栏消失');
    await agent.aiAssert('屏幕右下角保持展示托盘窗口面板，面板内可见应用图标，底部任务栏正常显示');

    // 收尾: 松开鼠标，面板关闭
    await releaseMouse(system);
    await sleep(1500);
    await closePanel(system);
  }, { timeout: 600000, tags: ['1833679', 'level4', 'dock', 'tray'] });

  afterEach(async ({ device, system }) => {
    console.log('3. afterEach: 释放鼠标、关闭面板');
    try { await releaseMouse(system); } catch (e) {}
    try { await device.releaseAllKeys(); } catch (e) {}
    await closePanel(system);
    await sleep(500);
  });

  afterAll(async ({ uos, system }) => {
    console.log('4. afterAll: 恢复测试环境（关闭窗口、还原任务栏隐藏模式）');
    try { await releaseMouse(system); } catch (e) {}
    await closePanel(system);
    if (hideModeBaseline !== null) {
      await setHideMode(system, hideModeBaseline);
      console.log(`已还原任务栏隐藏模式为 ${hideModeBaseline}`);
    }
    const { stopSniTrayApps } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    await stopSniTrayApps(system);
    await stopTrayApps(system);
    if (stashBaseline.length > 0) await setStashList(system, stashBaseline);
    await uos.closeCurrentWindow();
    await sleep(800);
    await uos.showDesktop();
    console.log('afterAll: 环境已恢复');
  });
});
