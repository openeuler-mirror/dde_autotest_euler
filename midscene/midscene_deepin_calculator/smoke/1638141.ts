/**
 * 用例 PMSID: 1638141
 * 用例标题: [科学型界面括号的输入]
 * 生成时间: 2025-12-15 13:22:54
 * 用例编写人: UT000649（黄甜）
 */

describe('1638141-[科学型界面括号的输入]', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    // 清理计算器的缓存数据，保证测试环境干净
    const { clearCalculator } = await import(`${caseDir}midscene_deepin_calculator/common/common.ts`);
    await clearCalculator(system);
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1638141-[科学型界面括号的输入]', async ({ device, agent, uos , system}) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算机界面已显示");

    // 步骤 2: 设置科学型计算器
    await agent.aiTap("右上角主菜单", { deepThink: true });
    await agent.aiWaitFor("主菜单加载完成");
    await agent.aiTap("模式", { deepThink: true });
    await agent.aiWaitFor("二级主菜单加载完成");
    await agent.aiTap("科学", { deepThink: true });

    // 步骤 3: 括号输入
    await agent.aiTap("(");
    await agent.aiTap("1");
    await agent.aiTap("2");
    await agent.aiTap("+");
    await agent.aiTap("3");
    await agent.aiTap("右下角的=");
    await agent.aiAssert("历史记录栏显示为(12+3=表达式错误");

  }, { timeout: 600000, tags: ['1638141', 'level2', 'smoke', 'huangtian'] ,});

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