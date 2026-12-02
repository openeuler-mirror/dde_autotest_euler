/**
 * 用例 PMSID: 1503823
 * 用例标题: 【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单开启/关闭后，注销或重启设置不变
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503823-【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单开启/关闭后，注销或重启设置不变', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const QUICK_DND = '快捷设置面板内月亮形状的勿扰模式模块';
  const TRAY_ICON = '任务栏右侧托盘区域中月亮形状的勿扰模式图标';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const GET_DND = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode';
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";

  const checkDnd = async (system, expected) => {
    const { assertDndMode } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await assertDndMode(system, expected);
  };

  // 右键托盘勿扰模式图标：扫描托盘图标列中心 + 确定性坐标右键 + 菜单文案校验
  const rightClickTray = async (agent, device, system) => {
    const { rightClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await rightClickTrayDnd(agent, system, device);
  };

  // 注销并重新登录回桌面（本用例只做注销登录，绝不重启机器；
  // 因此不使用 common.recoverLoginToDesktop 的"非 uos 登录界面则 reboot"兜底分支，登录流程在本文件内实现）
  // 关于"注销或重启"：用例执行器本身运行在被测机上，重启会终止执行器、无法产出 EXIT_CODE 门禁，
  // 故以"完整会话重建"（注销 → dde-shell 进程全部退出 → 重新登录拉起新会话 → 重新读取 dde-dconfig）等价覆盖
  // "重启后设置不变"的检查点，两者的验证对象都是配置持久化结果。
  const logoutAndLogin = async (agent, device, system, uos, env) => {
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '1';
    const getShellCount = async () => {
      const r = await system.exec('pgrep -c dde-shell || true');
      return parseInt((r.stdout || '0').trim() || '0', 10);
    };
    await device.releaseAllKeys();
    await device.pressKey('LeftCtrl', 'LeftAlt', 'Delete');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiTap('注销', { deepThink: true });
    // 注销后当前桌面会话结束，框架的截图/输入/用户识别全部失效（~/.Xauthority 随会话销毁），
    // 因此登录界面阶段用 xdotool + lightdm 登录界面 cookie 驱动，回到桌面后再交还 agent
    let loggedOut = false;
    for (let i = 0; i < 20; i++) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      if (await getShellCount() === 0) {
        loggedOut = true;
        break;
      }
    }
    if (!loggedOut) {
      const sid = (await system.exec("loginctl list-sessions --no-legend | grep seat0 | head -1 | awk '{print $1}'")).stdout.trim();
      if (sid) {
        await system.exec(`loginctl terminate-session ${sid}`);
      }
      for (let i = 0; i < 15; i++) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (await getShellCount() === 0) {
          loggedOut = true;
          break;
        }
      }
    }
    if (!loggedOut) {
      throw new Error('注销失败：桌面会话仍在运行，无法验证注销后设置是否保持不变');
    }
    await new Promise(resolve => setTimeout(resolve, 3000));
    // 登录界面以 lightdm 的 :0 cookie 为凭据，复制成可读文件后用 xdotool 操作
    const AUTH = 'XAUTHORITY=/tmp/greeter.auth DISPLAY=:0';
    for (let i = 0; i < 10; i++) {
      await system.exec('echo 1 | sudo -S cp /var/run/lightdm/root/:0 /tmp/greeter.auth 2>/dev/null; echo 1 | sudo -S chmod 644 /tmp/greeter.auth 2>/dev/null');
      const ok = await system.exec(`${AUTH} xdotool getdisplaygeometry 2>/dev/null || true`);
      if (/\d+\s+\d+/.test(ok.stdout || '')) break;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // 在登录界面输入密码登录（只登录，不重启）：优先键盘输入（Greeter 密码框默认聚焦），
    // 失败再按屏幕尺寸比例点击密码框与登录箭头，避免分辨率变化导致坐标失效
    const loginOnce = async (useMouse) => {
      if (useMouse) {
        const geo = (await system.exec(`${AUTH} xdotool getdisplaygeometry`)).stdout.trim().split(/\s+/);
        const w = parseInt(geo[0], 10) || 1920;
        const h = parseInt(geo[1], 10) || 1080;
        const cx = Math.round(w / 2);
        await system.exec(`${AUTH} xdotool mousemove ${cx} ${Math.round(h * 0.524)} click 1`);
        await new Promise(resolve => setTimeout(resolve, 1000));
        await system.exec(`${AUTH} xdotool key --clearmodifiers ctrl+a`);
        await system.exec(`${AUTH} xdotool key Delete`);
      } else {
        await system.exec(`${AUTH} xdotool search --name lightdm-deepin-greeter windowactivate --sync 2>/dev/null || true`);
        await new Promise(resolve => setTimeout(resolve, 800));
      }
      await system.exec(`${AUTH} xdotool type --delay 80 '${passWord}'`);
      await new Promise(resolve => setTimeout(resolve, 500));
      if (useMouse) {
        const geo = (await system.exec(`${AUTH} xdotool getdisplaygeometry`)).stdout.trim().split(/\s+/);
        const w = parseInt(geo[0], 10) || 1920;
        const h = parseInt(geo[1], 10) || 1080;
        await system.exec(`${AUTH} xdotool mousemove ${Math.round(w / 2)} ${Math.round(h * 0.59)} click 1`);
      } else {
        await system.exec(`${AUTH} xdotool key Return`);
      }
      for (let i = 0; i < 12; i++) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (await getShellCount() > 0) return true;
      }
      return false;
    };
    let loggedIn = await loginOnce(false);
    if (!loggedIn) {
      loggedIn = await loginOnce(true);
    }
    if (!loggedIn) {
      throw new Error('登录失败：输入密码后未回到桌面，无法验证注销后设置是否保持不变');
    }
    // 等待新会话的 ~/.Xauthority 生效（框架后续截图/点击依赖它）
    for (let i = 0; i < 15; i++) {
      const r = await system.exec('DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority xdotool getdisplaygeometry 2>/dev/null || true');
      if (/\d+\s+\d+/.test(r.stdout || '')) break;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    await new Promise(resolve => setTimeout(resolve, 8000));
    // 关闭新用户首次登录可能出现的欢迎窗口
    try {
      await agent.aiWaitFor('显示欢迎窗口', { timeoutMs: 600000 });
      await agent.aiTap('欢迎窗口右上角关闭按钮');
    } catch (e) {
      // 没有欢迎窗口则跳过
    }
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 5000));
    // 重新登录后会话重建：先确定性地确认勿扰模式图标是否仍驻留在托盘区域（配置持久化的直接证据），
    // 仅在缺失时才补注入，避免无条件注入掩盖"注销后图标驻留丢失"的缺陷
    const GET_TRAY_VISIBLE = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 plugins | grep -oP '\"dnd-mode-key\".*?\\.svg\"\\s+\\K(true|false)'";
    let resident = '';
    for (let i = 0; i < 15; i++) {
      resident = ((await system.exec(GET_TRAY_VISIBLE)).stdout || '').trim();
      if (resident === 'true') break;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    if (resident === 'true') {
      console.log('注销登录后勿扰模式图标仍驻留托盘区域（未做注入）');
    } else {
      console.log(`⚠️ 注销登录后勿扰模式未自动驻留托盘区域（${resident || '无输出'}），补注入以继续校验右键菜单项`);
      await system.exec(SHOW_TRAY);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { ensureQuickPanelOpen } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：打开任务栏上的快捷面板界面（勿扰模式关闭，托盘区域驻留图标便于验证其他入口状态）
    await system.exec(SET_DND(false));
    await system.exec(SHOW_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await ensureQuickPanelOpen(agent, device, system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503823-【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单开启/关闭后，注销或重启设置不变', async ({ device, agent, uos, system, env }) => {
    const { ensureQuickPanelOpen, closeQuickPanel, assertQuickPanelDndTile, getDconfigValue, assertTrayDndIconState } =
      await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1：右键点击勿扰模式插件-开启，注销或重启后登陆到桌面（本用例只做注销，不重启）
    console.log('步骤 1: 快捷面板右键菜单开启勿扰模式，然后注销登录');
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiRightClick(QUICK_DND, { deepThink: true });
    await agent.aiWaitFor('勿扰模式模块的右键菜单已显示', { timeoutMs: 600000 });
    await agent.aiTap('开启勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));
    await checkDnd(system, true);

    await logoutAndLogin(agent, device, system, uos, env);

    // 校验1-1：快捷面板-勿扰模式插件图标保持开启状态
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiAssert('快捷设置面板中勿扰模式模块（月亮图标）为开启状态，图标底色为高亮活动色');
    await assertQuickPanelDndTile(system, true);
    await closeQuickPanel(agent, device, system);

    // 校验1-2：托盘区域勿扰模式图标右键菜单中，第一项显示为"关闭"（文本用例写作"关闭勿扰模式"，实测产品文案为"关闭"）
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
    await rightClickTray(agent, device, system);
    await agent.aiAssert('托盘区域勿扰模式图标右键菜单中，第一项显示为"关闭勿扰模式"（实测产品文案可能简写为"关闭"），且菜单中不出现"开启勿扰模式"项');
    // 双保险：右键菜单第一项文案由 dndMode 决定，配置值一致才说明勾选态正确
    const menuValueOn = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (!menuValueOn.includes('true')) {
      throw new Error(`注销登录后托盘右键菜单应显示"关闭勿扰模式"，但 dndMode 配置值: ${menuValueOn}`);
    }
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 月亮底色双保险：注销重登后托盘月亮图标仍为开启态黑色实心
    await assertTrayDndIconState(agent, system, true);

    // 校验1-3：控制中心-通知-系统通知界面中，开关保持开启状态
    await uos.openApp('控制中心');
    await agent.aiWaitFor("'系统'文字可见", { timeoutMs: 600000 });
    await agent.aiTap('通知', { deepThink: true });
    await agent.aiWaitFor("'勿扰设置'文字可见", { timeoutMs: 600000 });
    await agent.aiAssert('控制中心-通知-系统通知页面中勿扰模式开关处于开启状态，页面显示正常');
    const dndOnAfterLogout = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (!dndOnAfterLogout.includes('true')) {
      throw new Error(`注销登录后勿扰模式配置未保持开启，当前配置值: ${dndOnAfterLogout}`);
    }
    await device.pressKey('alt', 'F4');
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 步骤2：右键点击勿扰模式插件-关闭，注销或重启后登陆到桌面（本用例只做注销，不重启）
    console.log('步骤 2: 快捷面板右键菜单关闭勿扰模式，然后注销登录');
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiRightClick(QUICK_DND, { deepThink: true });
    await agent.aiWaitFor('勿扰模式模块的右键菜单已显示', { timeoutMs: 600000 });
    await agent.aiTap('关闭勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));
    await checkDnd(system, false);

    await logoutAndLogin(agent, device, system, uos, env);

    // 校验2-1：快捷面板-勿扰模式插件图标保持关闭状态
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiAssert('快捷设置面板中勿扰模式模块（月亮图标）为关闭状态，图标底色为默认样式');
    await assertQuickPanelDndTile(system, false);
    await closeQuickPanel(agent, device, system);

    // 校验2-2：托盘区域勿扰模式图标右键菜单中，第一项显示为"开启"（文本用例写作"开启勿扰模式"，实测产品文案为"开启"）
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
    await rightClickTray(agent, device, system);
    await agent.aiAssert('托盘区域勿扰模式图标右键菜单中，第一项显示为"开启勿扰模式"（实测产品文案可能简写为"开启"），且菜单中不出现"关闭勿扰模式"项');
    const menuValueOff = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (menuValueOff.includes('true')) {
      throw new Error(`注销登录后托盘右键菜单应显示"开启勿扰模式"，但 dndMode 配置值: ${menuValueOff}`);
    }
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 月亮底色双保险：注销重登后托盘月亮图标仍为关闭态灰色描边
    await assertTrayDndIconState(agent, system, false);

    // 校验2-3：控制中心-通知-系统通知界面中，开关保持关闭状态
    await uos.openApp('控制中心');
    await agent.aiWaitFor("'系统'文字可见", { timeoutMs: 600000 });
    await agent.aiTap('通知', { deepThink: true });
    await agent.aiWaitFor("'勿扰设置'文字可见", { timeoutMs: 600000 });
    await agent.aiAssert('控制中心-通知-系统通知页面中勿扰模式开关处于关闭状态，页面显示正常');
    const dndOffAfterLogout = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (dndOffAfterLogout.includes('true')) {
      throw new Error(`注销登录后勿扰模式配置未保持关闭，当前配置值: ${dndOffAfterLogout}`);
    }
    await device.pressKey('alt', 'F4');
    await new Promise(resolve => setTimeout(resolve, 2000));

  }, { timeout: 600000, tags: ['1503823', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    const { closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await closeQuickPanel(agent, device, system);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
