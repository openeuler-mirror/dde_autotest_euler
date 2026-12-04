/**
 * 用例 PMSID: 1638189
 * 用例标题: [016]空白输入栏内存清除
 * 生成时间: 2025-12-19 10:00:00
 * 用例编写人: UT002411(胡戬)
 */

describe('1638189-[016]空白输入栏内存清除', () => {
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

  test('1638189-[016]空白输入栏内存清除', async ({ device, agent, uos }) => {
    // 步骤 1: 打开启动器 // 启动系统应用启动器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    // 步骤2：输入表达式，检查内存记录
    await device.pressKey('Enter');
    await device.typeText('12+13');
    await agent.aiTap("计算器按键区域的MS键");
    await agent.aiAssert("历史记录栏显示“12+13=25”；输入栏显示25;");
    // 步骤3：清空输入框
    await agent.aiTap("计算器按键区域的C键");
    // await agent.aiWaitFor("计算器输入框显示为空");
    // 步骤4：清空内存数据，检查按钮变化
    await agent.aiTap("计算器按键区域的MC键");
    await agent.aiAssert("内存中数据被清空，MC,MR,M+,M-,MS,M^按钮显示浅色");
    
  }, { timeout: 600000, tags: ['1638189', 'level1', 'smoke', 'hujian'] });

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