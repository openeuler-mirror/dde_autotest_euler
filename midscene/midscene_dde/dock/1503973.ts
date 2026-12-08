/**
 * 用例 PMSID: 1503973
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】拖动图标移入失败后，托盘窗口面板即时消失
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
describe('1503973-【任务栏】【托盘区域】【托盘窗口】拖动图标移入失败后，托盘窗口面板即时消失', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 启动第三方托盘应用，构造收纳区非空场景');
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

  test('1503973-【任务栏】【托盘区域】【托盘窗口】拖动图标移入失败后，托盘窗口面板即时消失', async ({ device, agent, uos, system }) => {
    await closePanel(system);
    assertTrue(!(await panelGeo(system)), '前置: 托盘窗口面板初始应为关闭状态');
    const p0 = await probe(system);
    const dockAppBefore = p0.items.filter((it) => it.name === 'Application Tray').length;
    const nBefore = await panelIconCount(system);
    console.log(`前置: 任务栏应用类图标=${dockAppBefore}，收纳区图标=${nBefore}`);
    await closePanel(system);
    assertTrue(nBefore >= 1, '前置: 收纳区应已存在图标（入口图标才会展示）');

    // 步骤 1: 拖动托盘区域图标到托盘窗口入口图标上，未松开 → 面板展示
    const held = await holdOnEntry(system);
    assertTrue(!!held.src, '前置: 托盘区域未找到可拖动的应用类图标');
    assertTrue(!!held.geom, '步骤1: 拖动图标到托盘窗口入口上未松开时，面板未展示');
    console.log(`步骤1: 面板已展示 ${held.geom.w}x${held.geom.h}`);
    await agent.aiAssert('托盘窗口面板已自动展示，面板内正常显示应用图标');

    // 步骤 2: 继续拖动图标到桌面上（任务栏外）松开 → 移入失败、图标还原、面板即时消失
    const blank = await blankPoint(system);
    console.log(`步骤2: 继续拖动到桌面 (${blank.x},${blank.y}) 并松开鼠标`);
    await system.exec(`xdotool mousemove ${blank.x} ${blank.y} sleep 0.6 mouseup 1`);
    const t0 = Date.now();
    const gGone = await waitPanelGone(system, 3000);
    const cost = Date.now() - t0;
    console.log(`步骤2: 松开后 ${cost}ms 内面板${gGone ? '仍展示（未消失）' : '已消失'}`);
    assertTrue(!gGone, `步骤2: 移入失败并松开鼠标后，托盘窗口面板未即时消失（耗时 >3s，仍展示 ${gGone ? gGone.w + 'x' + gGone.h : ''}）`);
    // 面板消失为即时视觉状态，需在重新打开面板读取图标数之前断言
    await agent.aiAssert('屏幕底部任务栏上方不再展示托盘窗口面板，桌面显示正常，未出现异常弹窗');

    // 断言: 被拖动的图标已还原到原位置，托盘区域图标数量未减少
    const p1 = await probe(system);
    const dockAppAfter = p1.items.filter((it) => it.name === 'Application Tray').length;
    const nAfter = await panelIconCount(system);
    console.log(`步骤2: 移入失败后 任务栏应用类图标=${dockAppAfter}，收纳区图标=${nAfter}`);
    assertEqual(nAfter, nBefore, '步骤2: 移入失败后收纳区图标数量发生变化（图标应还原）');
    assertEqual(dockAppAfter, dockAppBefore, '步骤2: 移入失败后托盘区域图标未还原到原位置');
    await closePanel(system);
    await uos.showDesktop();
  }, { timeout: 600000, tags: ['1503973', 'level4', 'dock', 'tray'] });

  afterEach(async ({ device, system }) => {
    console.log('3. afterEach: 释放鼠标、关闭面板');
    try { await releaseMouse(system); } catch (e) {}
    try { await device.releaseAllKeys(); } catch (e) {}
    await closePanel(system);
    await sleep(500);
  });

  afterAll(async ({ uos, system }) => {
    console.log('4. afterAll: 恢复测试环境');
    try { await releaseMouse(system); } catch (e) {}
    await closePanel(system);
    const { stopSniTrayApps } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    await stopSniTrayApps(system);
    await stopTrayApps(system);
    if (stashBaseline.length > 0) await setStashList(system, stashBaseline);
    await uos.showDesktop();
    console.log('afterAll: 环境已恢复');
  });
});
