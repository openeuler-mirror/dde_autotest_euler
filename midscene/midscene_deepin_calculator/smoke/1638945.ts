/**
 * 用例 PMSID: 1638945
 * 用例标题: [056]重启程序员型
 * 生成时间: 2025-12-23 19:34:14
 * 用例编写人: UT006252(杨通)
 */

describe('1638945-[056]重启程序员型', () => {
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

    // 步骤 2: 设置程序员型计算器
    await agent.aiTap("右上角主菜单", { deepThink: true });
    await agent.aiWaitFor("主菜单加载完成");
    await agent.aiTap("模式", { deepThink: true });
    await agent.aiWaitFor("二级主菜单加载完成");
    await agent.aiTap("程序员", { deepThink: true });
  });

  test('1638945-[056]重启程序员型', async ({ device, agent, uos }) => {
    await agent.aiTap("窗口右上角关闭按钮:X");
    await uos.openApp("计算器");
    await agent.aiAssert("页面中左侧显示'HEX'/'DEC'/'OCT'/'BIN'文本");

  }, { timeout: 1200000, tags: ['1638945', 'level1','smoke'] });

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