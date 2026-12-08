/**
 * 用例 PMSID: 1830021
 * 用例标题: 【任务栏】【状态】任务栏一直隐藏时，使用快捷键super打开启动器后会同步展示任务栏
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1830021-【任务栏】【状态】任务栏一直隐藏时，使用快捷键super打开启动器后会同步展示任务栏', () => {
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

  test('1830021-【任务栏】【状态】任务栏一直隐藏时，使用快捷键super打开启动器后会同步展示任务栏', async ({ device, agent, uos, system }) => {
    const { setDockHideModeViaBusctl } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 右键菜单设置任务栏为一直隐藏
    console.log('前置: 设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');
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
  }, { timeout: 600000, tags: ['1830021', 'level3'] });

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
