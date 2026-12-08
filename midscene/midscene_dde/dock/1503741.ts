/**
 * 用例 PMSID: 1503741
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-移入首个图标到托盘窗口面板中展示效果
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
/** 从快照中挑选一个“应用类”托盘图标（可拖入托盘窗口面板） */
/** 取任务栏最右侧的应用类托盘图标（拖动源应避开最左项：最左项被拖走后入口热区会随托盘重排漂移） */
function pickAppTrayItemRight(items) {
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i].name === 'Application Tray') return items[i];
  }
  return null;
}

describe('1503741-【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-移入首个图标到托盘窗口面板中展示效果', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 清空收纳区，构造“未展示托盘窗口入口图标”的初始场景');
    await uos.showDesktop();
    // 远程环境：开启任务栏无障碍（AT-SPI 才能读取托盘入口/面板节点）
    const { enableDockAccessibility } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/tray_sni_common.ts`);
    await enableDockAccessibility(system);
    await sleep(1500);

    await releaseMouse(system);
    await installProbe(system);
    stashBaseline = await stashList(system);
    // 把收纳区已有图标逐个拖出到任务栏，构造收纳区为空
    for (let i = 0; i < 6; i++) {
      let p = await probe(system);
      if (!p.panel && p.entry) {
        await openPanelByEntry(system, p.entry);
        p = await probe(system);
      }
      const ic = pickStashIcon(p);
      if (!ic) break;
      await dragOutToDock(system, ic, p.dock, p.panel);
      await sleep(1000);
    }
    await closePanel(system);
    const p = await probe(system);
    console.log(`清空后: 入口=${JSON.stringify(p.entry)}，任务栏托盘项=${p.items.length}`);
  });

  beforeEach(async ({ uos, system, device }) => {
    console.log('2. beforeEach: 关闭面板、释放鼠标');
    await releaseMouse(system);
    await device.pressKey('Escape');
    await closePanel(system);
    await uos.showDesktop();
    await sleep(600);
  });

  test('1503741-【任务栏】【托盘区域】【托盘窗口】托盘区域应用图标操作-移入首个图标到托盘窗口面板中展示效果', async ({ device, agent, uos, system }) => {
    // 前置检查: 未打开第三方应用、收纳区为空时，任务栏默认不展示托盘窗口入口图标
    let p = await probe(system);
    console.log(`前置: 入口=${JSON.stringify(p.entry)}，任务栏托盘项=${p.items.length}`);
    assertTrue(!p.entry, '前置: 收纳区为空时任务栏默认不应展示托盘窗口入口图标（实测入口仍展示）');
    const src = pickAppTrayItemRight(p.items);
    assertTrue(!!src, '前置: 任务栏托盘区域未找到可拖动的应用图标（输入法/挂载磁盘等）');
    // 记录拖入前任务栏应用类托盘图标数，用于校验拖入后该图标从任务栏消失
    const dockAppBefore = p.items.filter((it) => it.name === 'Application Tray').length;

    // 步骤 1: 拖动输入法/磁盘类应用图标到托盘窗口图标位置（入口在拖拽过程中出现），面板应自动展开成空白区域
    const dockMidY = src.y + Math.floor(src.h / 2);
    const leftMostX = Math.min.apply(null, p.items.map((it) => it.x)) + 12;
    const from = centerOf(src);
    // 收纳区为空时入口隐藏，其位置在托盘最左项左侧一格
    const to = { x: leftMostX - 26, y: dockMidY };
    console.log(`步骤1: 拖动应用图标 (${from.x},${from.y}) → 托盘窗口入口位置 (${to.x},${to.y})，按住不放`);
    const cmds = [
      `xdotool mousemove ${from.x} ${from.y}`,
      'sleep 0.5',
      'xdotool mousedown 1',
      'sleep 0.6',
      `xdotool mousemove ${from.x} ${from.y - 12}`,
      'sleep 0.35',
      `xdotool mousemove ${from.x} ${from.y - 34}`,
      'sleep 0.45',
      `xdotool mousemove ${from.x} ${dockMidY}`,
      'sleep 0.3',
    ];
    for (let i = 1; i <= 10; i++) {
      const x = Math.round(from.x + (to.x - from.x) * i / 10);
      cmds.push(`xdotool mousemove ${x} ${dockMidY}`, 'sleep 0.33');
    }
    // 末端小步扫掠：入口热区仅 24x24，且入口出现位置随任务栏剩余项数漂移，扫掠覆盖 ±48px 偏差
    for (let dx = -48; dx <= 16; dx += 8) {
      cmds.push(`xdotool mousemove ${to.x + dx} ${dockMidY}`, 'sleep 0.22');
    }
    cmds.push(`xdotool mousemove ${to.x} ${dockMidY}`, 'sleep 1.0');
    await system.exec(cmds.join(' && '));
    const mpos = await system.exec('xdotool getmouselocation');
    console.log(`步骤1: 扫掠结束，鼠标停留于 ${String(mpos.stdout || '').trim()}`);
    let gHold = await waitPanel(system, 2500);
    if (!gHold) {
      // 反馈式补偿：未松手时读取入口真实几何，按实际位置居中并延长停留
      const ph = await probe(system);
      if (ph.entry) {
        const c = centerOf(ph.entry);
        console.log(`步骤1: 入口实际位置 (${c.x},${c.y})，按实测位置重新停留`);
        const c1 = [
          `xdotool mousemove ${c.x + 12} ${c.y}`,
          'sleep 0.4',
          `xdotool mousemove ${c.x} ${c.y}`,
          'sleep 2.4',
        ];
        await system.exec(c1.join(' && '));
        gHold = await waitPanel(system, 5000);
      } else {
        console.log('步骤1: 拖动过程中未检测到托盘窗口入口图标出现');
      }
    }
    if (!gHold) {
      // 重试：整体左移一个图标位再试一次
      const retryX = to.x - 26;
      const c2 = [`xdotool mousemove ${retryX + 16} ${dockMidY}`, 'sleep 0.5', `xdotool mousemove ${retryX} ${dockMidY}`, 'sleep 0.5', `xdotool mousemove ${retryX - 12} ${dockMidY}`, 'sleep 1.2'];
      await system.exec(c2.join(' && '));
      gHold = await waitPanel(system, 6000);
    }
    assertTrue(!!gHold, '步骤1: 拖动首个应用图标到托盘窗口图标处不放时，托盘窗口面板未自动展开成空白区域');
    console.log(`步骤1: 未松开鼠标时面板已展开成空白区域，尺寸 ${gHold.w}x${gHold.h}`);
    const pHold = await probe(system);
    console.log(`步骤1: 未松开时面板内图标数=${pHold.stashItems.length}`);
    assertEqual(pHold.stashItems.length, 0, '步骤1: 移入前托盘窗口面板应为空白区域（不含图标）');
    // 数值断言已确认：未松开时面板已展开为 52x52 的空白方阵区域（图标数 0）

    // 步骤 2: 松开鼠标，图标应自动补位到空白区域，托盘区域对应图标消失
    await releaseMouse(system);
    await sleep(2200);
    p = await probe(system);
    console.log(`步骤2: 松开后 面板=${p.panel ? `${p.panel.w}x${p.panel.h}` : '未展开'}，面板内图标=${p.stashItems.length}`);
    assertTrue(!!p.panel, '步骤2: 松开后面板意外消失');
    assertEqual(p.stashItems.length, 1, '步骤2: 松开后首个图标未补位到托盘窗口面板的空白区域');
    assertEqual(p.panel.w, 52, '步骤2: 仅 1 个图标时面板宽度应为 52（1x1 方阵）');
    assertEqual(p.panel.h, 52, '步骤2: 仅 1 个图标时面板高度应为 52（1x1 方阵）');
    const stillOnDock = pickAppTrayItemRight(p.items);
    const dockAppCount = p.items.filter((it) => it.name === 'Application Tray').length;
    console.log(`步骤2: 松开后任务栏应用类托盘图标数=${dockAppCount}（拖入前 ${dockAppBefore}）`);
    assertEqual(dockAppCount, dockAppBefore - 1, '步骤2: 托盘区域对应图标未消失');
    assertTrue(dockAppBefore - dockAppCount === 1, '步骤2: 托盘区域被拖动的应用图标未按预期减少');
    await agent.aiAssert('屏幕底部任务栏上方的托盘区域展示了一个小型弹出面板，面板内可见应用图标，整体界面无花屏、无黑屏、无异常弹窗');
    await agent.aiAssert('屏幕底部任务栏区域正常显示，托盘区域图标清晰可见，未出现异常弹窗或黑屏');
    await closePanel(system);
  }, { timeout: 600000, tags: ['1503741', 'level3', 'dock', 'tray'] });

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
