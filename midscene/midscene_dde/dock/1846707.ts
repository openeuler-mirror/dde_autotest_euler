/**
 * 用例 PMSID: 1846707
 * 用例标题: 【任务栏】【显示桌面区域】显示桌面区域通过Dconfig配置隐藏或展现后，重启后都保持不变
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1846707-【任务栏】【显示桌面区域】显示桌面区域通过Dconfig配置隐藏或展现后，重启后都保持不变', () => {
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

  test('1846707-【任务栏】【显示桌面区域】显示桌面区域通过Dconfig配置隐藏或展现后，重启后都保持不变', async ({ device, agent, uos, system }) => {
    // 步骤1: 点击开关项enableShowDesktop，进行关闭
    console.log('步骤1: 通过dconfig关闭enableShowDesktop');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v false');
    await new Promise(r => setTimeout(r, 2000));
    const closed1a = await system.exec("dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop");
    assertTrue(closed1a.stdout.trim() === "false", "关闭后值应为false");
    await agent.aiHover('任务栏最右侧的边界区域(不可向右移动)');
    await agent.aiAssert('展示的TIPS文案不是“显示桌面”');

    // 步骤2: 重启dde-shell后，观察任务栏最右侧区域
    console.log('步骤2: 重启dde-shell后观察任务栏最右侧区域');
    await agent.aiHover('任务栏中间位置');
    await system.exec('systemctl --user restart dde-shell@DDE.service');
    await new Promise(r => setTimeout(r, 8000));
    const closed1b = await system.exec("dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop");
    assertTrue(closed1b.stdout.trim() === "false", "重启后值应保持false");
    await agent.aiHover('任务栏最右侧的边界区域(不可向右移动)');
    await agent.aiAssert('展示的TIPS文案不是“显示桌面”');

    console.log('步骤3: 通过dconfig开启enableShowDesktop');
    await agent.aiHover('任务栏中间位置');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v true');
    await new Promise(r => setTimeout(r, 2000));
    const reopened1 = await system.exec("dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop");
    assertTrue(reopened1.stdout.trim() === "true", "重新开启后值应为true");
    await agent.aiHover('任务栏最右侧的边界区域(不可向右移动)');
    await agent.aiAssert('展示的TIPS文案是“显示桌面”');

    // 步骤4: 再重启dde-shell后，观察任务栏最右侧区域
    console.log('步骤4: 再次重启dde-shell后观察任务栏最右侧区域');
    await agent.aiHover('任务栏中间位置');
    await system.exec('systemctl --user restart dde-shell@DDE.service');
    await new Promise(r => setTimeout(r, 8000));
    const reopened2 = await system.exec("dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop");
    assertTrue(reopened2.stdout.trim() === "true", "重启后值应保持true");
    await agent.aiHover('任务栏最右侧的边界区域(不可向右移动)');
    await agent.aiAssert('展示的TIPS文案是“显示桌面”');
    
  }, { timeout: 600000, tags: ['1846707', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v true 2>/dev/null');
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v true 2>/dev/null');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v left');
    await new Promise(r => setTimeout(r, 1000));
    await uos.showDesktop();
  });
});
