/**
 * 用例 PMSID: 1503043
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】飞行模式开启，蓝牙列表界面飞行模式文案翻译检查
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503043-【任务栏】【快捷面板】【蓝牙】飞行模式开启，蓝牙列表界面飞行模式文案翻译检查', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const AIRPLANE_BUS = 'org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1';
  // 远程机以普通用户执行，AirplaneMode1.Enable 需要提权，统一用 sudo 执行
  const TEST_PASSWORD = process.env.TEST_PASSWORD || '';
  const AIRPLANE_ON = `echo '${TEST_PASSWORD}' | sudo -S busctl --system call ${AIRPLANE_BUS} Enable b true`;
  const AIRPLANE_OFF = `echo '${TEST_PASSWORD}' | sudo -S busctl --system call ${AIRPLANE_BUS} Enable b false`;
  const AIRPLANE_GET = `busctl --system get-property ${AIRPLANE_BUS} Enabled`;

  // ── 语言切换相关命令与常量（参考 1877689 已实现方法）──
  const langSelectorCmd = 'gdbus call --session --dest org.deepin.dde.LangSelector1 --object-path /org/deepin/dde/LangSelector1 --method org.deepin.dde.LangSelector1.';
  const LANG_GET_CURRENT = 'gdbus call --session --dest org.deepin.dde.LangSelector1 --object-path /org/deepin/dde/LangSelector1 --method org.freedesktop.DBus.Properties.Get org.deepin.dde.LangSelector1 CurrentLocale';

  // 蓝牙列表界面（飞行模式开启时）应显示的英文提示文案
  const BT_PANEL_EN_ASSERT = '当前打开的是蓝牙列表界面（蓝牙插件弹窗，不是快捷设置面板、网络面板或音量面板）：该界面显示蓝牙标题/本机蓝牙名称或蓝牙开关，且界面中显示一条英文提示文案（提示需先关闭飞行模式才能使用蓝牙）';
  // 文案翻译检查：英文环境下提示文案应为规范英文，无乱码、无中文残留
  // 实测该版本 DDE 英文文案为 "Disable Airplane Mode first if you want to connect to a Bluetooth"，故以此为主要判定文案
  const BT_TEXT_EN_TRANSLATION_ASSERT = '蓝牙列表界面中的飞行模式提示文案为英文，文案内容为"Disable Airplane Mode first if you want to connect to a Bluetooth"，文案为纯英文、翻译正确、显示完整、无乱码、无方块、无中文残留;';

  const getCurrentLocale = async (system) => {
    const r = await system.exec(LANG_GET_CURRENT);
    return String(r.stdout || '');
  };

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

  // 打开快捷面板（参考已实现方法 ensureQuickPanelOpen，比点击单个托盘图标更稳定）
  const openQuickPanel = async (agent, device, system) => {
    const caseDir = process.env.TESTCASE_DIR;
    const { ensureQuickPanelOpen } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiAssert('快捷设置面板（快捷面板）已打开：面板中显示无线网络、蓝牙、飞行模式等功能图标（英文环境为对应英文文案）以及亮度、音量调节条', { deepThink: true });
  };

  // 打开蓝牙列表界面（点击快捷面板中蓝牙模块右侧的展开箭头），并校验已进入蓝牙列表界面
  const openBluetoothList = async (agent) => {
    const prompts = [
      '快捷面板中蓝牙模块右侧的展开箭头（>），用于展开蓝牙列表界面',
      '快捷面板中蓝牙模块右上角的展开/更多箭头（>）',
    ];
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await agent.aiTap(prompts[(attempt - 1) % prompts.length], { deepThink: true });
      } catch (e) {
        console.log(`第 ${attempt} 次点击蓝牙展开箭头异常: ${e.message}`);
      }
      await wait(2000);
      try {
        await agent.aiAssert(BT_PANEL_EN_ASSERT, { deepThink: true });
        return;
      } catch (e) {
        console.log(`第 ${attempt} 次未进入蓝牙列表界面: ${e.message}`);
      }
    }
    throw new Error('多次尝试后仍未打开蓝牙列表界面');
  };

  // ── 工具函数：等待"语言切换成功"通知（参考 1877689 已实现方法）──
  const waitForLangSwitchNotice = async (agent, device, noticeDesc) => {
    const checkDeadline = Date.now() + 60000;
    while (Date.now() < checkDeadline) {
      await device.pressKey('super', 'm');
      await wait(800);
      let found = false;
      try {
        found = await agent.aiBoolean(noticeDesc, { deepThink: true });
      } catch (e) {
        console.log(`  - 检测语言切换通知异常: ${e.message}`);
      }
      await device.pressKey('esc');
      if (found) {
        return;
      }
      await wait(5000);
    }
    throw new Error(`60秒内未检测到语言切换成功通知（${noticeDesc}）`);
  };

  // ── 工具函数：等待登录界面并登录，随后等待桌面就绪（登录界面描述不限定语言）──
  const loginDesktop = async (agent, device, passWord, stage) => {
    await wait(10000);
    let needLogin = false;
    for (let i = 0; i < 5; i++) {
      needLogin = await agent.aiBoolean('当前屏幕为登录界面或锁屏界面（显示用户头像和密码输入框）', { deepThink: true });
      if (needLogin) break;
      await wait(4000);
    }
    if (!needLogin) {
      console.log(`  - ${stage}：未检测到登录界面，按已自动登录处理`);
    } else {
      try {
        await agent.aiTap('登录界面/锁屏界面的密码输入框', { deepThink: true });
      } catch (e) {
        // 输入框可能已聚焦，忽略点击失败
      }
      await device.typeAscii(passWord);
      await device.pressKey('Enter');
      await wait(10000);
    }
    const hasWelcome = await agent.aiBoolean('屏幕显示首次登录的欢迎引导窗口', { deepThink: true });
    if (hasWelcome) {
      try {
        await agent.aiTap('欢迎窗口的关闭按钮', { deepThink: true });
      } catch (e) {
        // 忽略
      }
    }
    await agent.aiWaitFor('系统桌面已显示，底部任务栏正常显示', { timeoutMs: 60000 });
  };

  // ── 工具函数：注销并重新登录 ──
  // logoutBtn: 电源菜单中注销按钮文案（中文界面为"注销按钮"，英文界面为"Log out"）
  const logoutAndLogin = async (agent, device, logoutBtn, passWord) => {
    await device.releaseAllKeys();
    await device.pressKey('LeftCtrl', 'LeftAlt', 'Delete');
    await wait(3000);
    await agent.aiTap(logoutBtn, { deepThink: true });
    const isBlocked = await agent.aiBoolean('屏幕提示"以下程序阻止注销"', { deepThink: true });
    if (isBlocked) {
      await agent.aiTap(logoutBtn, { deepThink: true });
    }
    await loginDesktop(agent, device, passWord, '注销后');
  };

  // ── 工具函数：兜底还原系统语言为简体中文（后置条件）──
  const restoreZhCNLanguage = async (agent, device, system, passWord) => {
    await device.releaseAllKeys();
    await device.pressKey('Escape');
    await wait(500);
    const curLocaleResult = await system.exec(LANG_GET_CURRENT);
    const isZhCN = curLocaleResult.success && curLocaleResult.stdout.includes('zh_CN');
    if (isZhCN) {
      console.log('  - 系统语言已是中文，无需处理');
      return;
    }
    console.log('  - 系统语言非中文，切换回简体中文并注销生效');
    await system.exec(`${langSelectorCmd}SetLocale "zh_CN.UTF-8"`);
    await wait(2000);
    await logoutAndLogin(agent, device, 'Log out', passWord);
    console.log('  - 已重新登录，删除 American English 语言');
    await system.exec(`${langSelectorCmd}DeleteLocale "en_US.UTF-8"`);
  };

  // ── 工具函数：确保系统语言为英文（前置条件）──
  const ensureEnglishLanguage = async (agent, device, system, passWord) => {
    const cur = await getCurrentLocale(system);
    if (cur.includes('en_US')) {
      console.log('  - 系统语言已是英文，无需处理');
      return;
    }
    console.log('  - 系统语言非英文，切换为 American English');
    await system.exec(`${langSelectorCmd}AddLocale "en_US.UTF-8"`);
    await wait(800);
    const setLocaleResult = await system.exec(`${langSelectorCmd}SetLocale "en_US.UTF-8"`);
    if (!setLocaleResult.success) {
      throw new Error('切换系统语言为 American English 失败');
    }
    try {
      await waitForLangSwitchNotice(agent, device, '通知中心长驻区域显示语言切换成功的通知，通知提示需要注销后重新登录（中文界面，通知文案为中文）');
    } catch (e) {
      console.log(`  - 未检测到语言切换通知，直接注销使英文生效: ${e.message}`);
    }
    await logoutAndLogin(agent, device, '注销按钮', passWord);
    console.log('  - 已重新登录（英文界面）');
    if (!(await getCurrentLocale(system)).includes('en_US')) {
      throw new Error('前置条件失败：切换英文后当前语言校验不通过');
    }
  };

  beforeAll(async ({ device, uos, agent, system, env }) => {
    console.log('========== beforeAll: 环境初始化 ==========');
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}

    // 前置条件1：系统语言切换为英文
    console.log('[1/3] 前置条件：切换系统语言为英文');
    await ensureEnglishLanguage(agent, device, system, passWord);

    // 前置条件2：开启飞行模式
    console.log('[2/3] 前置条件：开启飞行模式');
    await system.exec(AIRPLANE_ON);
    await wait(3000);
    if (!(await ensureAirplaneOn(system, 'beforeAll'))) {
      throw new Error('前置条件失败：飞行模式未成功开启');
    }

    // 桌面就绪
    console.log('[3/3] 桌面就绪');
    await uos.showDesktop();
    await wait(1000);
    console.log('  - 环境初始化完成');
  });

  beforeEach(async ({ device, uos, system }) => {
    console.log('========== beforeEach ==========');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
    await wait(1000);
    if (!(await ensureAirplaneOn(system, 'beforeEach'))) {
      throw new Error('前置条件失败：飞行模式未保持开启');
    }
  });

  test('1503043-【任务栏】【快捷面板】【蓝牙】飞行模式开启，蓝牙列表界面飞行模式文案翻译检查', async ({ device, agent, system }) => {
    console.log('========== 用例执行开始 ==========');

    // 步骤0: 校验前置条件——系统语言为英文、飞行模式开启
    console.log('[步骤 0] 校验前置条件：系统语言为英文、飞行模式已开启');
    if (!(await getCurrentLocale(system)).includes('en_US')) {
      throw new Error('前置条件失败：系统语言非英文');
    }
    if (!(await getAirplaneEnabled(system))) {
      throw new Error('前置条件失败：飞行模式未开启');
    }

    // 步骤1: 打开快捷面板
    console.log('[步骤 1/4] 打开快捷面板');
    await openQuickPanel(agent, device, system);

    // 步骤2: 点击快捷面板中蓝牙模块的展开箭头，打开蓝牙列表界面
    console.log('[步骤 2/4] 点击快捷面板蓝牙模块右侧的展开箭头，打开蓝牙列表界面');
    await openBluetoothList(agent);

    // 步骤3: 检查蓝牙列表界面飞行模式文案英文翻译
    console.log('[步骤 3/4] 检查蓝牙列表界面飞行模式文案英文翻译');
    await aiAssertRetry(agent, BT_TEXT_EN_TRANSLATION_ASSERT);

    // 步骤4: 补充检查——英文文案无乱码、缺字、中文残留
    console.log('[步骤 4/4] 补充检查英文文案无乱码、无中文残留');
    await aiAssertRetry(agent, '蓝牙列表界面提示文案中的英文单词（如"Bluetooth""Airplane"）为正常显示的英文字母，不存在乱码、缺字、方块或中文汉字残留');

    console.log('用例执行完成：蓝牙列表界面飞行模式文案英文翻译正常');
  }, { timeout: 600000, tags: ['1503043', 'level3', 'laptop', 'remote'] });

  afterEach(async ({ device, uos }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
    await wait(800);
  });

  afterAll(async ({ uos, agent, device, system, env }) => {
    console.log('========== afterAll: 环境清理 ==========');
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';
    await device.releaseAllKeys();
    await device.pressKey('ESC');

    // 恢复环境1：关闭飞行模式
    console.log('[1/2] 恢复环境：关闭飞行模式');
    try {
      await system.exec(AIRPLANE_OFF);
      await wait(2000);
      for (let i = 1; i <= 5; i++) {
        if (!(await getAirplaneEnabled(system))) break;
        await system.exec(AIRPLANE_OFF);
        await wait(1000);
      }
    } catch (e) {}

    // 恢复环境2（后置条件）：系统语言恢复为简体中文
    console.log('[2/2] 恢复环境：系统语言还原为简体中文');
    await restoreZhCNLanguage(agent, device, system, passWord);

    await uos.showDesktop();
    console.log('========== 用例执行完成 ==========');
  });
});
