/**
 * 用例 PMSID: 1638597
 * 用例标题: tan-1计算
 * 生成时间: 2025-12-25 09:45:15
 * 用例编写人: UT006252(杨通)
 */

describe('1638597-tan-1计算', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    const { clearCalculator } = await import(`${caseDir}midscene_deepin_calculator/common/common.ts`);
    await clearCalculator(system);
  });

  beforeEach(async ({ device, agent, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");

    //步骤 2: 设置科学型计算器
    await agent.aiTap("右上角主菜单", { deepThink: true });
    await agent.aiWaitFor("主菜单加载完成");
    await agent.aiTap("模式");
    await agent.aiWaitFor("二级主菜单加载完成");
    await agent.aiTap("科学");
  });

  test('1638597-tan-1计算', async ({ device, agent, uos }) => {
    await agent.aiTap("计算器上的2nd按钮", { deepThink: true });
    //DEG模式
    await agent.aiTap("计算器上的tan-1按钮", { deepThink: true });
    await agent.aiTap("按键4");
    await agent.aiTap("按键5");
    await agent.aiTap("等于号按键");
    await agent.aiAssert("计算结果为88.726969979943288939493483250667");
    await agent.aiTap("计算器上的c按钮");
    //RAD模式
    await agent.aiTap("sin-1按钮上方的上的角度制切换按钮", { deepThink: true });
    await agent.aiTap("计算器上的tan-1按钮", { deepThink: true });
    await agent.aiTap("按键4");
    await agent.aiTap("按键5");
    await agent.aiTap("等于号按键");
    await agent.aiAssert("计算结果为1.5485777614681775602912076752296");
    await agent.aiTap("计算器上的c按钮");
    //GRAD模式
    await agent.aiTap("sin-1按钮上方的上的角度制切换按钮", { deepThink: true });
    await agent.aiTap("计算器上的tan-1按钮", { deepThink: true });
    await agent.aiTap("按键4");
    await agent.aiTap("按键5");
    await agent.aiTap("等于号按键");
    await agent.aiAssert("计算结果为98.585522199936987710548314722963");
  }, { timeout: 1200000, tags: ['1638597', 'level1','smoke'] });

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