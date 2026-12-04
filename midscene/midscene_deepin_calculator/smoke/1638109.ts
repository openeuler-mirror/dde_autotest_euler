/**
 * 用例 PMSID: 1638109
 * 用例标题: [041]cos
 * 生成时间: 2025-12-15 13:22:54
 * 用例编写人: UT000649(黄甜)
 */

describe('1638109-[041]cos', () => {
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

  test('1638109-[041]cos', async ({ device, agent, uos , system ,self}) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算机界面已显示");

    // 步骤 2: 设置科学型计算器
    await agent.aiTap("右上角主菜单",{timeoutMS:200});
    await agent.aiTap("模式",{timeoutMS:200});
    await agent.aiTap("科学");

    // 步骤 3:REG计算cos90
    await agent.aiTap("cos");
    await agent.aiTap("9");
    await agent.aiTap("0");
    await agent.aiTap("=");
    await agent.aiAssert("计算器结果显示为0");
    await agent.aiTap("C");
    
    // 步骤 4:RAD计算cos90
    await agent.aiTap(">deg");
    await agent.aiTap("cos");
    await agent.aiTap("9");
    await agent.aiTap("0");
    await agent.aiTap("=");
    await agent.aiAssert("计算器结果显示为-0.4480736161291701523654773143996");
    await agent.aiTap("C");

    // 步骤 5:GRAD计算cos90
    await agent.aiTap(">rad");
    await agent.aiTap("cos");
    await agent.aiTap("9");
    await agent.aiTap("0");
    await agent.aiTap("=");
    const res = await agent.aiString("计算器结果显示值(请仔细读取结果数字)", { deepThink: true })
    assertEqual(res, `0.1564344650402308690101053194672`);

  }, { timeout: 1200000, tags: ['1638109', 'level1', 'smoke', 'huangtian'] ,});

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