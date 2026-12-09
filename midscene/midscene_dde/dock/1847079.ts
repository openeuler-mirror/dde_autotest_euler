/**
 * 用例 PMSID: 1847079
 * 用例标题: 【任务栏】【托盘区域】【关机】关机右键菜单功能-注销
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1847079-【任务栏】【托盘区域】【关机】关机右键菜单功能-注销', () => {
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

  test('1847079-【任务栏】【托盘区域】【关机】关机右键菜单功能-注销', async ({ device, agent, uos, system }) => {
    // 步骤1: 右键点击任务栏上"关机"图标，选择"注销"
    console.log('步骤1: 右键点击关机图标，选择"注销"');
    await agent.aiRightClick('任务栏右侧托盘区域中的圆形状的关机图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('右键菜单面板已打开，存在注销选项');

    // 步骤2: 点击注销
    console.log('步骤2: 点击注销');
    await new Promise(r => setTimeout(r, 5000));

  }, { timeout: 600000, tags: ['1847079', 'level3'] });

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
