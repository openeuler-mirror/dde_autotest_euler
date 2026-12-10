/**
 * 用例 PMSID: 1981167
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】开启飞行模式，快捷键面板界面，点击蓝牙开关，注销后，检查快捷面板蓝牙显示
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1981167-【任务栏】【快捷面板】【蓝牙】开启飞行模式，快捷键面板界面，点击蓝牙开关，注销后，检查快捷面板蓝牙显示', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const AIRPLANE_BUS = 'org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1';
  // 远程机以普通用户执行，AirplaneMode1.Enable 需要提权，统一用 sudo 执行
  const TEST_PASSWORD = process.env.TEST_PASSWORD || '';
  const AIRPLANE_ON = `echo '${TEST_PASSWORD}' | sudo -S busctl --system call ${AIRPLANE_BUS} Enable b true`;
  const AIRPLANE_OFF = `echo '${TEST_PASSWORD}' | sudo -S busctl --system call ${AIRPLANE_BUS} Enable b false`;
  const AIRPLANE_GET = `busctl --system get-property ${AIRPLANE_BUS} Enabled`;
  const BT_POWERED_GET = 'busctl --system get-property org.bluez /org/bluez/hci0 org.bluez.Adapter1 Powered 2>/dev/null || true';

  const TESTCASE_DIR = process.env.TESTCASE_DIR || '/home/uos/midscene-uos-latest-x86_64/apps/';

  const QUICK_PANEL_ASSERT = '快捷设置面板（快捷面板）已打开：面板中显示无线网络、蓝牙、飞行模式等功能图标以及亮度、音量调节条';
  const QUICK_PANEL_AIRPLANE_ON_ASSERT = '快捷面板中的飞行模式模块处于开启状态（飞行模式图标高亮/开关开启）';
  const QUICK_PANEL_BT_SHOWN_ASSERT = '快捷面板中正常显示蓝牙模块：可见蓝牙图标及其开/关状态（蓝牙文案清晰完整、无乱码）';
  // 本用例预期：飞行模式下蓝牙开关应保持关闭（点击后仍关闭，注销重新登录后仍关闭）
  const QUICK_PANEL_BT_OFF_ASSERT = '快捷面板中的蓝牙模块处于关闭状态：蓝牙图标未高亮，且蓝牙模块下方显示“关闭”文字（不是“开启/已开启”），蓝牙开关处于关闭位置';
  const QUICK_PANEL_BT_ON_ASSERT = '快捷面板中的蓝牙模块处于开启状态（蓝牙图标高亮/开关处于开启状态）';

  const loadCommon = async () => import(`${TESTCASE_DIR}midscene_dde/common/common.ts`);

  const getAirplaneEnabled = async (system) => {
    const r = await system.exec(AIRPLANE_GET);
    return String(r.stdout || '').includes('true');
  };

  const ensureAirplaneOn = async (system, label) => {
    for (let i = 1; i <= 5; i++) {
      if (await getAirplaneEnabled(system)) {
        console.log(`${label}: 飞行模式已开启`);
        return true;
      }
      const r = await system.exec(AIRPLANE_ON);
      if (!r.success) {
        console.log(`${label}: 开启飞行模式命令失败(stdout=${r.stdout} stderr=${r.stderr})`);
      }
      await wait(2000);
    }
    console.log(`${label}: 飞行模式仍未能开启`);
    return false;
  };

  // 读取蓝牙适配器 Powered 状态：true/false，无法判定时返回 null
  const getBluetoothPowered = async (system) => {
    const r = await system.exec(BT_POWERED_GET);
    const out = String(r.stdout || '');
    if (out.includes('true') || /\byes\b/i.test(out)) return true;
    if (out.includes('false') || /\bno\b/i.test(out)) return false;
    const bt = await system.exec('timeout 8 bluetoothctl show 2>/dev/null | grep -i Powered || true');
    const o2 = String(bt.stdout || '');
    if (/Powered:\s*yes/i.test(o2)) return true;
    if (/Powered:\s*no/i.test(o2)) return false;
    return null;
  };

  // AI 断言重试：视觉断言存在偶发误判，失败后间隔等待重试
  const aiAssertRetry = async (agent, text, retries = 2) => {
    for (let i = 0; ; i++) {
      try {
        await agent.aiAssert(text, { deepThink: true });
        return;
      } catch (e) {
        if (i >= retries) throw e;
        console.log(`AI 断言失败，进行第${i + 2}次尝试: ${text}`);
        await wait(2500);
      }
    }
  };

  // 打开快捷面板：使用公共方法按托盘“快捷设置”图标确定性定位，避免误点音量图标弹出音量浮层
  const openQuickPanel = async (agent, device, system) => {
    const { ensureQuickPanelOpen } = await loadCommon();
    await ensureQuickPanelOpen(agent, device, system);
    await aiAssertRetry(agent, QUICK_PANEL_ASSERT);
  };

  // 关闭快捷面板，并用窗口几何确认已收起
  const closeQuickPanel = async (agent, device, system) => {
    const { closeQuickPanel: closePanel } = await loadCommon();
    await closePanel(agent, device, system);
  };

  // 读取快捷面板蓝牙是否处于开启状态（用于日志记录，不抛错）
  const readQuickPanelBtOn = async (agent) => {
    try {
      return await agent.aiBoolean(QUICK_PANEL_BT_ON_ASSERT, { deepThink: true });
    } catch (e) {
      console.log(`读取快捷面板蓝牙状态异常: ${e.message}`);
      return null;
    }
  };

  // 硬校验蓝牙开关显示为关闭状态（本用例的预期结果）
  const assertBluetoothOff = async (agent, label) => {
    try {
      await aiAssertRetry(agent, QUICK_PANEL_BT_OFF_ASSERT);
    } catch (e) {
      throw new Error(`${label}：蓝牙开关未显示为关闭状态，与预期不符（${e.message}）`);
    }
    console.log(`${label}：蓝牙开关显示为关闭状态（符合预期）`);
  };

  // 等待登录界面并登录，随后等待桌面就绪
  const loginDesktop = async (agent, device, passWord, stage) => {
    await wait(10000);
    let needLogin = false;
    for (let i = 0; i < 6; i++) {
      needLogin = await agent.aiBoolean('当前屏幕为登录界面（显示用户头像和"请输入密码"输入框）', { deepThink: true });
      if (needLogin) break;
      await wait(4000);
    }
    if (!needLogin) {
      console.log(`  - ${stage}：未检测到登录界面，按已自动登录处理`);
    } else {
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (attempt > 1) console.log(`  - ${stage}：重新尝试登录（第${attempt}次）`);
        try {
          await agent.aiTap('登录界面的"请输入密码"输入框', { deepThink: true });
        } catch (e) {
          // 输入框可能已聚焦，忽略点击失败
        }
        await wait(500);
        await device.typeAscii(passWord);
        await device.pressKey('Enter');
        await wait(10000);
        let onDesktop = false;
        try {
          onDesktop = await agent.aiBoolean('当前已登录进入桌面（可以看到桌面壁纸和底部任务栏）', { deepThink: true });
        } catch (e) {
          console.log(`  - 判断是否登录成功异常: ${e.message}`);
        }
        if (onDesktop) break;
        if (attempt >= 3) {
          try {
            await agent.aiTap('登录界面的"登录"按钮', { deepThink: true });
            await wait(6000);
          } catch (e) {
            console.log(`  - 点击登录按钮异常: ${e.message}`);
          }
        }
      }
    }
    try {
      const hasWelcome = await agent.aiBoolean('屏幕显示首次登录的欢迎引导窗口', { deepThink: true });
      if (hasWelcome) {
        await agent.aiTap('欢迎窗口的关闭按钮', { deepThink: true });
      }
    } catch (e) {
      // 忽略
    }
    await agent.aiWaitFor('系统桌面已显示，底部任务栏正常显示', { timeoutMs: 60000 });
  };

  // 注销并重新登录
  const logoutAndLogin = async (agent, device, env, system, stage) => {
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';
    await device.releaseAllKeys();
    await device.pressKey('LeftCtrl', 'LeftAlt', 'Delete');
    await wait(3000);
    await agent.aiTap('电源菜单中的"注销"按钮', { deepThink: true });
    const isBlocked = await agent.aiBoolean('屏幕提示"以下程序阻止注销"', { deepThink: true });
    if (isBlocked) {
      await agent.aiTap('电源菜单中的"注销"按钮', { deepThink: true });
    }
    await loginDesktop(agent, device, passWord, stage);
    // 注销后飞行模式应保持开启（不主动重新开启，避免掩盖问题）
    console.log(`${stage}：飞行模式当前状态=${(await getAirplaneEnabled(system)) ? '开启' : '关闭'}`);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await uos.showDesktop();
    // 前置条件：开启飞行模式
    await system.exec(AIRPLANE_ON);
    await wait(3000);
    if (!(await ensureAirplaneOn(system, 'beforeAll'))) {
      throw new Error('前置条件失败：飞行模式未成功开启');
    }
  });

  beforeEach(async ({ device, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
    await wait(1000);
    if (!(await ensureAirplaneOn(system, 'beforeEach'))) {
      throw new Error('前置条件失败：飞行模式未保持开启');
    }
  });

  test('1981167-【任务栏】【快捷面板】【蓝牙】开启飞行模式，快捷键面板界面，点击蓝牙开关，注销后，检查快捷面板蓝牙显示', async ({ device, agent, uos, system, env }) => {
    // 步骤0: 校验前置条件——飞行模式已开启
    console.log('步骤0: 校验前置条件：飞行模式已开启');
    if (!(await getAirplaneEnabled(system))) {
      throw new Error('前置条件失败：飞行模式未成功开启');
    }

    // 步骤1: 打开快捷面板，确认飞行模式开启、蓝牙开关显示为关闭
    console.log('步骤1: 打开快捷面板，确认飞行模式开启、蓝牙开关显示为关闭');
    await openQuickPanel(agent, device, system);
    await aiAssertRetry(agent, QUICK_PANEL_AIRPLANE_ON_ASSERT);
    await aiAssertRetry(agent, QUICK_PANEL_BT_SHOWN_ASSERT);
    await assertBluetoothOff(agent, '点击蓝牙开关前');
    console.log(`点击蓝牙开关前：蓝牙适配器Powered=${await getBluetoothPowered(system)}`);

    // 步骤2: 点击快捷面板中的蓝牙图标（用例中的“点击蓝牙开关”即指点击蓝牙图标）
    console.log('步骤2: 点击快捷面板中的蓝牙图标');
    try {
      await agent.aiTap('快捷面板中的蓝牙图标（蓝牙功能模块的图标，位于面板中"蓝牙"文案上方）', { deepThink: true });
    } catch (e) {
      console.log(`点击快捷面板蓝牙图标异常: ${e.message}`);
    }
    await wait(2500);

    // 步骤3: 重新打开快捷面板，确认点击后蓝牙开关仍显示为关闭
    console.log('步骤3: 重新打开快捷面板，确认点击后蓝牙开关仍显示为关闭');
    await closeQuickPanel(agent, device, system);
    await openQuickPanel(agent, device, system);
    await aiAssertRetry(agent, QUICK_PANEL_AIRPLANE_ON_ASSERT);
    await aiAssertRetry(agent, QUICK_PANEL_BT_SHOWN_ASSERT);
    const btOnAfterClick = await readQuickPanelBtOn(agent);
    const poweredAfterClick = await getBluetoothPowered(system);
    console.log(`点击蓝牙开关后（注销前）：快捷面板蓝牙显示为${btOnAfterClick ? '开启' : '关闭'}，蓝牙适配器Powered=${poweredAfterClick}`);
    await assertBluetoothOff(agent, '点击蓝牙开关后（注销前）');

    // 步骤4: 注销系统并重新登录
    console.log('步骤4: 注销系统后重新登录');
    await closeQuickPanel(agent, device, system);
    await logoutAndLogin(agent, device, env, system, '注销后');

    // 步骤5: 重新登录后打开快捷面板，检查蓝牙开关显示（预期：关闭）
    console.log('步骤5: 重新登录后打开快捷面板，检查蓝牙开关显示（预期：关闭）');
    await uos.showDesktop();
    await wait(1000);
    await openQuickPanel(agent, device, system);
    await aiAssertRetry(agent, QUICK_PANEL_AIRPLANE_ON_ASSERT);
    await aiAssertRetry(agent, QUICK_PANEL_BT_SHOWN_ASSERT);
    const btOnAfterLogin = await readQuickPanelBtOn(agent);
    const poweredAfterLogin = await getBluetoothPowered(system);
    console.log(`注销登录后：快捷面板蓝牙显示为${btOnAfterLogin ? '开启' : '关闭'}，蓝牙适配器Powered=${poweredAfterLogin}`);
    await assertBluetoothOff(agent, '注销重新登录后');
    if (poweredAfterLogin === true) {
      throw new Error('注销重新登录后蓝牙适配器仍处于开启状态（Powered=true），与预期“蓝牙开关显示为关闭状态”不符');
    }

    console.log('用例执行完成：注销重新登录后快捷面板蓝牙开关显示为关闭状态，符合预期');
  }, { timeout: 1200000, tags: ['1981167', 'level4', 'laptop', 'remote'] });

  afterEach(async ({ device, uos, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    try {
      await closeQuickPanel(agent, device, system);
    } catch (e) {}
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    try {
      await closeQuickPanel(agent, device, system);
    } catch (e) {}
    // 恢复环境：关闭飞行模式
    try {
      await system.exec(AIRPLANE_OFF);
      await wait(2000);
      for (let i = 1; i <= 5; i++) {
        if (!(await getAirplaneEnabled(system))) break;
        await system.exec(AIRPLANE_OFF);
        await wait(1000);
      }
    } catch (e) {}
    await uos.showDesktop();
  });
});
