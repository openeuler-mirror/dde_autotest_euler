/**
 * 用例 PMSID: 1832759
 * 用例标题: 【任务栏】【右键菜单】任务栏位置上时，右键菜单弹出位置
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

let dockSize = '';

describe('1832759-【任务栏】【右键菜单】任务栏位置上时，右键菜单弹出位置', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件，设置任务栏位置为上');
    dockSize = String((await system.exec(`dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Dock_Size`)).stdout || '').replace(/"/g, '').trim();
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v top');
    await system.exec('systemctl --user restart dde-shell@DDE.service', 60000);
    await new Promise(r => setTimeout(r, 2000));
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1832759-【任务栏】【右键菜单】任务栏位置上时，右键菜单弹出位置', async ({ device, agent, uos, system }) => {
    // 步骤1: 任务栏应用区任意空白区域，右键点击
    console.log('步骤1: 任务栏空白区域右键点击');
    await agent.aiRightClick('任务栏空白区域');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiAssert('右键菜单已向下显示，包含菜单项：模式，位置，状态');

    // 步骤2-4: hover各菜单项验证二级菜单
    console.log('步骤2: hover模式菜单项');
    await agent.aiHover('模式');
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiAssert('二级菜单已相对向右侧展开, 包含菜单项：经典模式和居中模式');

    console.log('步骤3: hover位置菜单项');
    await agent.aiHover('位置');
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiAssert('二级菜单已相对向右侧展开, 包含菜单项：上，下，左，右');

    console.log('步骤4: hover状态菜单项');
    await agent.aiHover('状态');
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiAssert('二级菜单已相对向右侧展开, 包含菜单项：一直显示，一直隐藏和智能隐藏');

    // 步骤5-8: 再次最右侧空白区域右键点击验证
    await agent.aiTap('任务栏空白区域');
    await new Promise(r => setTimeout(r, 1000));
    console.log('步骤5: 再次最右侧区域右键点击任务栏空白区域');

    await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Dock_Size -v 80`);
    await system.exec('systemctl --user restart dde-shell@DDE.service', 60000);
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiRightClick('任务栏右侧托盘区域音量图标下方20px处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiAssert('右键菜单已向下显示，包含菜单项：模式,位置,状态');

    console.log('步骤6: hover模式菜单项');
    await agent.aiHover('模式');
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiAssert('二级菜单已相对向左侧展开, 包含菜单项：经典模式和居中模式');

    console.log('步骤7: hover位置菜单项');
    await agent.aiHover('位置');
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiAssert('二级菜单已相对向左侧展开, 包含菜单项：上，下，左，右');

    console.log('步骤8: hover状态菜单项');
    await agent.aiHover('状态');
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiAssert('二级菜单已相对向左侧展开, 包含菜单项：一直显示，一直隐藏和智能隐藏');

  }, { timeout: 600000, tags: ['1832759', 'level3'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await agent.aiTap('任务栏空白区域');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v bottom');
    await new Promise(r => setTimeout(r, 1000));
    await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Dock_Size -v ${dockSize}`);
    await system.exec('systemctl --user restart dde-shell@DDE.service', 60000);
    await new Promise(r => setTimeout(r, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 恢复任务栏位置为下');
    await uos.showDesktop();
  });
});
