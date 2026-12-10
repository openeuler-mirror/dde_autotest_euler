/**
 * 用例 PMSID: 2000643
 * 用例标题: 【任务栏】【显示桌面区域】依次点击显示桌面区域和快捷键Super+d可循环触发生效正常
 * 生成时间: 2026-11-26
 * 用例编写人: UT005571(王艺桥)
 */


describe('2000643-【任务栏】【显示桌面区域】依次点击显示桌面区域和快捷键Super+d可循环触发生效正常', () => {
  const AREA_PROMPT = '任务栏最右侧显示桌面区域的空白按钮（紧贴屏幕右下角）';

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  let geomBefore = '';

  /** 读取文件管理器窗口几何，用于校验还原后窗口是否保持原有状态 */
  async function fileManagerGeom(system) {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null | grep "\"文件管理器\"" | head -1');
    const m = String(r.stdout || '').match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    return m ? m[0] : '';
  }

  /** 打开文件管理器与控制中心两个应用窗口 */
  async function openAppWindows(uos) {
    const fm = await uos.openApp('文件管理器');
    console.log(`文件管理器打开${fm ? '成功' : '失败'}`);
    const cc = await uos.openApp('控制中心');
    console.log(`控制中心打开${cc ? '成功' : '失败'}`);
    await sleep(2000);
  }

  /** 校验显示桌面状态切换是否生效：expectedHidden=true 期望窗口被隐藏，false 期望窗口还原可见 */
  async function assertWindowsState(agent, expectedHidden) {
    const visible = await agent.aiBoolean('屏幕上能看到文件管理器窗口（带有标题栏和文件列表）或控制中心窗口');
    if (visible === expectedHidden) {
      const state = expectedHidden ? '隐藏' : '还原';
      throw new Error(`显示桌面状态切换异常：期望应用窗口${state}，实际窗口${visible ? '可见' : '不可见'}`);
    }
  }

  /** 点击任务栏最右侧的"显示桌面区域"，并校验窗口状态（默认期望隐藏所有窗口） */
  async function showDesktopByArea(agent, expectedHidden = true) {
    await agent.aiTap(AREA_PROMPT, { deepThink: true });
    await sleep(1500);
    await assertWindowsState(agent, expectedHidden);
  }

  /** 使用快捷键 Super+D 触发显示桌面，并校验窗口状态（默认期望隐藏所有窗口） */
  async function showDesktopByShortcut(device, agent, expectedHidden = true) {
    await device.pressKey('Super', 'd');
    await sleep(1500);
    await assertWindowsState(agent, expectedHidden);
  }

  /** 应用窗口被隐藏时用快捷键还原，便于下一条用例复用同一批窗口 */
  async function ensureWindowsVisible(agent, device) {
    if (await agent.aiBoolean('屏幕上能看到文件管理器窗口或控制中心窗口')) {
      return;
    }
    await device.pressKey('Super', 'd');
    await sleep(2500);
  }

  beforeAll(async ({ device, system, uos }) => {
    console.log('初始环境: 打开应用窗口并记录窗口位置');
    await device.pressKey('Escape');
    await sleep(500);
    await openAppWindows(uos);
    geomBefore = await fileManagerGeom(system);
    console.log(`初始窗口几何: ${geomBefore}`);
  });

  test('2000643-点击显示桌面区域：依次点击显示桌面区域和快捷键Super+d可循环触发生效正常', async ({ agent, device, system }) => {
    await ensureWindowsVisible(agent, device);
    // 步骤1: 第一次点击任务栏最右侧的"显示桌面空白区域"
    console.log('步骤1: 第一次点击"显示桌面空白区域"');
    await showDesktopByArea(agent);

    // 步骤2: 第二次使用快捷键 Super+D，应用窗口应还原并保持原有状态
    console.log('步骤2: 第二次使用快捷键 Super+D');
    await showDesktopByShortcut(device, agent, false);
    const geomStep2 = await fileManagerGeom(system);
    if (geomBefore && geomStep2 !== geomBefore) {
      throw new Error(`第二次还原后窗口状态未保持：原 ${geomBefore}，现 ${geomStep2}`);
    }

    // 步骤3: 第三次点击"显示桌面空白区域"
    console.log('步骤3: 第三次点击"显示桌面空白区域"');
    await showDesktopByArea(agent);

    // 步骤4: 第四次使用快捷键 Super+D，应用窗口应再次还原
    console.log('步骤4: 第四次使用快捷键 Super+D');
    await showDesktopByShortcut(device, agent, false);

    // 预期1：还原展现所有打开的应用窗口，保持相应的状态
    await agent.aiAssert('屏幕上显示了文件管理器或控制中心窗口，窗口以原有的大小和位置正常显示');
  }, { timeout: 360000, tags: ['2000643', 'level3'] });

  test('2000643-多次依次循环：显示桌面区域与快捷键交替触发', async ({ agent, device, system }) => {
    await ensureWindowsVisible(agent, device);
    // 步骤5: 继续多次依次循环点击（区域 → 快捷键 → 区域 → 快捷键）
    console.log('步骤5: 多次依次循环触发');
    await showDesktopByArea(agent);
    await showDesktopByShortcut(device, agent, false);
    await showDesktopByArea(agent);
    await showDesktopByShortcut(device, agent, false);

    // 预期2：上一次显示桌面后，下一次即会还原所有打开的应用桌面窗口
    await agent.aiAssert('屏幕上显示了文件管理器或控制中心窗口，应用窗口已还原显示');
  }, { timeout: 360000, tags: ['2000643', 'level3'] });

  test('2000643-无规则交叉：连续同向与交替混合触发', async ({ agent, device, system }) => {
    await ensureWindowsVisible(agent, device);
    // 步骤6: 继续多次无规则的交叉点击（区域 → 区域 → 快捷键 → 快捷键）
    console.log('步骤6: 多次无规则交叉触发');
    await showDesktopByArea(agent);
    await showDesktopByArea(agent, false);
    await showDesktopByShortcut(device, agent);
    await showDesktopByShortcut(device, agent, false);

    // 预期3：窗口状态随触发次数翻转，最终还原显示
    await agent.aiAssert('屏幕上显示了文件管理器或控制中心窗口，应用窗口已还原显示');
  }, { timeout: 360000, tags: ['2000643', 'level3'] });

  afterAll(async ({ agent, device, system }) => {
    console.log('环境清理: 还原显示桌面状态并关闭应用窗口');
    await ensureWindowsVisible(agent, device);
    await system.exec('killall dde-file-manager dde-control-center 2>/dev/null; true');
    await sleep(1000);
    await device.pressKey('Escape');
  });
});
