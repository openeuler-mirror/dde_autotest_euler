/**
 * 用例 PMSID: 1638115
 * 用例标题: [038]log
 * 生成时间: 2025-12-15 13:22:54
 * 用例编写人: UT000649（黄甜）
 */

describe('1638115-[038]log', () => {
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

  test('1638115-[038]log', async ({ device, agent, uos , system}) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算机界面已显示");

    // 步骤 2: 设置科学型计算器
    await agent.aiTap("右上角主菜单", { deepThink: true });
    await agent.aiWaitFor("主菜单加载完成");
    await agent.aiTap("模式", { deepThink: true });
    await agent.aiWaitFor("二级主菜单加载完成");
    await agent.aiTap("科学", { deepThink: true });

    // 步骤 3:计算log(10)
    await agent.aiTap("log");
    await agent.aiAssert("输入框显示为lg()");
    await agent.aiTap("1");
    await agent.aiTap("0");
    await agent.aiAssert("输入框显示为lg(10)");
    await agent.aiTap("=", { deepThink: true });
    await agent.aiAssert("计算器结果显示为1");

  }, { timeout: 600000, tags: ['1638115', 'level1', 'smoke', 'huangtian'] ,});

  afterEach(async ({ device, system }) => {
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