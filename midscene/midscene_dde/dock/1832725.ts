/**
 * 用例 PMSID: 1832725
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，鼠标在多开应用的预览窗口区域移动会可见
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1832725-【任务栏】【状态】任务栏智能隐藏时，鼠标在多开应用的预览窗口区域移动会可见', () => {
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

  test('1832725-【任务栏】【状态】任务栏智能隐藏时，鼠标在多开应用的预览窗口区域移动会可见', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { closeDockTestTerminals, setDockHideModeViaBusctl, openOverlapWindow, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 右键菜单设置任务栏为智能隐藏，打开同应用两个窗口并拖动与任务栏重叠
    console.log('前置: 设置智能隐藏并打开两个终端窗口与任务栏重叠');
    await setDockHideModeViaBusctl(system, '智能隐藏');
    await openOverlapWindow(agent, device, system);
    await openOverlapWindow(agent, device, system);
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');

    // 步骤1: 鼠标移入到任务栏的多开应用图标（终端），展示所有预览窗口（预览偶发不出现，重试悬浮）
    console.log('步骤1: 移入终端的多开应用图标');
    let previews = false;
    for (let attempt = 1; attempt <= 2 && !previews; attempt++) {
      await agent.aiHover('任务栏上终端应用的图标', { deepThink: true });
      await new Promise(r => setTimeout(r, 2500));
      try {
        await agent.aiWaitFor('终端应用的多个预览窗口已展示', { timeoutMs: 15000 });
        previews = true;
      } catch (e) {
        console.log(`第${attempt}次悬浮未展示预览窗口，重新悬浮`);
      }
    }
    await agent.aiAssert('终端应用的多个预览窗口已展示，溢出区域和任务栏可见');
    console.log('步骤1验证完成：预览窗口和任务栏可见');

    // 步骤2: 继续移入到任一预览窗口中
    console.log('步骤2: 移入预览窗口');
    await agent.aiHover('终端应用的预览窗口区域');
    await new Promise(r => setTimeout(r, 1500));
    await agent.aiAssert('所有预览窗口、溢出区域和任务栏可见');

    // 步骤3: 鼠标在多个预览窗口区域来回慢速移动
    console.log('步骤3: 预览窗口区域来回慢速移动');
    const p = await pcService.mouse.getPosition();
    for (let i = 0; i < 4; i++) {
      await pcService.mouse.move([{ x: p.x - 60, y: p.y }]);
      await new Promise(r => setTimeout(r, 400));
      await pcService.mouse.move([{ x: p.x + 60, y: p.y }]);
      await new Promise(r => setTimeout(r, 400));
    }
    await agent.aiAssert('所有预览窗口、溢出区域和任务栏可见');
    console.log('步骤3验证完成：慢速移动可见');

    // 步骤4: 鼠标在多个预览窗口区域来回快速移动
    console.log('步骤4: 预览窗口区域来回快速移动');
    for (let i = 0; i < 8; i++) {
      await pcService.mouse.move([{ x: p.x - 60, y: p.y }]);
      await new Promise(r => setTimeout(r, 60));
      await pcService.mouse.move([{ x: p.x + 60, y: p.y }]);
      await new Promise(r => setTimeout(r, 60));
    }
    await agent.aiAssert('所有预览窗口、溢出区域和任务栏可见');
    console.log('步骤4验证完成：快速移动可见');
  }, { timeout: 600000, tags: ['1832725', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { closeDockTestTerminals, restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
