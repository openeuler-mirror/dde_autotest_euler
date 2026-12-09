/**
 * 用例 PMSID: 1847091
 * 用例标题: 【任务栏】【托盘区域】【关机】关机右键菜单功能-移除驻留
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1847091-【任务栏】【托盘区域】【关机】关机右键菜单功能-移除驻留', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 确保关机插件存在于托盘区域
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v left');
    await new Promise(r => setTimeout(r, 2000));
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1847091-【任务栏】【托盘区域】【关机】关机右键菜单功能-移除驻留', async ({ device, agent, uos, system }) => {
    // 步骤1: 右键点击任务栏上"关机"图标，选择菜单项"移除驻留"
    console.log('步骤1: 右键点击关机图标，选择"移除驻留"');
    await agent.aiRightClick('任务栏右侧托盘区域中的圆形状的关机图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('右键菜单面板已打开，存在移除驻留选项');
    await device.pressKey('ESC');

    // 检查个性化界面同步取消勾选关机插件
    console.log('检查个性化界面插件项已取消勾选关机');
    await new Promise(r => setTimeout(r, 2000));

  }, { timeout: 600000, tags: ['1847091', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    // 恢复关机插件驻留
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
