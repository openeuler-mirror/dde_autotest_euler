/**
 * 用例 PMSID: 1847089
 * 用例标题: 【任务栏】【托盘区域】【关机】关机右键菜单功能-电源设置
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1847089-【任务栏】【托盘区域】【关机】关机右键菜单功能-电源设置', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v left');
    await new Promise(r => setTimeout(r, 2000));
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1847089-【任务栏】【托盘区域】【关机】关机右键菜单功能-电源设置', async ({ device, agent, uos, system }) => {
    // 步骤1: 右键点击任务栏上"关机"图标，选择菜单项"电源设置"
    console.log('步骤1: 右键点击关机图标，选择"电源设置"');
    await agent.aiRightClick('任务栏右侧托盘区域中的圆形状的关机图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiTap('电源设置', { deepThink: true });
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('控制中心电源管理界面窗口已打开，左侧导航栏中“电源管理”项处于选中高亮状态，右侧区域显示了通用、使用电源等相关的设置选项');

  }, { timeout: 600000, tags: ['1847089', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await system.exec('killall dde-control-center 2>/dev/null');
    await new Promise(r => setTimeout(r, 1000));
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
