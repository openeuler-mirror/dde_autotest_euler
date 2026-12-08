/**
 * 用例 PMSID: 1503963
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】拖动图标未完成前，保持托盘窗口面板一直展示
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
describe('1503963-【任务栏】【托盘区域】【托盘窗口】拖动图标未完成前，保持托盘窗口面板一直展示', () => {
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

  test('1503963-【任务栏】【托盘区域】【托盘窗口】拖动图标未完成前，保持托盘窗口面板一直展示', async ({ device, agent, uos, system }) => {
    // 前置: 默认未展示托盘窗口面板
    await closePanel(system);
    assertTrue(!(await panelGeo(system)), '前置: 托盘窗口面板初始应为关闭状态');

    // 步骤 1: 拖动托盘区域图标到托盘窗口入口图标上，未松开 → 自动展示面板
    const held = await holdOnEntry(system);
    assertTrue(!!held.src, '前置: 托盘区域未找到可拖动的应用类图标');
    assertTrue(!!held.geom, '步骤1: 拖动图标到托盘窗口入口上未松开时，面板未展示');
    const g1 = held.geom;
    console.log(`步骤1: 面板已展示 ${g1.w}x${g1.h}`);
    let p = await probe(system);
    assertTrue(p.stashItems.length >= 1, '步骤1: 面板内未正常展示图标');
    await agent.aiAssert('托盘窗口面板已自动展示，面板内正常显示应用图标');

    // 步骤 2: 紧接步骤1，继续拖动图标到桌面任意位置（一直未松开）→ 面板保持展示
    const blank = await blankPoint(system);
    const cur = await probe(system);
    const entry = cur.entry;
    await system.exec(`xdotool mousemove ${entry.x + 12} ${entry.y + 12} sleep 0.3`);
    await system.exec(`xdotool mousemove ${entry.x + 40} ${entry.y - 30} sleep 0.3 xdotool mousemove ${blank.x} ${blank.y} sleep 0.5`);
    let g2 = await panelGeo(system);
    assertTrue(!!g2, '步骤2: 拖动图标到桌面后（未松开），托盘窗口面板不应消失');
    console.log(`步骤2: 拖到桌面 (${blank.x},${blank.y}) 未松开，面板保持展示 ${g2.w}x${g2.h}`);
    await agent.aiAssert('托盘窗口面板在任务栏上方保持展开，面板内正常显示应用图标');

    // 步骤 3: 打开面板，拖动面板内任意图标在面板内移动（未松开）→ 面板保持展示
    await system.exec(`xdotool mouseup 1`);
    await sleep(1200);
    p = await probe(system);
    if (!p.panel && p.entry) {
      await openPanelByEntry(system, p.entry);
      p = await probe(system);
    }
    assertTrue(!!p.panel, '步骤3前置: 托盘窗口面板未打开');
    assertTrue(p.stashItems.length >= 1, '步骤3前置: 面板内无图标可拖动');
    const icon = p.stashItems[0];
    const ic = centerOf(icon);
    const inPanelTarget = { x: p.panel.x + p.panel.w - 20, y: p.panel.y + p.panel.h - 20 };
    const cmds = [
      `xdotool mousemove ${ic.x} ${ic.y}`,
      'sleep 0.45',
      'xdotool mousedown 1',
      'sleep 0.55',
      `xdotool mousemove ${ic.x + 8} ${ic.y + 6}`,
      'sleep 0.35',
      `xdotool mousemove ${inPanelTarget.x} ${inPanelTarget.y}`,
      'sleep 0.6',
    ];
    await system.exec(cmds.join(' && '));
    const g3 = await panelGeo(system);
    assertTrue(!!g3, '步骤3: 在面板内拖动图标（未松开）时，托盘窗口面板不应消失');
    console.log(`步骤3: 面板内拖动未松开，面板保持展示 ${g3.w}x${g3.h}`);
    await agent.aiAssert('托盘窗口面板在任务栏上方保持展开，面板内可见应用图标，界面无异常');

    // 步骤 4: 紧接步骤3，拖动该图标移出面板到桌面任意位置（一直未松开）→ 面板保持展示
    await system.exec(`xdotool mousemove ${blank.x} ${blank.y} sleep 0.7`);
    const g4 = await panelGeo(system);
    assertTrue(!!g4, '步骤4: 拖动图标移出面板到桌面后（未松开），托盘窗口面板不应消失');
    console.log(`步骤4: 拖出面板到桌面未松开，面板保持展示 ${g4.w}x${g4.h}`);
    await agent.aiAssert('托盘窗口面板在任务栏上方保持展开，面板内正常显示应用图标，未出现黑屏或异常弹窗');

    // 收尾: 松开鼠标，还原被拖动的图标
    await releaseMouse(system);
    await sleep(1500);
    await closePanel(system);
  }, { timeout: 600000, tags: ['1503963', 'level3', 'dock', 'tray'] });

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
