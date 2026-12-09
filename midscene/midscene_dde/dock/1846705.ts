/**
 * 用例 PMSID: 1846705
 * 用例标题: 【任务栏】【显示桌面区域】显示桌面区域支持Dconfig配置展示和隐藏
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1846705-【任务栏】【显示桌面区域】显示桌面区域支持Dconfig配置展示和隐藏', () => {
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

  test('1846705-【任务栏】【显示桌面区域】显示桌面区域支持Dconfig配置展示和隐藏', async ({ device, agent, uos, system }) => {
    // 步骤1: "显示桌面区域"的Dconfig配置项检查
    console.log('步骤1: 检查enableShowDesktop配置项是否存在且默认开启');
    const result = await system.exec('dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop');
    console.log('enableShowDesktop 当前值: ' + result.stdout);
    assertTrue(result.stdout.trim() === 'true', 'enableShowDesktop默认开启');
    await agent.aiHover('任务栏最右侧的边界区域(不可向右移动)');
    await agent.aiAssert('展示的TIPS文案是“显示桌面”');

    // 步骤2: 点击开关项enableShowDesktop，进行关闭
    console.log('步骤2: 通过dconfig关闭enableShowDesktop');
    await agent.aiHover('任务栏中间位置');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v false');
    await new Promise(r => setTimeout(r, 3000));
    const afterClose = await system.exec('dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop');
    console.log('enableShowDesktop 关闭后值: ' + afterClose.stdout);
    assertTrue(afterClose.stdout.trim() === 'false', 'enableShowDesktop关闭后值应为false');
    await agent.aiHover('任务栏最右侧的边界区域(不可向右移动)');
    await agent.aiAssert('展示的TIPS文案不是“显示桌面”');

    // 步骤3: 再次点击开关项enableShowDesktop，进行开启
    console.log('步骤3: 通过dconfig开启enableShowDesktop');
    await agent.aiHover('任务栏中间位置');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v true');
    await new Promise(r => setTimeout(r, 2000));
    const afterReopen = await system.exec('dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop');
    assertTrue(afterReopen.stdout.trim() === 'true', 'enableShowDesktop重新开启后值应为true');

    // 步骤4: "显示桌面区域"界面检查
    console.log('步骤4: 检查"显示桌面区域"界面可hover和点击');
    await agent.aiHover('任务栏最右侧的边界区域(不可向右移动)');
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方展示tips文案：显示桌面');

  }, { timeout: 600000, tags: ['1846705', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableShowDesktop -v true 2>/dev/null');
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v left');
    await new Promise(r => setTimeout(r, 1000));
    await uos.showDesktop();
  });
});
