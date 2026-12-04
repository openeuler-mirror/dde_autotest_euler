/**
 * 用例 PMSID: 1638137
 * 用例标题: [027]2nd测试
 * 生成时间: 2025-12-22 13:37:27
 * 用例编写人：UT002899(胡诗敏)
 */
describe('1638137-[027]2nd测试', () => {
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
  test('1638137-[027]2nd测试', async ({ agent, uos }) => {
    await agent.aiWaitFor("桌面已显示");

   //打开计算器，并切换为科学计算器模式
    await uos.openApp("计算器")
    await agent.aiTap("窗口主菜单")
    await agent.aiTap("模式")
    await agent.aiTap("科学")

    //点击2nd
    await agent.aiTap("2nd")
    await agent.aiAssert("界面最左侧按钮显示为sin-1,cos-1,tan-1,cot-1")
    //再次点击2nd
    await agent.aiTap("2nd")
    await agent.aiAssert("界面最左侧按钮显示为sin,cos,tan,cot")

  }, { timeout: 600000, tags: ['1638137', 'level1', 'smoke', 'hushimin'] });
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