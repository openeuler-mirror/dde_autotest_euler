/**
 * 用例 PMSID: 1638543
 * 用例标题: 科学型界面键盘输入数字符号
 * 生成时间: 2025-12-22 16:56:00
 * 用例编写人: UT000211（陈依）
 */

describe('1638543-科学型界面键盘输入数字符号', () => {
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

  test('1638543-科学型界面键盘输入数字符号', async ({ device, agent, uos }) => {
    // 步骤 1: 打开计算器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    await agent.aiAssert("桌面显示已打开的计算器");
    
    // 步骤 1后续: 点击计算器的设置菜单,选择模式,点击科学
    await agent.aiTap("计算器设置菜单按钮");
    await agent.aiWaitFor("显示设置菜单");
    await agent.aiTap("设置菜单中的模式选项");
    await agent.aiWaitFor("显示模式选择菜单");
    await agent.aiTap("模式选择菜单中的科学选项");
    await agent.aiAssert("计算器显示界面包含exp");
    
    // 步骤 2: 使用键盘在输入栏输入0-9和小数点
    await device.pressKey('Enter');
    await device.typeText('0');
    await agent.aiAssert("输入栏显示0");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('1');
    await agent.aiAssert("输入栏显示1");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('2');
    await agent.aiAssert("输入栏显示2");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('3');
    await agent.aiAssert("输入栏显示3");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('4');
    await agent.aiAssert("输入栏显示4");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('5');
    await agent.aiAssert("输入栏显示5");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('6');
    await agent.aiAssert("输入栏显示6");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('7');
    await agent.aiAssert("输入栏显示7");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('8');
    await agent.aiAssert("输入栏显示8");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('9');
    await agent.aiAssert("输入栏显示9");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
    await device.typeText('.');
    await agent.aiAssert("输入栏显示0.");
    await agent.aiTap("计算器按键区域的清除按钮");
    await agent.aiAssert("输入栏显示为空");
    
  }, { timeout: 600000, tags: ['1638543', 'level1', 'smoke','chenyi'] });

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