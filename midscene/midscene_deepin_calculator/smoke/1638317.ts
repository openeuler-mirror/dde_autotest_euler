/**
 * 用例 PMSID: 1638317
 * 用例标题: [002]计算器的正常启动
 * 生成时间: 2025-12-22 09:29:00
 * 用例编写人: UT000211（陈依）
 */


describe('1638317-[002]计算器的正常启动', () => {
  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 脚本开头先关闭计算器
    await system.exec('pkill -f deepin-calculator || true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    const caseDir = process.env.TESTCASE_DIR;
    const { clearCalculator } = await import(`${caseDir}midscene_deepin_calculator/common/common.ts`);
    await clearCalculator(system);
  });

  beforeEach(async ({ device, agent, system}) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1638317-[002]计算器的正常启动', async ({ device, system,agent, uos }) => {
    // 步骤 1: 打开启动器,启动系统应用启动器
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    
    // 步骤 2: 关闭计算器
    console.log('步骤 2: 关闭计算器');
    await system.exec('pkill -f deepin-calculator || true');
    //休眠2秒，确保计算器进程被关闭
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('桌面不显示计算器页面');
    
    // 步骤 3: 打开任务栏，找到计算器，打开计算器右键菜单
    console.log('步骤 3: 打开任务栏，找到计算器，打开右键菜单');
    await agent.aiTap('任务栏上的启动器图标');
    await agent.aiWaitFor('启动器界面已显示');
    await agent.aiRightClick('启动器中的计算器图标');
    await agent.aiAssert('显示右键菜单');
    
    // 步骤 4: 点击发送到桌面
    console.log('步骤 4: 点击发送到桌面');
    await agent.aiTap('右键菜单中的发送到桌面');
    // 关闭启动器，回到桌面，便于后续判断任务栏状态
    await device.pressKey('esc');
    
    // 步骤 5-6: 发送到任务栏/移除驻留验证（先判断任务栏中是否已有计算器图标）
    console.log('步骤 5-6: 判断任务栏中是否已有计算器图标');
    const hasCalculatorInTaskbar = await agent.aiBoolean('任务栏中有显示+或者-或者=的计算器图标', { deepThink: true });
    if (hasCalculatorInTaskbar) {
      // 任务栏已有计算器图标，先执行移除驻留验证
      console.log('步骤 5-6: 任务栏已有计算器图标，先执行移除驻留验证');
      await agent.aiRightClick('任务栏上的显示+或者-或者=的计算器图标', { deepThink: true });
      await agent.aiAssert('显示右键菜单');
      await agent.aiTap('右键菜单中的移除驻留');
      await agent.aiAssert('任务栏不显示计算器图标');
    }
    // 发送到任务栏验证
    console.log('步骤 5-6: 点击发送到任务栏');
    await agent.aiTap('任务栏上的启动器图标');
    await agent.aiWaitFor('启动器界面已显示');
    await agent.aiRightClick('启动器中的计算器图标');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('右键菜单中的发送到任务栏');
    // 关闭启动器，验证任务栏
    await device.pressKey('esc');
    await agent.aiAssert('任务栏有显示+或者-或者=的计算器图标', { deepThink: true });
    
    // 步骤 7: 点击桌面空白处
    console.log('步骤 7: 点击桌面空白处');
    await agent.aiTap('桌面空白处');
    await agent.aiAssert('桌面和任务栏都有显示+或者-或者=的计算器图标', { deepThink: true });
    
    // 步骤 8: 双击桌面计算器
    console.log('步骤 8: 双击桌面计算器');
    await agent.aiTap('桌面上的显示+或者-或者=的计算器图标', { deepThink: true });
    await agent.aiWaitFor('计算器界面已显示');
    await agent.aiAssert('计算器打开');
    
    // 步骤 9: 关闭计算器
    console.log('步骤 9: 关闭计算器');
    await system.exec('pkill -f deepin-calculator || true');
    //休眠2秒，确保计算器进程被关闭
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('桌面不显示已打开计算器页面');
    
    // 步骤 9后续: 右键桌面计算器图标,点击删除
    console.log('步骤 9后续: 右键桌面计算器图标,点击删除');
    await agent.aiRightClick('桌面上的显示+或者-或者=的计算器图标', { deepThink: true });
    await agent.aiAssert('显示计算器右键菜单');
    await agent.aiTap('右键菜单中的删除');
    await agent.aiAssert('桌面没有显示+或者-或者=的计算器图标', { deepThink: true });
    
    // 步骤 10: 点击任务栏计算器图标
    console.log('步骤 10: 任务栏上应用图标最右侧的图标');
    await agent.aiTap('任务栏上的显示+或者-或者=的计算器图标', { deepThink: true });
    await agent.aiWaitFor('计算器界面已显示');
    
    // 步骤 11: 关闭计算器
    console.log('步骤 11: 关闭计算器');
    //休眠2秒，确保计算器进程被关闭
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('pkill -f deepin-calculator || true');
    //休眠2秒，确保计算器进程被关闭
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('桌面不显示已打开计算器页面');
     }, { timeout: 700000, tags: ["1638317",'level2', 'smoke','chenyi'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey("esc");
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 先关闭计算器，避免运行中的计算器影响任务栏图标判断
    await system.exec('pkill -f deepin-calculator || true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    // 确保任务栏中仍有计算器图标
    const hasCalculatorInTaskbar = await agent.aiBoolean('任务栏中有显示+或者-或者=的计算器图标', { deepThink: true });
    if (!hasCalculatorInTaskbar) {
      console.log('任务栏缺少计算器图标，重新发送到任务栏');
      await agent.aiTap('任务栏上的启动器图标');
      await agent.aiWaitFor('启动器界面已显示');
      await agent.aiRightClick('启动器中的计算器图标');
      await agent.aiWaitFor('右键菜单已显示');
      await agent.aiTap('右键菜单中的发送到任务栏');
      // 关闭启动器，验证任务栏
      await device.pressKey('esc');
      await agent.aiAssert('任务栏显示计算器图标');
    }
    const caseDir = process.env.TESTCASE_DIR;
    const { clearCalculator } = await import(`${caseDir}midscene_deepin_calculator/common/common.ts`);
    await clearCalculator(system);
    await uos.showDesktop();
  });
});
