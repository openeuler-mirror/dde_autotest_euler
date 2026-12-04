/**
 * 用例 PMSID: 1638135
 * 用例标题: [028]DEG/RAD/GRAD切换
 * 生成时间: 2025-12-19 13:37:27
 * 用例编写人：UT002899(胡诗敏)
 */
describe('1638135-[028]DEG/RAD/GRAD切换', () => {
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
  test('1638135-[028]DEG/RAD/GRAD切换', async ({ agent, uos }) => {
    await agent.aiWaitFor("桌面已显示");

   //打开计算器，并切换为科学计算器模式
    await uos.openApp("计算器")
    await agent.aiTap("窗口主菜单")
    await agent.aiTap("模式")
    await agent.aiTap("科学")

    //点击角度/弧度/梯度切换
    await agent.aiTap("F-E下面的按钮")
    await agent.aiAssert("按钮显示为>rad")

    await agent.aiTap("显示>rad的按钮")
    await agent.aiAssert("按钮显示为>grad")

    await agent.aiTap("显示>grad的按钮")
    await agent.aiAssert("按钮显示为>deg")

  }, { timeout: 600000, tags: ['1638135', 'level1', 'smoke', 'hushimin'] });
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