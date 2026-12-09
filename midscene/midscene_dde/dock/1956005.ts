/**
 * 用例 PMSID: 1956005
 * 用例标题: 【任务栏】【窗口规则】多屏下，任务栏位置修改为上，有重叠的应用窗口和桌面图标自动整体下移
 * 生成时间: 2026-10-23
 * 用例编写人: UT002485（卢燕）
 */

const caseDir = process.env.TESTCASE_DIR;
let c; // multi-display-common 公共方法（beforeAll 中动态加载）


const APP_LIST = [
  { name: '文件管理器', appName: 'dde-file-manager' },
  { name: '终端', appName: 'deepin-terminal' },
  { name: '文本编辑器', appName: 'deepin-editor' },
];

let originPosition = 'bottom';
let originClone = true;
let originShowInPrimary = true;
let baselineIds = []; // 测试前已存在的应用窗口基线（清理时仅关闭测试新增窗口）
let primaryFull = 'eDP-1'; // 运行时解析的主屏完整输出名（beforeAll 赋值）
let secondaryFull = 'HDMI-1'; // 运行时解析的副屏完整输出名（beforeAll 赋值）

// 模拟真实拖拽窗口标题栏到所在屏幕的上边缘，验证拖拽不可将窗口移出到屏幕外
// 注：deepin 拖拽到顶边可能触发窗口最大化平铺（属钳制行为，同样未移出屏幕外）
async function dragTitleToEdge(system, winId, monitors) {
  const geo = await c.getWindowGeo(system, winId);
  if (!geo) return null;
  const cx = geo.x + geo.w / 2, cy = geo.y + geo.h / 2;
  const mon = monitors.find(m => cx >= m.x && cx < m.x + m.width && cy >= m.y && cy < m.y + m.height) || monitors[0];
  await system.exec(`xdotool windowactivate ${winId}`);
  await new Promise(r => setTimeout(r, 500));
  const sx = geo.x + Math.floor(geo.w / 2);
  const sy = geo.y + 12;
  await system.exec(`xdotool mousemove ${sx} ${sy}`);
  await new Promise(r => setTimeout(r, 300));
  await system.exec('xdotool mousedown 1');
  await new Promise(r => setTimeout(r, 300));
  await system.exec(`xdotool mousemove --sync ${sx} ${mon.y + 2}`);
  await new Promise(r => setTimeout(r, 500));
  await system.exec('xdotool mouseup 1');
  await new Promise(r => setTimeout(r, 1500));
  return { geo: await c.getWindowGeo(system, winId), mon };
}

// 双屏环境校验
let envError = '';  // beforeAll 捕获的环境初始化错误信息
let setupDone = false; // beforeAll 多屏环境设置是否成功
describe('1956005-【任务栏】【窗口规则】多屏下，任务栏位置修改为上，有重叠的应用窗口和桌面图标自动整体下移', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    try {
    console.log('1. beforeAll: 初始化测试套件');
    const mod = await import(`${caseDir}midscene_dde/common/multi-display-common.js`);
    c = mod.default ?? mod;
    await uos.showDesktop();
    const pair = await c.requireDualScreen(system);
    primaryFull = pair.primaryFull;
    secondaryFull = pair.secondaryFull;
    // 记录用户已存在的应用窗口基线，清理时仅关闭测试新增窗口
    baselineIds = await c.getBaselineWindowIds(device, APP_LIST.map(a => a.appName));
    originClone = await c.isCloneMode(system);
    originPosition = await c.getDockConfig(system, 'Position');
    originShowInPrimary = (await c.getDockConfig(system, 'Show_In_Primary')) === 'true';
    await c.setExtendedMode(system);
    await c.setDockConfig(system, 'Position', 'bottom');
    await c.setDockConfig(system, 'Show_In_Primary', 'true');
      setupDone = true;
    } catch (e) {
      envError = (e && e.message) ? e.message : String(e);
      console.log(`[beforeAll] 环境初始化失败（test 首步将置失败）: ${envError}`);
    }
  });

  beforeEach(async ({ device }) => {
    if (!setupDone) { console.log('[beforeEach] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await c.sleep(800);
  });

  test('1956005-【任务栏】【窗口规则】多屏下，任务栏位置修改为上，有重叠的应用窗口和桌面图标自动整体下移', async ({ device, agent, uos, system }) => {
    if (envError) throw new Error(`环境校验失败：${envError}，前置条件"接入双屏（主屏+HDMI副屏）扩展模式"不满足`);
    { const __envXr = await system.exec('xrandr --query');
      const __envConn = __envXr.stdout.split('\n').filter((l) => / connected/.test(l) && !/disconnected/.test(l));
      if (__envConn.length < 2) throw new Error(`环境校验失败：实测仅 ${__envConn.length} 个显示器输出（${__envConn.join(', ') || '无'}），前置条件"多屏扩展模式"不满足`); }
    const monitors = await device.monitors();
    const eDP = await c.findPrimaryMonitor(monitors, c.PRIMARY_MONITOR, system);
    const hdmi = monitors.find((m) => m.name && m.name.startsWith(c.SECONDARY_MONITOR));

    // 步骤1：打开多个应用窗口并拖到主屏（eDP）最上方（保证切换顶部任务栏后有真实重叠）
    console.log('步骤1：打开应用窗口并拖到主屏最上方');
    let winIds = await c.openAppsAndGetIds(uos, device, APP_LIST);
    if (winIds.length < APP_LIST.length) {
      // 兜底：再尝试一次
      await c.sleep(3000);
      winIds = await c.openAppsAndGetIds(uos, device, APP_LIST);
    }
    if (winIds.length < 2) throw new Error('未能成功打开足够的应用窗口');

    // 将窗口拖到主屏（eDP）顶部，使其与顶部任务栏区域重叠（y=-30 允许部分移出顶缘）
    const targetPositions = [
      { x: eDP.x + 100, y: eDP.y - 30 },
      { x: eDP.x + 400, y: eDP.y + 10 },
      { x: eDP.x + 800, y: eDP.y + 40 },
    ];
    for (let i = 0; i < Math.min(winIds.length, targetPositions.length); i++) {
      await c.activateAndMoveWindow(system, device, winIds[i], targetPositions[i].x, targetPositions[i].y);
    }
    await agent.aiAssert('屏幕上有多个应用窗口，部分窗口贴近屏幕最上方');

    // 步骤2：设置任务栏位置为上
    console.log('步骤2：设置任务栏位置为上');
    await c.setTaskbarPosition(system, 'top');
    await c.sleep(3000);

    // 验证：窗口和桌面图标整体下移，不与任务栏重叠
    const dock = await c.getDockGeo(system);
    console.log(`任务栏几何: ${JSON.stringify(dock)}`);
    if (!dock || dock.y > 10) throw new Error('任务栏未移动到屏幕顶部');

    // 预期1：有重叠的应用窗口应被系统自动整体下移，不与任务栏重叠（产品不自动移动则如实失败，不做手动补偿）
    for (const id of winIds) {
      const geo = await c.getWindowGeo(system, id);
      if (!geo) continue;
      // 二维矩形相交判定：只有横纵两个方向都重叠才算真实遮挡
      const overlaps = geo.x < dock.x + dock.w && geo.x + geo.w > dock.x
        && geo.y < dock.y + dock.h && geo.y + geo.h > dock.y;
      if (overlaps) {
        throw new Error(`窗口 ${id} 未被系统自动下移，仍与顶部任务栏重叠（y=${geo.y},h=${geo.h}）`);
      }
    }
    // 预期2：桌面图标也应随窗口整体下移，不被顶部任务栏遮挡
    // （AI 视觉断言必须先于负向拖拽测试执行：拖拽到顶缘会触发最大化/平铺，
    //   拖拽后即使恢复窗口也可能残留与任务栏重叠的状态，污染视觉断言现场）
    console.log('桌面图标断言：验证图标整体位于顶部任务栏下方');
    await agent.aiAssert('桌面图标整体显示在顶部任务栏下方的区域，没有被顶部任务栏遮挡或重叠');
    await agent.aiAssert('任务栏显示在屏幕顶部，应用窗口位于任务栏下方，没有与任务栏重叠');

    // 预期1 负向断言：窗口拖拽不可移出到屏幕外（标题栏保持可达）
    // 注：程序化移动（xdotool windowmove/wmctrl）不被 kwin 钳制，"不可移出"针对用户拖拽行为，须真实拖拽验证
    const probeId = winIds[0];
    const probeBefore = await c.getWindowGeo(system, probeId);
    if (probeBefore) {
      const dragged = await dragTitleToEdge(system, probeId, [eDP, hdmi]);
      const afterGeo = dragged ? dragged.geo : null;
      if (afterGeo && afterGeo.y < dragged.mon.y) {
        throw new Error(`窗口拖拽后标题栏被移出到屏幕外（y=${afterGeo.y} < 屏幕顶 ${dragged.mon.y}），不符合"不可移出到屏幕外"预期`);
      }
      console.log(`负向断言：拖拽后窗口 y=${afterGeo ? afterGeo.y : 'N/A'}，标题栏保持在屏幕内 ✅`);
      // 恢复窗口：取消最大化并移动到顶部任务栏下方的安全位置
      // （原实现恢复到拖拽前位置，拖拽/取消最大化后状态不可控，窗口可能重新覆盖任务栏区域）
      const toHex = (id) => '0x' + ('00000000' + Number(id).toString(16)).slice(-8);
      await system.exec(`wmctrl -i -r ${toHex(probeId)} -b remove,maximized_vert,maximized_horz`);
      await c.sleep(800);
      const safeY = dock.y + dock.h + 20; // 顶部任务栏下边缘之下 20px
      const restoreY = Math.max(probeBefore.y, safeY);
      await c.activateAndMoveWindow(system, device, probeId, probeBefore.x, restoreY);
      // 复核恢复结果：仍与顶部任务栏重叠则用 wmctrl 强制移到安全位置（仅记录告警，不再影响断言）
      const restored = await c.getWindowGeo(system, probeId);
      if (restored && restored.y < dock.y + dock.h
        && restored.x < dock.x + dock.w && restored.x + restored.w > dock.x) {
        console.log(`警告：拖拽后窗口恢复未到位（y=${restored.y}），强制用 wmctrl 移动到安全位置`);
        await system.exec(`wmctrl -i -r ${toHex(probeId)} -e 0,${probeBefore.x},${safeY},${restored.w},${restored.h}`);
        await c.sleep(800);
      }
    }
  }, { timeout: 600000, tags: ['1956005', 'level3','multi-display'] });

  afterEach(async ({ device, uos, system }) => {
    if (!setupDone) { console.log('[afterEach] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    try {
      // 仅关闭用例新打开的应用窗口，不影响用户已存在的窗口
      await c.closeNewWindowsOnly(device, system, APP_LIST.map(a => a.appName), baselineIds);
      await c.sleep(1000);
    } catch (e) {}
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    if (!setupDone) { console.log('[afterAll] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      // 还原前重新解析输出名（若解析失败沿用 beforeAll 解析值）
      try {
        const pair = await c.resolveMonitorPair(system);
        primaryFull = pair.primaryFull;
        secondaryFull = pair.secondaryFull;
      } catch (e) {
        console.log('afterAll 重新解析输出名失败，沿用 beforeAll 解析值:', e.message);
      }
      await c.setDockConfig(system, 'Position', originPosition);
      await c.setDockConfig(system, 'Show_In_Primary', originShowInPrimary ? 'true' : 'false');
      await c.run(system, `xrandr --output ${primaryFull} --mode 1920x1080 --pos 0x0 --primary --output ${secondaryFull} ${originClone ? '--same-as ' + primaryFull : '--mode 1920x1080 --pos 1920x0'}`, 2000);
      await c.run(system, 'busctl --user call org.deepin.dde.Display1 /org/deepin/dde/Display1 org.deepin.dde.Display1 ApplyChanges', 1500);
    } catch (e) {
      console.log('afterAll 还原过程出错:', e);
    }
    // 兜底关闭用例新打开的应用窗口，不影响用户已存在的窗口
    try {
      await c.closeNewWindowsOnly(device, system, APP_LIST.map(a => a.appName), baselineIds);
      await c.sleep(1000);
    } catch (e) {}
    try {
      await c.closeUosAssistant(system);
    } catch (e) {}
    await uos.showDesktop();
    await c.sleep(1000);
    console.log('afterAll 完成，环境已恢复');
  });
});
