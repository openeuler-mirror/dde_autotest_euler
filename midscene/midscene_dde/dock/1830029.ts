/**
 * 用例 PMSID: 1830029
 * 用例标题: 【任务栏】【状态】任务栏一直隐藏时，打开托盘区插件图标的右键菜单后会可见
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1830029-【任务栏】【状态】任务栏一直隐藏时，打开托盘区插件图标的右键菜单后会可见', () => {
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

  test('1830029-【任务栏】【状态】任务栏一直隐藏时，打开托盘区插件图标的右键菜单后会可见', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { setDockHideModeViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 右键菜单设置任务栏为一直隐藏
    console.log('前置: 设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');

    // 步骤1: 鼠标在托盘区任意插件图标（网络）上右键点击，任务栏可见
    console.log('步骤1: 右键点击托盘区网络插件图标');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');
    await agent.aiRightClick('任务栏托盘区域的网络图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 1500));
    await agent.aiAssert('网络插件的右键菜单已打开，任务栏可见');
    console.log('步骤1验证完成：插件右键菜单打开，任务栏可见');

    // 步骤2: 鼠标移出焦点到桌面，任务栏可见
    console.log('步骤2: 焦点移出到桌面');
    await pcService.mouse.move([{ x: 960, y: 400 }]);
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏可见');
    console.log('步骤2验证完成：任务栏可见');
  }, { timeout: 600000, tags: ['1830029', 'level3'] });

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
