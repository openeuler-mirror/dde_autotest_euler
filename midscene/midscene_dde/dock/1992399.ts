/**
 * 用例 PMSID: 1992399
 * 用例标题: 【任务栏】【固定区域】【多任务视图】多个应用窗口下，多任务视图界面展示
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1992399-【任务栏】【固定区域】【多任务视图】多个应用窗口下，多任务视图界面展示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.openApp('控制中心');
    await uos.openApp('文件管理器');
    await uos.openApp('日历');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1992399-【任务栏】【固定区域】【多任务视图】多个应用窗口下，多任务视图界面展示', async ({ device, agent, uos, system }) => {
    // 步骤1: 点击任务栏的多任务视图图标
    console.log('步骤1: 点击任务栏的多任务视图图标');
    await agent.aiTap('任务栏左侧第三个位置橙色的多任务视图图标', { deepThink: true });
    // await device.pressKey("Super", "S");
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiWaitFor('多任务视图界面显示');
 
    // 步骤2: 多任务视图界面默认展示
    console.log('步骤2: 多任务视图界面默认展示');
    await agent.aiAssert('顶部中央位置显示两个工作区小窗口，默认选中第一个窗口，背景与桌面实际壁纸一致，最右侧展示“+”图案按钮，界面中央展示已打开应用窗口的预览图，底部展示任务栏');
    }, { timeout: 600000, tags: ['1992399', 'level3'] });

  afterEach(async ({ device, uos, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');

    console.log('步骤1: 关闭已打开应用');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall dde-calendar  2>/dev/null || true');
    await new Promise(r => setTimeout(r, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
