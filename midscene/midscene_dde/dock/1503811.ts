/**
 * 用例 PMSID: 1503811
 * 用例标题: 【任务栏】【快捷面板】快捷操作面板展示-布局排列规则
 * 生成时间: 2026-10-30
 * 用例编写人: UT001707（陈慧）
 *
 */

describe('1503811-【任务栏】【快捷面板】快捷操作面板展示-布局排列规则', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1503811-【任务栏】【快捷面板】快捷操作面板展示-布局排列规则', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));

    // —— 辅助函数：打开快捷面板 ——
    const openPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await new Promise(resolve => setTimeout(resolve, 800));

      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音图标右侧的快捷设置按钮', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await agent.aiAssert('快捷面板已打开，展示的是主界面，能看到大图标类插件、开关类插件，没有返回按钮', { timeout: 10000 });
    };

    // 步骤1：验证默认布局排列规则
    console.log('\n====== 步骤1: 验证默认布局排列规则 ======');
    await openPanel();

    console.log('步骤1.1: 大图标类型插件一行只展示两个');
    await agent.aiAssert(
      '大图标（无线网络、蓝牙）下方的方形图标类插件，第一行是护眼模式、全局搜索、飞行模式共3个，第二行是勿扰模式、截图、录屏、剪贴板共4个,第三行是系统监视器',
      { timeout: 10000 }
    );

    console.log('步骤1.2: 调节区类型插件独立新的一行');
    await agent.aiAssert(
      '快捷面板底部的调节区类型插件（亮度调节条、声音调节条）独立新的一行展示，一行一个',
      { timeout: 10000 }
    );

    console.log('✓ 步骤1: 布局排列规则验证通过');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 1000));

  }, { timeout: 600000, tags: ['1503811', 'level3', 'laptop'] });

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
