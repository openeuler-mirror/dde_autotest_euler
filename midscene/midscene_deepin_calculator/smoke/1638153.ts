/**
 * 用例 PMSID: 1638153
 * 用例标题: [024]科学型界面界面点击清除符号
 * 生成时间: 2025-12-22 13:37:27
 * 用例编写人：UT002899(胡诗敏)
 */
describe('1638153-[024]科学型界面界面点击清除符号', () => {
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
  test('1638153-[024]科学型界面界面点击清除符号', async ({ agent, uos, device }) => {
    await agent.aiWaitFor("桌面已显示");

   //打开计算器，并切换为科学计算器模式
    await uos.openApp("计算器")
    await agent.aiTap("窗口主菜单")
    await agent.aiTap("模式")
    await agent.aiTap("科学")

    //输入任意表达式，作为前置条件
    await agent.aiTap("数字9")
    await agent.aiTap("x!")
    await agent.aiTap("右下角的=")
    await agent.aiAssert("计算结果显示为362880")

    //点击C清除输入栏，点击AC清除表达式
    await agent.aiTap("字母C")
    await agent.aiAssert("输入栏只显示显示9!=362880")
    await agent.aiTap("字母AC")
    await agent.aiAssert("表达式被清空，不显示9!=362880")

  }, { timeout: 600000, tags: ['1638153', 'level1', 'smoke', 'hushimin'] });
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