/**
 * 用例 PMSID: 1638983
 * 用例标题: 表达式区域
 * 生成时间: 2025-12-23 20:19:03
 * 用例编写人: UT006252(杨通)
 */

describe('1638983-表达式区域', () => {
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

  test('1638983-表达式区域', async ({ device, agent, uos }) => {
    await uos.openApp("计算器");
    await agent.aiTap("按键1");
    await agent.aiTap("按键2");
    await agent.aiTap("按键3");
    await agent.aiTap("按键4");
    await agent.aiAssert("显示数值为1,234");
    await device.pressKey('Left');
    await device.pressKey('Left');
    await device.pressKey('Left');
    await agent.aiTap("%按键右边的退格按键",{ deepThink: true });
    await agent.aiAssert("显示数值为234");
  }, { timeout: 1200000, tags: ['1638983', 'level1','smoke'] });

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