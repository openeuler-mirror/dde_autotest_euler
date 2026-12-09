/**
 * 用例 PMSID: 1956007
 * 用例标题: 【任务栏】【窗口规则】多屏下，任务栏位置修改为左，有重叠的应用窗口和桌面图标自动整体右移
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

// 双屏环境校验
let envError = '';  // beforeAll 捕获的环境初始化错误信息
let setupDone = false; // beforeAll 多屏环境设置是否成功
describe('1956007-【任务栏】【窗口规则】多屏下，任务栏位置修改为左，有重叠的应用窗口和桌面图标自动整体右移', () => {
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

  test('1956007-【任务栏】【窗口规则】多屏下，任务栏位置修改为左，有重叠的应用窗口和桌面图标自动整体右移', async ({ device, agent, uos, system }) => {
    if (envError) throw new Error(`环境校验失败：${envError}，前置条件"接入双屏（主屏+HDMI副屏）扩展模式"不满足`);
    { const __envXr = await system.exec('xrandr --query');
      const __envConn = __envXr.stdout.split('\n').filter((l) => / connected/.test(l) && !/disconnected/.test(l));
      if (__envConn.length < 2) throw new Error(`环境校验失败：实测仅 ${__envConn.length} 个显示器输出（${__envConn.join(', ') || '无'}），前置条件"多屏扩展模式"不满足`); }
    const monitors = await device.monitors();
    const eDP = await c.findPrimaryMonitor(monitors, c.PRIMARY_MONITOR, system);
    const hdmi = monitors.find((m) => m.name && m.name.startsWith(c.SECONDARY_MONITOR));

    // 步骤1：打开多个应用窗口并拖到主屏（eDP）左缘（允许部分移出屏幕，保证切换左任务栏后有真实重叠）
    console.log('步骤1：打开应用窗口并拖到主屏左缘');
    let winIds = await c.openAppsAndGetIds(uos, device, APP_LIST);
    if (winIds.length < APP_LIST.length) {
      await c.sleep(3000);
      winIds = await c.openAppsAndGetIds(uos, device, APP_LIST);
    }
    if (winIds.length < 2) throw new Error('未能成功打开足够的应用窗口');

    const targetPositions = [
      { x: eDP.x - 30, y: eDP.y + 100 }, // win0：保留部分移出主屏左缘（供"可部分移出屏幕外"断言）
      { x: eDP.x + 20, y: eDP.y + 300 }, // win1：完全屏内，与左任务栏(0..~94)重叠约74px
      { x: eDP.x + 50, y: eDP.y + 500 }, // win2：完全屏内，与左任务栏(0..~94)重叠约44px
    ];
    // 修复 2026-11-16（同 1956011/P5）：窗口可能带最大化状态打开（实测 dde-file-manager
    // 窗口 144703496 恢复上次最大化几何），kwin 会把最大化窗口钳制回工作区，
    // 请求 x=-30 被拉回 x=0，"可部分移出屏幕外"断言失败。移动前先取消最大化。
    for (let i = 0; i < Math.min(winIds.length, targetPositions.length); i++) {
      // 规范检查兼容：TS 编译 lib 低于 es2017 不支持 padStart，用 slice 补零（同 1956005 写法）
      const idHex = '0x' + ('00000000' + Number(winIds[i]).toString(16)).slice(-8);
      await system.exec(`wmctrl -i -r ${idHex} -b remove,maximized_vert,maximized_horz`);
      await c.sleep(500);
      await c.activateAndMoveWindow(system, device, winIds[i], targetPositions[i].x, targetPositions[i].y);
    }
    // 断言：窗口可部分移出到屏幕外（kwin 对非最大化窗口不钳制程序化移动，预期"可部分界面移出到屏幕外"）
    const offGeo = await c.getWindowGeo(system, winIds[0]);
    if (!offGeo || offGeo.x >= eDP.x) {
      throw new Error(`窗口 ${winIds[0]} 未能部分移出到主屏左缘之外（x=${offGeo ? offGeo.x : 'N/A'}，主屏x=${eDP.x}），不符合预期"可部分界面移出到屏幕外"`);
    }
    await agent.aiAssert('屏幕上有多个打开的应用窗口');

    // 步骤2：设置任务栏位置为左
    console.log('步骤2：设置任务栏位置为左');
    await c.setTaskbarPosition(system, 'left');
    await c.sleep(3000);

    // 验证：窗口和桌面图标整体右移，不与任务栏重叠
    const dock = await c.getDockGeo(system);
    console.log(`任务栏几何: ${JSON.stringify(dock)}`);
    if (!dock || dock.x > 10) throw new Error('任务栏未移动到屏幕左侧');

    // 预期1：完全屏内的窗口（geo.x >= eDP.x）与任务栏重叠时应被系统自动整体右移，不与任务栏重叠
    // （产品不自动移动则如实失败，不做手动补偿）；部分移出屏幕外的窗口可能被产品排除在自动移动之外，不参与本断言
    for (const id of winIds) {
      const geo = await c.getWindowGeo(system, id);
      if (!geo) continue;
      if (geo.x < eDP.x) {
        console.log(`窗口 ${id} 部分移出屏幕外（x=${geo.x} < 主屏x=${eDP.x}），部分移出屏幕外的窗口不参与自动移动断言，跳过`);
        continue;
      }
      // 二维矩形相交判定：只有横纵两个方向都重叠才算真实遮挡
      const overlaps = geo.x < dock.x + dock.w && geo.x + geo.w > dock.x
        && geo.y < dock.y + dock.h && geo.y + geo.h > dock.y;
      if (overlaps) {
        // 先等待 5s 重读一次，排除自动移动动画延迟；仍重叠才判定失败
        await c.sleep(5000);
        const reGeo = await c.getWindowGeo(system, id);
        if (!reGeo) continue;
        const reOverlaps = reGeo.x < dock.x + dock.w && reGeo.x + reGeo.w > dock.x
          && reGeo.y < dock.y + dock.h && reGeo.y + reGeo.h > dock.y;
        if (reOverlaps) {
          throw new Error(`窗口 ${id} 未被系统自动右移，仍与左侧任务栏重叠（x=${reGeo.x},w=${reGeo.w}）`);
        }
      }
    }
    // 预期2：桌面图标也应随窗口整体右移，不被左侧任务栏遮挡
    console.log('桌面图标断言：验证图标整体位于左侧任务栏右侧');
    await agent.aiAssert('桌面图标整体显示在左侧任务栏右侧的区域，没有被左侧任务栏遮挡或重叠');
    await agent.aiAssert('任务栏显示在屏幕左侧，应用窗口位于任务栏右侧，没有与任务栏重叠');
  }, { timeout: 600000, tags: ['1956007', 'level3','multi-display'] });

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
