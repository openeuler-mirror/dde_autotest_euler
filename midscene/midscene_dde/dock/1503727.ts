/**
 * 用例 PMSID: 1503727
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动图标到托盘窗口面板处可移入到托盘窗口面板中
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
describe('1503727-【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动图标到托盘窗口面板处可移入到托盘窗口面板中', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 启动第三方托盘应用，构造收纳区场景');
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
    await startTrayApps(system, ['mail', 'music']);
    await closePanel(system);
  });

  beforeEach(async ({ uos, system, device }) => {
    console.log('2. beforeEach: 关闭面板、释放鼠标');
    await releaseMouse(system);
    await device.pressKey('Escape');
    await closePanel(system);
    await uos.showDesktop();
    await sleep(600);
  });

  test('1503727-【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动图标到托盘窗口面板处可移入到托盘窗口面板中', async ({ device, agent, uos, system }) => {
    // ========== 步骤1: 方阵中有空位，拖动托盘区域应用图标到面板内（未指定位置）松开 ==========
    console.log('\n====== 步骤1: 方阵中有空位时拖入面板 ======');
    await ensureDockSource(system);
    const c1 = await ensureStashExact(system, 3);
    assertEqual(c1, 3, `前置: 收纳区图标数应为 3（2x2 方阵存在空位，实际 ${c1}）`);
    let p = await probe(system);
    assertTrue(!!p.entry, '前置: 托盘窗口入口图标未展示');
    if (!p.panel) {
      await openPanelByEntry(system, p.entry);
      p = await probe(system);
    }
    const src1 = pickAppTrayItem(p.items);
    assertTrue(!!src1, '前置: 任务栏托盘区域未找到可拖动的应用图标');
    const n0 = p.stashItems.length;
    const panelBefore = p.panel;
    const dockBefore = p.items.length;
    assertEqual(n0, 3, '前置: 收纳区图标数应为 3（2x2 方阵存在空位）');
    assertTrue(gridOf(n0).cap > n0, '前置: 当前方阵应存在空位');
    console.log(`前置: 收纳区图标=${n0}，面板=${panelBefore.w}x${panelBefore.h}，托盘项=${dockBefore}`);

    const from = centerOf(src1);
    // 拖到面板内的空位（未指定具体位置，落在方阵首个空位中心）
    const to = cellAt(panelBefore, n0, gridOf(n0).cols);
    console.log(`步骤1: 拖动托盘区域应用图标 (${from.x},${from.y}) → 面板内 (${to.x},${to.y})，直接松开`);
    await dragPath(system, [from, { x: from.x, y: from.y - 34 }, { x: to.x, y: from.y - 34 }, { x: to.x, y: to.y + 18 }, to]);
    await sleep(2400);

    p = await probe(system);
    console.log(`步骤1: 松开后 收纳区图标=${p.stashItems.length}，面板=${p.panel ? `${p.panel.w}x${p.panel.h}` : '未展开'}`);
    assertEqual(p.stashItems.length, n0 + 1, '步骤1: 拖动到面板内松开后图标未移入面板');
    assertTrue(!!p.panel, '步骤1: 移入后托盘窗口面板意外消失');
    assertEqual(p.panel.w, panelBefore.w, '步骤1: 方阵有空位时面板宽度不应变化');
    assertEqual(p.panel.h, panelBefore.h, '步骤1: 方阵有空位时面板高度不应变化');
    const cols1 = gridOf(n0 + 1).cols;
    const expect1 = cellAt(p.panel, n0, cols1);
    const got1 = centerOf(p.stashItems[p.stashItems.length - 1]);
    console.log(`步骤1: 最后一位期望 (${expect1.x},${expect1.y})，实测 (${got1.x},${got1.y})`);
    assertTrue(Math.abs(got1.x - expect1.x) <= 10 && Math.abs(got1.y - expect1.y) <= 10,
      `步骤1: 拖入面板的图标未展示在方阵最后一位（期望 ${expect1.x},${expect1.y}，实测 ${got1.x},${got1.y}）`);
    assertEqual(p.items.length, dockBefore - 1, '步骤1: 托盘区域的该图标未消失');
    await agent.aiAssert('托盘窗口面板中展示了 4 个应用图标，按 2x2 方阵排列且方阵已排满，图标完整清晰、排列整齐、无花屏无错位');

    // ========== 步骤2: 方阵中无空位，拖动托盘区域应用图标到面板内（未指定位置）松开 ==========
    console.log('\n====== 步骤2: 方阵中无空位时拖入面板 ======');
    await closePanel(system);
    // 构造 1x1 方阵（容量 1 已满，无空位），其余图标留在任务栏作为拖动源
    const c2 = await ensureStashExact(system, 1);
    assertEqual(c2, 1, `步骤2前置: 收纳区图标数应为 1（1x1 方阵已满，实际 ${c2}）`);
    p = await probe(system);
    if (!p.panel && p.entry) {
      await openPanelByEntry(system, p.entry);
      p = await probe(system);
    }
    const src2 = pickAppTrayItem(p.items);
    assertTrue(!!src2, '步骤2前置: 任务栏托盘区域未找到可拖动的应用图标');
    const n1 = p.stashItems.length;
    const panelBefore2 = p.panel;
    const dockBefore2 = p.items.length;
    assertEqual(n1, 1, '步骤2前置: 收纳区图标数应为 1（1x1 方阵已满）');
    assertEqual(gridOf(n1).cap, n1, '步骤2前置: 当前方阵应为满（无空位）');
    console.log(`步骤2前置: 收纳区图标=${n1}，面板=${panelBefore2.w}x${panelBefore2.h}`);

    const from2 = centerOf(src2);
    const to2 = { x: panelBefore2.x + Math.floor(panelBefore2.w / 2), y: panelBefore2.y + Math.floor(panelBefore2.h / 2) };
    console.log(`步骤2: 拖动托盘区域应用图标 (${from2.x},${from2.y}) → 面板内 (${to2.x},${to2.y})，直接松开`);
    await dragPath(system, [from2, { x: from2.x, y: from2.y - 34 }, { x: to2.x, y: from2.y - 34 }, { x: to2.x, y: to2.y + 18 }, to2]);
    await sleep(2400);

    p = await probe(system);
    console.log(`步骤2: 松开后 收纳区图标=${p.stashItems.length}，面板=${p.panel ? `${p.panel.w}x${p.panel.h}` : '未展开'}`);
    assertEqual(p.stashItems.length, n1 + 1, '步骤2: 方阵无空位时图标未移入面板');
    assertTrue(!!p.panel, '步骤2: 移入后托盘窗口面板意外消失');
    assertTrue(p.panel.w > panelBefore2.w || p.panel.h > panelBefore2.h,
      `步骤2: 方阵按规则应自动扩展（原 ${panelBefore2.w}x${panelBefore2.h}，现 ${p.panel.w}x${p.panel.h}）`);
    const cols2 = gridOf(n1 + 1).cols;
    const expect2 = cellAt(p.panel, n1, cols2);
    const got2 = centerOf(p.stashItems[p.stashItems.length - 1]);
    console.log(`步骤2: 最后一位期望 (${expect2.x},${expect2.y})，实测 (${got2.x},${got2.y})`);
    assertTrue(Math.abs(got2.x - expect2.x) <= 10 && Math.abs(got2.y - expect2.y) <= 10,
      `步骤2: 移入的图标未展示在扩展后方阵的最后一位（期望 ${expect2.x},${expect2.y}，实测 ${got2.x},${got2.y}）`);
    assertEqual(p.items.length, dockBefore2 - 1, '步骤2: 托盘区域的该图标未消失');
    await agent.aiAssert('托盘窗口面板已自动扩展、面积比之前更大，面板内展示 2 个应用图标，图标完整清晰、排列整齐、无花屏无错位');
    await closePanel(system);
  }, { timeout: 600000, tags: ['1503727', 'level3', 'dock', 'tray'] });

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
  });
});
