/**
 * 用例 PMSID: 1638175
 * 用例标题: [019]切换计算器类型
 * 生成时间: 2025-12-22 10:00:00
 * 用例编写人: UT002411 (胡戬)
 */

describe('1638175-[019]切换计算器类型', () => {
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

  test('1638175-[019]切换计算器类型', async ({ device, agent, uos }) => {
    // 步骤1: 打开启动器 // 启动系统应用启动器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    const runTest = async () => {
        // 步骤2：切换为科学计算器
        await agent.aiTap("计算器右上角的菜单键");
        await agent.aiTap("菜单键列表中的模式");
        await agent.aiTap("模式子菜单栏的科学");
        await agent.aiAssert("主界面显示为科学型计算器，包含sin、cos、tan、cot等按键");
        // 步骤3：再次切换为标准计算器
        await agent.aiTap("计算器右上角的菜单键");
        await agent.aiTap("菜单键列表中的模式");
        await agent.aiTap("模式子菜单栏的标准");
        await agent.aiAssert("主界面显示为标准计算器，不包含sin、cos、tan、cot等按键");
    };
    // 步骤2和步骤3连续执行3次
    for (let i = 0; i < 3; i++) {
        console.log(`第 ${i + 1} 次切换计算器类型测试...`);
        await runTest();
    }

  }, { timeout: 1200000, tags: ['1638175', 'level1', 'smoke', 'hujian'] });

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