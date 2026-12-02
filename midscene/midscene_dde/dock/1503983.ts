/**
 * 用例 PMSID: 1503983
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-点击功能类插件图标响应正常或即时消失
 * 生成时间: 2026-10-22
 * 用例编写人: UT001707（陈慧）
 */

describe('1503983-【任务栏】【快捷面板】快捷面板插件图标操作-点击功能类插件图标响应正常或即时消失', () => {
  // retry helper + DNS 预热（api.modelverse.cn 偶发 EAI_AGAIN）
  const retry = async (fn, system, maxAttempts = 5, delayMs = 10000) => {
    let lastErr = null;
    for (let i = 0; i < maxAttempts; i++) {
      try { return await fn(); }
      catch (e) {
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

  test('1503983-【任务栏】【快捷面板】快捷面板插件图标操作-点击功能类插件图标响应正常或即时消失', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // —— 辅助函数（严格对齐 1850127 跑通过的实现）——

    // 确定性判断快捷面板是否展开（panelpopup 展开约 330x470，收起时残留 10x10）
    const isPanelOpen = async () => {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      return ((r.stdout || '').split('\n')).some(line => {
        if (!line.includes('dde-shell/panelpopup')) return false;
        const m = line.match(/(\d+)x(\d+)/);
        return !!m && Number(m[1]) >= 200 && Number(m[2]) >= 250;
      });
    };

    // 清理误点打开的意外窗口：点托盘输入法图标会拉起“输入法设置”，残留窗口会抢焦点并遮挡断言
    const cleanupStrayWindows = async () => {
      await system.exec('wmctrl -c 输入法设置 2>/dev/null; wmctrl -c 属性设置 2>/dev/null; pkill -f fcitx5-configtool 2>/dev/null; true');
      await new Promise(resolve => setTimeout(resolve, 300));
    };

    // 打开快捷面板（1850127 同款）
    // 关键: aiTap prompt 用短描述 '任务栏右下角声音图标'（两阶段定位更稳）
    const openPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 800));
      for (let t = 0; t < 3; t++) {
        await retry(() => agent.aiTap('任务栏右下角声音图标', { deepThink: true }), system);
        await new Promise(resolve => setTimeout(resolve, 1000));
        if (await isPanelOpen()) break;
        console.log(`  ⚠ 快捷面板未展开（可能误点了托盘输入法图标），清理意外窗口后重试 ${t + 1}/3`);
        await cleanupStrayWindows();
        await device.pressKey('ESC');
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await retry(() => agent.aiAssert('快捷面板已打开并完整展示，插件图标清晰可见，能看到大图标类、开关类插件，没有返回按钮', { timeout: 10000 }), system);
    };

    // 关闭当前插件（1850127 同款）: ESC×2 → closeWindow → killall → showDesktop
    // 关键: 必须调 showDesktop 让桌面回到干净状态，否则第 2 轮 openPanel 会受干扰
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

    // —— 功能类插件列表（左键点击会拉起外部工具 + 面板消失）——
    // 参考快捷面板布局:
    //   Row1: 无线网络 | 护眼模式(眼睛+星星) | 蓝牙
    //   Row2: 勿扰模式(月亮) | 截图 | 录屏 | 全局搜索(放大镜) | 飞行模式
    //   Row3: 剪切板 | 系统监视器(心电图)
    const plugins = [
      {
        name: '截图',
        // Row2：勿扰模式右边 = 截图图标
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、月亮形状勿扰模式图标右边的那个截图插件图标',
        postClickDesc: '在屏幕中央偏左的空白桌面位置，用鼠标左键点击并拖动一小段距离（选中一个截图区域），然后松开鼠标',
        assertText: '快捷面板已收起，截图区域已被选中，屏幕上弹出截图编辑悬浮工具栏（包含保存、复制、关闭等按钮）',
        kills: ['killall deepin-screenshot 2>/dev/null || true'],
      },
      {
        name: '录屏',
        // Row2：截图右边 = 录屏图标
        actionDesc: '用鼠标左键点击屏幕右侧快捷面板里、截图图标右边的录屏插件图标',
        postClickDesc: '在屏幕中央偏左的空白桌面位置，用鼠标左键点击并拖动一小段距离（选中一个录屏区域），然后松开鼠标',
        assertText: '快捷面板已消失，录屏区域已被选中，屏幕上弹出录屏编辑悬浮工具栏',
        kills: ['killall deepin-screen-recorder 2>/dev/null || true'],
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

    // —— 依次遍历每个插件（循环结构严格对齐 1850127）——
    for (let i = 0; i < plugins.length; i++) {
      const plugin = plugins[i];
      console.log(`\n====== 第 ${i + 1} 轮：测试【${plugin.name}】插件左键响应 ======`);

      // 点击插件 -> 断言；断言失败时清理误开的窗口（如“输入法设置”）并重新打开面板再点一次
      let verified = false;
      let lastErr = null;
      for (let attempt = 1; attempt <= 2 && !verified; attempt++) {
        await cleanupStrayWindows();

        // 1. 打开快捷面板
        await openPanel();

        // 2. 左键点击插件图标（用 aiAction 绕过 aiTap 两阶段定位 bug）
        console.log(`步骤 ${i + 1}.${attempt}.1: 左键点击【${plugin.name}】插件图标`);
        await retry(() => agent.aiAction(plugin.actionDesc), system);
        await new Promise(resolve => setTimeout(resolve, 2000));

        // 3. 截图/录屏启动后需要选中一个区域（拖动鼠标）
        if (plugin.postClickDesc) {
          console.log(`步骤 ${i + 1}.${attempt}.2: 【${plugin.name}】启动后选中一个区域`);
          await retry(() => agent.aiAction(plugin.postClickDesc), system);
          await new Promise(resolve => setTimeout(resolve, 2500));
        }

        // 4. 断言：面板消失 + 工具界面出现
        console.log(`步骤 ${i + 1}.${attempt}.${plugin.postClickDesc ? '3' : '2'}: 断言【${plugin.name}】界面状态`);
        try {
          await retry(() => agent.aiAssert(plugin.assertText, { timeout: 15000 }), system, 2, 5000);
          verified = true;
        } catch (e) {
          lastErr = e;
          console.log(`  ⚠ 【${plugin.name}】第 ${attempt} 次点击后断言未通过: ${String(e.message || e).slice(0, 120)}`);
        }
      }
      if (!verified) throw lastErr;
      console.log(`✓ 【${plugin.name}】状态断言通过`);

      // 5. 关闭工具进程和面板（关键: showDesktop 让桌面回到干净状态）
      console.log(`步骤 ${i + 1}.4: 关闭【${plugin.name}】工具`);
      await closeCurrentPluginPage(plugin.kills);
      console.log(`✓ 【${plugin.name}】工具已关闭`);
    }

    console.log('\n====== 全部 4 个功能类插件点击测试完成 ======');
  }, { timeout: 1200000, tags: ['1503983', 'level3', 'laptop'] });

  afterEach(async ({ device, agent }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 2200));
    try { await uos.closeCurrentWindow(); } catch (e) { /* 忽略 */ }
    await new Promise(resolve => setTimeout(resolve, 200));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件 — 兜底 killall 所有可能残留的进程');
    try { await system.exec('killall deepin-screenshot 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('killall deepin-screen-recorder 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('killall dde-grand-search 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('killall deepin-system-monitor 2>/dev/null || true'); } catch (e) {}

    await device.pressKey('ESC');
    await uos.showDesktop();
    await system.exec('wmctrl -s 0; exit 0');
  });
});
