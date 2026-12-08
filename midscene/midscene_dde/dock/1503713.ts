/**
 * 用例 PMSID: 1503713
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动应用图标到托盘窗口面板后，重启或注销，图标位置保持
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

describe('1503713-【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-拖动应用图标到托盘窗口面板后，重启或注销，图标位置保持', () => {
  const rec = { stash: [], baseXs: [] };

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

    // 先把 2 个图标拖出到任务栏，再拖回托盘窗口面板，构造“拖入面板”的结果
    for (let i = 0; i < 2; i++) {
      p = await probe(system);
      if (!p.panel) await openPanelByEntry(system, p.entry);
      p = await probe(system);
      await dragOutToDock(system, pickStashIcon(p), p.dock, p.panel);
      await closePanel(system);
      await sleep(1200);
    }
    p = await probe(system);
    assertTrue(appTrayXs(p).length === rec.baseXs.length + 2,
      `前置: 拖出后任务栏托盘区域应展示 2 个拖出的图标（基线 ${rec.baseXs.length} 个，实际 ${appTrayXs(p).length} 个）`);
    for (let i = 0; i < 2; i++) {
      p = await probe(system);
      const src = pickOurDockItem(p, rec.baseXs);
      assertTrue(!!src, '前置: 任务栏托盘区域没有可拖入面板的图标');
      if (!p.entry) { await sleep(1000); p = await probe(system); }
      const q = await dropOnEntry(system, src, p.entry, p.stashItems.length + 1);
      await closePanel(system);
      await sleep(1000);
      p = q || (await probe(system));
    }
    p = await probe(system);
    rec.stash = ourStashIds(p.stash);
    console.log(`移入面板后 收纳区=${JSON.stringify(rec.stash)} 任务栏图标x=${JSON.stringify(appTrayXs(p))}`);
    assertTrue(rec.stash.length >= 3, '前置: 拖入面板后收纳区配置应有至少 3 个图标');
  });

  test('1503713-注销/重启后图标仍在托盘窗口面板中', async ({ system, agent, device, uos, env }) => {
    // 步骤1：注销并重新登录
    console.log('步骤1：注销并重新登录');
    await relogin(agent, device, system, uos, env);
    let p = await probe(system);
    {
      const xs = appTrayXs(p);
      const alive = await fakeTrayAlive(system);
      assertTrue(alive === 0 && xs.length <= rec.baseXs.length,
        `步骤1：注销登录后第三方应用未打开，不应展示相关图标（进程=${alive}，基线=${rec.baseXs.length}，当前托盘=${JSON.stringify(xs)}）`);
    }
    await startFakeTrays(system);
    p = await probe(system);
    const stash1 = ourStashIds(p.stash);
    console.log(`步骤1重新打开后 收纳区=${JSON.stringify(stash1)}`);
    assertTrue(stash1.join('|') === rec.stash.join('|'), `步骤1：重新打开后拖入面板的图标应仍在面板中且顺序一致（期望 ${JSON.stringify(rec.stash)}，实际 ${JSON.stringify(stash1)}）`);

    // 步骤2：重启并重新登录
    console.log('步骤2：重启并重新登录');
    await rebootLogin(agent, device, system, uos, env);
    p = await probe(system);
    {
      const xs = appTrayXs(p);
      const alive = await fakeTrayAlive(system);
      assertTrue(alive === 0 && xs.length <= rec.baseXs.length,
        `步骤2：重启登录后第三方应用未打开，不应展示相关图标（进程=${alive}，基线=${rec.baseXs.length}，当前托盘=${JSON.stringify(xs)}）`);
    }
    await startFakeTrays(system);
    p = await probe(system);
    const stash2 = ourStashIds(p.stash);
    console.log(`步骤2重新打开后 收纳区=${JSON.stringify(stash2)}`);
    assertTrue(stash2.join('|') === rec.stash.join('|'), `步骤2：重新打开后拖入面板的图标应仍在面板中且顺序一致（期望 ${JSON.stringify(rec.stash)}，实际 ${JSON.stringify(stash2)}）`);

    assertTrue(!!p.entry, '步骤2：托盘窗口入口图标应展示');
    await openPanelByEntry(system, p.entry);
    p = await probe(system);
    assertTrue(p.stashItems.length >= 3, '步骤2：托盘窗口面板内应展示至少 3 个图标');
    await agent.aiAssert('托盘窗口面板已展开，面板内展示多个应用图标，图标排列整齐、无重叠');
    await closePanel(system);
  }, { timeout: 1800000, tags: ['1503713', 'level2', 'remote'] });

  afterAll(async ({ system }) => {
    const { stopSniTrayApps } = await import(`${CASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    try { await stopSniTrayApps(system); } catch (e) { /* 忽略 */ }
  });
});
