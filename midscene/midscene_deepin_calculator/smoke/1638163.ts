/**
 * 用例 PMSID: 1638163
 * 用例标题: [022]科学型界面表达式错误测试
 * 生成时间: 2025-12-22 10:00:00
 * 用例编写人: UT002411(胡戬)
 */

describe('1638163-[022]科学型界面表达式错误测试', () => {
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

  test('1638163-[022]科学型界面表达式错误测试', async ({ device, agent, uos }) => {
    // 步骤1: 打开启动器 // 启动系统应用启动器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    // 步骤2：切换为科学计算器
    await agent.aiTap("计算器右上角的菜单键");
    await agent.aiTap("菜单键列表中的模式");
    await agent.aiTap("模式子菜单栏的科学");
    await agent.aiAssert("主界面显示为科学型计算器，包含sin、cos、tan、cot等按键");
    // 步骤3：输入错误表达式，点击等于，查看显示
    await device.pressKey('Enter');
    await device.typeText('80+');
    await agent.aiTap("计算器按键区域的等于号=");
    await agent.aiAssert("输入框上方显示表达式错误，输入栏显示该表达式")

  }, { timeout: 600000, tags: ['1638163', 'level1', 'smoke', 'hujian'] });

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