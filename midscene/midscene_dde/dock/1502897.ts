/**
 * 用例 PMSID: 1502897
 * 用例标题: 【任务栏】【快捷面板】打开快捷面板后，再快捷键调出窗口后会失焦关闭
 * 生成时间: 2026-11-06
 * 用例编写人: UT001707（陈慧）
 */

describe('1502897-【任务栏】【快捷面板】打开快捷面板后，再快捷键调出窗口后会失焦关闭', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 清理残留窗口，避免影响失焦断言
    await system.exec('killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true');
    // 优先打开文件管理器和控制中心，启动后最小化到任务栏（验证快捷面板失焦关闭的场景）
    await system.exec('nohup dde-file-manager >/dev/null 2>&1 & disown');
    await agent.aiTap('文件管理器页面右上角汉堡菜单右侧的最小化按钮', { deepThink: true });
    await system.exec('/usr/bin/dde-control-center --show %f');;
    await agent.aiTap('控制中心页面右上角汉堡菜单右侧的最小化按钮', { deepThink: true });
    // 逐个最小化到任务栏
    await system.exec('DISPLAY=:0 xdotool search --class "dde-file-manager" windowminimize 2>/dev/null || true');
    await system.exec('DISPLAY=:0 xdotool search --class "dde-control-center" windowminimize 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 800));
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1502897-【任务栏】【快捷面板】打开快捷面板后，再快捷键调出窗口后会失焦关闭', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();

    const openPanel = async () => {
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 500));
      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音图标右侧的快捷设置按钮', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1200));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
      await agent.aiAssert('快捷面板已打开并完整展示，能看到大图标类、开关类插件，没有返回按钮', { timeout: 10000 });
    };

    // 五个快捷键依次验证：调出对应窗口后，快捷面板应失焦关闭
    const shortcuts = [
      {
        name: '启动器',
        keyCmd: 'xdotool key super',
        targetAssert: '屏幕上正常打开了启动器，快捷面板窗口已关闭',
        cleanup: async () => { await device.pressKey('Escape'); },
      },
      {
        name: '剪贴板',
        keyCmd: 'xdotool key super+v',
        targetAssert: '屏幕右侧正常打开了剪贴板管理器窗口，快捷面板窗口已关闭',
        cleanup: async () => { await system.exec('killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true'); },
      },
      {
        name: '通知中心',
        keyCmd: 'xdotool key super+m',
        targetAssert: '屏幕右侧正常打开了通知中心窗口，快捷面板窗口已关闭',
        cleanup: async () => { await device.pressKey('Escape'); },
      },
      {
        name: '终端',
        keyCmd: 'xdotool key ctrl+alt+t',
        targetAssert: '屏幕上正常打开了终端窗口，快捷面板窗口已关闭',
        cleanup: async () => { try { await uos.closeCurrentWindow(); } catch (e) { /* 忽略 */ } },
      },
      {
        name: '切换应用窗口',
        keyCmd: 'xdotool key alt+Tab',
        targetAssert: '屏幕上正常切换到其它应用窗口，快捷面板窗口已关闭',
        cleanup: async () => { await device.pressKey('Escape'); },
      },
    ];

    for (let i = 0; i < shortcuts.length; i++) {
      const s = shortcuts[i];
      console.log(`\n====== 步骤${i + 1}: 快捷键调出【${s.name}】，快捷面板窗口已关闭 ======`);
      await openPanel();
      await system.exec(s.keyCmd);
      await new Promise(resolve => setTimeout(resolve, 1200));
      await agent.aiAssert(s.targetAssert, { timeout: 30000 });
      console.log(`步骤${i + 1} PASS`);
      await s.cleanup();
      await new Promise(resolve => setTimeout(resolve, 800));
      await uos.showDesktop();
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    console.log('\n====== 全部 5 个快捷键验证完成 ======');
  }, { timeout: 600000, tags: ['1502897', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec('killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true');
    // 关闭前置打开的文件管理器和控制中心
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 800));
    await device.pressKey('Escape');
    await uos.showDesktop();
  });
});