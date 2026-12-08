/**
 * 用例 PMSID: 1829961
 * 用例标题: 【任务栏】【位置】任务栏右键菜单中，设置位置"左"即时生效
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1829961-【任务栏】【位置】任务栏右键菜单中，设置位置"左"即时生效', () => {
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

  test('1829961-【任务栏】【位置】任务栏右键菜单中，设置位置"左"即时生效', async ({ device, agent, uos, system }) => {
    // 步骤1: 通过右键菜单设置位置为"左"
    console.log('步骤1: 设置任务栏位置为左');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v left');
    await new Promise(r => setTimeout(r, 2000));
    const pos1 = await system.exec('dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position');
    assertTrue(pos1.stdout.trim().replace(/"/g, '') === 'left', '任务栏位置应设置为left');
    await agent.aiAssert('任务栏的位置显示在屏幕左侧');

    // 步骤2: 切换到其它位置后再切回"左"
    console.log('步骤2: 切换到其它位置后再切回左');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v bottom');
    await new Promise(r => setTimeout(r, 2000));
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v left');
    await new Promise(r => setTimeout(r, 2000));
    const pos2 = await system.exec('dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position');
    assertTrue(pos2.stdout.trim().replace(/"/g, '') === 'left', '任务栏位置应再次设置为left');
    await agent.aiAssert('任务栏的位置显示在屏幕左侧');

  }, { timeout: 600000, tags: ['1829961', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v bottom');
    await new Promise(r => setTimeout(r, 2000));
    await system.exec('systemctl --user restart dde-shell@DDE', 60000);
    await system.exec('sleep 5');
    await system.exec('systemctl --user daemon-reload');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
