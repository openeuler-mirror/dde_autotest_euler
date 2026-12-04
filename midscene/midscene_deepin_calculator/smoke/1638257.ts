/**
 * 用例 PMSID: 1638257
 * 用例标题: [007]用不同形式的减号做运
 * 生成时间: 2025-12-22 14:31:00
 * 用例编写人: UT000211（陈依）
 */


describe('1638257-[007]用不同形式的减号做运', () => {
  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    const { clearCalculator } = await import(`${caseDir}midscene_deepin_calculator/common/common.ts`);
    await clearCalculator(system);
  });

  beforeEach(async ({ device, agent, system}) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1638257-[007]用不同形式的减号做运', async ({ device, agent, uos, system }) => {
    // 计算器图标图片路径（用于任务栏图标定位）
    // 步骤 1: 打开文本编辑器
    console.log('步骤 1: 打开文本编辑器');
    await uos.openApp("文本编辑器");
    await agent.aiWaitFor("文本编辑器已打开");
    await agent.aiAssert('桌面显示文本编辑器');
    
    // 步骤 1后续: 打开计算器,并最小化
    console.log('步骤 1后续: 打开计算器,并最小化');
    await uos.openApp("计算器");
    await agent.aiWaitFor("计算器已打开");
    await agent.aiTap('计算器最小化按钮');
    await agent.aiAssert('桌面不显示已打开的计算器');
    
    // 步骤 2: 清除文本编辑器原始数据,再文本编辑器上输入2-3
    console.log('步骤 2: 清除文本编辑器原始数据,再文本编辑器上输入2-3');
    await agent.aiTap('文本编辑器编辑区域');
    await device.pressKey('ctrl+a');
    await device.pressKey('delete');
    await device.typeText('2-3');
    await agent.aiAssert('文本编辑器显示2-3');
    
    // 步骤 3: 使用快捷键进行复制操作
    console.log('步骤 3: 使用快捷键进行复制操作');
    await device.pressKey('ctrl+a');
    await device.pressKey('ctrl+c');
    await agent.aiAssert('2-3背景蓝色显示');
    
    // 步骤 4: 点击任务栏最右侧图标，清除计算器原始数据,再使用快捷键进行粘贴操作
    console.log('步骤 4: 点击任务栏最右侧图标，清除计算器原始数据,再使用快捷键进行粘贴操作');
    await agent.aiTap("任务栏中显示+或者-或者=的计算器图标", { deepThink: true });
    await agent.aiWaitFor('显示已打开的计算器');
    await agent.aiTap('计算器的C键');
    await device.pressKey('ctrl+v');
    await agent.aiAssert('计算器显示2-3');
    
    // 步骤 5: 点击计算器上的=号
    console.log('步骤 5: 点击计算器上的=号');
    await agent.aiTap('计算器上的=号');
    await agent.aiAssert('计算结果为-1');
    
    // 步骤 5后续: 最小化计算器
    console.log('步骤 5后续: 最小化计算器');
    await agent.aiTap('计算器最小化按钮');
    await agent.aiAssert('桌面不显示已打开的计算器');
    
    // 测试不同形式的减号: 2_3 (重复步骤1到步骤5)
    console.log('测试不同形式的减号: 2_3 (重复步骤1到步骤5)');
   
    
    // 步骤1: 输入2_3
    await agent.aiTap('文本编辑器编辑区域');
    await device.pressKey('ctrl+a');
    await device.pressKey('delete');
    await device.typeText('2_3');
    await agent.aiAssert('文本编辑器显示2_3');
    
    // 步骤2: 复制操作
    await device.pressKey('ctrl+a');
    await device.pressKey('ctrl+c');
    await agent.aiAssert('2_3背景蓝色显示');
    
    // 步骤3: 清除计算器并粘贴
    await agent.aiTap("任务栏中显示+或者-或者=的计算器图标", { deepThink: true });
    await agent.aiWaitFor('显示已打开的计算器');
    await agent.aiTap('计算器的C键');
    await device.pressKey('ctrl+v');
    await agent.aiAssert('计算器显示2-3');
    
    // 步骤5: 计算结果
    await agent.aiTap('计算器上的=号');
    await agent.aiAssert('计算结果为-1');
    
    // 步骤5后续: 最小化计算器
    await agent.aiTap('计算器最小化按钮');
    await agent.aiAssert('桌面不显示已打开的计算器');
    
    // 测试不同形式的减号: 2——3 (重复步骤1到步骤5)
    console.log('测试不同形式的减号: 2——3 (重复步骤1到步骤5)');
    
    // 步骤2: 输入2——3
    await agent.aiTap('文本编辑器编辑区域');
    await device.pressKey('ctrl+a');
    await device.pressKey('delete');
    await device.typeText('2——3');
    await agent.aiAssert('文本编辑器显示2——3');
    
    // 步骤3: 复制操作
    await device.pressKey('ctrl+a');
    await device.pressKey('ctrl+c');
    await agent.aiAssert('2——3背景蓝色显示');
    
    // 步骤4: 清除计算器并粘贴
    await agent.aiTap("任务栏中显示+或者-或者=的计算器图标", { deepThink: true });
    await agent.aiWaitFor('显示已打开的计算器');
    await agent.aiTap('计算器的C键');
    await device.pressKey('ctrl+v');
    await agent.aiAssert('计算器显示2——3');
    
    // 步骤5: 计算结果
    await agent.aiTap('计算器上的=号');
    await agent.aiAssert('计算结果为-1');
    await system.exec('pkill -f deepin-calculator || true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('桌面不显示已打开的计算器');

    // 使用命令关闭文本编辑器
    await system.exec('pkill -f deepin-editor || true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('桌面不显示已打开的文本编辑器');
     }, { timeout: 800000, tags: ["1638257",'level2', 'smoke','chenyi'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey("esc");
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearCalculator } = await import(`${caseDir}midscene_deepin_calculator/common/common.ts`);
    await clearCalculator(system);
    //关闭文本编辑器
    await system.exec('pkill -f deepin-editor || true');
    await new Promise(resolve => setTimeout(resolve, 2000))
    await uos.showDesktop();
  });
});