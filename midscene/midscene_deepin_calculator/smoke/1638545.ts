/**
 * 用例 PMSID: 1638545
 * 用例标题: 科学型界面界面点击输入数字符号
 * 生成时间: 2025-12-23 09:20:47
 * 用例编写人: UT000211（陈依）
 */

describe('1638545-科学型界面界面点击输入数字符号', () => {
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

  test('1638545-科学型界面界面点击输入数字符号', async ({ device, agent, uos }) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    await agent.aiAssert("桌面显示已打开的计算器");
    
    // 步骤 1后续: 点击计算器的设置菜单,选择模式,点击科学
    await agent.aiTap("计算器设置菜单按钮");
    await agent.aiTap("设置菜单中的模式选项");
    await agent.aiTap("模式选择菜单中的科学选项");
    await agent.aiAssert("计算器显示界面包含exp");
    
    // 步骤 2: 使用界面点击在输入栏输入0-9和小数点
    await agent.aiTap("计算器按键区域的0按钮");
    await agent.aiAssert("输入栏显示0");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的1按钮");
    await agent.aiAssert("输入栏显示1");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的2按钮");
    await agent.aiAssert("输入栏显示2");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的3按钮");
    await agent.aiAssert("输入栏显示3");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的4按钮");
    await agent.aiAssert("输入栏显示4");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的5按钮");
    await agent.aiAssert("输入栏显示5");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的6按钮");
    await agent.aiAssert("输入栏显示6");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的7按钮");
    await agent.aiAssert("输入栏显示7");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的8按钮");
    await agent.aiAssert("输入栏显示8");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的9按钮");
    await agent.aiAssert("输入栏显示9");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await agent.aiTap("计算器按键区域的小数点按钮");
    await agent.aiAssert("输入栏显示0.");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    // 步骤 6: 清理环境
    await agent.aiTap("计算器设置菜单按钮");
    await agent.aiTap("设置菜单中的模式选项");
    await agent.aiWaitFor("显示模式选择菜单");
    await agent.aiTap("模式选择菜单中的标准选项");
    await agent.aiAssert("计算器的显示页面不包含exp");
    
  }, { timeout: 900000, tags: ['1638545', 'level1', 'smoke','chenyi'] });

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