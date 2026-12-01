/**
 * 用例 PMSID: 1503749
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】蓝牙列表界面，蓝牙设置功能检查
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503749-【任务栏】【快捷面板】【蓝牙】蓝牙列表界面，蓝牙设置功能检查', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    // 前置条件：确保蓝牙开启
    await system.exec(`bluetoothctl power on`);
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1503749-【任务栏】【快捷面板】【蓝牙】蓝牙列表界面，蓝牙设置功能检查', async ({ device, agent, uos }) => {
    // 步骤1: 打开快捷面板
    console.log('步骤1: 打开快捷面板');
    await agent.aiTap('任务栏右侧托盘区域中的声音图标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('快捷面板已打开，面板中显示无线网络、蓝牙等功能图标');

    // 步骤2: 点击快捷面板中蓝牙选项右侧的展开箭头，进入蓝牙列表界面
    console.log('步骤2: 点击快捷面板蓝牙选项右侧的展开箭头');
    await agent.aiTap('快捷面板中蓝牙选项右侧的展开箭头（>）', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('已进入蓝牙列表界面');

    // 步骤3: 点击蓝牙列表界面中的"蓝牙设置"
    console.log('步骤3: 点击蓝牙列表界面中的"蓝牙设置"');
    await agent.aiTap('蓝牙列表界面中的"蓝牙设置"选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 检查: 蓝牙设置功能 - 跳转到系统设置蓝牙页面
    console.log('步骤4: 检查跳转系统设置蓝牙页面');
    await agent.aiAssert('系统设置（设置）已打开，显示"蓝牙和其他设备/蓝牙"页面，页面包含蓝牙开关及本机蓝牙名称（uos-PC）');
  }, { timeout: 600000, tags: ['1503749', 'level3', 'laptop'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      await system.exec(`bluetoothctl power on`);
    } catch (e) {}
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1000));
    await uos.showDesktop();
    try {
      await uos.closeCurrentWindow();
    } catch (e) {}
  });
});
