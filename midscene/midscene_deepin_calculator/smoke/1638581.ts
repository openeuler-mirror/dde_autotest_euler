/**
 * 用例 PMSID: 1638581
 * 用例标题: [049]logyx
 * 生成时间: 2025-12-23 09:57:00
 * 用例编写人: UT000211（陈依）
 */

describe('1638581-[049]logyx', () => {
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

  test('1638581-[049]logyx', async ({ device, agent, uos }) => {
    // 步骤 1: 进入科学型计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    await agent.aiAssert("桌面显示已打开的计算器");
    
    // 切换到科学型模式
    await agent.aiTap("计算器设置菜单按钮");
    await agent.aiTap("设置菜单中的模式选项");
    await agent.aiWaitFor("显示模式选择菜单");
    await agent.aiTap("模式选择菜单中的科学选项");
    await agent.aiAssert("计算器显示界面包含exp");
    
    // 步骤 2: 点击2nd
    await agent.aiTap("计算器上的2nd键");
    await agent.aiAssert("计算器页面包含exp");
    
    // 步骤 3: 点击5
    await agent.aiTap("计算器按键区域的5");
    await agent.aiAssert("计算器输入栏显示5");
    
    // 步骤 4: 点击logyx
    await agent.aiTap("计算器按键区域的logyx");
    await agent.aiAssert("计算器输入栏显示5log");
    
    // 步骤 5: 点击3
    await agent.aiTap("计算器按键区域的3");
    await agent.aiAssert("计算器输入栏显示5log3");
    
    // 步骤 6: 点击等于号
    await agent.aiTap("计算器上的=号");
    await agent.aiAssert("输入栏显示1.4649735207179271671970404076786");

    // 步骤 6: 清理环境
    await agent.aiTap("计算器设置菜单按钮");
    await agent.aiTap("设置菜单中的模式选项");
    await agent.aiWaitFor("显示模式选择菜单");
    await agent.aiTap("模式选择菜单中的标准选项");
    await agent.aiAssert("计算器的显示页面不包含exp");
    
  }, { timeout: 800000, tags: ['1638581', 'level1', 'smoke','chenyi'] });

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