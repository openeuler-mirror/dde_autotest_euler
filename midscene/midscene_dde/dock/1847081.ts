/**
 * 用例 PMSID: 1847081
 * 用例标题: 【任务栏】【托盘区域】【关机】关机右键菜单功能-锁屏
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1847081-【任务栏】【托盘区域】【关机】关机右键菜单功能-锁屏', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v left');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1847081-【任务栏】【托盘区域】【关机】关机右键菜单功能-锁屏', async ({ device, agent, env, system }) => {
    // 步骤1: 右键点击任务栏上"关机"图标，选择"锁屏"
    console.log('步骤1: 右键点击关机图标，选择"锁屏"');
    await agent.aiRightClick('任务栏右侧托盘区域中的圆形状的关机图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('右键菜单面板已打开，存在锁屏选项');

    await agent.aiTap('锁屏', { deepThink: true });
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiAssert('页面顶部显示时间和日期，中间有用户头像、用户名和密码框，提示文案：“请输入密码”', { timeoutMs: 20000 });
    // 输入密码解锁，重新进入桌面
    await device.typeAscii(env.testPassword || process.env.TEST_PASSWORD || '');
    await device.pressKey('Enter');

  }, { timeout: 600000, tags: ['1847081', 'level3'] });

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
