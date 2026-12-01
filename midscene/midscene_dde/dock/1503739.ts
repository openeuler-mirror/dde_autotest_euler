/**
 * 用例 PMSID: 1503739
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】蓝牙列表界面，返回按钮功能检查
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503739-【任务栏】【快捷面板】【蓝牙】蓝牙列表界面，返回按钮功能检查', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置条件：确保蓝牙开启
    await system.exec(`bluetoothctl power on`);
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1503739-【任务栏】【快捷面板】【蓝牙】蓝牙列表界面，返回按钮功能检查', async ({ device, agent, uos }) => {
    // 步骤1: 打开快捷面板
    console.log('步骤1: 打开快捷面板');
    await agent.aiTap('任务栏右侧托盘区域中的声音图标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('快捷面板已打开，面板中显示无线网络、蓝牙等功能图标');

    // 步骤2: 点击快捷面板中蓝牙选项右侧的展开箭头，进入蓝牙列表界面
    console.log('步骤2: 点击快捷面板蓝牙选项右侧的展开箭头');
    await agent.aiTap('快捷面板中蓝牙选项右侧的展开箭头（>）', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('已进入蓝牙列表界面，界面顶部左侧有返回按钮');

    // 步骤3: 点击蓝牙列表界面左上角的返回按钮
    console.log('步骤3: 点击返回按钮');
    await agent.aiTap('蓝牙列表界面左上角的返回按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 检查: 返回按钮功能 - 返回到快捷面板
    console.log('步骤4: 检查返回后显示');
    await agent.aiAssert('已从蓝牙列表界面返回到快捷面板，快捷面板中显示无线网络、蓝牙等功能图标及亮度、音量调节条');
  }, { timeout: 600000, tags: ['1503739', 'level3', 'laptop'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      await system.exec(`bluetoothctl power on`);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1000));
    await uos.showDesktop();
  });
});
