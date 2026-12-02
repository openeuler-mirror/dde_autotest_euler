/**
 * 用例 PMSID: 1503821
 * 用例标题: 【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，其他入口状态同步正常
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503821-【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，其他入口状态同步正常', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const QUICK_DND = '快捷设置面板内月亮形状的勿扰模式模块';
  const TRAY_ICON = '任务栏右侧托盘区域中月亮形状的勿扰模式图标';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const GET_DND = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode';
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";

  const checkDnd = async (system, expected) => {
    const { assertDndMode } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await assertDndMode(system, expected);
  };

  // 等待快捷面板勿扰模式 tile 的视觉状态刷新（配置翻转到像素变亮/变暗有 1-3 秒延迟）
  const waitQuickPanelDndTileState = async (system, expectedOn, timeoutMs = 600000) => {
    const { assertQuickPanelDndTile } = await import(`${caseDir}midscene_dde/common/common.ts`);
    const start = Date.now();
    let lastErr = null;
    while (Date.now() - start < timeoutMs) {
      try {
        await assertQuickPanelDndTile(system, expectedOn);
        return;
      } catch (e) {
        lastErr = e;
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    }
    throw new Error(`等待快捷面板勿扰模式 tile 视觉状态刷新超时，期望 on=${expectedOn}：${lastErr && lastErr.message}`);
  };

  // 右键托盘勿扰模式图标：扫描托盘图标列中心 + 确定性坐标右键 + 菜单文案校验
  const rightClickTray = async (agent, device, system) => {
    const { rightClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await rightClickTrayDnd(agent, system, device);
  };

  const checkNotificationSwitch = async (agent, uos, device, system, expectedText, expectedOn) => {
    const { getDconfigValue } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await uos.openApp('控制中心');
    await agent.aiWaitFor("'系统'文字可见", { timeoutMs: 600000 });
    await agent.aiTap('通知', { deepThink: true });
    await agent.aiWaitFor("'勿扰设置'文字可见", { timeoutMs: 600000 });
    await agent.aiAssert(`控制中心通知设置页面中，勿扰模式开关处于${expectedText}状态，页面显示正常`);
    // 控制中心开关绑定 dndMode 配置，用配置值做确定性双保险
    const value = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (value.includes('true') !== expectedOn) {
      throw new Error(`控制中心勿扰模式开关状态与配置不一致，期望: ${expectedOn}，dndMode: ${value}`);
    }
    await device.pressKey('alt', 'F4');
    await new Promise(resolve => setTimeout(resolve, 2000));
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { ensureQuickPanelOpen } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：任务栏托盘区域已存在勿扰模式插件图标；打开任务栏上的快捷面板界面（勿扰模式关闭）
    await system.exec(SET_DND(false));
    await system.exec(SHOW_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
    await ensureQuickPanelOpen(agent, device, system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503821-【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，其他入口状态同步正常', async ({ device, agent, uos, system }) => {
    const { ensureQuickPanelOpen, closeQuickPanel, assertQuickPanelDndTile, getDconfigValue, assertTrayDndIconState, leftClickTrayDnd } =
      await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1：右键点击勿扰模式插件-开启
    console.log('步骤 1: 快捷面板右键菜单开启勿扰模式');
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiRightClick(QUICK_DND, { deepThink: true });
    await agent.aiWaitFor('勿扰模式模块的右键菜单已显示', { timeoutMs: 600000 });
    await agent.aiTap('开启勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 校验1-1：勿扰模式开启生效，快捷面板-勿扰模式插件图标变为开启状态
    await checkDnd(system, true);
    await ensureQuickPanelOpen(agent, device, system);
    // 像素判据先跑，AI 语义断言可能因快捷面板 tile 视觉刷新延迟而误判
    await waitQuickPanelDndTileState(system, true);
    await agent.aiAssert('快捷设置面板中勿扰模式模块（月亮图标）已变为开启状态');

    // 校验1-2：托盘区域勿扰模式图标右键菜单中，第一项更新显示为"关闭"（文本用例写作"关闭勿扰模式"，实测产品文案为"关闭"），左键面板中，开关为开启状态
    await closeQuickPanel(agent, device, system);
    await rightClickTray(agent, device, system);
    await agent.aiAssert('托盘区域勿扰模式图标右键菜单中，第一项显示为"关闭"字样（勿扰模式开启态对应的切换项）');
    // 双保险：右键菜单第一项文案由 dndMode 决定，配置值一致才说明勾选态正确
    const menuValueOn = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (!menuValueOn.includes('true')) {
      throw new Error(`托盘右键菜单应显示"关闭勿扰模式"，但 dndMode 配置值: ${menuValueOn}`);
    }
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 月亮底色双保险：开启态托盘月亮图标本体为黑色实心
    await assertTrayDndIconState(agent, system, true);
    // 左键面板中，开关为开启状态（用扫描托盘图标 + 确定性左键弹出迷你面板，避免 AI 定位偏移）
    await leftClickTrayDnd(agent, system, device);
    await agent.aiAssert('托盘区域勿扰模式图标左键面板中，勿扰模式开关处于开启状态，开关滑块位于右侧并显示主题高亮色');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验1-3：控制中心-通知-系统通知界面中，开关为开启状态
    await checkNotificationSwitch(agent, uos, device, system, '开启', true);

    // 步骤2：右键点击勿扰模式插件-关闭
    console.log('步骤 2: 快捷面板右键菜单关闭勿扰模式');
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiRightClick(QUICK_DND, { deepThink: true });
    await agent.aiWaitFor('勿扰模式模块的右键菜单已显示', { timeoutMs: 600000 });
    await agent.aiTap('关闭勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 校验2-1：勿扰模式关闭生效，快捷面板-勿扰模式插件图标变为关闭状态
    await checkDnd(system, false);
    await ensureQuickPanelOpen(agent, device, system);
    await waitQuickPanelDndTileState(system, false);
    await agent.aiAssert('快捷设置面板中勿扰模式模块（月亮图标）已变为关闭状态');

    // 校验2-2：托盘区域勿扰模式图标右键菜单中，第一项更新显示为"开启"
    await closeQuickPanel(agent, device, system);
    await rightClickTray(agent, device, system);
    await agent.aiAssert('托盘区域勿扰模式图标右键菜单中，第一项显示为"开启"字样（勿扰模式关闭态对应的切换项）');
    const menuValueOff = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (menuValueOff.includes('true')) {
      throw new Error(`托盘右键菜单应显示"开启勿扰模式"，但 dndMode 配置值: ${menuValueOff}`);
    }
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 月亮底色双保险：关闭态托盘月亮图标本体为灰色描边
    await assertTrayDndIconState(agent, system, false);
    // 左键面板中，开关应与当前关闭状态一致（确定性左键弹出迷你面板）
    await leftClickTrayDnd(agent, system, device);
    await agent.aiAssert('托盘区域勿扰模式图标左键面板中，勿扰模式开关处于关闭状态，开关滑块位于左侧并显示默认样式');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验2-3：控制中心-通知-系统通知界面中，开关为关闭状态
    await checkNotificationSwitch(agent, uos, device, system, '关闭', false);

  }, { timeout: 600000, tags: ['1503821', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    const { closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await closeQuickPanel(agent, device, system);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
