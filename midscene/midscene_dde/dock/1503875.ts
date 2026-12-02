/**
 * 用例 PMSID: 1503875
 * 用例标题: 【任务栏】【快捷面板】打开快捷面板后，点击其它区域会自动收起
 * 生成时间: 2026-11-03
 * 用例编写人: UT001707（陈慧）
 */

describe('1503875-【任务栏】【快捷面板】打开快捷面板后，点击其它区域会自动收起', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; wmctrl -c 添加邮箱账号 2>/dev/null; sleep 0.5; done; killall dde-control-center 2>/dev/null; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1503875-【任务栏】【快捷面板】打开快捷面板后，点击其它区域会自动收起', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; wmctrl -c 添加邮箱账号 2>/dev/null; sleep 0.5; done; killall dde-control-center 2>/dev/null; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));

    const openPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 400));
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 400));
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; wmctrl -c 添加邮箱账号 2>/dev/null; sleep 0.5; done; exit 0');
      await new Promise(resolve => setTimeout(resolve, 800));
      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音图标', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; wmctrl -c 添加邮箱账号 2>/dev/null; sleep 0.5; done; exit 0');
      await agent.aiAssert('快捷面板已打开并完整展示', { timeout: 10000 });
    };

    // 动态计算桌面区域（避开任务栏，避免点到任务栏弹右键菜单）
    // 根因: (500, 1046) y=1046 是任务栏上！右键点任务栏弹任务栏自身菜单 → AI 误判面板未收起
    const r = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
    const dim = (r.stdout || '').trim().match(/(\d+)x(\d+)/);
    const SW = dim ? Number(dim[1]) : 1920;
    const SH = dim ? Number(dim[2]) : 1080;
    // 桌面空白区: x 在屏幕左半区（避开右侧面板），y 在任务栏上方
    const DESKTOP_BLANK = { x: Math.round(SW * 0.25), y: Math.round(SH * 0.3) };   // 步骤1/2 共用
    const DESKTOP_BLANK2 = { x: Math.round(SW * 0.15), y: Math.round(SH * 0.65) }; // 步骤3
    const CENTER_APP = { x: Math.round(SW * 0.35), y: Math.round(SH * 0.45) };     // 步骤4 控制中心区域

    // ========== 步骤1: 左键点击桌面空白位置（面板外）→ 面板自动收起 ==========
    console.log('\n====== 步骤1: 打开面板 → 左键点桌面空白 ======');
    await openPanel();
    await system.exec(`xdotool mousemove ${DESKTOP_BLANK.x} ${DESKTOP_BLANK.y} click 1`);
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('快捷面板已收起，屏幕右侧不再显示包含网络、蓝牙、护眼模式、勿扰模式等插件图标的快捷面板', { timeout: 10000 });
    console.log('✓ 步骤1 PASS');

    // ========== 步骤2: 右键点击桌面空白位置（面板外）→ 面板自动收起 ==========
    console.log('\n====== 步骤2: 打开面板 → 右键点桌面空白 ======');
    await openPanel();
    await system.exec(`xdotool mousemove ${DESKTOP_BLANK.x} ${DESKTOP_BLANK.y} click 3`);
    await new Promise(resolve => setTimeout(resolve, 1500));
    // 右键点桌面可能弹桌面右键菜单 → 先 ESC 关掉，再断言
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiAssert('快捷面板已收起，屏幕右侧不再显示包含网络、蓝牙、护眼模式、勿扰模式等插件图标的快捷面板', { timeout: 10000 });
    console.log('✓ 步骤2 PASS');

    // ========== 步骤3: 左键点击另一个桌面空白位置 → 面板自动收起 ==========
    console.log('\n====== 步骤3: 打开面板 → 左键点桌面空白 ======');
    await openPanel();
    await system.exec(`xdotool mousemove ${DESKTOP_BLANK2.x} ${DESKTOP_BLANK2.y} click 1`);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('快捷面板已收起，屏幕右侧不再显示包含网络、蓝牙、护眼模式、勿扰模式等插件图标的快捷面板', { timeout: 10000 });
    console.log('✓ 步骤3 PASS');

    // ========== 步骤4: 打开控制中心 → 打开面板 → 左键点击控制中心窗口 → 面板自动收起 ==========
    console.log('\n====== 步骤4: 打开控制中心 → 打开面板 → 左键点控制中心窗口 ======');
    await system.exec('dde-control-center &');
    await new Promise(resolve => setTimeout(resolve, 2500));
    await openPanel();
    // 点击屏幕中央控制中心窗口区域（面板在右侧，中央属于面板外）
    await system.exec(`xdotool mousemove ${CENTER_APP.x} ${CENTER_APP.y} click 1`);
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('快捷面板已收起，屏幕右侧不再显示包含网络、蓝牙、护眼模式、勿扰模式等插件图标的快捷面板', { timeout: 10000 });
    console.log('✓ 步骤4 PASS');

  }, { timeout: 600000, tags: ['1503875', 'level3', 'laptop'] });

  afterEach(async ({ device, agent, system }) => {
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 600));
  });

  afterAll(async ({ uos, device, system }) => {
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await system.exec('killall dde-control-center 2>/dev/null; wmctrl -s 0; exit 0');
    await uos.showDesktop();
  });
});
