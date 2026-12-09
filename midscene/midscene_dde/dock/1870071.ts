/**
 * 用例 PMSID: 1870071
 * 用例标题: 【任务栏】【快捷面板】快捷面板中打开控制中心启动正常
 * 生成时间: 2026-10-22
 * 用例编写人: UT001707（陈慧）
 */

describe('1870071-【任务栏】【快捷面板】快捷面板中打开控制中心启动正常', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await uos.showDesktop();
    // 确保控制中心未在运行，避免影响启动过程的判断
    await system.exec('pkill -f dde-control-center');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1870071-【任务栏】【快捷面板】快捷面板中打开控制中心启动正常', async ({ device, agent, uos, system }) => {
    // 框架初始化时会切换输入法并拉起搜狗属性设置窗口，此处再清理一次，避免遮挡桌面
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
    // 步骤1：点击任务栏的快捷设置图标打开快捷面板
    await agent.aiTap('任务栏右下角声音右侧的快捷设置按钮', { deepThink: true });
    // 预期1：快捷面板打开展示正常
    await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await agent.aiAssert('快捷面板已打开，完整展示');

    // 步骤2：点击快捷面板左下角"控制中心"图标
    await agent.aiTap('快捷面板内左下角的控制中心图标', { deepThink: true });

    // 预期2：快捷面板即时消失,控制中心界面启动过程正常，界面状态正常，可正常各项点击操作
    await agent.aiAssert('快捷面板已关闭,系统设置窗口已打开，左侧为功能菜单栏，包含系统、网络、个性化、蓝牙和其它设备、电源管理、账户等菜单项');
    
    await agent.aiTap('控制中心左侧的功能菜单：个性化', { deepThink: true });
    await agent.aiAssert('已打开个性化界面，显示主题、外观、桌面和任务栏、窗口效果、壁纸等调节项');

    // 验证界面可正常响应各项点击操作
    await agent.aiTap('桌面和任务栏', { deepThink: true });
    await agent.aiAssert('显示经典模式、居中模式');
  }, { timeout: 600000, tags: ['1870071', 'level3'] });

  afterEach(async ({ device, agent, uos }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.closeCurrentWindow();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    // 关闭控制中心，恢复到桌面环境
    await system.exec('pkill -f dde-control-center');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await uos.showDesktop();
    // 恢复跑测前的虚拟桌面
    await system.exec('wmctrl -s 0; exit 0');
  });
});