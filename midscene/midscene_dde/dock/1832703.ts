/**
 * 用例 PMSID: 1832703
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，hover到任务栏区域边界才会自动展示
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1832703-【任务栏】【状态】任务栏智能隐藏时，hover到任务栏区域边界才会自动展示', () => {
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

  test('1832703-【任务栏】【状态】任务栏智能隐藏时，hover到任务栏区域边界才会自动展示', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { closeDockTestTerminals, setDockHideModeViaBusctl, setDockPositionViaBusctl, openOverlapWindow, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 设置智能隐藏，位置设为上，打开窗口并拖动与任务栏重叠
    console.log('前置: 设置智能隐藏，位置为上，窗口与任务栏重叠');
    await setDockHideModeViaBusctl(system, '智能隐藏');
    await setDockPositionViaBusctl(system, '上');
    await openOverlapWindow(agent, device, system, 'top');
    // 智能隐藏+重叠为事件驱动，hover边缘唤出再移开触发隐藏
    await moveMouseToDockEdge(device, 'top');
    await pcService.mouse.move([{ x: 960, y: 540 }]);
    await new Promise(r => setTimeout(r, 3000));

    // 步骤1: 任务栏位置设置为上，鼠标hover到屏幕顶部但未到边界，任务栏保持隐藏
    console.log('步骤1: hover屏幕顶部但未到边界');
    await pcService.mouse.move([{ x: 960, y: 60 }]);
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('屏幕上看不到任务栏面板，任务栏已隐藏');
    console.log('步骤1验证完成：未到边界任务栏保持隐藏');

    // 步骤2: 鼠标hover到屏幕顶部边界，任务栏自动展现
    console.log('步骤2: hover屏幕顶部边界');
    await moveMouseToDockEdge(device, 'top');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见可操作');
    console.log('步骤2验证完成：到边界任务栏自动展现');

    // 步骤3: 任务栏位置设置为下，窗口与任务栏重叠，hover到屏幕底部边界，任务栏自动展现
    console.log('步骤3: 位置为下，hover屏幕底部边界');
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
    await moveMouseToDockEdge(device, 'bottom');
    await setDockPositionViaBusctl(system, '下');
    await openOverlapWindow(agent, device, system, 'bottom');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见可操作');
    console.log('步骤3验证完成：位置为下时到边界自动展现');

    // 步骤4: 任务栏位置设置为左，hover到屏幕左侧边界，任务栏自动展现
    console.log('步骤4: 位置为左，hover屏幕左侧边界');
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
    await moveMouseToDockEdge(device, 'left');
    await setDockPositionViaBusctl(system, '左');
    await openOverlapWindow(agent, device, system, 'left');
    await moveMouseToDockEdge(device, 'left');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见可操作');
    console.log('步骤4验证完成：位置为左时到边界自动展现');

    // 步骤5: 任务栏位置设置为右，hover到屏幕右侧边界，任务栏自动展现
    console.log('步骤5: 位置为右，hover屏幕右侧边界');
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
    await moveMouseToDockEdge(device, 'right');
    await setDockPositionViaBusctl(system, '右');
    await openOverlapWindow(agent, device, system, 'right');
    await moveMouseToDockEdge(device, 'right');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见可操作');
    console.log('步骤5验证完成：位置为右时到边界自动展现');
  }, { timeout: 600000, tags: ['1832703', 'level3'] });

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
