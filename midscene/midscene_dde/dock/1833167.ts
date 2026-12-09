/**
 * 用例 PMSID: 1833167
 * 用例标题: 【任务栏】【托盘区域】托盘区域展示内容
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1833167-【任务栏】【托盘区域】托盘区域展示内容', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const APP_MUSIC = '音乐';
  // AT-SPI 托盘控制辅助脚本（位于项目 scripts 目录）
  const TRAY_CTRL = `python3 ${process.env.HOME}/midscene-uos-latest-x86_64/scripts/tray_ctrl.py`;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 清理可能残留的音乐窗口，保证前置环境干净
    try { await system.exec('killall deepin-music 2>/dev/null || true'); } catch (e) {}
    await wait(1000);
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await wait(1000);
  });

  test('1833167-【任务栏】【托盘区域】托盘区域展示内容', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const mon = (await device.monitors())[0];
    const screenW = mon.width;
    const screenH = mon.height;

    // 回桌面清理界面状态：收起弹窗/菜单，将鼠标移到屏幕中心避免托盘图标悬停高亮，等待界面稳定
    const resetDesktop = async () => {
      await device.pressKey('ESC');
      await uos.showDesktop();
      await wait(600);
      try {
        await pcService.mouse.move([{ x: Math.round(screenW / 2), y: Math.round(screenH / 3) }]);
      } catch (e) {}
      await wait(800);
    };

    // 带重试的 AI 断言
    const assertWithRetry = async (prompt, label, attempts = 3) => {
      for (let attempt = 1; attempt <= attempts; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次重试断言（${label}）`);
          await resetDesktop();
        }
        try {
          await agent.aiAssert(prompt, { deepThink: true });
          console.log(`检查点通过：${label}`);
          return true;
        } catch (e) {
          console.log(`第 ${attempt} 次断言失败（${label}）：${e.message}`);
        }
      }
      throw new Error(`多次尝试后断言未通过：${label}`);
    };

    // 带重试的 AI 布尔判断
    const booleanWithRetry = async (prompt, label, attempts = 3) => {
      for (let attempt = 1; attempt <= attempts; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次重试判断（${label}）`);
          await resetDesktop();
        }
        try {
          const res = await agent.aiBoolean(prompt, { deepThink: true });
          if (res) {
            console.log(`检查点通过：${label}`);
            return true;
          }
          console.log(`第 ${attempt} 次判断结果为否（${label}）`);
        } catch (e) {
          console.log(`第 ${attempt} 次判断异常（${label}）：${e.message}`);
        }
      }
      return false;
    };

    // 程序化展开托盘折叠区域（点击折叠箭头属于"展开展示"操作，仅用于展示折叠区域内容，不作验证）
    const expandTray = async () => {
      try {
        const r = await system.exec(`${TRAY_CTRL} expand`);
        const expanded = (r.stdout || '').includes('STATE EXPANDED');
        console.log(`托盘展开结果：${expanded ? '展开成功' : '未确认'}`);
        return expanded;
      } catch (e) {
        console.log(`程序化展开托盘失败: ${e.message}`);
        return false;
      }
    };

    // 前置条件0：打开音乐前先记录托盘最左侧按钮位置（用于对比验证"托盘窗口图标"是否出现）
    console.log('前置条件0: 记录打开音乐前托盘状态');
    await expandTray();
    await wait(1000);
    const leftBeforeRes = await system.exec(`${TRAY_CTRL} traywinpos`);
    const leftBefore = Number((leftBeforeRes.stdout.match(/TRAYWIN (\d+) (\d+)/) || [])[1]);

    // 前置条件：打开音乐应用，确保有运行中的应用窗口
    console.log('前置条件：打开音乐应用');
    await uos.openApp(APP_MUSIC, { maximizeWindow: true });
    await wait(3000);
    await assertWithRetry('音乐应用窗口已打开并显示在屏幕最前方（窗口内容为音乐应用界面）', '音乐应用窗口已打开');

    // 打开音乐后记录托盘最左侧按钮位置：托盘窗口图标（应用窗口面板入口）会出现在托盘区域最左侧
    await expandTray();
    await wait(1000);
    const leftAfterRes = await system.exec(`${TRAY_CTRL} traywinpos`);
    const leftAfter = Number((leftAfterRes.stdout.match(/TRAYWIN (\d+) (\d+)/) || [])[1]);
    // 打开音乐后托盘最左侧新增按钮（位置更靠左），即为托盘窗口图标
    const trayWinAppeared = isFinite(leftBefore) && isFinite(leftAfter) && leftAfter < leftBefore;
    console.log(`托盘最左侧按钮：打开音乐前=${leftBefore}，打开音乐后=${leftAfter}，托盘窗口图标出现=${trayWinAppeared}`);

    // 步骤1: 验证任务栏托盘区域存在托盘窗口图标
    // 程序化判据：打开音乐后托盘最左侧新增"托盘窗口图标"按钮（应用窗口面板入口）
    // AI 补充判据：确认托盘窗口图标展示（按功能描述，不限定具体形状）
    console.log('步骤1: 验证任务栏托盘区域存在托盘窗口图标');
    const hasTrayWindowIcon = await booleanWithRetry(
      '任务栏托盘区域中显示托盘窗口图标（应用窗口面板入口按钮，点击可查看已打开的应用窗口，位于托盘区域）',
      '托盘窗口图标存在',
      4
    );
    if (!hasTrayWindowIcon && !trayWinAppeared) {
      throw new Error('步骤1失败：任务栏托盘区域未显示托盘窗口图标');
    }
    if (trayWinAppeared) {
      console.log('程序化验证通过：打开音乐后托盘最左侧新增托盘窗口图标按钮（应用窗口面板入口）');
    }

    // 步骤2: 检查折叠图标是否展示（向上或向下小三角箭头，均属于折叠图标）
    console.log('步骤2: 检查折叠图标是否展示');
    const hasFoldIcon = await booleanWithRetry(
      '任务栏托盘区域中显示折叠图标（小三角/箭头形状的折叠按钮，向上或向下，用于展开或收起托盘折叠区域），图标清晰可见',
      '折叠图标存在'
    );
    if (!hasFoldIcon) {
      throw new Error('步骤2失败：任务栏托盘区域未显示折叠图标');
    }

    // 步骤3: 判断环境是否有电池
    console.log('步骤3: 判断环境是否有电池');
    const batteryRes = await system.exec('ls /sys/class/power_supply/ 2>/dev/null || true');
    const hasBattery = /BAT\d+/.test(batteryRes.stdout);
    console.log(`环境电池检测：${hasBattery ? '有电池（存在BAT设备）' : '无电池（无BAT设备）'}`);

    // 步骤4: 检查折叠区域包含的插件图标（纯展示内容检查：只验证折叠区域包含指定插件图标，
    //        不点击任何图标、不验证图标个数）
    //   有电池：折叠区域包含键盘（输入法）、蓝牙、电池、关机图标；
    //   无电池：折叠区域包含键盘（输入法）、关机图标；
    console.log('步骤4: 检查折叠区域包含的插件图标');
    const foldIcons = hasBattery
      ? [
          { key: '键盘', prompt: '任务栏最底部右侧托盘区域中显示键盘/输入法图标（方形图标，内部为键盘布局样式或搜狗输入法标志，位于托盘区域左侧）' },
          { key: '蓝牙', prompt: '任务栏最底部右侧托盘区域中显示蓝牙图标（经典蓝牙标志，锯齿状图案）' },
          { key: '电池', prompt: '任务栏最底部右侧托盘区域中显示电池图标（电池形状，可能带电量百分比数字）' },
          { key: '关机', prompt: '任务栏最底部右侧托盘区域中显示关机/电源图标（圆形电源按钮，内部为电源符号）' }
        ]
      : [
          { key: '键盘', prompt: '任务栏最底部右侧托盘区域中显示键盘/输入法图标（方形图标，内部为键盘布局样式或搜狗输入法标志，位于托盘区域左侧）' },
          { key: '关机', prompt: '任务栏最底部右侧托盘区域中显示关机/电源图标（圆形电源按钮，内部为电源符号）' }
        ];
    for (const item of foldIcons) {
      await assertWithRetry(item.prompt, `折叠区域包含${item.key}图标`);
    }
    console.log('检查点通过：折叠区域包含键盘、蓝牙、电池、关机等插件图标');

    // 步骤5: 检查常显区域包含网络图标
    console.log('步骤5: 检查常显区域是否包含网络图标');
    await resetDesktop();
    await assertWithRetry(
      '任务栏托盘常显区域（始终显示、未折叠的托盘区域）中显示网络图标（WiFi或有线网络图标）',
      '常显区域显示网络图标'
    );

    // 步骤6: 检查常显区域显示音量&快速设置组合图标
    console.log('步骤6: 检查常显区域是否显示音量&快速设置组合图标');
    await assertWithRetry(
      '任务栏托盘常显区域（始终显示、未折叠的托盘区域）中显示音量&快速设置组合图标（音量符号图标，点击可弹出快捷设置面板）',
      '音量&快速设置组合图标'
    );
  }, { timeout: 900000, tags: ['1833167', 'level2', 'smoke', 'dock'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    // 关闭音乐应用，恢复环境
    try { await system.exec('killall deepin-music 2>/dev/null || true'); } catch (e) {}
    await wait(1000);
    await uos.showDesktop();
  });
});
