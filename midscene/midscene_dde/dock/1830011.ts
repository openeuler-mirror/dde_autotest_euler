/**
 * 用例 PMSID: 1830011
 * 用例标题: 【任务栏】【状态】任务栏一直隐藏时，鼠标在任务栏上左键操作会可见
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1830011-【任务栏】【状态】任务栏一直隐藏时，鼠标在任务栏上左键操作会可见', () => {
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

  test('1830011-【任务栏】【状态】任务栏一直隐藏时，鼠标在任务栏上左键操作会可见', async ({ device, agent, uos, system }) => {
    const { setDockHideModeViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 右键菜单设置任务栏为一直隐藏
    console.log('前置: 设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');

    // 步骤1: 鼠标hover到任务栏区域，任务栏自动展现
    console.log('步骤1: hover任务栏区域');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');

    // 步骤2: 鼠标在任务栏空白处点击左键，任务栏可见
    console.log('步骤2: 任务栏空白处左键点击');
    await agent.aiTap('任务栏空白区域');
    await new Promise(r => setTimeout(r, 1500));
    await agent.aiAssert('任务栏可见');
    console.log('步骤2验证完成：空白左键点击后任务栏可见');

    // 步骤3: 鼠标在任务应用区点击任意图标，正常响应图标功能，任务栏可见
    console.log('步骤3: 点击应用区图标');
    await agent.aiTap('任务栏应用区的文件管理器图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('文件管理器正常打开响应图标功能，任务栏可见');
    console.log('步骤3验证完成：应用图标功能正常响应，任务栏可见');

    // 步骤4: 鼠标在任务托盘区点击任意图标，正常响应图标功能，任务栏可见
    console.log('步骤4: 点击托盘区图标');
    const exists = await agent.aiBoolean('任务栏托盘区域存在图标');
    if (exists) {
      await agent.aiTap('任务栏托盘区域的图标', { deepThink: true });
      await new Promise(r => setTimeout(r, 2000));
      await agent.aiAssert('任务栏可见');
      console.log('步骤4验证完成：点击托盘图标后任务栏可见');
    } else {
      console.log('任务栏托盘区无图标，跳过');
    }
  }, { timeout: 600000, tags: ['1830011', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await new Promise(r => setTimeout(r, 1000));
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
