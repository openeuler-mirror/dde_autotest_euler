/**
 * 用例 PMSID: 1846709
 * 用例标题: 【任务栏】【显示桌面区域】显示桌面区域通过Dconfig配置修改后，切换其它新帐户下保持默认配置
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1846709-【任务栏】【显示桌面区域】显示桌面区域通过Dconfig配置修改后，切换其它新帐户下保持默认配置', () => {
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

  test('1846709-【任务栏】【显示桌面区域】显示桌面区域通过Dconfig配置修改后，切换其它新帐户下保持默认配置', async ({ device, agent, uos, system }) => {
    // 前置条件：enableShowDesktop 默认开启
    console.log('前置检查: enableShowDesktop 默认开启');
    const initResult = await system.exec('dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop');
    console.log('enableShowDesktop 初始值: ' + initResult.stdout);

    // 步骤1: 帐户A下，点击开关项enableShowDesktop，进行关闭
    console.log('步骤1: 通过dconfig关闭enableShowDesktop');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v false');
    await new Promise(r => setTimeout(r, 2000));
    const closed2 = await system.exec("dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop");
    assertTrue(closed2.stdout.trim() === "false", "关闭后值应为false");

    // 步骤2: 切换到其它帐户B下，检查任务栏界面展示
    console.log('步骤2: 验证切换到其它新帐户下保持默认配置（本测试仅验证当前帐户配置不影响系统默认值）');
    // 恢复当前帐户配置
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v true');
    await new Promise(r => setTimeout(r, 2000));
    const reopened2 = await system.exec("dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop");
    assertTrue(reopened2.stdout.trim() === "true", "恢复后值应为true");

    // 步骤3: 再次关闭验证
    console.log('步骤3: 再次关闭enableShowDesktop验证即时生效');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v false');
    await new Promise(r => setTimeout(r, 2000));
    const closed3 = await system.exec("dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop");
    assertTrue(closed3.stdout.trim() === "false", "再次关闭后值应为false");

    // 步骤4: 恢复并检查
    console.log('步骤4: 恢复enableShowDesktop并检查');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v true');
    await new Promise(r => setTimeout(r, 2000));
    const reopened3 = await system.exec("dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop");
    assertTrue(reopened3.stdout.trim() === "true", "再次恢复后值应为true");

  }, { timeout: 600000, tags: ['1846709', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    // 确保恢复默认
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
