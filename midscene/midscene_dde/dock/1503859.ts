/**
 * 用例 PMSID: 1503859
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，其他入口状态同步正常
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503859-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，其他入口状态同步正常', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const TRAY_ICON = '任务栏右侧月亮形状的勿扰模式图标';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const GET_DND = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode';
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";

  const checkDnd = async (system, expected) => {
    const { assertDndMode } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await assertDndMode(system, expected);
  };

  // 右键托盘勿扰模式图标：扫描托盘图标列中心 + 确定性坐标右键 + 菜单文案校验
  // （AI 定位会偏移到托盘左侧空白区，右键弹出的是任务栏自身菜单，故不再用 aiRightClick）
  const rightClickTray = async (agent, device, system) => {
    const { rightClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await rightClickTrayDnd(agent, system, device);
  };

  // 校验托盘勿扰模式图标状态：月亮图标本体像素态（本版本托盘图标无底色胶囊，开启=黑色实心，关闭=灰色描边）
  // 说明：Excel 本项只要求"托盘区域勿扰模式图标变为开启/关闭状态图标"，未要求提示文字，
  //       且部分状态下 paneltooltip 窗口不会展开，故以图标像素态确定性判定
  const assertTrayDndIcon = async (agent, system, expectedOn) => {
    const { assertTrayDndIconState } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await assertTrayDndIconState(agent, system, expectedOn);
  };

  const openNotificationPage = async (agent, uos) => {
    await uos.openApp('控制中心');
    await agent.aiWaitFor("'系统'文字可见", { timeoutMs: 600000 });
    await agent.aiTap('通知', { deepThink: true });
    await agent.aiWaitFor("'勿扰设置'文字可见", { timeoutMs: 600000 });
  };

  const closeCurrentWindow = async (device) => {
    await device.pressKey('alt', 'F4');
    await new Promise(resolve => setTimeout(resolve, 2000));
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    const { ensureQuickPanelOpen } = await import(`${caseDir}midscene_dde/common/common.ts`);
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：任务栏托盘区域已存在勿扰模式插件图标；打开任务栏上的快捷面板界面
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

  test('1503859-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，其他入口状态同步正常', async ({ device, agent, uos, system }) => {
    const { ensureQuickPanelOpen, assertQuickPanelDndTile, closeQuickPanel, leftClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1：右键点击托盘区域勿扰模式插件-开启
    console.log('步骤 1: 右键菜单开启勿扰模式');
    await rightClickTray(agent, device, system);
    await agent.aiTap('开启勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 校验1-1：勿扰模式开启生效，快捷面板-勿扰模式插件图标变为开启状态
    await checkDnd(system, true);
    await ensureQuickPanelOpen(agent, device, system);
    await assertQuickPanelDndTile(system, true);

    // 校验1-2-1：托盘区域勿扰模式图标变为开启状态图标
    await closeQuickPanel(agent, device, system);
    await assertTrayDndIcon(agent, system, true);

    // 校验1-2-2：其右键菜单中，第一项更新显示为"关闭勿扰模式"
    await rightClickTray(agent, device, system);
    await agent.aiAssert('勿扰模式右键菜单正常显示，第一项为关闭勿扰模式相关的菜单项（显示"关闭"或"关闭勿扰模式"字样）');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验1-2-3：左键面板（托盘图标左键弹出的插件面板）中，开关为开启状态
    await leftClickTrayDnd(agent, system, device);
    await agent.aiAssert('托盘区域勿扰模式图标左键面板中，勿扰模式开关处于开启状态（滑块位于右侧、呈高亮活动色）');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验1-3：控制中心-通知-系统通知界面中，开关为开启状态
    await openNotificationPage(agent, uos);
    await agent.aiAssert('控制中心-通知-系统通知界面中，勿扰模式开关为开启状态（开关处于打开位置且呈高亮活动色）');
    await closeCurrentWindow(device);

    // 步骤2：右键点击托盘区域勿扰模式插件-关闭
    console.log('步骤 2: 右键菜单关闭勿扰模式');
    await rightClickTray(agent, device, system);
    await agent.aiTap('关闭勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 校验2-1：勿扰模式关闭生效，快捷面板-勿扰模式插件图标变为关闭状态
    await checkDnd(system, false);
    await ensureQuickPanelOpen(agent, device, system);
    await assertQuickPanelDndTile(system, false);

    // 校验2-2-1：托盘区域勿扰模式图标变为关闭状态图标
    await closeQuickPanel(agent, device, system);
    await assertTrayDndIcon(agent, system, false);

    // 校验2-2-2：其右键菜单中，第一项更新显示为"开启勿扰模式"
    await rightClickTray(agent, device, system);
    await agent.aiAssert('勿扰模式右键菜单正常显示，第一项为开启勿扰模式相关的菜单项（显示"开启"或"开启勿扰模式"字样）');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验2-2-3：左键面板（托盘图标左键弹出的插件面板）中，开关为关闭状态
    await leftClickTrayDnd(agent, system, device);
    await agent.aiAssert('托盘区域勿扰模式图标左键面板中，勿扰模式开关处于关闭状态（滑块位于左侧、未高亮）');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验2-3：控制中心-通知-系统通知界面中，开关为关闭状态
    await openNotificationPage(agent, uos);
    await agent.aiAssert('控制中心-通知-系统通知界面中，勿扰模式开关为关闭状态（开关处于关闭位置且未高亮）');
    await closeCurrentWindow(device);

  }, { timeout: 600000, tags: ['1503859', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    const { closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    console.log('4. afterAll: 清理测试套件');
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await closeQuickPanel(agent, device, system);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
