/**
 * 用例 PMSID: 1638985
 * 用例标题: 菜单
 * 生成时间: 2025-12-25 13:10:16
 * 用例编写人: UT006252(杨通)
 */

describe('1638985-菜单', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    const { clearCalculator } = await import(`${caseDir}midscene_deepin_calculator/common/common.ts`);
    await clearCalculator(system);
  });

  beforeEach(async ({ device, agent, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.openApp("计算器");
  });

  test('1638985-菜单', async ({ device, agent, uos }) => {
    await agent.aiTap("按键4");
    await agent.aiTap("按键+");
    await agent.aiTap("按键5");
    await agent.aiTap("等于号按键");
    await agent.aiAssert("计算结果显示9");
    await agent.aiTap("窗口右上角关闭按钮:X");
    await uos.openApp("计算器");
    await agent.aiAssert("计算结果显示为空");
  }, { timeout: 1200000, tags: ['1638985', 'level1','smoke'] });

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