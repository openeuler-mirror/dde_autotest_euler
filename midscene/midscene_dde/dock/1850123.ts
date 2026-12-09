/**
 * 用例 PMSID: 1850123
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-逐左键点击各插件图标断言响应正常
 * 生成时间: 2026-10-22
 * 用例编写人: UT001707（陈慧）
 */

describe('1850123-【任务栏】【快捷面板】快捷面板插件图标操作-逐左键点击各插件图标断言响应正常', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1850123-【任务栏】【快捷面板】快捷面板插件图标操作-逐左键点击各插件图标断言响应正常', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));

    // —— 辅助函数 ——

    // 打开快捷面板：ESC 复位 → 点击图标（最多重试 3 次） → 清理弹窗 → 断言已打开
    const openPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 800));
      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音右边的快捷设置按钮', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await agent.aiAssert('快捷面板已打开并完整展示，插件图标清晰可见', { timeout: 10000 });
    };

    // —— 插件列表 ——
    // type 含义:
    //   'arrow'    = 点 > 进入二级窗口，断言后点返回按钮关闭（网络、蓝牙）
    //   'toggle'   = 点图标开/关切换，断言开启后再点一次关掉（勿扰、护眼模式）
    //   'toggle_only' = 只断言关闭状态（网络和蓝牙本身是开关类，但这里走 > 进入二级窗口，所以不用这个）
    const plugins = [
      {
        name: '网络',
        type: 'arrow',
        tapDesc: '快捷面板中网络插件条目右侧的 > 箭头按钮',
        assertText: '快捷面板内展示了网络界面，左上角有返回按钮',
        closeDesc: '快捷面板内左上角的返回按钮',
        closeAssert: '回到了快捷面板主界面，左上角没有返回按钮',
      },
      {
        name: '蓝牙',
        type: 'arrow',
        tapDesc: '快捷面板中蓝牙插件条目右侧的 > 箭头按钮',
        assertText: '快捷面板内展示了蓝牙界面，左上角有返回按钮',
        closeDesc: '快捷面板内左上角的返回按钮',
        closeAssert: '回到了快捷面板主界面，左上角没有返回按钮',
      },
      {
        name: '护眼模式',
        type: 'toggle',
        tapDesc: '快捷面板中的护眼模式图标',
        assertText: '护眼模式已开启，快捷面板保持展示没有消失，护眼模式图标处于高亮/开启状态',
      },
      {
        name: '勿扰模式',
        type: 'toggle',
        tapDesc: '快捷面板中的勿扰模式图标',
        assertText: '勿扰模式已开启，快捷面板保持展示没有消失，勿扰模式图标处于高亮/开启状态',
      },
    ];

    // —— 依次遍历每个插件 ——
    for (let i = 0; i < plugins.length; i++) {
      const plugin = plugins[i];
      console.log(`\n====== 第 ${i + 1} 轮：测试【${plugin.name}】======`);

      // 1. 打开快捷面板
      await openPanel();

      // 2. 点击插件（打开 / 进入二级窗口）
      console.log(`步骤 ${i + 1}.1: 点击【${plugin.name}】`);
      await agent.aiTap(plugin.tapDesc, { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1500));

      // 3. 断言打开成功
      console.log(`步骤 ${i + 1}.2: 断言【${plugin.name}】已打开`);
      await agent.aiAssert(plugin.assertText, { timeout: 10000 });
      console.log(`✓ 【${plugin.name}】断言通过`);

      // 4. 关闭（两种方式）
      if (plugin.type === 'arrow') {
        // 二级窗口类：点返回按钮
        console.log(`步骤 ${i + 1}.3: 点击返回按钮关闭【${plugin.name}】二级窗口`);
        await agent.aiTap(plugin.closeDesc, { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1200));
        await agent.aiAssert(plugin.closeAssert, { timeout: 8000 });
        console.log(`✓ 【${plugin.name}】二级窗口已关闭`);
      } else if (plugin.type === 'toggle') {
        // 开关类：再点一次图标关掉
        console.log(`步骤 ${i + 1}.3: 再次点击【${plugin.name}】关闭它`);
        await agent.aiTap(plugin.tapDesc, { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1200));
        await agent.aiAssert(`【${plugin.name}】已关闭，快捷面板保持展示没有消失，图标不再高亮`, { timeout: 8000 });
        console.log(`✓ 【${plugin.name}】已关闭`);
      }

      // 关掉面板，准备下一轮（让 openPanel 在干净的面板上开始）
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 800));
    }

    console.log('\n====== 全部 5 个插件测试完成 ======');
  }, { timeout: 1200000, tags: ['1850123', 'level3', 'laptop'] });

  afterEach(async ({ device, agent }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    // 兜底：确保勿扰/飞行模式/护眼模式这些开关类插件最终是关闭状态
    console.log('兜底清理：确保所有开关类插件处于关闭状态');
    try {
      await uos.showDesktop();
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await agent.aiTap('任务栏右下角声音图标右侧的快捷设置图标', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1500));
      // 如果勿扰模式是开着的，关掉它
      const doNotDisturbOn = await agent.aiBoolean('快捷面板中勿扰模式图标处于高亮/开启状态');
      if (doNotDisturbOn) {
        await agent.aiTap('快捷面板中的勿扰模式图标', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 800));
        console.log('✓ 兜底：勿扰模式已关闭');
      }
      const flightModeOn = await agent.aiBoolean('快捷面板中飞行模式图标处于高亮/开启状态');
      if (flightModeOn) {
        await agent.aiTap('快捷面板中的飞行模式图标', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 800));
        console.log('✓ 兜底：飞行模式已关闭');
      }
      const eyeCareOn = await agent.aiBoolean('快捷面板中护眼模式图标处于高亮/开启状态');
      if (eyeCareOn) {
        await agent.aiTap('快捷面板中的护眼模式图标', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 800));
        console.log('✓ 兜底：护眼模式已关闭');
      }
      await device.pressKey('ESC');
    } catch (e) {
      console.warn('afterAll 兜底关闭开关时出错（可能面板未打开），忽略:', e.message);
    }
    await uos.showDesktop();
    await system.exec('wmctrl -s 0; exit 0');
  });
});
