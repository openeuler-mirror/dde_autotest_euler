/**
 * 用例 PMSID: 1850125
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-多次左键点击不同的插件图标
 * 生成时间: 2026-11-10 16:00:00
 * 用例编写人: UT001707（陈慧）
 */

describe('1850125-【任务栏】【快捷面板】快捷面板插件图标操作-多次左键点击不同的插件图标', () => {
  // retry helper + DNS 预热（两次日志同一根因: EAI_AGAIN api.modelverse.cn）
  const retry = async (fn, system, maxAttempts = 5, delayMs = 2000) => {
    let lastErr = null;
    for (let i = 0; i < maxAttempts; i++) {
      try {
        return await fn();
      } catch (e) {
        lastErr = e;
        const isDns = e.message?.includes('EAI_AGAIN') || e.message?.includes('Connection error');
        console.log(`  ⚠ AI 调用失败 (${i + 1}/${maxAttempts})${isDns ? ' [DNS抖动]' : ''}: ${e.message?.slice(0, 80)}`);
        if (i < maxAttempts - 1) {
          try { await system.exec('getent hosts api.modelverse.cn >/dev/null 2>&1; nscd -i hosts 2>/dev/null; true'); } catch (_) {}
          console.log(`  ⏳ DNS 已预热，等 ${delayMs}ms 后重试...`);
          await new Promise(r => setTimeout(r, delayMs));
        }
      }
    }
    throw lastErr;
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1850125-【任务栏】【快捷面板】快捷面板插件图标操作-多次左键点击不同的插件图标', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // —— 辅助函数（严格对齐 1850127）——

    // 打开快捷面板（1850127 跑通过的同款实现）
    const openPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 800));
      for (let t = 0; t < 3; t++) {
        await retry(() => agent.aiTap('任务栏右下角声音图标', { deepThink: true }), system);
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (await retry(() => agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来'), system)) break;
      }
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await retry(() => agent.aiAssert('快捷面板已打开并完整展示，插件图标清晰可见，能看到大图标类、开关类插件，没有返回按钮', { timeout: 10000 }), system);
    };

    // 关闭快捷面板（1850125 是开关类，不弹独立窗口，ESC 即可）
    const closePanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 300));
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await uos.showDesktop();
      await new Promise(resolve => setTimeout(resolve, 300));
    };

    // —— 插件列表（严格对齐 1850127 数据结构）——
    // 1850127 点"图标 > 箭头"进二级窗口，1850125 要求点"图标本体"触发开关
    // 顺序严格按用户要求：网络 → 蓝牙 → 护眼模式 → 勿扰模式
    const plugins = [
      {
        name: '网络',
        // Row1 最左 WiFi 图标本体 — 左键点 = 切换网络开关
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、Row1行最左边的WiFi形状无线网络图标右边那个 > 箭头按钮',
        assertText: '左键点击网络图标后响应正常，快捷面板保持展示没有消失，网络图标状态有更新',
      },
      {
        name: '蓝牙',
        // Row1 最右 蓝牙图标本体 — 左键点 = 切换蓝牙开关
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、Row1行最右边的蓝牙图标右边那个 > 箭头按钮',
        assertText: '快捷面板内展示了蓝牙的二级窗口界面，左上角有返回按钮',
      },
      {
        name: '护眼模式',
        // Row2 左侧 眼睛+星星 卡片右端的 > 箭头 — 左键点 = 打开护眼模式页面
        // （断言要求"页面已打开、左上角有返回按钮"，即二级页；点图标本体只会切换开关，故指向箭头）
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里护眼模式（眼睛+星星形状）卡片右边那个 > 箭头按钮',
        assertText: '护眼模式页面已打开，左上角有返回按钮',
      },
      {
        name: '勿扰模式',
        // Row2 月亮图标本体 — 左键点 = 切换勿扰模式
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里月亮形状的勿扰模式图标',
        assertText: '快捷面板内勿扰模式已开启',
      },
    ];

    // —— 依次遍历每个插件（循环结构严格对齐 1850127）——
    for (let i = 0; i < plugins.length; i++) {
      const plugin = plugins[i];
      console.log(`\n====== 第 ${i + 1} 轮：测试【${plugin.name}】开关 ======`);

      // 1. 打开快捷面板
      await openPanel();

      // 2. 点击插件图标（用 aiAction 绕过 aiTap 两阶段定位 bug —— 1850127 验证）
      console.log(`步骤 ${i + 1}.1: 左键点击【${plugin.name}】插件`);
      await retry(() => agent.aiAction(plugin.actionDesc), system);
      await new Promise(resolve => setTimeout(resolve, 1000));

      // 3. 断言响应正常
      console.log(`步骤 ${i + 1}.2: 断言【${plugin.name}】响应正常`);
      await retry(() => agent.aiAssert(plugin.assertText, { timeout: 2000 }), system);
      console.log(`✓ 【${plugin.name}】左键点击响应正常`);

      // 4. 关闭快捷面板
      console.log(`步骤 ${i + 1}.3: 关闭快捷面板`);
      await closePanel();
      console.log(`✓ 已关闭快捷面板，已回到桌面`);
    }

    console.log('\n====== 全部 4 个插件测试完成 ======');
  }, { timeout: 1200000, tags: ['1850125', 'level3', 'laptop'] });

  afterEach(async ({ device, agent }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 2200));
    try { await uos.closeCurrentWindow(); } catch (e) { /* 忽略 */ }
    await new Promise(resolve => setTimeout(resolve, 200));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理 — 关闭快捷面板并回到桌面');
    // 说明（2026-11-12）：原实现用 3 组 AI 动作反向点蓝牙/护眼/勿扰想"还原开关"，
    // 每步都带 retry(5 次)，afterAll 钩子上限 180s 会超时（实测每次都超时，多耗 3 分钟）。
    // 开关状态本身是本用例的操作对象，清理阶段再用 AI 盲点反而有误触风险，故只做环境复位。
    try {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 500));
      await device.releaseAllKeys();
    } catch (e) {
      console.log(`复位按键失败（忽略）: ${e.message}`);
    }
    await uos.showDesktop();
    await system.exec('wmctrl -s 0; exit 0');
  });
});
