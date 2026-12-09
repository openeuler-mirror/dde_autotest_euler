/**
 * 用例 PMSID: 1877689
 * 用例标题: 【任务栏】【右键菜单】各类系统语言下，右键菜单各项文案翻译正常
 * 生成时间: 2026-11-11 20:20:30
 * 用例编写人: UT003072（陈佳梅）
 */


describe('1877689-【任务栏】【右键菜单】各类系统语言下，右键菜单各项文案翻译正常', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const langSelectorCmd = 'gdbus call --session --dest org.deepin.dde.LangSelector1 --object-path /org/deepin/dde/LangSelector1 --method org.deepin.dde.LangSelector1.';
  const LANG_GET_CURRENT = 'gdbus call --session --dest org.deepin.dde.LangSelector1 --object-path /org/deepin/dde/LangSelector1 --method org.freedesktop.DBus.Properties.Get org.deepin.dde.LangSelector1 CurrentLocale';
  const LANG_GET_LOCALES = 'gdbus call --session --dest org.deepin.dde.LangSelector1 --object-path /org/deepin/dde/LangSelector1 --method org.freedesktop.DBus.Properties.Get org.deepin.dde.LangSelector1 Locales';
  const SET_POS = (p) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v ${p}`;
  const SET_ALIGN = (v) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v ${v}`;
  const SET_HIDE = (m) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Hide_Mode -v ${m}`;
  const RESTART_SHELL = 'systemctl --user restart dde-shell@DDE';
  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  // ── 语言定义（locale 取值为 LangSelector 实际支持的值）──
  // logout：切换前界面语言下电源菜单中的注销按钮文案
  const LANGS = {
    zh_CN: { locale: 'zh_CN.UTF-8', logout: '注销' },
    en_US: { locale: 'en_US.UTF-8', logout: 'Log out' },
    zh_HK: { locale: 'zh_HK.UTF-8', logout: '註銷' },
    zh_TW: { locale: 'zh_TW.UTF-8', logout: '登出' },
    ug_CN: { locale: 'ug_CN', logout: 'چېكىنىش' },
    bo_CN: { locale: 'bo_CN', logout: 'ཐོ་སུབ་པ།' },
  };


  // 本次用例新增的语言，收尾时仅删除这些语言，避免误删环境原有语言
  const addedLocales = new Set();

  // 各语言校验失败项汇总：单个语言失败不再中断后续语言，保证六种语言都能执行到，
  // 最终在 afterAll 中统一抛出，避免测试框架“失败即停止后续 test”导致漏测语言。
  const languageFailures = [];
  const runLanguageCase = async (label, fn) => {
    try {
      await fn();
      console.log(`  ✅ ${label} 校验完成`);
    } catch (e) {
      const message = e?.message || String(e);
      languageFailures.push({ label, message });
      console.log(`  ❌ ${label} 校验失败，继续执行后续语言: ${message}`);
    }
  };

  // ── 工具函数：语言查询/添加 ──
  const getCurrentLocale = async (system) => {
    const r = await system.exec(LANG_GET_CURRENT);
    return String(r.stdout || '');
  };

  const ensureLocaleAdded = async (system, locale) => {
    const r = await system.exec(LANG_GET_LOCALES);
    if (String(r.stdout || '').includes(locale)) {
      return;
    }
    const addResult = await system.exec(`${langSelectorCmd}AddLocale "${locale}"`);
    if (!addResult.success) {
      throw new Error(`添加系统语言失败: ${locale} (${addResult.stderr || ''})`);
    }
    addedLocales.add(locale);
    await sleep(1000);
  };

  const deleteLocale = async (system, locale) => {
    await system.exec(`${langSelectorCmd}DeleteLocale "${locale}"`);
  };

  // ── AI 操作重试：视觉定位/判断存在偶发失败，失败后间隔重试 ──
  const aiRetry = async (fn, label, retries = 2) => {
    for (let i = 0; ; i++) {
      try {
        await fn();
        return;
      } catch (e) {
        if (i >= retries) throw e;
        console.log(`  - ${label} 失败，进行第${i + 2}次尝试: ${e.message}`);
        await sleep(2000);
      }
    }
  };
  const aiAssertRetry = (agent, text, retries = 2) => aiRetry(() => agent.aiAssert(text, { deepThink: true }), `断言[${text}]`, retries);
  const aiBooleanRetry = async (agent, text, retries = 2) => {
    let value = false;
    await aiRetry(async () => { value = await agent.aiBoolean(text, { deepThink: true }); }, `判断[${text}]`, retries);
    return value;
  };
  const aiHoverRetry = (agent, text, retries = 2) => aiRetry(() => agent.aiHover(text, { deepThink: true }), `悬浮[${text}]`, retries);

  // ── 工具函数：等待"语言切换成功"通知 ──
  // 通过 super+M 打开通知中心，每5秒检查一次，最多轮询60秒；找到即返回，超时抛错
  const waitForLangSwitchNotice = async (agent, device) => {
    const noticeDesc = '通知中心长驻区域显示系统语言切换成功的通知，通知提示需要注销后重新登录（通知文案与当前界面语言一致）';
    const checkDeadline = Date.now() + 60000;
    while (Date.now() < checkDeadline) {
      await device.pressKey('super', 'm');
      await sleep(800);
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
      await sleep(5000);
    }
    throw new Error('60秒内未检测到语言切换成功通知');
  };

  // ── 工具函数：等待登录界面并登录，随后等待桌面就绪 ──
  const loginDesktop = async (agent, device, passWord, stage) => {
    await sleep(10000);
    let needLogin = false;
    for (let i = 0; i < 4; i++) {
      needLogin = await agent.aiBoolean('当前屏幕为登录界面或锁屏界面（显示用户头像和密码输入框）', { deepThink: true });
      if (needLogin) break;
      await sleep(4000);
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
      await sleep(10000);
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

  // ── 工具函数：通过 loginctl 注销当前用户会话 ──
  // 维吾尔语/藏语下电源菜单按钮文案无法被识别，AI 点击“注销”会误点到“关机”，
  // 这里改为直接注销当前会话，语言无关、结果确定，避免误关机。
  const logoutSession = async (system) => {
    let user = 'uos';
    try {
      const u = await system.exec('id -un');
      const name = String(u.stdout || '').trim();
      if (name) user = name;
    } catch (e) {
      // 忽略，使用默认用户名
    }
    let sid = '';
    try {
      const r = await system.exec(`loginctl list-sessions --no-legend | awk '$3=="${user}"{print $1; exit}'`);
      sid = String(r.stdout || '').trim();
    } catch (e) {
      // 忽略，后面用 terminate-user 兜底
    }
    if (sid) {
      console.log(`  - 通过 loginctl 注销当前会话（${user} / session ${sid}）`);
      await system.exec(`loginctl terminate-session ${sid} || true`);
    } else {
      console.log(`  - 未获取到会话ID，通过 loginctl terminate-user 注销（${user}）`);
      await system.exec(`loginctl terminate-user "${user}" || true`);
    }
  };

  // ── 工具函数：注销并重新登录 ──
  const logoutAndLogin = async (agent, device, system, passWord) => {
    await device.releaseAllKeys();
    await logoutSession(system);
    await loginDesktop(agent, device, passWord, '注销后');
  };

  // ── 工具函数：切换系统语言并注销生效 ──
  // 注销按钮统一使用多语言描述，避免依赖切换前界面语言
  const switchLanguage = async (agent, device, system, targetKey, passWord) => {
    const target = LANGS[targetKey];
    await device.releaseAllKeys();
    await device.pressKey('Escape');
    await sleep(500);

    await ensureLocaleAdded(system, target.locale);
    const setLocaleResult = await system.exec(`${langSelectorCmd}SetLocale "${target.locale}"`);
    if (!setLocaleResult.success) {
      throw new Error(`切换系统语言为 ${target.locale} 失败`);
    }
    try {
      await waitForLangSwitchNotice(agent, device);
      console.log('  - 已确认语言切换成功通知');
    } catch (e) {
      console.log(`  - 未检测到语言切换通知，直接注销使语言生效: ${e.message}`);
    }
    await logoutAndLogin(agent, device, system, passWord);
    const currentLocale = await getCurrentLocale(system);
    if (!currentLocale.includes(targetKey)) {
      throw new Error(`语言切换后校验失败：期望包含 ${targetKey}，实际 ${currentLocale}`);
    }
    console.log(`  - 已重新登录，当前系统语言: ${currentLocale.trim()}`);
  };

  // ── 工具函数：兜底还原系统语言为简体中文 ──
  // 注意：必须注销并重新登录，桌面/任务栏整体才会真正切换为简体中文；
  // 仅重启 dde-shell 只能让任务栏恢复，桌面其他区域仍可能是旧语言。
  const restoreZhCNLanguage = async (agent, device, system, passWord) => {
    await device.releaseAllKeys();
    await device.pressKey('Escape');
    await sleep(500);
    const curLocale = await getCurrentLocale(system);
    if (curLocale.includes('zh_CN')) {
      console.log('  - 系统语言已是简体中文，无需处理');
      return;
    }
    console.log('  - 系统语言非简体中文，切换回简体中文并注销重新登录生效');
    await ensureLocaleAdded(system, LANGS.zh_CN.locale);
    await system.exec(`${langSelectorCmd}SetLocale "${LANGS.zh_CN.locale}"`);
    await sleep(2000);
    // 上一次未完成的切换可能仍处于待注销状态，导致本次 SetLocale 被忽略；
    // 此时先注销使旧语言生效，再重新设置为简体中文并再次注销。
    let afterSet = await getCurrentLocale(system);
    if (!afterSet.includes('zh_CN')) {
      console.log('  - 当前仍有待生效语言，先注销一次后再切回简体中文');
      await logoutAndLogin(agent, device, system, passWord);
      await system.exec(`${langSelectorCmd}SetLocale "${LANGS.zh_CN.locale}"`);
      await sleep(2000);
    }
    await logoutAndLogin(agent, device, system, passWord);
    const finalLocale = await getCurrentLocale(system);
    if (!finalLocale.includes('zh_CN')) {
      throw new Error(`兜底还原简体中文失败：实际 ${finalLocale}`);
    }
    console.log(`  - 已重新登录，桌面语言已还原为简体中文（当前语言: ${finalLocale.trim()}）`);
  };

  // ── 工具函数：最小化所有应用窗口（排除桌面壁纸窗口和任务栏自身），避免窗口遮挡任务栏 ──
  const hideAllWindows = async (system) => {
    const r = await system.exec('wmctrl -l');
    const lines = String(r.stdout || '').split('\n');
    for (const line of lines) {
      const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
      if (!m) continue;
      const title = m[2] || '';
      if (title === '桌面' || title.indexOf('org.deepin.ds.dock') >= 0) continue;
      await system.exec('xdotool windowminimize ' + m[1]);
    }
    await sleep(800);
  };

  // ── 工具函数：读取任务栏窗口几何信息 ──
  const tryGetDockRect = async (system) => {
    const r = await system.exec('xwininfo -root -tree | grep \'"org.deepin.ds.dock"\' | head -1');
    const m = String(r.stdout || '').match(/(\d+)x(\d+)[-+]\d+[-+]\d+\s+([-+]?\d+)[-+]([-+]?\d+)\s*$/);
    if (!m) return null;
    return { w: parseInt(m[1], 10), h: parseInt(m[2], 10), x: parseInt(m[3], 10), y: parseInt(m[4], 10) };
  };

  // 任务栏右键菜单是否弹出（语言无关：兼容中/英/繁体/维吾尔语/藏语）
  const DOCK_MENU_DETECT = '任务栏上弹出了任务栏右键菜单，菜单中包含一级菜单项“模式/Mode”“位置/Position”“状态/Status/狀態”等（使用当前系统语言显示）';

  // ── 工具函数：在任务栏空白区域右键弹出任务栏右键菜单 ──
  // 按任务栏窗口几何取空白点右键；确定性右键失败时降级为 AI 右键兜底。
  const rightClickDock = async (agent, device, system) => {
    await hideAllWindows(system);
    const rect = await tryGetDockRect(system);
    const pcService = device.getPCService();

    const tryClickAt = async (x, y) => {
      await pcService.mouse.move([{ x, y }]);
      await sleep(500);
      await pcService.mouse.pressButton(2);
      await sleep(180);
      await pcService.mouse.releaseButton(2);
      await sleep(1600);
      return aiBooleanRetry(agent, DOCK_MENU_DETECT);
    };

    if (rect) {
      for (const ratio of [0.62, 0.5, 0.7]) {
        const cx = Math.round(rect.x + rect.w * ratio);
        const cy = rect.y + 3;
        try {
          if (await tryClickAt(cx, cy)) {
            console.log(`  - 在任务栏 ${ratio} 位置右键成功唤出菜单`);
            return;
          }
        } catch (e) {
          console.log(`  - 任务栏 ${ratio} 位置右键异常: ${e.message}`);
        }
        await device.pressKey('Escape');
        await sleep(800);
      }
    } else {
      console.log('  - 未获取到任务栏几何信息');
    }

    console.log('  - 确定性右键未唤出任务栏菜单，改用 AI 右键兜底');
    const opened = await (async () => {
      try {
        await agent.aiRightClick('任务栏上没有图标和应用的空白区域（任务栏任务区的空白处）', { deepThink: true });
      } catch (e) {
        console.log(`  - AI 右键任务栏异常: ${e.message}`);
      }
      await sleep(1500);
      return aiBooleanRetry(agent, DOCK_MENU_DETECT);
    })();
    if (!opened) {
      throw new Error('无法通过右键唤出任务栏右键菜单');
    }
  };

  // ── 工具函数：右键打开任务栏菜单，校验菜单文案不为中文（维吾尔语/藏语环境）──
  // 维吾尔语/藏语资源缺失时系统可能英文兜底，但无论显示维吾尔语、藏语还是英文，均不得残留中文。
  const checkMenusNotChinese = async (agent, device, system, langName) => {
    await device.pressKey('Super', 'd');
    await sleep(1000);
    const mainAssert = `任务栏右键菜单已弹出，且菜单项文案不是中文（不出现“模式”“位置”“状态”“狀態”“經典模式”“一直顯示”等简体或繁体中文），应为${langName}或英文兜底，无中文残留`;
    const subItems = [
      '任务栏右键菜单中从上往下第1个一级菜单项（对应“模式/Mode”）',
      '任务栏右键菜单中从上往下第2个一级菜单项（对应“位置/Position”）',
      '任务栏右键菜单中从上往下第3个一级菜单项（对应“状态/Status”）',
    ];
    const subAsserts = [
      '从上往下第1个一级菜单项的二级子菜单已弹出，子菜单项文案不是中文（不出现“经典模式”“居中模式”“經典模式”等中文），无中文残留',
      '从上往下第2个一级菜单项的二级子菜单已弹出，子菜单项文案不是中文（不出现“上”“下”“左”“右”等中文方位词），无中文残留',
      '从上往下第3个一级菜单项的二级子菜单已弹出，子菜单项文案不是中文（不出现“一直显示”“一直隐藏”“智能隐藏”及繁体形式等中文），无中文残留',
    ];
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (attempt > 1) {
        await device.pressKey('Escape');
        await sleep(600);
        await device.pressKey('Escape');
        await sleep(400);
      }
      await rightClickDock(agent, device, system);
      try {
        await aiAssertRetry(agent, mainAssert, 0);
        for (let i = 0; i < subItems.length; i++) {
          await aiHoverRetry(agent, subItems[i], 0);
          await sleep(1200);
          await aiAssertRetry(agent, subAsserts[i], 0);
        }
        await device.pressKey('Escape');
        await sleep(500);
        return;
      } catch (e) {
        console.log(`  - 第 ${attempt} 次${langName}任务栏右键菜单非中文校验失败: ${e.message}`);
      }
    }
    throw new Error(`${langName}环境任务栏右键菜单文案仍出现中文（校验失败）`);
  };

  // ── 工具函数：一次右键唤出菜单后依次校验一级菜单及三个二级子菜单 ──
  // 悬浮不同一级菜单项时上一个子菜单会自动关闭，无需每次重新右键，减少用例耗时
  const checkLanguageMenus = async (agent, device, system, texts) => {
    await device.pressKey('Super', 'd');
    await sleep(1000);
    const subMenus = [
      [texts.modeItem, texts.mode],
      [texts.positionItem, texts.position],
      [texts.statusItem, texts.status],
    ];
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (attempt > 1) {
        await device.pressKey('Escape');
        await sleep(600);
        await device.pressKey('Escape');
        await sleep(400);
      }
      await rightClickDock(agent, device, system);
      try {
        await aiAssertRetry(agent, texts.main, 0);
        for (const [menuItemPrompt, subMenuAssert] of subMenus) {
          await aiHoverRetry(agent, menuItemPrompt, 0);
          await sleep(1200);
          await aiAssertRetry(agent, subMenuAssert, 0);
        }
        await device.pressKey('Escape');
        await sleep(500);
        return;
      } catch (e) {
        console.log(`  - 第 ${attempt} 次任务栏右键菜单校验失败: ${e.message}`);
      }
    }
    throw new Error('任务栏右键菜单文案校验失败（一级菜单/二级子菜单）');
  };

  beforeAll(async ({ uos, agent, device, system, env }) => {
    console.log('========== beforeAll: 环境初始化 ==========');
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';

    console.log('  [1/4] 确保系统语言为简体中文基线（非简体中文则切回并注销生效）');
    await restoreZhCNLanguage(agent, device, system, passWord);

    console.log('  [2/4] 清理历史通知（删除通知库并重启 dde-shell）');
    const { clearNotifications } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await clearNotifications(agent, device, system);

    console.log('  [3/4] 确保任务栏在底部、经典模式、一直显示（重启 dde-shell 生效）');
    await system.exec(SET_POS('bottom'));
    await system.exec(SET_ALIGN('left'));
    await system.exec(SET_HIDE('keep-showing'));
    await system.exec(RESTART_SHELL);
    await sleep(12000);

    console.log('  [4/4] 确保桌面在前台、启动器已关闭');
    await device.pressKey('Super', 'd');
    await sleep(1000);
    await device.pressKey('esc');
    await uos.showDesktop();
    console.log('  - 环境初始化完成');
  });

  beforeEach(async ({ device }) => {
    console.log('========== beforeEach ==========');
    await device.releaseAllKeys();
    await device.pressKey('Escape');
    await sleep(500);
  });

  // 说明：六个语言放在同一 test 中耗时过长，因此按语言拆分为两条 test 用例，
  // 共用同一套 beforeAll/afterAll 环境。第2部分包含“切回简体中文并注销登录”收尾，
  // 远端注销登录偶发离线时会占用额外时间，因此放宽该条用例超时。
  test('1877689-【任务栏】【右键菜单】各类系统语言下，右键菜单各项文案翻译正常（简体/英文/香港繁体）', async ({ device, agent, uos, system, env }) => {
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';
    console.log('========== 用例执行开始（第1部分） ==========');

    // ── 步骤 1/3：简体中文环境 ──
    console.log('');
    console.log('[步骤 1/3] 简体中文环境：右键任务栏空白区域，检查中文右键菜单文案');
    await runLanguageCase('简体中文', async () => {
      await checkLanguageMenus(agent, device, system, {
        main: '任务栏右键菜单已弹出，菜单项文案显示为简体中文：包含“模式”“位置”“状态”等菜单项，各项文案翻译正确、无乱码、无英文残留',
        modeItem: '任务栏右键菜单中的“模式”菜单项',
        mode: '模式二级子菜单已弹出，菜单项文案显示为简体中文：“经典模式”“居中模式”，翻译正确、无乱码、无英文残留',
        positionItem: '任务栏右键菜单中的“位置”菜单项',
        position: '位置二级子菜单已弹出，菜单项文案显示为简体中文：“上”“下”“左”“右”，翻译正确、无乱码、无英文残留',
        statusItem: '任务栏右键菜单中的“状态”菜单项',
        status: '状态二级子菜单已弹出，菜单项文案显示为简体中文：“一直显示”“一直隐藏”“智能隐藏”，翻译正确、无乱码、无英文残留',
      });
      console.log('  - 中文右键菜单文案断言通过');
    });

    // ── 步骤 2/3：切换系统语言为 American English 并注销生效 ──
    console.log('[步骤 2/3] 切换系统语言为 American English，注销重新登录并检查英文右键菜单文案');
    await runLanguageCase('美式英文', async () => {
      await switchLanguage(agent, device, system, 'en_US', passWord);
      await checkLanguageMenus(agent, device, system, {
        main: '任务栏右键菜单已弹出，菜单项文案显示为英文：包含“Mode”“Position”“Status”等菜单项，各项文案翻译正确、无乱码、无中文残留',
        modeItem: '任务栏右键菜单中的“Mode”菜单项',
        mode: 'Mode 二级子菜单已弹出，菜单项文案显示为英文：“Classic Mode”（或“Classic”）和“Centered Mode”（或“Centered”），翻译正确、无乱码、无中文残留',
        positionItem: '任务栏右键菜单中的“Position”菜单项',
        position: 'Position 二级子菜单已弹出，菜单项文案显示为英文：“Top”“Bottom”“Left”“Right”，翻译正确、无乱码、无中文残留',
        statusItem: '任务栏右键菜单中的“Status”菜单项',
        status: 'Status 二级子菜单已弹出，菜单项文案显示为英文：包含“Keep Shown”（一直显示）、“Keep Hidden”（一直隐藏）、“Smart Hide”（智能隐藏）等选项，翻译正确、无乱码、无中文残留',
      });
      console.log('  - 英文右键菜单文案断言通过');
    });

    // ── 步骤 3/3：切换繁体中文(中国香港) ──
    console.log('[步骤 3/3] 切换系统语言为繁体中文(中国香港)，注销重新登录并检查香港繁体右键菜单文案');
    await runLanguageCase('繁体中文(中国香港)', async () => {
      await switchLanguage(agent, device, system, 'zh_HK', passWord);
      await checkLanguageMenus(agent, device, system, {
        main: '任务栏右键菜单已弹出，菜单项文案显示为香港繁体中文（正体字）：包含“模式”“位置”“狀態”等菜单项，翻译正确、无乱码、无简体字残留',
        modeItem: '任务栏右键菜单中的“模式”菜单项',
        mode: '模式二级子菜单已弹出，菜单项文案显示为香港繁体中文：“經典模式”“居中模式”，翻译正确、无乱码、无简体字残留',
        positionItem: '任务栏右键菜单中的“位置”菜单项',
        position: '位置二级子菜单已弹出，菜单项文案为“上”“下”“左”“右”（这四个字简繁同形，不能仅据此判定为简体残留），翻译正确、无乱码',
        statusItem: '任务栏右键菜单中的“狀態”菜单项',
        status: '狀態二级子菜单已弹出，菜单项文案显示为香港繁体中文：“一直顯示”“一直隱藏”“智能隱藏”，翻译正确、无乱码、无简体字残留',
      });
      console.log('  - 香港繁体右键菜单文案断言通过');
    });
    console.log('========== 用例执行结束（第1部分） ==========');
  }, { timeout: 1800000, tags: ['1877689', 'level4', 'remote'] });

  test('1877689-【任务栏】【右键菜单】各类系统语言下，右键菜单各项文案翻译正常（台湾繁体/维吾尔语(中文)/藏语）', async ({ device, agent, uos, system, env }) => {
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';
    console.log('========== 用例执行开始（第2部分） ==========');

    // ── 步骤 1/4：切换繁体中文(中国台湾) ──
    console.log('[步骤 1/4] 切换系统语言为繁体中文(中国台湾)，注销重新登录并检查台湾繁体右键菜单文案');
    await runLanguageCase('繁体中文(中国台湾)', async () => {
      await switchLanguage(agent, device, system, 'zh_TW', passWord);
      await checkLanguageMenus(agent, device, system, {
        main: '任务栏右键菜单已弹出，菜单项文案显示为台湾繁体中文（正体字）：包含“模式”“位置”“狀態”等菜单项，翻译正确、无乱码、无简体字残留',
        modeItem: '任务栏右键菜单中的“模式”菜单项',
        mode: '模式二级子菜单已弹出，菜单项文案显示为台湾繁体中文：“經典模式”“居中模式”，翻译正确、无乱码、无简体字残留',
        positionItem: '任务栏右键菜单中的“位置”菜单项',
        position: '位置二级子菜单已弹出，菜单项文案为“上”“下”“左”“右”（这四个字简繁同形，不能仅据此判定为简体残留），翻译正确、无乱码',
        statusItem: '任务栏右键菜单中的“狀態”菜单项',
        status: '狀態二级子菜单已弹出，菜单项文案显示为台湾繁体中文：“一直顯示”“一直隱藏”“智能隱藏”，翻译正确、无乱码、无简体字残留',
      });
      console.log('  - 台湾繁体右键菜单文案断言通过');
    });

    // ── 步骤 2/4：切换维吾尔语(中文)（校验右键菜单各项不为中文）──
    console.log('[步骤 2/4] 切换系统语言为维吾尔语(中文)，注销重新登录并检查任务栏右键菜单各项不为中文');
    await runLanguageCase('维吾尔语(中文)', async () => {
      await switchLanguage(agent, device, system, 'ug_CN', passWord);
      await checkMenusNotChinese(agent, device, system, '维吾尔语');
      console.log('  - 维吾尔语(中文)环境任务栏右键菜单各项均不为中文');
    });

    // ── 步骤 3/4：切换藏语（校验右键菜单各项不为中文）──
    console.log('[步骤 3/4] 切换系统语言为藏语，注销重新登录并检查任务栏右键菜单各项不为中文');
    await runLanguageCase('藏语', async () => {
      await switchLanguage(agent, device, system, 'bo_CN', passWord);
      await checkMenusNotChinese(agent, device, system, '藏语');
      console.log('  - 藏语环境任务栏右键菜单各项均不为中文');
    });

    // ── 收尾：语言遍历完成 ──
    // 简体中文还原需要注销重新登录才能让桌面整体生效，单独放到下一条用例执行，
    console.log('[收尾] 六种语言遍历完成，切回简体中文并注销登录由下一条收尾用例执行');
    console.log('========== 用例执行结束（第2部分） ==========');
  }, { timeout: 1800000, tags: ['1877689', 'level4', 'remote'] });

  test('1877689-收尾：切回简体中文并注销重新登录，校验桌面恢复简体中文', async ({ device, agent, uos, system, env }) => {
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';
    console.log('========== 收尾用例执行开始 ==========');
    console.log('[步骤 1/1] 切回简体中文并注销重新登录，校验桌面整体恢复简体中文');
    await restoreZhCNLanguage(agent, device, system, passWord);
    await aiAssertRetry(agent, '系统桌面已显示，底部任务栏正常显示，任务栏右键菜单等桌面界面文案为简体中文', 1);
    console.log('  - 桌面语言已恢复为简体中文');
    console.log('========== 收尾用例执行结束 ==========');
  }, { timeout: 1800000, tags: ['1877689', 'level4', 'remote'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.pressKey('Escape');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system, env }) => {
    console.log('========== afterAll: 环境清理 ==========');
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';

    console.log('  [1/3] 兜底还原系统语言为简体中文（非简体中文则切回并注销生效）');
    try {
      await restoreZhCNLanguage(agent, device, system, passWord);
    } catch (e) {
      languageFailures.push({ label: 'afterAll 还原简体中文', message: e?.message || String(e) });
      console.log(`  - 还原简体中文失败: ${e.message}`);
    }

    console.log('  [2/3] 删除本次用例新增的系统语言');
    try {
      for (const locale of Array.from(addedLocales)) {
        if (locale === LANGS.zh_CN.locale) continue;
        await deleteLocale(system, locale);
      }
      addedLocales.clear();
    } catch (e) {
      languageFailures.push({ label: 'afterAll 删除新增语言', message: e?.message || String(e) });
      console.log(`  - 删除新增语言失败: ${e.message}`);
    }

    console.log('  [3/3] 清理通知（删除通知库并重启 dde-shell）');
    try {
      const { clearNotifications } = await import(`${caseDir}midscene_dde/common/common.ts`);
      await clearNotifications(agent, device, system);
    } catch (e) {
      languageFailures.push({ label: 'afterAll 清理通知', message: e?.message || String(e) });
      console.log(`  - 清理通知失败: ${e.message}`);
    }
    console.log('========== 用例执行完成 ==========');

    if (languageFailures.length) {
      const summary = languageFailures
        .map((f, i) => `${i + 1}. ${f.label}: ${String(f.message).split('\n')[0]}`)
        .join('\n');
      throw new Error(`多语言用例存在失败项：\n${summary}`);
    }
  });
});
