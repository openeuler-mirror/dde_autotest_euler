/**
 * 用例 PMSID: 1638215
 * 用例标题: [011]百分比数字联动
 * 生成时间: 2025-12-22 10:00:00
 * 用例编写人: UT002411(胡戬)
 */

describe('1638215-[011]百分比数字联动', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    const { clearCalculator } = await import(`${caseDir}midscene_deepin_calculator/common/common.ts`);
    await clearCalculator(system);
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1638215-[011]百分比数字联动', async ({ device, agent, uos }) => {
    // 步骤 1: 打开启动器,启动系统应用启动器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    // 步骤2：输入表达式，检查输出结果
    await device.pressKey('Enter');
    await device.typeText('5+5');
    await agent.aiTap("计算器按键区域的等于号=");
    await agent.aiAssert("计算器结果栏显示10");
    // 步骤3：输入百分号%，点击等于号，查看结果
    await agent.aiTap("计算器按键区域的百分号%");
    await agent.aiTap("计算器按键区域的等于号=");
    await agent.aiAssert("计算器结果栏显示0.1");

  }, { timeout: 600000, tags: ['1638215', 'level1', 'smoke', 'hujian'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearCalculator } = await import(`${caseDir}midscene_deepin_calculator/common/common.ts`);
    await clearCalculator(system);
    await uos.showDesktop();
  });
});