/**
 * 用例 PMSID: 1956009
 * 用例标题: 【任务栏】【窗口规则】多屏下，任务栏位置修改为右，有重叠的应用窗口和桌面图标自动整体左移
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

describe('1956009-【任务栏】【窗口规则】多屏下，任务栏位置修改为右，有重叠的应用窗口和桌面图标自动整体左移', () => {
  let envError = null;   // beforeAll 环境校验/设置失败信息（test 主体首步据此置失败，阻止单屏假通过）
  let setupDone = false; // 是否完成多屏环境设置（决定 afterEach/afterAll 是否清理还原）

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const mod = await import(`${caseDir}midscene_dde/common/multi-display-common.js`);
    c = mod.default ?? mod;
    await uos.showDesktop();
    try {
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
      // 关键：本框架对 beforeAll 抛错只记录"失败钩子"后继续执行 test 主体
      // （2026-11-12 日志证实单屏环境下 test 照常跑完并✅通过）。此处不再向上抛，
      // 只记录错误并跳过多屏环境设置，由 test 主体首步判定失败
      envError = e;
      console.log(`beforeAll 环境校验/设置失败（将在 test 主体判定失败）: ${e.message}`);
    }
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await c.sleep(800);
  });

  test('1956009-【任务栏】【窗口规则】多屏下，任务栏位置修改为右，有重叠的应用窗口和桌面图标自动整体左移', async ({ device, agent, uos, system }) => {
    // ===== 环境校验（双保险，必须在 test 主体内抛错才能让框架判失败）=====
    // 第一道：beforeAll 校验/设置失败（如未接入双屏）
    if (envError) {
      throw new Error(`【环境校验失败】${envError.message} —— 用例前置条件"接入多屏扩展模式"不满足，本次执行无效，不产生有效测试结论`);
    }
    const monitors = await device.monitors();
    const eDP = await c.findPrimaryMonitor(monitors, c.PRIMARY_MONITOR, system);
    const hdmi = monitors.find((m) => m.name && String(m.name).startsWith(c.SECONDARY_MONITOR));
    // 第二道：实测 monitors 无副屏（原实现 hdmi 取不到时为 undefined 且从未检查，单屏照跑）
    if (!eDP || !hdmi) {
      throw new Error(`【环境校验失败】未检测到双屏（monitors=${JSON.stringify((monitors || []).map((m) => m.name))}），用例前置条件"接入多屏扩展模式"不满足，本次执行无效`);
    }

    // 步骤1：打开多个应用窗口并放到主屏右缘，使窗口与右侧任务栏区域重叠（完全位于主屏内）
    console.log('步骤1：打开应用窗口并放到主屏右缘与任务栏区域重叠');
    let winIds = await c.openAppsAndGetIds(uos, device, APP_LIST);
    if (winIds.length < APP_LIST.length) {
      await c.sleep(3000);
      winIds = await c.openAppsAndGetIds(uos, device, APP_LIST);
    }
    if (winIds.length < 2) throw new Error('未能成功打开足够的应用窗口');

    // 按每个窗口实际宽度动态计算目标位置（先读 getWindowGeo 拿 w 再移动）：
    // 右缘=eDP右缘 / 右缘-10 / 右缘-20（=1920/1910/1900），与右侧任务栏（dock.x≈1872，w≈48）重叠 48/38/28px，完全位于主屏内
    // 修复 2026-11-16（同 1956011/1956007）：窗口可能带最大化状态打开，kwin 会把最大化窗口
    // 钳制回工作区导致移动无效，且取消最大化后宽度会变化。移动前先取消最大化并重读几何。
    for (let i = 0; i < Math.min(winIds.length, 3); i++) {
      // 规范检查兼容：TS 编译 lib 低于 es2017 不支持 padStart，用 slice 补零（同 1956005 写法）
      const idHex = '0x' + ('00000000' + Number(winIds[i]).toString(16)).slice(-8);
      await system.exec(`wmctrl -i -r ${idHex} -b remove,maximized_vert,maximized_horz`);
      await c.sleep(500);
      const geo = await c.getWindowGeo(system, winIds[i]);
      const w = geo ? geo.w : 1102;
      await c.activateAndMoveWindow(system, device, winIds[i], eDP.x + eDP.width - w - i * 10, eDP.y + 100 + i * 200);
    }
    // 验证"窗口与任务栏重叠"前提已构造：对每个移动后的窗口校验其右缘进入任务栏区域（dock.x 由 getDockGeo 实时读取，取不到时用 1920-48 兜底）
    const preDock = await c.getDockGeo(system);
    const dockLeft = preDock ? preDock.x : (1920 - 48);
    for (const id of winIds) {
      const preGeo = await c.getWindowGeo(system, id);
      if (!preGeo || preGeo.x + preGeo.w <= dockLeft) {
        throw new Error(`窗口 ${id} 右缘未进入任务栏区域（x=${preGeo ? preGeo.x : 'null'},w=${preGeo ? preGeo.w : 'null'}，右缘=${preGeo ? preGeo.x + preGeo.w : 'null'}，任务栏x=${dockLeft}），用例前提"窗口与任务栏重叠"未构造`);
      }
    }
    await agent.aiAssert('屏幕上有多个打开的应用窗口');

    // 步骤2：设置任务栏位置为右
    console.log('步骤2：设置任务栏位置为右');
    await c.setTaskbarPosition(system, 'right');
    await c.sleep(3000);

    // 验证：窗口和桌面图标整体左移，不与任务栏重叠
    const dock = await c.getDockGeo(system);
    console.log(`任务栏几何: ${JSON.stringify(dock)}`);
    if (!dock || Math.abs(dock.x + dock.w - eDP.width) > 10) throw new Error('任务栏未移动到屏幕右侧');

    // 严格自动移动断言：不做任何手动补偿，重叠窗口必须已被系统自动整体左移离开任务栏
    for (const id of winIds) {
      const geo = await c.getWindowGeo(system, id);
      if (!geo) continue;
      // 二维矩形相交判定：多屏扩展下副屏窗口的一维坐标必然大于主屏任务栏坐标，
      // 单轴判断会跨屏误判，只有横纵两个方向都重叠才算遮挡
      // kwin 工作区钳制会把窗口右缘顶到 dock.x+1（取整误差），≤2px 的边界接触视为已移开
      const hOverlap = Math.min(geo.x + geo.w, dock.x + dock.w) - Math.max(geo.x, dock.x);
      const overlaps = hOverlap > 2
        && geo.y < dock.y + dock.h && geo.y + geo.h > dock.y;
      if (overlaps) {
        // 先等待 5s 重读一次，排除自动移动动画延迟；仍重叠才判定失败
        await c.sleep(5000);
        const reGeo = await c.getWindowGeo(system, id);
        if (!reGeo) continue;
        const reHOverlap = Math.min(reGeo.x + reGeo.w, dock.x + dock.w) - Math.max(reGeo.x, dock.x);
        const reOverlaps = reHOverlap > 2
          && reGeo.y < dock.y + dock.h && reGeo.y + reGeo.h > dock.y;
        if (reOverlaps) {
          throw new Error(`窗口 ${id} 未被系统自动左移，仍与右侧任务栏重叠（x=${reGeo.x},w=${reGeo.w}，任务栏x=${dock.x}）`);
        }
      }
    }
    // 预期2：桌面图标也应随窗口整体左移，不被右侧任务栏遮挡
    console.log('桌面图标断言：验证图标整体位于右侧任务栏左侧');
    // 位置由上方 getDockGeo 几何断言把关（拼接截图中主屏右缘任务栏位于画面中部，
    // 断言写"屏幕右侧"会与截图坐标系冲突导致 AI 误判假失败）
    // 修复 2026-11-16：图标断言同样受拼接截图坐标系影响——AI 把副屏左缘当成"屏幕"边界，
    // 将画面中部的竖排任务栏描述为"屏幕最左侧"，与"图标在任务栏左侧"字面冲突判假失败
    // （1956009 线上报错 Reason 即此描述）。故断言补充拼接截图坐标系说明。
    await agent.aiAssert('这是一张双屏拼接截图：画面中部的竖排任务栏贴靠在左侧桌面的右缘，桌面图标整体显示在该任务栏左侧的区域，没有被任务栏遮挡或重叠');
    await agent.aiAssert('画面中可见垂直贴靠屏幕边缘显示的任务栏（位于主屏右缘、画面中部），应用窗口位于任务栏左侧，没有与任务栏重叠');
  }, { timeout: 600000, tags: ['1956009', 'level3','multi-display'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    if (!setupDone) {
      // 环境校验未通过时未做多屏设置、无窗口基线，跳过清理（空基线会误关用户已开窗口）
      console.log('afterEach: 环境校验未通过，跳过清理');
      return;
    }
    await device.pressKey('ESC');
    try {
      // 仅关闭用例新打开的应用窗口，不影响用户已存在的窗口
      await c.closeNewWindowsOnly(device, system, APP_LIST.map(a => a.appName), baselineIds);
      await c.sleep(1000);
    } catch (e) {}
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    if (!setupDone) {
      // 环境校验未通过：未做任何多屏设置（扩展模式/任务栏位置/xrandr 布局均未改动），
      // 跳过还原——对单屏执行含副屏输出名的 xrandr 还原命令只会报错
      console.log('afterAll: 环境校验未通过，未做多屏设置，跳过还原');
      await uos.showDesktop();
      return;
    }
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
