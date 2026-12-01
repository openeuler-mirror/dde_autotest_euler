/**
 * 用例 PMSID: 1503247
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】飞行模式开启，检查蓝牙右键菜单显示
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503247-【任务栏】【快捷面板】【蓝牙】飞行模式开启，检查蓝牙右键菜单显示', () => {
  const AIRPLANE_ON = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b true`;
  const AIRPLANE_OFF = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b false`;
  const GET_AIRPLANE = `busctl --system get-property org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enabled`;
  const GET_BLUEZ_POWERED = `busctl --system get-property org.bluez /org/bluez/hci0 org.bluez.Adapter1 Powered`;

  // 任务栏托盘驻留控制（Dock1 插件列表中的 Dock_Quick_Plugins 分组，蓝牙插件 key 为 bluetooth-item-key）
  const SET_BT_DOCKED = (on) => `busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'bluetooth-item-key' ${on ? 1 : 0}`;
  const GET_BT_DOCKED = `busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 plugins | grep -oP '"bluetooth-item-key".*?\\.svg"\\s+\\K(true|false)'`;

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  // 轮询等待蓝牙插件在任务栏托盘的驻留状态达到期望值（true=驻留，false=未驻留）
  const waitBtDocked = async (system, expected, timeoutMs = 30000) => {
    const start = Date.now();
    let last = null;
    while (Date.now() - start < timeoutMs) {
      const out = (await system.exec(GET_BT_DOCKED)).stdout || '';
      last = out.trim();
      if (last === String(expected)) return;
      await sleep(1000);
    }
    throw new Error(`任务栏托盘蓝牙插件驻留状态校验超时，期望 visible=${expected}，实际=${last}`);
  };

  // 前置条件：确保蓝牙插件未驻留任务栏
  const ensureBluetoothNotPinned = async (system) => {
    const out = (await system.exec(GET_BT_DOCKED)).stdout || '';
    const btDocked = out.trim() === 'true' ? true : false;
    console.log(`蓝牙插件当前任务栏驻留状态: ${btDocked}`);
    if (btDocked) {
      console.log('检测到蓝牙插件驻留在任务栏，先移除驻留');
      await system.exec(SET_BT_DOCKED(false));
    }
    await waitBtDocked(system, false);
    console.log('蓝牙插件当前未驻留任务栏');
  };

  // 恢复：测试结束后将蓝牙插件恢复驻留在任务栏
  const restoreBtDocked = async (system) => {
    try {
      await system.exec(SET_BT_DOCKED(true));
      await waitBtDocked(system, true, 15000);
      console.log('蓝牙插件已恢复驻留在任务栏');
    } catch (e) {
      console.log('恢复蓝牙插件驻留状态失败:', e.message);
    }
  };

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(1000);

    // 前置条件1：蓝牙插件未驻留任务栏
    await ensureBluetoothNotPinned(system);

    // 前置条件2：开启飞行模式（飞行模式下蓝牙自动关闭）
    await system.exec(AIRPLANE_ON);
    await sleep(3000);

    const airplaneState = await system.exec(GET_AIRPLANE);
    if (!airplaneState.stdout.includes('true')) {
      throw new Error('前置条件失败：飞行模式未成功开启');
    }
    const bluezState = await system.exec(GET_BLUEZ_POWERED);
    if (!bluezState.stdout.includes('false')) {
      throw new Error('前置条件失败：飞行模式开启后蓝牙未关闭');
    }
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(1000);
  });

  test('1503247-【任务栏】【快捷面板】【蓝牙】飞行模式开启，检查蓝牙右键菜单显示', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR;
    const { ensureQuickPanelOpen, closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    const pcService = device.getPCService();

    // 步骤1: 打开快捷面板
    console.log('步骤1: 打开快捷面板');
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiAssert('快捷面板已打开，面板中显示无线网络、蓝牙、飞行模式等功能图标');
    // 校验蓝牙关闭状态：先以 DBus 确定性确认，若蓝牙仍被开启则重新开启飞行模式强制关闭，再恢复面板
    let btPowered = (await system.exec(GET_BLUEZ_POWERED)).stdout || '';
    if (btPowered.includes('true')) {
      console.log('检测到蓝牙仍处于开启状态，重新开启飞行模式以强制关闭蓝牙');
      await system.exec(AIRPLANE_ON);
      await sleep(3000);
      btPowered = (await system.exec(GET_BLUEZ_POWERED)).stdout || '';
      if (btPowered.includes('true')) {
        throw new Error('前置校验失败：重新开启飞行模式后蓝牙仍处于开启状态');
      }
      await closeQuickPanel(agent, device, system);
      await ensureQuickPanelOpen(agent, device, system);
      await sleep(800);
    }
    console.log('DBus 校验通过：蓝牙处于关闭状态');
    await agent.aiAssert('快捷面板中的蓝牙图标处于关闭状态（蓝牙图标为灰色/暗色，状态文案为"关闭"）');

    // 步骤2: 右键点击快捷面板中的蓝牙图标
    // 说明：AI 右键的"落点"存在偶发偏移，这里先通过 aiHover 把鼠标精确悬停在蓝牙模块上，
    //       再读取鼠标当前位置执行真实右键，失败时重开面板重试，保证右键一定落在蓝牙模块上。
    console.log('步骤2: 右键点击快捷面板中的蓝牙图标');
    const rightClickBluetooth = async () => {
      for (let attempt = 1; attempt <= 5; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次尝试右键蓝牙模块`);
          await closeQuickPanel(agent, device, system);
          await ensureQuickPanelOpen(agent, device, system);
          await sleep(800);
        }
        try {
          await agent.aiHover('快捷面板中的蓝牙功能模块（蓝牙图标或"蓝牙"名称文字所在区域，注意不要悬停到无线网络等其他模块）', { deepThink: true });
          await sleep(500);
          const pos = await pcService.mouse.getPosition();
          console.log(`鼠标已悬停到蓝牙模块: x=${pos.x}, y=${pos.y}`);
          await pcService.mouse.pressButton(2);
          await sleep(300);
          await pcService.mouse.releaseButton(2);
          await sleep(1800);
          let menuOk = false;
          try {
            await agent.aiWaitFor('已弹出蓝牙模块的右键菜单，菜单中包含"蓝牙设置"选项', { timeoutMs: 20000, checkIntervalMs: 3000 });
            menuOk = true;
          } catch (e) {
            console.log(`第 ${attempt} 次右键后未检测到蓝牙菜单: ${e.message}`);
          }
          if (menuOk) return true;
        } catch (e) {
          console.log(`第 ${attempt} 次右键蓝牙模块失败: ${e.message}`);
        }
      }
      return false;
    };
    if (!(await rightClickBluetooth())) {
      throw new Error('步骤2失败：多次右键快捷面板蓝牙模块后未弹出右键菜单');
    }

    // 检查: 飞行模式开启时，蓝牙右键菜单显示项及状态
    console.log('步骤3: 检查蓝牙右键菜单显示');
    await agent.aiAssert('蓝牙右键菜单从上到下依次显示三个选项：第一项为"开启"，第二项为"蓝牙设置"，第三项为"在任务栏上驻留"');

    // 功能校验：飞行模式下"开启"不可用（点击"开启"后蓝牙不应被开启）
    // 说明：部分系统主题下置灰项文案仍为黑色，视觉难以判定，故用"点击后蓝牙开关不发生变化"确定性校验"不可点击"。
    console.log('步骤3-2: 校验"开启"不可用（点击后蓝牙不应开启）');
    try {
      await agent.aiTap('蓝牙右键菜单中的"开启"选项', { deepThink: true });
    } catch (e) {
      console.log('点击"开启"选项未命中（置灰项不可点击）:', e.message);
    }
    await sleep(2000);
    const bluezAfter = await system.exec(GET_BLUEZ_POWERED);
    if (bluezAfter.stdout.includes('true')) {
      throw new Error('步骤3失败：飞行模式下点击右键菜单"开启"后蓝牙被开启，"开启"应为不可点击项');
    }
    console.log('步骤3-2通过：飞行模式下点击"开启"后蓝牙仍为关闭状态');

    // 清理：关闭右键菜单和快捷面板
    await closeQuickPanel(agent, device, system);
  }, { timeout: 600000, tags: ['1503247', 'level3', 'laptop'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    // 恢复环境：关闭飞行模式
    try {
      await system.exec(AIRPLANE_OFF);
    } catch (e) {}
    await sleep(2000);
    // 恢复环境：将蓝牙插件恢复驻留在任务栏
    await restoreBtDocked(system);
    await uos.showDesktop();
  });
});
