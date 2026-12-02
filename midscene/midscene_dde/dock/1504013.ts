/**
 * 用例 PMSID: 1504013
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-点击飞行模式可同步开启或关闭
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1504013-【任务栏】【快捷面板】快捷面板插件图标操作-点击飞行模式可同步开启或关闭', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const GET_AIRPLANE = `busctl --system get-property org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enabled`;
  const AIRPLANE_ON = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b true`;
  const AIRPLANE_OFF = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b false`;

  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  // 读取飞行模式 DBus 状态并断言
  const assertAirplaneState = async (system, expected) => {
    const r = await system.exec(GET_AIRPLANE);
    const state = (r.stdout || '').trim();
    const isOn = state.includes('true');
    if (isOn !== expected) {
      throw new Error(`飞行模式状态校验失败，期望: ${expected ? '开启' : '关闭'}，实际: ${state}`);
    }
    console.log(`飞行模式DBus状态校验通过: ${expected ? '开启' : '关闭'} (${state})`);
    return state;
  };

  // 打开快捷面板（优先确定性定位，失败回退 AI 点击托盘声音图标）
  const openQuickPanel = async (agent, device, system) => {
    const { ensureQuickPanelOpen } = await import(`${caseDir}midscene_dde/common/common.ts`);
    try {
      await ensureQuickPanelOpen(agent, device, system);
      return;
    } catch (e) {
      console.log(`确定性打开快捷面板失败，回退 AI 定位: ${e.message}`);
    }
    for (let i = 0; i < 4; i++) {
      await device.pressKey('Escape');
      await wait(600);
      await agent.aiTap('任务栏右侧托盘区域中的声音图标', { deepThink: true });
      await wait(2000);
      const opened = await agent.aiBoolean('快捷面板已打开，面板中显示无线网络、蓝牙、飞行模式等功能图标', { deepThink: true });
      if (opened) {
        return;
      }
    }
    throw new Error('快捷面板未能打开');
  };

  // 右键点击快捷面板中的飞行模式图标，弹出右键菜单
  const rightClickAirplaneInPanel = async (agent, device, system) => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (attempt > 1) {
        await device.pressKey('Escape');
        await wait(600);
        await openQuickPanel(agent, device, system);
      }
      try {
        await agent.aiRightClick('快捷面板中的飞行模式图标（不要点击无线网络、蓝牙、夜间模式等其他图标）', { deepThink: true });
        await wait(1500);
        const menu = await agent.aiBoolean('当前已弹出飞行模式右键菜单，菜单中包含"飞行模式设置"选项', { deepThink: true });
        if (menu) {
          return;
        }
        console.log(`第 ${attempt} 次右键后未弹出飞行模式右键菜单，重试`);
      } catch (e) {
        console.log(`第 ${attempt} 次右键飞行模式失败: ${e.message}`);
      }
    }
    throw new Error('多次尝试后未能右键弹出飞行模式右键菜单');
  };

  // 进入控制中心-网络-飞行模式，校验飞行模式开关状态
  const checkControlCenterAirplane = async (agent, uos, system, device, expectedOn) => {
    const label = expectedOn ? '开启' : '关闭';
    console.log(`进入控制中心检查飞行模式开关是否为${label}状态`);
    await device.pressKey('Escape');
    await uos.showDesktop();
    await wait(800);
    let pageOk = false;
    for (let attempt = 1; attempt <= 3 && !pageOk; attempt++) {
      if (attempt > 1) {
        console.log(`第 ${attempt} 次重新打开控制中心`);
        await device.pressKey('Escape');
        await wait(600);
      }
      try {
        try {
          await system.exec('killall dde-control-center 2>/dev/null || true');
        } catch (e) {}
        await wait(500);
        await uos.openApp('控制中心', { maximizeWindow: true });
        await wait(2500);
        await agent.aiTap('控制中心左侧导航列表中的"网络"选项（位于左侧边栏，不是页面内容中的网络设置项）', { deepThink: true });
        await wait(1200);
        await agent.aiWaitFor('控制中心已切换到"网络"模块页面，页面内容包含无线网络、有线网络、飞行模式等网络设置项', { timeoutMs: 10000, checkIntervalMs: 3000 });
        await agent.aiTap('网络模块页面中的"飞行模式"选项（进入飞行模式设置页面，注意不是无线网络/有线网络）', { deepThink: true });
        await wait(1500);
        await agent.aiWaitFor('控制中心已显示"网络 / 飞行模式"页面，页面包含飞行模式开关（切换按钮）', { timeoutMs: 15000 });
        pageOk = true;
      } catch (e) {
        console.log(`第 ${attempt} 次进入控制中心飞行模式页面失败: ${e.message.split('\n')[0]}`);
      }
    }
    if (!pageOk) {
      throw new Error('多次尝试后未能进入控制中心-网络-飞行模式页面');
    }
    await agent.aiAssert(expectedOn
      ? '控制中心-网络-飞行模式页面中，飞行模式开关为开启状态（开关处于打开位置且呈高亮蓝色）'
      : '控制中心-网络-飞行模式页面中，飞行模式开关为关闭状态（开关处于关闭位置且未高亮）');
    await assertAirplaneState(system, expectedOn);
    console.log(`检查点通过：控制中心飞行模式开关为${label}状态`);
    try {
      await system.exec('killall dde-control-center 2>/dev/null || true');
    } catch (e) {}
    await uos.showDesktop();
    await wait(1200);
  };

  // 获取快捷面板（panelpopup）展开后的几何信息（隐藏态为 10x10 占位，展开后宽>=200）
  const getPanelGeometry = async (system) => {
    const out = (await system.exec('DISPLAY=:0 xwininfo -root -tree 2>/dev/null')).stdout || '';
    for (const line of out.split('\n')) {
      if (!line.includes('dde-shell/panelpopup')) continue;
      // xwininfo -tree 输出格式: ... 330x470+0+0  +1580+552（前一个为相对偏移，后一个为绝对位置）
      const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)\s+\+(-?\d+)\+(-?\d+)/);
      if (m && Number(m[1]) >= 200) {
        return { x: Number(m[5]), y: Number(m[6]), width: Number(m[1]), height: Number(m[2]) };
      }
    }
    throw new Error('快捷面板未打开，无法获取面板几何信息');
  };

  // 确定性点击快捷面板中的飞行模式开关（AI 点击偶发落点偏移；飞行模式开关图标在面板内位置存在小幅漂移，
  // 故按面板几何在开关所在区域内多点依次点击，并以 DBus 状态校验确认，命中后立即返回）
  const clickAirplaneToggleDeterministic = async (system, expectedOn) => {
    const geo = await getPanelGeometry(system);
    const candidates = [
      [0.84, 0.21], [0.87, 0.21], [0.895, 0.21], [0.92, 0.21],
      [0.895, 0.225], [0.85, 0.24], [0.91, 0.23],
    ];
    for (const [fx, fy] of candidates) {
      const x = Math.round(geo.x + geo.width * fx);
      const y = Math.round(geo.y + geo.height * fy);
      console.log(`确定性点击飞行模式开关候选点：面板(${geo.x},${geo.y} ${geo.width}x${geo.height})，点击坐标 (${x}, ${y})`);
      await system.exec(`DISPLAY=:0 xdotool mousemove ${x} ${y} && sleep 0.3 && DISPLAY=:0 xdotool click 1`);
      await wait(1800);
      const r = await system.exec(GET_AIRPLANE);
      const state = (r.stdout || '').trim();
      console.log(`确定性点击候选点后飞行模式状态: ${state}`);
      const on = state.includes('true');
      if (on === expectedOn) return;
    }
    throw new Error('确定性多点点击后飞行模式状态未切换');
  };

  // 点击快捷面板中的飞行模式图标并校验 DBus 状态切换（AI 点击偶发落点偏移，失败后重开面板重试，并辅以确定性坐标点击兜底）
  const tapAirplaneToggle = async (agent, device, system, expectedOn) => {
    const label = expectedOn ? '开启' : '关闭';
    for (let attempt = 1; attempt <= 4; attempt++) {
      if (attempt > 1) {
        console.log(`第 ${attempt} 次尝试点击飞行模式图标（重新打开快捷面板）`);
        await device.pressKey('Escape');
        await wait(600);
      }
      // 关闭可能残留的控制中心等浮层，避免遮挡快捷面板
      try {
        await system.exec('killall dde-control-center 2>/dev/null || true');
      } catch (e) {}
      await openQuickPanel(agent, device, system);
      // 方式一：确定性坐标点击（按面板几何在飞行模式开关区域内多点点击）
      try {
        await clickAirplaneToggleDeterministic(system, expectedOn);
        await assertAirplaneState(system, expectedOn);
        console.log(`检查点通过：确定性点击飞行模式开关后飞行模式已${label}`);
        return;
      } catch (e2) {
        console.log(`第 ${attempt} 次确定性点击后状态未切换为${label}: ${e2.message.split('\n')[0]}`);
      }
      // 方式二：AI 视觉定位点击
      try {
        await agent.aiTap('快捷面板中的飞行模式图标（点击可切换飞行模式开关，注意不要点击无线网络、蓝牙、夜间模式等其他图标）', { deepThink: true });
        await wait(2500);
        await assertAirplaneState(system, expectedOn);
        console.log(`检查点通过：AI 点击飞行模式图标后飞行模式已${label}`);
        return;
      } catch (e) {
        console.log(`第 ${attempt} 次 AI 点击后状态未切换为${label}: ${e.message.split('\n')[0]}`);
      }
    }
    throw new Error(`多次点击快捷面板飞行模式图标后，飞行模式仍未${label}`);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    try {
      await system.exec('killall dde-control-center 2>/dev/null || true');
    } catch (e) {}
    await uos.showDesktop();
    // 前置条件：确保飞行模式处于关闭状态
    await system.exec(AIRPLANE_OFF);
    await wait(2000);
  });

  beforeEach(async ({ device, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    try {
      await system.exec('killall dde-control-center 2>/dev/null || true');
    } catch (e) {}
    await uos.showDesktop();
    await wait(1000);
  });

  test('1504013-【任务栏】【快捷面板】快捷面板插件图标操作-点击飞行模式可同步开启或关闭', async ({ device, agent, uos, system }) => {
    // ========== 开启流程 ==========

    // 步骤1: 打开快捷面板
    console.log('步骤1: 打开快捷面板');
    await openQuickPanel(agent, device, system);
    await agent.aiAssert('快捷面板已打开，面板中显示无线网络、蓝牙、飞行模式等功能图标');

    // 步骤2: 点击快捷面板中的飞行模式图标-开启
    console.log('步骤2: 点击飞行模式图标开启飞行模式');
    await tapAirplaneToggle(agent, device, system, true);
    await agent.aiAssert('快捷面板中飞行模式图标处于开启状态，图标高亮显示为蓝色');

    // 步骤3: 右键飞行模式插件，右键菜单显示"关闭"
    console.log('步骤3: 右键飞行模式插件，检查右键菜单显示"关闭"');
    await rightClickAirplaneInPanel(agent, device, system);
    await agent.aiAssert('飞行模式右键菜单正常显示，菜单中包含"关闭"选项（用于关闭飞行模式），且菜单中不出现"开启"选项');
    await assertAirplaneState(system, true);
    await device.pressKey('Escape');
    await wait(1000);

    // 步骤4: 点击控制中心-网络-飞行模式，飞行模式开关为开启状态
    console.log('步骤4: 进入控制中心-网络-飞行模式，校验飞行模式开关为开启状态');
    await checkControlCenterAirplane(agent, uos, system, device, true);

    // ========== 关闭流程 ==========

    // 步骤5: 打开快捷面板，点击飞行模式图标-关闭
    console.log('步骤5: 打开快捷面板，点击飞行模式图标关闭飞行模式');
    await openQuickPanel(agent, device, system);
    await tapAirplaneToggle(agent, device, system, false);
    await agent.aiAssert('快捷面板中飞行模式图标处于关闭状态，图标恢复默认色（未高亮）');

    // 步骤6: 右键飞行模式插件，右键菜单显示"开启"
    console.log('步骤6: 右键飞行模式插件，检查右键菜单显示"开启"');
    await rightClickAirplaneInPanel(agent, device, system);
    await agent.aiAssert('飞行模式右键菜单正常显示，菜单中包含"开启"选项（用于开启飞行模式），且菜单中不出现"关闭"选项');
    await assertAirplaneState(system, false);
    await device.pressKey('Escape');
    await wait(1000);

    // 步骤7: 点击控制中心-网络-飞行模式，飞行模式开关为关闭状态
    console.log('步骤7: 进入控制中心-网络-飞行模式，校验飞行模式开关为关闭状态');
    await checkControlCenterAirplane(agent, uos, system, device, false);

  }, { timeout: 900000, tags: ['1504013', 'level3', 'laptop'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    try {
      await system.exec(AIRPLANE_OFF);
    } catch (e) {}
    await wait(1000);
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      await system.exec(AIRPLANE_OFF);
    } catch (e) {}
    try {
      await system.exec('killall dde-control-center 2>/dev/null || true');
    } catch (e) {}
    await wait(1000);
    await uos.showDesktop();
  });
});
