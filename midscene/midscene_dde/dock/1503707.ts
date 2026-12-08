/**
 * 用例 PMSID: 1503707
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动应用图标至任务栏后，重启或注销，图标位置保持
 * 生成时间: 2026-12-02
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

describe('1503707-【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动应用图标至任务栏后，重启或注销，图标位置保持', () => {
  const rec = { baseXs: [], dockXs: [], stash: [] };

  beforeAll(async ({ system, uos }) => {
    const { enableDockAccessibility, stopSniTrayApps } = await import(`${CASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    await uos.showDesktop();
    // 清理上一次调测残留的假托盘应用，避免污染基线
    await stopSniTrayApps(system);
    await sleep(1500);
    await seedStashIds(system, TRAY_IDS);
    await enableDockAccessibility(system);
    await installProbe(system);
    // 基线：第三方应用未启动时任务栏可见的托盘图标
    rec.baseXs = appTrayXs(await probe(system));
    console.log(`基线任务栏托盘图标 x=${JSON.stringify(rec.baseXs)}`);
    await startFakeTrays(system);
    let p = await probe(system);
    assertTrue(!!p.entry, '前置: 托盘窗口入口图标未展示（收纳区为空）');

    // 从托盘窗口中拖出 2 个图标到任务栏托盘区域
    for (let i = 0; i < 2; i++) {
      p = await probe(system);
      if (!p.panel) await openPanelByEntry(system, p.entry);
      p = await probe(system);
      const ic = pickStashIcon(p);
      assertTrue(!!ic, '前置: 托盘窗口面板内没有可拖出的图标');
      await dragOutToDock(system, ic, p.dock, p.panel);
      await closePanel(system);
      await sleep(1200);
    }
    p = await probe(system);
    rec.dockXs = appTrayXs(p);
    rec.stash = ourStashIds(p.stash);
    console.log(`拖出后任务栏图标x=${JSON.stringify(rec.dockXs)} 收纳区=${JSON.stringify(rec.stash)}`);
    assertTrue(rec.dockXs.length === rec.baseXs.length + 2,
      `前置: 任务栏托盘区域应展示 2 个拖出的应用图标（基线 ${rec.baseXs.length} 个，实际 ${rec.dockXs.length} 个）`);
  });

  test('1503707-注销/重启后图标位置保持', async ({ system, agent, device, uos, env }) => {
    // 步骤1：注销当前账户，重新登录
    console.log('步骤1：注销当前账户并重新登录');
    await relogin(agent, device, system, uos, env);
    let p = await probe(system);
    {
      const xs = appTrayXs(p);
      const alive = await fakeTrayAlive(system);
      const ours = rec.dockXs.filter((x) => rec.baseXs.indexOf(x) < 0);
      assertTrue(alive === 0 && ours.every((x) => xs.indexOf(x) < 0),
        `步骤1：注销登录后第三方应用未打开，任务栏托盘区域不应展示这些图标（进程=${alive}，原图标位置=${JSON.stringify(ours)}，当前托盘=${JSON.stringify(xs)}）`);
    }

    // 步骤2：重启设备，重新登录
    console.log('步骤2：重启设备并重新登录');
    await rebootLogin(agent, device, system, uos, env);
    p = await probe(system);
    {
      const xs = appTrayXs(p);
      const alive = await fakeTrayAlive(system);
      const ours = rec.dockXs.filter((x) => rec.baseXs.indexOf(x) < 0);
      assertTrue(alive === 0 && ours.every((x) => xs.indexOf(x) < 0),
        `步骤2：重启登录后第三方应用未打开，任务栏托盘区域不应展示这些图标（进程=${alive}，原图标位置=${JSON.stringify(ours)}，当前托盘=${JSON.stringify(xs)}）`);
    }

    // 步骤3：重新打开多个第三方应用，检查图标展示位置
    console.log('步骤3：重新打开第三方应用并检查图标位置');
    await startFakeTrays(system);
    p = await probe(system);
    const names = appTrayXs(p);
    const stash = ourStashIds(p.stash);
    console.log(`重新打开后任务栏图标x=${JSON.stringify(names)} 收纳区=${JSON.stringify(stash)}`);
    assertTrue(names.length === rec.dockXs.length,
      `步骤3：重新打开应用后，之前拖出的图标应回到任务栏托盘区域展示（期望 ${rec.dockXs.length} 个，实际 ${names.length} 个）`);
    assertTrue(names.join('|') === rec.dockXs.join('|'), `步骤3：图标展示位置应与拖出时一致（期望 ${JSON.stringify(rec.dockXs)}，实际 ${JSON.stringify(names)}）`);
    assertTrue(stash.join('|') === rec.stash.join('|'), `步骤3：收纳区内容应与拖出时一致（期望 ${JSON.stringify(rec.stash)}，实际 ${JSON.stringify(stash)}）`);
    await agent.aiAssert('任务栏托盘区域展示多个应用图标，图标排列整齐，没有重叠或空白');
  }, { timeout: 1800000, tags: ['1503707', 'level2', 'remote'] });

  afterAll(async ({ system }) => {
    const { stopSniTrayApps } = await import(`${CASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    try { await stopSniTrayApps(system); } catch (e) { /* 忽略 */ }
  });
});
