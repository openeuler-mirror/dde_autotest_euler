/**
 * 用例 PMSID: 1504101
 * 用例标题: 【任务栏】【固定区域】多任务视图驻留插件勾选同步展示
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1504101-【任务栏】【固定区域】多任务视图驻留插件勾选同步展示', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1504101-【任务栏】【固定区域】多任务视图驻留插件勾选同步展示', async ({ device, agent, uos, system }) => {
    // 步骤1: 检查任务栏图标展示
    console.log('步骤1: 检查任务栏固定区域图标展示');
    await agent.aiHover('任务栏左侧第三个图标', { deepThink: true });
    await agent.aiAssert('任务栏上方存在tips提示文字：多任务视图');

    // 步骤2: 验证取消勾选多任务视图后，任务栏图标排列间隔正常展示
    console.log('步骤2: 验证取消勾选多任务视图后，任务栏图标排列间隔正常展示');
    await system.exec('busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb Dock_Quick_Plugins multitasking-view false');
    await agent.aiHover('任务栏左侧的第三个图标', { deepThink: true });
    await agent.aiAssert('任务栏上方存在的TIPS文案不是：多任务视图，且各图标排列间隔相对一致');

    // 步骤3: 验证重新勾选多任务视图后，任务栏图标排列间隔正常展示
    console.log('步骤3: 验证重新勾选多任务视图后，任务栏图标排列间隔正常展示');
    await system.exec('busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb Dock_Quick_Plugins multitasking-view true');
    await agent.aiHover('任务栏左侧的第三个图标', { deepThink: true });
    await agent.aiAssert('任务栏上方存在的TIPS文案是：多任务视图，且各图标排列间隔相对一致');

  }, { timeout: 600000, tags: ['1504101', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
