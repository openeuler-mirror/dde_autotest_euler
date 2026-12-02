/**
 * 用例 PMSID: 1503843
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-左键点击插件面板界面检查
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503843-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-左键点击插件面板界面检查', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const TRAY_ICON = '任务栏右侧托盘区域中的勿扰模式（通知）图标';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：勿扰模式在任务栏托盘区域驻留
    await system.exec(SET_DND(false));
    await system.exec(SHOW_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503843-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-左键点击插件面板界面检查', async ({ device, agent, uos, system }) => {
    // 步骤1：左键点击任务栏-托盘区域勿扰模式图标，检查面板展示
    console.log('步骤 1: 左键点击勿扰模式图标打开插件面板');
    // AI 定位左键易偏移到相邻蓝牙/声音图标，故扫描托盘图标列逐个确定性左键
    const { leftClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await leftClickTrayDnd(agent, system, device);
    await agent.aiWaitFor('勿扰模式插件面板已弹出', { timeoutMs: 600000 });

    // 校验1-1：正常显示勿扰模式面板界面
    await agent.aiAssert('勿扰模式插件面板正常显示，面板位于任务栏右上方，没有被遮挡');

    // 校验1-2：自上而下显示：勿扰模式与其开关、勿扰模式设置
    await agent.aiAssert('勿扰模式面板内容自上而下依次显示：顶部的"勿扰模式"名称及其开关，下方的"勿扰模式设置"选项');
    await agent.aiAssert('面板中的"勿扰模式"名称为固定文案，"勿扰模式设置"选项为可点击状态');

  }, { timeout: 600000, tags: ['1503843', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
