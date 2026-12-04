/**
 * 用例 PMSID: 1639499
 * 用例标题: [061]切换万分位，未进行计算器且输入表达式区域整数位&gt;=5位
 * 生成时间: 2025-12-22 10:00:00
 * 用例编写人: UT002411(胡戬)
 */

describe('1639499-[061]切换万分位，未进行计算器且输入表达式区域整数位&gt;=5位', () => {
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

  test('1639499-[061]切换万分位，未进行计算器且输入表达式区域整数位&gt;=5位', async ({ device, agent, uos }) => {
    // 步骤 1: 打开启动器,启动系统应用启动器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    // 步骤2：输入表达式，检查输出结果
    await device.pressKey('Enter');
    await device.typeText('89565');
    await agent.aiAssert("计算器输入区显示89,565");
    // 步骤3：右键菜单"切换为万分位"，检查输入表达式区域显示
    await agent.aiRightClick('计算器输入区域的89,565');
    await agent.aiTap("右键菜单中的切换为万分位", { deepThink: true });
    await agent.aiAssert("计算器输入区显示8,9565");
    console.log('万分位显示测试通过');
    // 步骤4：点击"MS"，进入存储页面，检查页面显示
    await agent.aiTap("计算器按键区域的MS键");
    await agent.aiTap("计算器按键区域的M^键");
    await agent.aiAssert("M^键下方内存记录列表中显示8,9565");
    console.log('万分位内存记录显示测试通过');
    // 步骤5：返回到输入表达式区域，右键菜单"切换为千分位"，检查输入表达式区域显示
    await agent.aiTap("计算器按键区域的M^键");
    await agent.aiRightClick('计算器输入区域的8,9565');
    await agent.aiTap("右键菜单中的切换为千分位", { deepThink: true });
    await agent.aiAssert("计算器输入区显示89,565");
    console.log('千分位显示测试通过');

  }, { timeout: 600000, tags: ['1639499', 'level1', 'smoke', 'hujian'] });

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