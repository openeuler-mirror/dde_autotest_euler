/**
 * 用例 PMSID: 1638191
 * 用例标题: [015]内存调用
 * 生成时间: 2025-12-22 10:00:00
 * 用例编写人: UT002411(胡戬)
 */

describe('1638191-[015]内存调用', () => {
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

  test('1638191-[015]内存调用', async ({ device, agent, uos }) => {
    // 步骤 1: 打开启动器 // 启动系统应用启动器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    // 步骤2：输入表达式，检查内存记录
    await device.pressKey('Enter');
    await device.typeText('12+13');
    await agent.aiTap("计算器按键区域的MS键");
    await agent.aiAssert("历史记录栏显示“12+13=25”；输入栏显示25;");
    // 步骤3：清空输入框,输入其他数据并点MS保存，最后清空输入框
    await agent.aiTap("计算器按键区域的C键");
    // await agent.aiWaitFor("计算器输入框显示为空");
    await device.typeText('80');
    await agent.aiTap("计算器按键区域的MS键");
    await agent.aiTap("计算器按键区域的C键");
    // await agent.aiWaitFor("计算器输入框显示为空");
    // 步骤4：点击界面“MR”，输入框显示最新内存数值
    await agent.aiTap("计算器按键区域的MR键");
    await agent.aiAssert("输入栏中显示数值为80");
    // 步骤5：打开内存记录栏，点击数字25，输入框显示选择的数值
    await agent.aiTap("计算器按键区域的M^键");
    await agent.aiTap("M^键下方内存记录列表中的数字25", { deepThink: true });
    await agent.aiAssert("输入栏中显示数值为25");

  }, { timeout: 600000, tags: ['1638191', 'level1', 'smoke', 'hujian'] });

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