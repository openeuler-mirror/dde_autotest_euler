/**
 * 用例 PMSID: 1638583
 * 用例标题: [048]y√x
 * 生成时间: 2025-12-24 09:55:00
 * 用例编写人: UT000211（陈依）
 */

describe('1638583-[048]y√x', () => {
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

  test('1638583-[048]y√x', async ({ device, agent, uos }) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    await agent.aiAssert("桌面显示已打开的计算器");
    
    // 步骤 1后续: 点击计算器的设置菜单,选择模式,点击科学
    await agent.aiTap("计算器设置菜单按钮");
    await agent.aiTap("设置菜单中的模式选项");
    await agent.aiWaitFor("显示模式选择菜单");
    await agent.aiTap("模式选择菜单中的科学选项");
    await agent.aiAssert("计算器显示界面包含exp");
    
    // 步骤 2: 点击2nd
    await agent.aiTap("计算器上的2nd按钮");
    await agent.aiAssert("计算器页面包含y√x");
    
    // 步骤 3: 输入10000
    await device.pressKey('Enter');
    await device.typeText('10000');
    await agent.aiAssert("计算器输入栏显示10,000");
    
    // 步骤 4: 点击y√x
    await agent.aiTap("计算器按键区域的y√x号");
    await agent.aiAssert("计算器输入栏显示10,000yroot");
    
    // 步骤 5: 输入4
    await device.typeText('4');
    await agent.aiAssert("计算器输入栏显示10,000yroot4");
    
    // 步骤 6: 点击等于号
    await agent.aiTap("计算器上的=号");
    await agent.aiAssert("输入栏显示10");

    // 步骤 7: 清理环境
    await agent.aiTap("计算器设置菜单按钮");
    await agent.aiTap("设置菜单中的模式选项");
    await agent.aiWaitFor("显示模式选择菜单");
    await agent.aiTap("模式选择菜单中的标准选项");
    await agent.aiAssert("计算器的显示页面不包含exp");
    
  }, { timeout: 500000, tags: ['1638583', 'level1', 'smoke','chenyi'] });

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