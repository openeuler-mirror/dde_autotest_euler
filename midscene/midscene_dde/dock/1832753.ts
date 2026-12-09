/**
 * 用例 PMSID: 1832753
 * 用例标题: 【任务栏】【右键菜单】任务栏右键菜单触发区域或入口
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1832753-【任务栏】【右键菜单】任务栏右键菜单触发区域或入口', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1832753-【任务栏】【右键菜单】任务栏右键菜单触发区域或入口', async ({ device, agent, uos, system }) => {
    // 步骤1: 最左侧固定区域，插件图标最上或最下的空白处，右键点击
    console.log('步骤1: 任务栏固定区域空白处右键点击');
    await agent.aiRightClick('任务栏空白区域');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiAssert('任务栏右键菜单已显示，包含菜单项：模式,位置,状态');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));

    // 步骤2: 应用区域的空白处（未驻留应用的部分区域），右键点击
    console.log('步骤2: 任务栏应用区域空白处右键点击');
    await agent.aiRightClick('任务栏最左侧边界处的空白区域');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiAssert('任务栏右键菜单已显示，包含菜单项：位置,状态,模式');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));

    // 步骤3: 托盘区域，各图标最上或最下的空白处（图标hover区域外的），右键点击
    console.log('步骤3: 任务栏托盘区域空白处右键点击');
    await agent.aiRightClick('任务栏右侧托盘区域最下方边界的空白区域');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiAssert('任务栏右键菜单已显示，包含菜单项：状态,模式,位置');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));

  }, { timeout: 600000, tags: ['1832753', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v bottom');
    await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 HideMode i 0`);
    await system.exec('systemctl --user restart dde-shell@DDE', 60000);
    await new Promise(r => setTimeout(r, 2000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
