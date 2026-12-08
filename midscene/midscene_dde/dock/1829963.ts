/**
 * 用例 PMSID: 1829963
 * 用例标题: 【任务栏】【位置】任务栏右键菜单中，设置位置"右"即时生效
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1829963-【任务栏】【位置】任务栏右键菜单中，设置位置"右"即时生效', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v bottom');
    await new Promise(r => setTimeout(r, 2000));
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1829963-【任务栏】【位置】任务栏右键菜单中，设置位置"右"即时生效', async ({ device, agent, uos, system }) => {
    // 步骤1: 设置位置为"右"
    console.log('步骤1: 任务栏空白处右键菜单中，选择"位置"-"右"');
    await agent.aiRightClick('任务栏上无图标的空白处', { deepThink: true });
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiHover('位置', { deepThink: true });
    await agent.aiTap('右', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏位置显示到屏幕右侧，右键菜单消失');

    // 步骤2: 切换其它位置后，再选择切回位置：“右”
    console.log('步骤2: 切换其它位置后，再选择切回位置：“右”'); 
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v top');
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiRightClick('任务栏上无图标的空白处', { deepThink: true });
    await agent.aiHover('位置', { deepThink: true });
    await agent.aiTap('右', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏位置显示到屏幕右侧，右键菜单消失');

  }, { timeout: 600000, tags: ['1829963', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v bottom');
    await system.exec('systemctl --user restart dde-shell@DDE', 60000);
    await system.exec('sleep 5');
    await system.exec('systemctl --user daemon-reload');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
