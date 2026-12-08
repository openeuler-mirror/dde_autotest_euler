/**
 * 用例 PMSID: 1832713
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，打开任务栏日历面板后会保持展示
 * 生成时间: 2026-11-16
 * 用例编写人: UT001924(李鹤)
 */

describe('1832713-【任务栏】【状态】任务栏智能隐藏时，打开任务栏日历面板后会保持展示', () => {
  const caseDir = process.env.TESTCASE_DIR;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { ensureDesktopShown } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    await ensureDesktopShown(system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('esc');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1832713-【任务栏】【状态】任务栏智能隐藏时，打开任务栏日历面板后会保持展示', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { setDockHideModeViaBusctl, openOverlapWindow, moveMouseToDockEdge, closeDockTestTerminals } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 设置智能隐藏，打开窗口并拖动与任务栏重叠
    console.log('前置: 设置智能隐藏并打开终端窗口与任务栏重叠');
    await setDockHideModeViaBusctl(system, '智能隐藏');
    await openOverlapWindow(agent, device, system);

    // 步骤1: 鼠标hover到任务栏区域，任务栏自动展现
    console.log('步骤1: hover任务栏区域');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');

    // 步骤2: 点击时间插件，打开日历面板，任务栏保持展示
    console.log('步骤2: 点击任务栏时间插件');
    await agent.aiTap('任务栏右侧的时间插件（显示时间文字的区域）', { deepThink: true });
    await new Promise(r => setTimeout(r, 1500));
    await agent.aiAssert('已打开日历插件面板，任务栏保持一直展示，不会消失');
    console.log('步骤2验证完成：日历面板打开，任务栏保持展示');

    // 步骤3: 鼠标焦点移出到桌面，日历面板和任务栏保持展示
    console.log('步骤3: 鼠标焦点移出到桌面');
    await pcService.mouse.move([{ x: 960, y: 400 }]);
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('日历插件面板仍然可见，任务栏仍然可见（均未消失）');
    console.log('步骤3验证完成：焦点移出后日历面板和任务栏保持展示');
  }, { timeout: 600000, tags: ['1832713', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { closeDockTestTerminals, restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
