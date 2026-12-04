/**
 * 用例 PMSID: 1639487
 * 用例标题: [063]切换至万分位，输入数字超过4位
 * 生成时间: 2025-12-15 13:22:54
 * 用例编写人: UT000649（黄甜）
 */

describe('1639487-[063]切换至万分位,输入数字超过4位', () => {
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

  test('1639487-[063]切换至万分位,输入数字超过4位', async ({ device, agent, uos }) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算机界面已显示");

    // 步骤 2: 设置科学型计算器
    await agent.aiTap("右上角主菜单");
    await agent.aiWaitFor("主菜单加载完成");
    await agent.aiTap("模式");
    await agent.aiWaitFor("二级主菜单加载完成");
    await agent.aiTap("科学");

    // 步骤 3: 切换万分位，输入数字，查看显示
    await device.pressKey('Enter');
    await agent.aiRightClick("计算器ms按钮上方5毫米处",{timeoutMS:500})
    await agent.aiTap("切换为万分位");
    await device.typeText("54785");
    await agent.aiAssert("输入框显示为5,4785");

    // 步骤 4: 切换千分位，输入数字，查看显示
    await agent.aiRightClick("计算器输入区域的5,4785",{timeoutMS:500})
    await agent.aiTap("切换为千分位");
    await agent.aiAssert("输入框显示为54,785");

  }, { timeout: 600000, tags: ['1639487', 'level1', 'smoke', 'huangtian'] });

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