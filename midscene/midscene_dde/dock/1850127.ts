/**
 * 用例 PMSID: 1850127
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-逐一点击各插件打开对应页面后关闭
 * 生成时间: 2026-10-22
 * 用例编写人: UT001707（陈慧）
 */

describe('1850127-【任务栏】【快捷面板】快捷面板插件图标操作-逐一点击各插件打开对应页面后关闭', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1850127-【任务栏】【快捷面板】快捷面板插件图标操作-逐一点击各插件打开对应页面后关闭', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // —— 辅助函数 ——

    // 打开快捷面板（和 1503983/1504015 统一）
    const openPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 800));
      for (let t = 0; t < 3; t++) {
        // 简化：项目里 10+ 老用例统一用"任务栏右下角声音图标"打开面板
        await agent.aiTap('任务栏右下角声音图标', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await agent.aiAssert('快捷面板已打开并完整展示，插件图标清晰可见，能看到大图标类、开关类插件，没有返回按钮', { timeout: 10000 });
    };

    // 关闭当前已打开的插件页面：ESC 关二级窗口/搜索框 → closeWindow → killall 兜底 → showDesktop
    const closeCurrentPluginPage = async (killCmds = []) => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 200));
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 300));
      try { await uos.closeCurrentWindow(); } catch (e) { /* 无窗口可关时忽略 */ }
      await new Promise(resolve => setTimeout(resolve, 200));
      for (const cmd of killCmds) {
        try { await system.exec(cmd); } catch (e) { /* 忽略 */ }
      }
      await new Promise(resolve => setTimeout(resolve, 300));
      await uos.showDesktop();
      await new Promise(resolve => setTimeout(resolve, 200));
    };

    // —— 插件列表 ——
    // 参考快捷面板布局:
    //   Row1(大图标): 无线网络 | 护眼模式(眼睛+星星) | 蓝牙
    //   Row2(开关+功能): 勿扰模式(月亮) | 截图 | 录屏 | 全局搜索(放大镜) | 飞行模式
    //   Row3(功能): 剪切板 | 系统监视器(心电图)
    //   Row4: 亮度调节条（右端笔记本形状按钮）
    //   Row5: 声音调节条
    //
    // 注意：网络/蓝牙点 > 箭头进入二级窗口（arrow 类），
    // 剪切板/全局搜索/系统监视器点图标会拉起独立应用（独立进程类）
    // 亮度点右端笔记本按钮进入亮度面板（面板内二级窗口类）
    const plugins = [
      {
        name: '网络',
        // 点图标本体也能进二级窗口，但点 > 箭头更直接
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、Row1行最左边的WiFi形状无线网络图标右边那个 > 箭头按钮',
        assertText: '快捷面板内展示了无线网络的二级窗口界面，左上角有返回按钮',
        kills: [],
      },
      {
        name: '蓝牙',
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、Row1行最右边的蓝牙图标右边那个 > 箭头按钮',
        assertText: '快捷面板内展示了蓝牙的二级窗口界面，左上角有返回按钮',
        kills: [],
      },
      {
        name: '亮度',
        // Row4 亮度调节条右端的笔记本形状按钮（已在 dock/1502993 里被验证过）
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、倒数第二行亮度调节条右端的笔记本形状功能按钮',
        assertText: '快捷面板里弹出了亮度面板，能看到亮度滑块、显示设置等项',
        kills: [],
      },
      {
        name: '剪切板',
        // Row3 左边：剪切板（右边是系统监视器）
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、Row3行左边的剪切板插件图标',
        assertText: '快捷面板已消失，屏幕上打开了剪切板管理器窗口',
        kills: ['killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true'],
      },
      {
        name: '全局搜索',
        // Row2：放大镜形状，独有的视觉特征
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、放大镜形状的全局搜索插件图标',
        assertText: '快捷面板已消失，屏幕上出现了全局搜索框，可以正常输入和搜索',
        kills: ['killall dde-grand-search 2>/dev/null || true'],
      },
      {
        name: '系统监视器',
        // Row3 右边：心电图/灯泡形状
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、Row3行右边的心电图形状系统监视器插件图标',
        assertText: '快捷面板已消失，屏幕上打开了系统监视器窗口',
        kills: ['killall deepin-system-monitor 2>/dev/null || true'],
      },
    ];

    // —— 依次遍历每个插件 ——
    for (let i = 0; i < plugins.length; i++) {
      const plugin = plugins[i];
      console.log(`\n====== 第 ${i + 1} 轮：测试【${plugin.name}】插件 ======`);

      // 1. 打开快捷面板
      await openPanel();

      // 2. 点击插件图标（用 aiAction 绕过 aiTap 两阶段定位 bug）
      console.log(`步骤 ${i + 1}.1: 点击【${plugin.name}】插件`);
      await agent.aiAction(plugin.actionDesc);
      await new Promise(resolve => setTimeout(resolve, 1000));

      // 3. 断言页面展示正常
      console.log(`步骤 ${i + 1}.2: 断言【${plugin.name}】页面正常`);
      await agent.aiAssert(plugin.assertText, { timeout: 50000 });
      console.log(`✓ 【${plugin.name}】页面展示正常`);

      // 4. 关闭当前已打开的插件页面
      console.log(`步骤 ${i + 1}.3: 关闭【${plugin.name}】页面`);
      await closeCurrentPluginPage(plugin.kills);
      console.log(`✓ 【${plugin.name}】页面已关闭，已回到桌面`);
    }

    console.log('\n====== 全部 6 个插件测试完成 ======');
  }, { timeout: 1200000, tags: ['1850127', 'level3', 'laptop'] });

  afterEach(async ({ device, agent }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 2200));
    try { await uos.closeCurrentWindow(); } catch (e) { /* 忽略 */ }
    await new Promise(resolve => setTimeout(resolve, 200));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件 — 兜底 killall 所有可能残留的进程');
    try { await system.exec('killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('killall dde-grand-search 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('killall deepin-system-monitor 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('killall dde-control-center 2>/dev/null || true'); } catch (e) {}

    await device.pressKey('ESC');
    await uos.showDesktop();
    await system.exec('wmctrl -s 0; exit 0');
  });
});
