/**
 * 用例 PMSID: 1638979
 * 用例标题:数字符号
 * 生成时间: 2025-12-23 19:49:41
 * 用例编写人: UT006252(杨通)
 */

describe('1638979-数字符号', () => {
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

  test('1638979-数字符号', async ({ device, agent, uos }) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiTap("按键1");
    await agent.aiTap("按键2");
    await agent.aiTap("按键3");
    await agent.aiTap("按键4");
    await agent.aiTap("按键5");
    await agent.aiTap("按键6");
    await agent.aiTap("按键7");
    await agent.aiTap("按键8");
    await agent.aiTap("按键9");
    await agent.aiTap("按键0");
    await agent.aiTap("0按键右边的小数点按键",{ deepThink: true });
    await agent.aiAssert("页面中上方显示‘1，234，567，890.’文本");
  
  }, { timeout: 1200000, tags: ['1638979', 'level1','smoke'] });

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