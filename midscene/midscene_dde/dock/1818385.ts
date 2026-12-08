/**
 * 用例 PMSID: 1818385
 * 用例标题: 【任务栏】【插件区域】声音插件&快捷面板组合键，有输出设备，声音插件鼠标右键菜单检查
 * 生成时间: 2026-11-05 20:10:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1818385-【任务栏】【插件区域】声音插件&快捷面板组合键，有输出设备，声音插件鼠标右键菜单检查', () => {
  const UNMUTE = `pactl set-sink-mute @DEFAULT_SINK@ 0`;
  const GET_MUTE = `pactl get-sink-mute @DEFAULT_SINK@`;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 前置条件：系统未静音，测试机有输出设备
    await system.exec(UNMUTE);
    await new Promise(resolve => setTimeout(resolve, 1500));
    const mute = await system.exec(GET_MUTE);
    if (mute.stdout.includes('是')) {
      throw new Error('前置条件失败：系统当前处于静音状态，未满足"系统未静音"前置条件');
    }
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1818385-【任务栏】【插件区域】声音插件&快捷面板组合键，有输出设备，声音插件鼠标右键菜单检查', async ({ device, agent, uos, system }) => {
    // 步骤1: 鼠标右键任务栏上的声音（音量）插件图标
    console.log('步骤1: 鼠标右键任务栏上的声音（音量）插件图标');
    await agent.aiRightClick('任务栏右侧托盘区域中的声音（音量）图标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 预期: 显示声音插件右键菜单：静音 / 声音设置
    console.log('步骤2: 检查声音插件右键菜单显示');
    await agent.aiAssert('已弹出声音插件右键菜单，菜单中包含"静音"和"声音设置"两个菜单项', { deepThink: true });

    // 关闭右键菜单，清理界面状态
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 800));
  }, { timeout: 300000, tags: ['1818385', 'level3'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    // 恢复环境：确保系统处于未静音状态
    try {
      await system.exec(UNMUTE);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1000));
    await uos.showDesktop();
  });
});
