/**
 * 用例 PMSID: 1638169
 * 用例标题: [021]科学型界面退出
 * 生成时间: 2025-12-22 13:37:27
 * 用例编写人：UT002899(胡诗敏)
 */
describe('1638169-[021]科学型界面退出', () => {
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
  test('1638169-[021]科学型界面退出', async ({ agent, uos, device }) => {
    await agent.aiWaitFor("桌面已显示");
    //打开计算器，并切换为科学计算器模式
    await uos.openApp("计算器")
    await agent.aiTap("窗口主菜单")
    await agent.aiTap("模式")
    await agent.aiTap("科学")

    //点击窗口关闭按钮
    await agent.aiTap("右上角关闭按钮:X")
    await agent.aiAssert("计算器窗口关闭")

    //按快捷键Alt+F4，关闭窗口
    await uos.openApp("计算器")
    await device.pressKey('ALt','F4')
    await agent.aiAssert("计算器窗口关闭")

    //点击主菜单-退出按钮，关闭窗口
    await uos.openApp("计算器")
    await agent.aiTap("窗口主菜单")
    await agent.aiTap("退出")
    await agent.aiAssert("计算器窗口关闭")

  }, { timeout: 600000, tags: ['1638169', 'level1', 'smoke', 'hushimin'] });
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