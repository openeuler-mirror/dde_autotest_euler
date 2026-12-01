/**
 * 用例 PMSID: 1502893
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-右键点击剪贴板图标操作正常
 * 生成时间: 2026-11-06
 * 用例编写人: UT001707（陈慧）
 */

describe('1502893-【任务栏】【快捷面板】快捷面板插件图标操作-右键点击剪贴板图标操作正常', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：默认未展示剪贴板弹窗
    await system.exec('killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1502893-【任务栏】【快捷面板】快捷面板插件图标操作-右键点击剪贴板图标操作正常', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();

    // 打开快捷面板（与 1503983/1504015/1850127 统一：点任务栏右下角声音图标）
    const openPanel = async () => {
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 500));
      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音图标', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1200));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
      await agent.aiAssert('快捷面板已打开并完整展示，能看到大图标类、开关类插件，没有返回按钮', { timeout: 10000 });
    };

    // ========== 步骤1: 右键点击剪贴板插件图标 ==========
    console.log('\n====== 步骤1: 右键点击剪贴板插件图标 ======');
    await openPanel();
    await agent.aiAction('用鼠标右键点击屏幕上快捷面板里、Row3 行左边的剪贴板插件图标');
    await new Promise(resolve => setTimeout(resolve, 800));
    // 快捷面板保持展示，在鼠标位置处展现右键菜单项"打开"
    await agent.aiAssert('快捷面板保持展示，在鼠标位置处弹出了右键菜单，菜单中包含"打开"“在任务栏上驻留”选项且可点击', { timeout: 30000 });
    console.log('步骤1 PASS');

    // ========== 步骤2: 鼠标点击右键菜单项"打开" ==========
    console.log('\n====== 步骤2: 点击右键菜单项"打开" ======');
    await agent.aiTap('剪贴板右键菜单中的"打开"选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 800));
    await agent.aiAssert('剪贴板窗口已打开', { timeout: 30000 });
    console.log('步骤2 PASS');

  }, { timeout: 600000, tags: ['1502893', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec('killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true');
    await device.pressKey('Escape');
    await uos.showDesktop();
  });
});