/**
 * 用例 PMSID: 1870073
 * 用例标题: 【任务栏】【快捷面板】快捷面板中打开关机界面正常
 * 生成时间: 2026-10-22
 * 用例编写人: UT001707（陈慧）
 */

describe('1870073-【任务栏】【快捷面板】快捷面板中打开关机界面正常', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 清理可能遮挡桌面的残留进程（输入法属性设置、通知提示等）
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1870073-【任务栏】【快捷面板】快捷面板中打开关机界面正常', async ({ device, agent, uos, system }) => {
    // 框架初始化时会切换输入法并拉起搜狗属性设置窗口，此处再清理一次，避免遮挡桌面
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
    // 步骤1：点击任务栏的快捷设置图标打开快捷面板
    await agent.aiTap('任务栏右下角声音右侧的快捷设置按钮', { deepThink: true });

    // 预期1：快捷面板即时打开并完整展示，底部有控制中心图标和关机图标
    await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await agent.aiAssert('快捷面板已打开并完整展示，底部左侧有控制中心图标，底部右侧有电源关机图标', { timeout: 10000 });

    // 步骤2：点击快捷面板右下角"关机"图标
    await agent.aiTap('快捷面板内右下角的关机图标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 预期2：正常响应打开关机界面，快捷面板即时消失,关机界面各功能图标显示正常，默认焦点在"锁定"，可进行各项点击操作
    await agent.aiAssert('快捷面板已关闭,显示关机界面,界面中央展示关机、重启、待机、休眠、锁屏、注销6个图标按钮,默认焦点在"锁定"图标按钮上');

    // 键盘响应校验：按一次方向键，焦点应移动到另一个图标按钮上，验证界面可正常响应键盘操作
    await device.pressKey('Right');
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiAssert('关机界面中当前有且仅有一个图标按钮处于焦点高亮状态（带边框），且该高亮已不在"锁定"按钮上，说明焦点已通过键盘移动到另一个图标按钮', { timeout: 8000 });
  }, { timeout: 600000, tags: ['1870073', 'level3'] });

  afterEach(async ({ device, agent }) => {
    console.log('3. afterEach: 每个测试后的清理');
    // 点击关机界面空白处关闭，避免残留关机界面影响后续用例
    try {
      const shutdownShown = await agent.aiBoolean('当前显示关机界面');
      if (shutdownShown) {
        await agent.aiTap('关机界面中的空白区域');
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    } catch (e) {
      console.log('清理时未发现关机界面，跳过');
    }
    await device.pressKey('ESC');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    await uos.showDesktop();
    // 恢复跑测前的虚拟桌面
    await system.exec('wmctrl -s 0; exit 0');
  });
});