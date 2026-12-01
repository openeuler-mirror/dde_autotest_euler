/**
 * 用例 PMSID: 1503035
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】飞行模式开启，检查蓝牙列表界面飞行模式文案显示
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503035-【任务栏】【快捷面板】【蓝牙】飞行模式开启，检查蓝牙列表界面飞行模式文案显示', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const AIRPLANE_ON = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b true`;
  const AIRPLANE_OFF = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b false`;

  // AI 断言重试：视觉断言存在偶发误判，失败后间隔等待重试
  const aiAssertRetry = async (agent, text, retries = 2) => {
    for (let i = 0; ; i++) {
      try {
        await agent.aiAssert(text);
        return;
      } catch (e) {
        if (i >= retries) throw e;
        console.log(`AI 断言失败，进行第${i + 2}次尝试: ${text}`);
        await wait(2000);
      }
    }
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await uos.showDesktop();
    // 前置条件：开启飞行模式
    await system.exec(AIRPLANE_ON);
    await wait(3000);
  });

  beforeEach(async ({ device, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await wait(1000);
  });

  test('1503035-【任务栏】【快捷面板】【蓝牙】飞行模式开启，检查蓝牙列表界面飞行模式文案显示', async ({ device, agent, uos, system }) => {
    // 步骤1: 打开快捷面板
    console.log('步骤1: 打开快捷面板');
    await agent.aiTap('任务栏右侧托盘区域中的声音图标', { deepThink: true });
    await wait(2000);
    await aiAssertRetry(agent, '快捷面板已打开，面板中显示无线网络、蓝牙、飞行模式等功能图标及亮度、音量调节条');

    // 步骤2: 点击快捷面板中蓝牙模块右侧的展开箭头，打开蓝牙列表界面
    console.log('步骤2: 点击快捷面板蓝牙模块右侧的展开箭头');
    await agent.aiTap('快捷面板中蓝牙模块右侧的展开箭头（>），用于展开蓝牙列表界面', { deepThink: true });
    await wait(2000);
    await aiAssertRetry(agent, '已进入蓝牙列表界面，界面显示本机蓝牙名称（uos-PC）及"蓝牙设置"选项');

    // 检查1: 蓝牙列表界面显示飞行模式提示文案，"飞行模式"为可点击链接
    console.log('步骤3: 检查蓝牙列表界面飞行模式文案');
    await aiAssertRetry(agent, '蓝牙列表界面显示提示文案"若要使用蓝牙功能，请先关闭飞行模式"，提示文案中的"飞行模式"为蓝色可点击的链接文字，点击可跳转到飞行模式设置');

    // 步骤4: 点击文案中的"飞行模式"，跳转控制中心飞行模式界面
    console.log('步骤4: 点击文案中的"飞行模式"链接文字');
    await agent.aiTap('蓝牙列表界面提示文案"若要使用蓝牙功能，请先关闭飞行模式"中的蓝色可点击文字"飞行模式"', { deepThink: true });
    await wait(3000);

    // 检查2: 控制中心打开并显示飞行模式界面
    console.log('步骤5: 检查控制中心飞行模式界面');
    await aiAssertRetry(agent, '系统设置（控制中心）已打开，显示"网络 / 飞行模式"页面，页面包含"飞行模式"标题及飞行模式开关（切换按钮）');
  }, { timeout: 600000, tags: ['1503035', 'level3', 'laptop'] });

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
    // 恢复环境：关闭飞行模式
    try {
      await system.exec(AIRPLANE_OFF);
    } catch (e) {}
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await wait(2000);
    await uos.showDesktop();
  });
});
