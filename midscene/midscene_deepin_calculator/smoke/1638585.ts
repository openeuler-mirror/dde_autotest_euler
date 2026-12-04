/**
 * 用例 PMSID: 1638585
 * 用例标题: [047]3√x
 * 生成时间: 2025-12-24 10:05:30
 * 用例编写人: UT000211（陈依）
 */

describe('1638585-[047]3√x', () => {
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

  test('1638585-[047]3√x', async ({ device, agent, uos }) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    await agent.aiAssert("桌面显示已打开的计算器");
    
    // 步骤 1后续: 点击计算器的设置菜单,选择模式,点击科学
    await agent.aiTap("计算器设置菜单按钮");
    await agent.aiWaitFor("显示设置菜单");
    await agent.aiTap("设置菜单中的模式选项");
    await agent.aiWaitFor("显示模式选择菜单");
    await agent.aiTap("模式选择菜单中的科学选项");
    await agent.aiAssert("计算器显示界面包含exp");
    
    // 步骤 2: 点击2nd
    await agent.aiTap("计算器上的2nd按钮");
    await agent.aiAssert("计算器页面包含3√x");
    
    // 步骤 3: 点击3√x
    await agent.aiTap("计算器按键区域的3√x号");
    await agent.aiAssert("计算器输入栏显示cbrt()");
    
    // 步骤 4: 输入64
    await device.typeText('64');
    await agent.aiAssert("计算器输入栏显示cbrt(64)");
    
    // 步骤 5: 点击等于号
    await agent.aiTap("计算器上的=号");
    await agent.aiAssert("输入栏显示4");
    
  }, { timeout: 300000, tags: ['1638585', 'level1', 'smoke','chenyi'] });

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