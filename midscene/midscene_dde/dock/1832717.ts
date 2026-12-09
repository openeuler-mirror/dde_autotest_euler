/**
 * 用例 PMSID: 1832717
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，使用快捷键super打开启动器后会同步展示任务栏
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1832717-【任务栏】【状态】任务栏智能隐藏时，使用快捷键super打开启动器后会同步展示任务栏', () => {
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

  test('1832717-【任务栏】【状态】任务栏智能隐藏时，使用快捷键super打开启动器后会同步展示任务栏', async ({ device, agent, uos, system }) => {
    const { closeDockTestTerminals, setDockHideModeViaBusctl, openOverlapWindow, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);
    const pcService = device.getPCService();

    // 前置: 设置智能隐藏，打开窗口并拖动与任务栏重叠
    console.log('前置: 设置智能隐藏并打开终端窗口与任务栏重叠');
    await setDockHideModeViaBusctl(system, '智能隐藏');
    await openOverlapWindow(agent, device, system);
    // 智能隐藏+重叠为事件驱动，hover边缘唤出再移开触发隐藏
    await moveMouseToDockEdge(device, 'bottom');
    await pcService.mouse.move([{ x: 960, y: 540 }]);
    await new Promise(r => setTimeout(r, 6000));
    await agent.aiAssert('屏幕上看不到任务栏面板，任务栏已隐藏');

    // 步骤1: 直接键盘上按键"super"，打开启动器，同步展现任务栏
    console.log('步骤1: 按super键打开启动器');
    await device.pressKey('super');
    await new Promise(r => setTimeout(r, 2500));
    await agent.aiAssert('启动器已打开，任务栏同步展现');
    console.log('步骤1验证完成：启动器打开，任务栏同步展现');

    // 步骤2: 无操作，观察任务栏展示，启动器和任务栏可见
    console.log('步骤2: 无操作观察任务栏展示');
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('启动器和任务栏可见');
    console.log('步骤2验证完成：启动器和任务栏可见');
  }, { timeout: 600000, tags: ['1832717', 'level3'] });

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
