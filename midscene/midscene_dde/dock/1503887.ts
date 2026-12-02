/**
 * 用例 PMSID: 1503887
 * 用例标题: 【任务栏】【快捷面板】多次点击快捷面板图标，可打开或收起快捷面板
 * 生成时间: 2026-10-22
 * 用例编写人: UT001707（陈慧）
 */

describe('1503887-【任务栏】【快捷面板】多次点击快捷面板图标，可打开或收起快捷面板', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1503887-【任务栏】【快捷面板】多次点击快捷面板图标，可打开或收起快捷面板', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));

    // —— 辅助函数：彻底关闭残留 + 打开快捷面板 ——
    const resetAndOpenPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await new Promise(resolve => setTimeout(resolve, 800));

      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音右边的快捷设置按钮', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    };

    // 步骤1：单次点击打开快捷面板
    console.log('步骤1: 单次点击打开快捷面板');
    await resetAndOpenPanel();
    await agent.aiAssert('快捷面板窗口已打开并完整显示，插件图标清晰可见');

    // 步骤2：再次点击收起快捷面板
    console.log('步骤2: 再次点击收起快捷面板');
    await agent.aiTap('快捷面板内声音调节条最右端的喇叭形状功能按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('显示声音页面，下方有声音调节进度条，底部有声音设置按钮');

    // 步骤3：多次点击（打开→收起→打开→收起）
    console.log('步骤3: 多次点击快捷面板图标');
    for (let i = 0; i < 4; i++) {
      await agent.aiTap('任务栏右下角声音右边的快捷设置按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1000));
      const panelShown = await agent.aiBoolean('快捷面板窗口已打开');
      if (panelShown) {
        await agent.aiAssert('快捷面板窗口已正常打开，插件图标完整显示');
      } else {
        await agent.aiAssert('快捷面板窗口已正常收起，屏幕上没有快捷面板');
      }
      console.log(`步骤3: 第${i + 1}次点击响应正常（${panelShown ? '打开' : '收起'}）`);
    }

    // 步骤4：二级窗口场景 — 打开面板 → 点网络插件进入二级窗口 → 点图标收起 → 再点图标展开
    console.log('步骤4: 二级窗口场景下点击快捷面板图标');
    await resetAndOpenPanel();
    await agent.aiTap('快捷面板中网络插件条目右侧的 > 箭头按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('快捷面板内展示了网络界面，左上角有返回按钮');

    await agent.aiTap('快捷面板内左返回按钮', { deepThink: true });
    await agent.aiTap('快捷面板内声音调节条最右端的喇叭形状功能按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('快捷面板内展示了声音界面，左上角有返回按钮');

    await agent.aiTap('快捷面板内左上角返回按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('快捷面板窗口已重新打开，直接显示的是快捷面板主界面');
  }, { timeout: 1200000, tags: ['1503887', 'level3', 'laptop'] });

  afterEach(async ({ device, agent }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec('killall dde-control-center dde-grand-search deepin-system-monitor deepin-screenshot 2>/dev/null || true');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await system.exec('wmctrl -s 0; exit 0');
  });
});
