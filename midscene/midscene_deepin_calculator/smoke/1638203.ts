/**
 * 用例 PMSID: 1638203
 * 用例标题: [014]空白内存记录栏内存添加
 * 生成时间: 2025-12-22 10:00:00
 * 用例编写人: UT002411(胡戬)
 */

describe('1638203-[014]空白内存记录栏内存添加', () => {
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

  test('1638203-[014]空白内存记录栏内存添加', async ({ device, agent, uos }) => {
    // 步骤 1: 打开启动器 // 启动系统应用启动器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    // 步骤2：在输入栏输入数字80
    await device.pressKey('Enter');
    await device.typeText('80');
    await agent.aiTap("计算器按键区域的M+键");
    await agent.aiTap("计算器按键区域的C键");
    await agent.aiWaitFor("计算器输入框显示为空");
    // 步骤4：查看内存记录，出现刚才添加的数字
    await agent.aiTap("计算器按键区域的M^键", { deepThink: true });
    await agent.aiAssert("M^键下方内存记录列表中显示数字80");

  }, { timeout: 600000, tags: ['1638203', 'level1', 'smoke', 'hujian'] });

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