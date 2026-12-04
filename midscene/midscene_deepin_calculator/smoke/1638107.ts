/**
 * 用例 PMSID: 1638107
 * 用例标题: [042]tan
 * 生成时间: 2025-12-15 13:22:54
 * 用例编写人: UT000649（黄甜）
 */

describe('1638107-[042]tan', () => {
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

  test('1638107-[042]tan', async ({ device, agent, uos }) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算机界面已显示");

    // 步骤 2: 设置科学型计算器
    await agent.aiTap("右上角主菜单", { deepThink: true });
    await agent.aiWaitFor("主菜单加载完成");
    await agent.aiTap("模式", { deepThink: true });
    await agent.aiWaitFor("二级主菜单加载完成");
    await agent.aiTap("科学", { deepThink: true });

    // 步骤 3:REG计算tan45
    await agent.aiTap("tan");
    await agent.aiTap("4");
    await agent.aiTap("5");
    await agent.aiTap("=", { deepThink: true });
    await agent.aiAssert("计算器结果显示为1");
    await agent.aiTap("C");
    
    // 步骤 4:RAD计算tan45
    await agent.aiTap(">deg", { deepThink: true });
    await agent.aiTap("tan");
    await agent.aiTap("4");
    await agent.aiTap("5");
    await agent.aiTap("=", { deepThink: true });
    await agent.aiAssert("计算器结果显示为1.6197751905438615499827965173949");
    await agent.aiTap("C");

    // 步骤 5:GRAD计算tan45
    await agent.aiTap(">rad", { deepThink: true });
    await agent.aiTap("tan");
    await agent.aiTap("4");
    await agent.aiTap("5");
    await agent.aiTap("=", { deepThink: true });
    await agent.aiAssert("计算器结果显示为0.8540806854634666375228608902935");

  }, { timeout: 1200000, tags: ['1638107', 'level1', 'smoke', 'huangtian'] });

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