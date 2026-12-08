/**
 * 用例 PMSID: 1830019
 * 用例标题: 【任务栏】【状态】任务栏一直隐藏时，打开任务栏快捷设置面板后会可见
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1830019-【任务栏】【状态】任务栏一直隐藏时，打开任务栏快捷设置面板后会可见', () => {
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

  test('1830019-【任务栏】【状态】任务栏一直隐藏时，打开任务栏快捷设置面板后会可见', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { setDockHideModeViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 右键菜单设置任务栏为一直隐藏
    console.log('前置: 设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');

    // 步骤1: 鼠标hover到任务栏区域，任务栏自动展现
    console.log('步骤1: hover任务栏区域');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');

    // 步骤2: 鼠标在任务栏上点击快捷设置图标，打开快捷设置面板，任务栏可见
    console.log('步骤2: 点击快捷设置图标');
    await agent.aiTap('任务栏右下角声音图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiWaitFor('快捷设置面板已显示', { timeoutMs: 20000 });
      await agent.aiAssert('快捷设置面板已打开，任务栏可见');
    console.log('步骤2验证完成：快捷设置面板打开，任务栏可见');

    // 步骤3: 鼠标焦点移出到桌面，任务栏可见
    console.log('步骤3: 焦点移出到桌面');
    await pcService.mouse.move([{ x: 960, y: 400 }]);
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏可见');
    console.log('步骤3验证完成：任务栏可见');
  }, { timeout: 600000, tags: ['1830019', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
