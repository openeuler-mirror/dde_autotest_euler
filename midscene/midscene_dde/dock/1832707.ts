/**
 * 用例 PMSID: 1832707
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，hover到任务栏上移动会可见
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1832707-【任务栏】【状态】任务栏智能隐藏时，hover到任务栏上移动会可见', () => {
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

  test('1832707-【任务栏】【状态】任务栏智能隐藏时，hover到任务栏上移动会可见', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { closeDockTestTerminals, setDockHideModeViaBusctl, openOverlapWindow, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 设置智能隐藏，打开窗口并拖动与任务栏重叠
    console.log('前置: 设置智能隐藏并打开终端窗口与任务栏重叠');
    await setDockHideModeViaBusctl(system, '智能隐藏');
    await openOverlapWindow(agent, device, system);

    // 步骤1: 鼠标hover到任务栏区域边界，任务栏自动展现
    console.log('步骤1: hover任务栏区域边界');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');
    console.log('步骤1验证完成：任务栏自动展现');

    // 步骤2: 鼠标在任务栏上无操作，也不移动，任务栏可见
    console.log('步骤2: 任务栏上无操作');
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('任务栏可见');
    console.log('步骤2验证完成：无操作时任务栏可见');

    // 步骤3: 鼠标在任务栏上移动，或多次移动，任务栏可见
    console.log('步骤3: 任务栏上多次移动鼠标');
    for (let i = 0; i < 5; i++) {
      await pcService.mouse.move([{ x: 700 + i * 100, y: 1060 }]);
      await new Promise(r => setTimeout(r, 300));
    }
    await agent.aiAssert('任务栏可见');
    console.log('步骤3验证完成：移动后任务栏可见');
  }, { timeout: 600000, tags: ['1832707', 'level3'] });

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
