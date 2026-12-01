/**
 * 用例 PMSID: 1503667
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】检查快捷面板蓝牙插件开启状态展示
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503667-【任务栏】【快捷面板】【蓝牙】检查快捷面板蓝牙插件开启状态展示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置条件：确保蓝牙处于关闭状态，以便检查蓝牙关闭状态的默认展示
    await system.exec(`bluetoothctl power off`);
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1503667-【任务栏】【快捷面板】【蓝牙】检查快捷面板蓝牙插件开启状态展示', async ({ device, agent, uos }) => {
    // 步骤1: 打开快捷面板
    console.log('步骤1: 打开快捷面板');
    await agent.aiTap('任务栏右侧托盘区域中的声音图标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('快捷面板已打开，面板中显示无线网络、蓝牙等功能图标');

    // 检查: 蓝牙插件默认状态展示
    console.log('步骤2: 检查快捷面板蓝牙插件默认状态');
    await agent.aiAssert('快捷面板中蓝牙插件默认状态展示：1、蓝牙开关显示蓝牙关闭图标（蓝牙处于关闭状态的图标）；2、蓝牙图标/开关右侧固定显示名称文案"蓝牙"；3、"蓝牙"名称下方显示状态文案"关闭"；4、蓝牙选项最右侧显示可进入蓝牙列表的展开箭头按钮（>）');
  }, { timeout: 600000, tags: ['1503667', 'level3', 'laptop'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    // 恢复环境：保持蓝牙关闭状态
    try {
      await system.exec(`bluetoothctl power off`);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1000));
    await uos.showDesktop();
  });
});
