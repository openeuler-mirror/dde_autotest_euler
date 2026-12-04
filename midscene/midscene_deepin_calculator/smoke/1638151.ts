/**
 * 用例 PMSID: 1638151
 * 用例标题: [025]科学型界面界面点击删除符号
 * 生成时间: 2025-12-22 13:37:27
 * 用例编写人：UT002899(胡诗敏)
 */
describe('1638151-[025]科学型界面界面点击删除符号', () => {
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
  test('1638151-[025]科学型界面界面点击删除符号', async ({ agent, uos, device }) => {
    await agent.aiWaitFor("桌面已显示");

   //打开计算器，并切换为科学计算器模式
    await uos.openApp("计算器")
    await agent.aiTap("窗口主菜单")
    await agent.aiTap("模式")
    await agent.aiTap("科学")

    //输入栏输入任意数字，作为前置条件
    await device.typeText("3625")
    //点击删除符号
    await agent.aiTap("字母C上面的删除按钮")
    await agent.aiAssert("输入栏显示为362")
    //点击键盘删除backspace
    await device.pressKey("Backspace")
    await agent.aiAssert("输入栏显示为36")

  }, { timeout: 600000, tags: ['1638151', 'level1', 'smoke', 'hushimin'] });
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