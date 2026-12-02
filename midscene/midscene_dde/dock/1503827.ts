/**
 * 用例 PMSID: 1503827
 * 用例标题: 【任务栏】【快捷面板】快捷操作面板插件展示-最少插件数展示效果
 * 生成时间: 2026-10-30
 * 用例编写人: UT001707（陈慧）
 */

describe('1503827-【任务栏】【快捷面板】快捷操作面板插件展示-最少插件数展示效果', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; killall deepin-music 2>/dev/null || true; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1503827-【任务栏】【快捷面板】快捷操作面板插件展示-最少插件数展示效果', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; killall deepin-music 2>/dev/null || true; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));

    const openPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await new Promise(resolve => setTimeout(resolve, 800));
      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音图标', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    };

    // 步骤1：打开面板验证最少插件展示
    console.log('\n====== 步骤1: 打开快捷面板验证最少插件数展示效果 ======');
    await openPanel();

    await agent.aiAssert(
      '快捷面板已打开，界面展示效果和排列正常，没有空行，插件图标排列整齐有序',
      { timeout: 10000 }
    );
    console.log('✓ 步骤1: 最少插件场景布局正常');

    await agent.aiAssert(
      '快捷面板中能看到声音调节区（有声音调节条和喇叭按钮）和亮度调节区（有亮度调节条），以及功能类插件图标',
      { timeout: 10000 }
    );
    console.log('✓ 步骤1: 调节区和功能类插件展示正常');

    // 步骤2：当前分辨率/缩放下面板展示正常
    console.log('\n====== 步骤2: 当前缩放下面板展示正常 ======');
    await agent.aiAssert(
      '快捷面板大小适中，插件排列整齐，没有因缩放导致的错位或重叠',
      { timeout: 10000 }
    );
    console.log('✓ 步骤2: 当前缩放下展示正常');

    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 1000));

  }, { timeout: 600000, tags: ['1503827', 'level3', 'laptop'] });

  afterEach(async ({ device, agent }) => {
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 800));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
    await system.exec('wmctrl -s 0; exit 0');
  });
});
