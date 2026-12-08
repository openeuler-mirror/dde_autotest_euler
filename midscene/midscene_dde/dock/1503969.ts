/**
 * 用例 PMSID: 1503969
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】拖动图标移入或移出成功后，保持托盘窗口面板一直展示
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
describe('1503969-【任务栏】【托盘区域】【托盘窗口】拖动图标移入或移出成功后，保持托盘窗口面板一直展示', () => {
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

  test('1503969-【任务栏】【托盘区域】【托盘窗口】拖动图标移入或移出成功后，保持托盘窗口面板一直展示', async ({ device, agent, uos, system }) => {
    await closePanel(system);
    assertTrue(!(await panelGeo(system)), '前置: 托盘窗口面板初始应为关闭状态');

    // 步骤 1: 拖动托盘区域图标到托盘窗口入口图标上，未松开 → 面板展示
    const held = await holdOnEntry(system);
    assertTrue(!!held.src, '前置: 托盘区域未找到可拖动的应用类图标');
    assertTrue(!!held.geom, '步骤1: 拖动图标到托盘窗口入口上未松开时，面板未展示');
    console.log(`步骤1: 面板已展示 ${held.geom.w}x${held.geom.h}`);
    await agent.aiAssert('托盘窗口面板已自动展示，面板内正常显示应用图标');

    // 步骤 2: 继续拖动图标到面板内后松开 → 面板保持展示且移入成功
    let p = await probe(system);
    const entry = p.entry;
    const panel1 = p.panel;
    const n0 = p.stashItems.length;
    assertTrue(!!panel1, '步骤2前置: 面板未展开');
    const target = { x: panel1.x + Math.floor(panel1.w / 2) + 6, y: panel1.y + Math.floor(panel1.h / 2) + 6 };
    console.log(`步骤2: 从入口拖入面板 (${target.x},${target.y}) 后松开，面板内图标 ${n0} → ${n0 + 1}`);
    await system.exec(`xdotool mousemove ${entry.x + 12} ${entry.y + 12} sleep 0.3 mousemove ${target.x} ${target.y + 20} sleep 0.4 mousemove ${target.x} ${target.y} sleep 0.7 mouseup 1`);
    await sleep(2200);
    p = await probe(system);
    console.log(`步骤2: 松开后 面板=${p.panel ? `${p.panel.w}x${p.panel.h}` : '未展开'}，图标=${p.stashItems.length}`);
    assertTrue(!!p.panel, '步骤2: 移入成功后托盘窗口面板不应消失');
    assertEqual(p.stashItems.length, n0 + 1, '步骤2: 图标移入失败（面板内图标数量未增加）');
    await agent.aiAssert('托盘窗口面板在任务栏上方保持展开，面板内正常显示应用图标');

    // 步骤 3: 面板内拖动任意图标在面板内移动 → 面板保持展示且面板内图标不丢失
    p = await probe(system);
    assertTrue(p.stashItems.length >= 2, '步骤3前置: 面板内图标不足 2 个，无法在面板内移动');
    const first = centerOf(p.stashItems[0]);
    const second = centerOf(p.stashItems[p.stashItems.length - 1]);
    const countBefore3 = p.stashItems.length;
    console.log(`步骤3: 面板内拖动 (${first.x},${first.y}) → (${second.x},${second.y})`);
    await system.exec(`xdotool mousemove ${first.x} ${first.y} sleep 0.45 mousedown 1 sleep 0.55 mousemove ${first.x + 8} ${first.y + 6} sleep 0.35 mousemove ${first.x} ${first.y - 34} sleep 0.4 mousemove ${second.x} ${second.y - 18} sleep 0.4 mousemove ${second.x} ${second.y} sleep 0.7 mouseup 1`);
    await sleep(2000);
    p = await probe(system);
    assertTrue(!!p.panel, '步骤3: 面板内拖动后托盘窗口面板不应消失');
    console.log(`步骤3: 拖动后 面板=${p.panel ? `${p.panel.w}x${p.panel.h}` : '未展开'}，图标=${p.stashItems.length}`);
    assertEqual(p.stashItems.length, countBefore3, '步骤3: 面板内拖动后图标数量发生变化（图标丢失或意外移出）');
    await agent.aiAssert('托盘窗口面板在任务栏上方保持展开，面板内正常显示应用图标');

    // 步骤 4: 再拖动其图标移出面板到任务栏托盘区域后松开 → 面板保持展示且移出成功
    p = await probe(system);
    const n1 = p.stashItems.length;
    const outIcon = centerOf(p.stashItems[p.stashItems.length - 1]);
    const dockTarget = { x: p.dock.x + p.dock.w - 300, y: p.dock.y + Math.floor(p.dock.h / 2) };
    console.log(`步骤4: 从面板拖出 (${outIcon.x},${outIcon.y}) → 任务栏 (${dockTarget.x},${dockTarget.y}) 后松开`);
    await dragPath(system, [outIcon, { x: outIcon.x, y: outIcon.y - 34 }, { x: outIcon.x, y: (p.panel ? p.panel.y + p.panel.h : outIcon.y) + 14 }, dockTarget]);
    await sleep(2200);
    p = await probe(system);
    console.log(`步骤4: 松开后 面板=${p.panel ? `${p.panel.w}x${p.panel.h}` : '未展开'}，图标=${p.stashItems.length}`);
    assertTrue(!!p.panel, '步骤4: 移出成功后托盘窗口面板不应消失');
    assertEqual(p.stashItems.length, n1 - 1, '步骤4: 图标移出失败（面板内图标数量未减少）');
    assertTrue(p.items.filter((it) => it.name === 'Application Tray').length >= 1, '步骤4: 托盘区域未出现被移出的图标');
    await agent.aiAssert('托盘窗口面板在任务栏上方保持展开，面板内正常显示应用图标，任务栏托盘区域图标可见');
    await closePanel(system);
  }, { timeout: 600000, tags: ['1503969', 'level3', 'dock', 'tray'] });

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
