/**
 * 用例 PMSID: 1639507
 * 用例标题: [060]标准模式默认为千分位
 * 生成时间: 2025-12-22 10:00:00
 * 用例编写人: UT002411(胡戬)
 */

describe('1639507-[060]标准模式默认为千分位', () => {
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

  test('1639507-[060]标准模式默认为千分位', async ({ device, agent, uos }) => {
    // 步骤 1: 打开启动器,启动系统应用启动器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    // 步骤2：输入表达式，检查输出结果
    await device.pressKey('Enter');
    await device.typeText('8953*2');
    await agent.aiAssert("计算器输入区显示8,953×2");
    await agent.aiTap("计算器按键区域的等于号=");
    await agent.aiAssert("计算器输入区显示17,906");
    console.log('表达式输入结果测试通过');
    // 步骤3：查看右键菜单
    await agent.aiRightClick('计算器输入区域的17,906');
    await agent.aiAssert("右键菜单中显示撤销，恢复，剪切，复制，粘贴，删除，切换为万分位，全选");
    console.log('右键菜单检查通过');
    await agent.aiTap("计算器输入框其他空白区域");
    // 步骤4：检查历史表达式显示
    await agent.aiAssert("输入区上方的历史表达式显示：8,953×2＝17,906");
    console.log('历史表达式显示测试通过');

  }, { timeout: 600000, tags: ['1639507', 'level1', 'smoke', 'hujian'] });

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