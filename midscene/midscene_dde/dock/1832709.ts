/**
 * 用例 PMSID: 1832709
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，打开任务栏托盘窗口面板后会可见
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1832709-【任务栏】【状态】任务栏智能隐藏时，打开任务栏托盘窗口面板后会可见', () => {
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

  test('1832709-【任务栏】【状态】任务栏智能隐藏时，打开任务栏托盘窗口面板后会可见', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { closeDockTestTerminals, setDockHideModeViaBusctl, openOverlapWindow, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 设置智能隐藏，打开展示到托盘窗口的应用（文件管理器，可靠可用），并打开窗口拖动与任务栏重叠
    console.log('前置: 设置智能隐藏，打开托盘应用并拖动窗口与任务栏重叠');
    await setDockHideModeViaBusctl(system, '智能隐藏');
    try {
      await uos.openApp('文件管理器');
      await new Promise(r => setTimeout(r, 3000));
    } catch (e) {
      console.log('文件管理器打开失败，忽略');
    }
    await openOverlapWindow(agent, device, system);

    // 步骤1: 鼠标hover到任务栏区域，任务栏自动展现
    console.log('步骤1: hover任务栏区域');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');

    // 步骤2: 鼠标在任务栏上点击托盘窗口图标，打开托盘窗口面板，任务栏可见
    console.log('步骤2: 点击托盘窗口图标');
    await agent.aiTap('任务栏托盘区域的托盘窗口图标（展开托盘图标集合的入口）', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('托盘窗口面板已打开，任务栏可见');
    console.log('步骤2验证完成：托盘窗口面板打开，任务栏可见');

    // 步骤3: 鼠标焦点移出到桌面，托盘窗口面板和任务栏可见
    console.log('步骤3: 焦点移出到桌面');
    await pcService.mouse.move([{ x: 960, y: 400 }]);
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('托盘窗口面板和任务栏可见');
    console.log('步骤3验证完成：面板和任务栏可见');
  }, { timeout: 600000, tags: ['1832709', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    const { closeDockTestTerminals, restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
