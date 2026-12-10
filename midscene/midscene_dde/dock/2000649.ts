/**
 * 用例 PMSID: 2000649
 * 用例标题: 【任务栏】【显示桌面】打开任务栏快捷设置面板，触发"显示桌面"时直接关闭
 * 生成时间: 2026-11-26
 * 用例编写人: UT005571(王艺桥)
 */


describe('2000649-【任务栏】【显示桌面】打开任务栏快捷设置面板，触发"显示桌面"时直接关闭', () => {
  const PANEL_WIN = 'dde-shell/panelpopup';
  const QUICK_ICON = '任务栏托盘区域中"勿扰模式"与亮度滑块所在的快捷设置组合图标';
  const AREA_PROMPT = '任务栏最右侧显示桌面区域的空白按钮（紧贴屏幕右下角）';

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));


  /** 读取 dde-shell 弹层几何 */
  async function panelSize(system) {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null | grep "' + PANEL_WIN + '" | head -1');
    const m = String(r.stdout || '').match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    if (!m) {
      return { width: 0, height: 0 };
    }
    return { width: Number(m[1]), height: Number(m[2]) };
  }

  /** 大面板（快捷设置、插件弹框）是否展开 */
  async function waitBigPanel(system, expectedOpen, timeoutMs = 20000) {
    const start = Date.now();
    let size = { width: 0, height: 0 };
    let open = false;
    while (Date.now() - start < timeoutMs) {
      size = await panelSize(system);
      open = size.width >= 200 && size.height >= 100;
      if (open === expectedOpen) {
        return { open, ...size };
      }
      await sleep(500);
    }
    return { open, ...size };
  }

  /** 打开文件管理器与控制中心两个应用窗口 */
  async function openAppWindows(uos) {
    const fm = await uos.openApp('文件管理器');
    console.log(`文件管理器打开${fm ? '成功' : '失败'}`);
    const cc = await uos.openApp('控制中心');
    console.log(`控制中心打开${cc ? '成功' : '失败'}`);
    await sleep(2000);
  }

  /** 点击任务栏最右侧的"显示桌面区域" */
  async function showDesktopByArea(agent) {
    await agent.aiTap(AREA_PROMPT, { deepThink: true });
    await sleep(1200);
  }

  /** 使用快捷键 Super+D 触发显示桌面 */
  async function showDesktopByShortcut(device) {
    await device.pressKey('Super', 'd');
    await sleep(1200);
  }

  /** 应用窗口被隐藏时用快捷键还原，便于下一条用例复用同一批窗口 */
  async function ensureWindowsVisible(agent, device) {
    if (await agent.aiBoolean('屏幕上能看到文件管理器窗口或控制中心窗口')) {
      return;
    }
    await device.pressKey('Super', 'd');
    await sleep(2500);
  }

  /** 关闭所有弹层 */
  async function closeAllPanels(agent, device) {
    await device.pressKey('Escape');
    await sleep(500);
    await agent.aiTap('屏幕中央的空白区域', { deepThink: false });
    await sleep(500);
    await device.pressKey('Escape');
    await sleep(500);
  }

  /** 点击任务栏图标，视觉定位偶发失败时自动重试 */
  async function tapIcon(agent, prompt, retries = 2) {
    for (let i = 0; i < retries; i++) {
      try {
        await agent.aiTap(prompt, { deepThink: true });
        return;
      } catch (err) {
        if (i === retries - 1) {
          throw err;
        }
        console.log(`图标定位失败，重试第 ${i + 1} 次：${String(err).slice(0, 80)}`);
        await sleep(1500);
      }
    }
  }

  /** 点击任务栏快捷设置组合图标，打开快捷设置面板 */
  async function openQuickPanel(agent, device, system) {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      await tapIcon(agent, QUICK_ICON);
      const panel = await waitBigPanel(system, true, 12000);
      const isQuick = panel.open && await agent.aiBoolean('任务栏上方弹出了快捷设置面板，面板内可以看到"勿扰模式"图标和亮度调节滑块');
      if (isQuick) {
        console.log(`快捷设置面板已打开：${panel.width}x${panel.height}`);
        return panel;
      }
      console.log(`第 ${attempt} 次点击未弹出快捷设置面板，关闭后重试`);
      await device.pressKey('Escape');
      await sleep(1000);
    }
    throw new Error('未能打开任务栏快捷设置面板');
  }

  beforeAll(async ({ device, uos, system }) => {
    console.log('初始环境: 打开应用窗口');
    await device.pressKey('Escape');
    await sleep(500);
    await openAppWindows(uos);
  });

  test('2000649-点击显示桌面区域：打开任务栏快捷设置面板，触发"显示桌面"时直接关闭', async ({ agent, device, system }) => {
    await ensureWindowsVisible(agent, device);
    // 步骤1: 打开多个应用到桌面，点击任务栏快捷设置组合图标
    console.log('步骤1: 点击快捷设置组合图标');
    await openQuickPanel(agent, device, system);
    await agent.logScreenshot('步骤1-快捷设置面板已打开');

    // 步骤2: 点击任务栏最右侧的"显示桌面区域"，面板应直接关闭
    console.log('步骤2: 点击任务栏最右侧的"显示桌面区域"');
    await showDesktopByArea(agent);
    const panelClosed = await waitBigPanel(system, false, 20000);
    if (panelClosed.open) {
      throw new Error('点击显示桌面区域后，快捷设置面板未关闭');
    }

    // 预期1：快捷设置图标无打开底色，处于未打开状态
    await system.exec('xdotool mousemove 960 400');
    await sleep(800);
    await agent.aiAssert('屏幕上看不到任何应用窗口，且任务栏上的快捷设置图标没有打开底色，处于未选中状态');

    // 步骤4: 再次点击快捷设置组合图标，面板能正常弹出
    console.log('步骤4: 再次点击快捷设置组合图标');
    await openQuickPanel(agent, device, system);
    await agent.logScreenshot('步骤5-再次点击快捷设置图标，面板正常弹出');
    await agent.aiAssert('任务栏上方弹出了快捷设置面板，面板内能看到勿扰模式图标和亮度调节滑块');
  }, { timeout: 360000, tags: ['2000649', 'level3'] });

  test('2000649-快捷键Super+D：打开任务栏快捷设置面板，触发"显示桌面"时直接关闭', async ({ agent, device, system }) => {
    await ensureWindowsVisible(agent, device);
    console.log('步骤1: 点击快捷设置组合图标');
    await openQuickPanel(agent, device, system);
    await agent.logScreenshot('步骤1-快捷设置面板已打开');

    // 步骤3: 使用快捷键 Super+D，面板应直接关闭
    console.log('步骤3: 使用快捷键 Super+D');
    await showDesktopByShortcut(device);
    const panelClosed = await waitBigPanel(system, false, 20000);
    if (panelClosed.open) {
      throw new Error('按下快捷键后，快捷设置面板未关闭');
    }

    // 预期1：快捷设置图标无打开底色，处于未打开状态
    await system.exec('xdotool mousemove 960 400');
    await sleep(800);
    await agent.aiAssert('屏幕上看不到任何应用窗口，且任务栏上的快捷设置图标没有打开底色，处于未选中状态');

    // 步骤4: 再次点击快捷设置组合图标，面板能正常弹出
    console.log('步骤4: 再次点击快捷设置组合图标');
    await openQuickPanel(agent, device, system);
    await agent.logScreenshot('步骤5-再次点击快捷设置图标，面板正常弹出');
    await agent.aiAssert('任务栏上方弹出了快捷设置面板，面板内能看到勿扰模式图标和亮度调节滑块');
  }, { timeout: 360000, tags: ['2000649', 'level3'] });

  afterAll(async ({ agent, device, system }) => {
    console.log('环境清理: 关闭弹层、还原显示桌面状态、关闭应用窗口');
    await closeAllPanels(agent, device);
    await ensureWindowsVisible(agent, device);
    await system.exec('killall dde-file-manager dde-control-center 2>/dev/null; true');
    await sleep(1000);
    await device.pressKey('Escape');
  });
});
