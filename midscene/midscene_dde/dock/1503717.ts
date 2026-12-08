/**
 * 用例 PMSID: 1503717
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动图标到托盘窗口图标时自动展开托盘窗口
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
describe('1503717-【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动图标到托盘窗口图标时自动展开托盘窗口', () => {
  beforeAll(async ({ uos, system, device }) => {
    console.log('1. beforeAll: 启动第三方托盘应用，构造托盘窗口面板非空场景');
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
    console.log(`收纳区基线: ${JSON.stringify(stashBaseline)}`);
    const c = await ensureStashCount(system, 2);
    console.log(`收纳区图标数=${c}`);
    await closePanel(system);
    // 用例前置：从托盘窗口面板中移出一个应用到任务栏托盘区域，作为拖动源
    const src0 = await ensureDockSource(system);
    console.log(`任务栏拖动源: ${JSON.stringify(src0)}`);
  });

  beforeEach(async ({ uos, system, device }) => {
    console.log('2. beforeEach: 关闭面板、释放鼠标');
    await releaseMouse(system);
    await device.pressKey('Escape');
    await closePanel(system);
    await uos.showDesktop();
    await sleep(600);
  });

  test('1503717-【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动图标到托盘窗口图标时自动展开托盘窗口', async ({ device, agent, uos, system }) => {
    // 步骤 0: 前置检查——托盘窗口入口已展示、面板初始为关闭
    let p = await probe(system);
    assertTrue(!!p.entry, '前置: 托盘窗口入口图标未展示（收纳区为空或第三方应用未注册）');
    await closePanel(system);
    const g0 = await panelGeo(system);
    assertTrue(!g0, '前置: 托盘窗口面板初始应为关闭状态');

    // 步骤 1: 拖动托盘区域的应用图标到托盘窗口图标处不放，面板应自动展开
    const held = await holdOnEntry(system);
    assertTrue(!!held.src, '前置: 托盘区域未找到可拖动的应用类图标');
    const gHold = held.geom;
    assertTrue(!!gHold, '步骤1: 拖动图标到托盘窗口图标处不放时，托盘窗口面板未自动展开');
    console.log(`步骤1: 未松开鼠标时面板已展开，尺寸 ${gHold.w}x${gHold.h} @(${gHold.x},${gHold.y})`);

    // 断言: 面板展示正常（几何合规 + 面板内图标数量与收纳区一致）
    const pHold = await probe(system);
    const icons = pHold.stashItems;
    console.log(`步骤1: 面板内图标数=${icons.length}，收纳区条目=${pHold.stash.length}`);
    assertTrue(gHold.w >= 40 && gHold.h >= 40, `步骤1: 面板尺寸异常（${gHold.w}x${gHold.h}）`);
    assertTrue(icons.length >= 2, `步骤1: 面板内图标数量异常（${icons.length}）`);
    await agent.aiAssert('屏幕底部任务栏上方已自动展开托盘窗口面板，面板内正常显示应用图标，图标完整清晰、无空白无花屏');

    // 步骤 2: 松开鼠标，面板应保持展示（面板内含拖入的图标）
    await releaseMouse(system);
    await sleep(2000);
    const gAfter = await panelGeo(system);
    const pAfter = await probe(system);
    console.log(`步骤2: 松开后 面板=${gAfter ? `${gAfter.w}x${gAfter.h}` : '已关闭'}，图标数=${pAfter.stashItems.length}`);
    assertTrue(!!gAfter, '步骤2: 松开鼠标后托盘窗口面板意外消失');
    assertTrue(pAfter.stashItems.length >= 2, '步骤2: 松开后面板内图标数量异常');
    await agent.aiAssert('托盘窗口面板保持展示，面板内图标排列整齐、展示正常');

    await closePanel(system);
  }, { timeout: 600000, tags: ['1503717', 'level3', 'dock', 'tray'] });

  afterEach(async ({ device, system }) => {
    console.log('3. afterEach: 释放鼠标、关闭面板');
    try { await releaseMouse(system); } catch (e) {}
    try { await device.releaseAllKeys(); } catch (e) {}
    await closePanel(system);
    await sleep(500);
  });

  afterAll(async ({ uos, system, device }) => {
    console.log('4. afterAll: 恢复测试环境');
    try { await releaseMouse(system); } catch (e) {}
    await closePanel(system);
    const { stopSniTrayApps } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    await stopSniTrayApps(system);
    await stopTrayApps(system);
    if (stashBaseline.length > 0) await setStashList(system, stashBaseline);
    await uos.showDesktop();
    console.log('afterAll: 环境已恢复（第三方托盘应用已退出，收纳区配置已还原）');
  });
});
