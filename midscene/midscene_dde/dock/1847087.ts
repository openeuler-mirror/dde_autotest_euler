/**
 * 用例 PMSID: 1847087
 * 用例标题: 【任务栏】【托盘区域】【关机】关机右键菜单功能-切换用户
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const TESTCASE_DIR = process.env.TESTCASE_DIR || '/home/uos/midscene-uos-latest-x86_64/apps/';
const TRAY_CTRL = `python3 ${TESTCASE_DIR}midscene_dde/common/tray_ctrl.py`;
const ACCOUNTS = 'org.deepin.dde.Accounts1';
const ACCOUNTS_PATH = '/org/deepin/dde/Accounts1';
const ACCOUNTS_IFACE = 'org.deepin.dde.Accounts1';
const USER_IFACE = 'org.deepin.dde.Accounts1.User';

const commandOutput = (result) => {
  if (result === undefined || result === null) return '';
  if (typeof result === 'string') return result;
  if (result.stdout !== undefined) return String(result.stdout);
  if (result.output !== undefined) return String(result.output);
  return String(result);
};

const run = async (system, command) => commandOutput(await system.exec(command));

describe('1847087-【任务栏】【托盘区域】【关机】关机右键菜单功能-切换用户', () => {
  const EXTRA_USER = 'switchertest';
  let originalSessionId = '';
  let extraUserPath = '';

  /**
   * 通过 Accounts1 服务查找用户对象路径（useradd 创建的用户不会出现在 Accounts1 用户列表中，
   * 只有这里注册的用户才会在关机右键菜单中触发"切换用户"选项）。
   */
  async function findUserPath(system, name) {
    const out = await run(system, `busctl --system call ${ACCOUNTS} ${ACCOUNTS_PATH} ${ACCOUNTS} FindUserByName s ${name} 2>/dev/null || true`);
    const matched = out.match(/\/org\/deepin\/dde\/Accounts1\/User\d+/);
    return matched ? matched[0] : '';
  }

  async function getSessionId(system, user) {
    const out = await run(system, `loginctl list-sessions --no-legend 2>/dev/null | awk '$3=="${user}"{print $1; exit}'`);
    return out.trim();
  }

  async function ensureDesktopUnlocked(system) {
    const user = (await run(system, 'whoami')).trim() || 'uos';
    const sid = originalSessionId || await getSessionId(system, user);
    if (sid) {
      await run(system, `loginctl activate ${sid} 2>/dev/null || true; loginctl unlock-session ${sid} 2>/dev/null || true`);
      await sleep(1500);
    }
    return sid;
  }

  /**
   * 确保系统存在多个账户：通过 Accounts1 创建辅助账户并设置密码、解除锁定
   */
  async function ensureMultiAccount(system, env) {
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';

    extraUserPath = await findUserPath(system, EXTRA_USER);
    if (!extraUserPath) {
      console.log(`前置条件: 通过 Accounts1 创建辅助账户 ${EXTRA_USER}`);
      const created = await run(system, `busctl --system call ${ACCOUNTS} ${ACCOUNTS_PATH} ${ACCOUNTS} CreateUser ssi ${EXTRA_USER} "Switcher Test" 0 2>&1 || true`);
      const matched = created.match(/\/org\/deepin\/dde\/Accounts1\/User\d+/);
      extraUserPath = matched ? matched[0] : await findUserPath(system, EXTRA_USER);
    } else {
      console.log(`前置条件: 辅助账户 ${EXTRA_USER} 已存在: ${extraUserPath}`);
    }
    if (!extraUserPath) {
      throw new Error(`前置条件失败：无法创建或找到辅助账户 ${EXTRA_USER}`);
    }

    const passwordStatus = await run(system, `busctl --system get-property ${ACCOUNTS} ${extraUserPath} ${USER_IFACE} PasswordStatus 2>/dev/null || true`);
    if (passWord && !/"P"/.test(passwordStatus)) {
      const hash = (await run(system, `openssl passwd -6 '${passWord}' 2>/dev/null || true`)).trim();
      if (hash) {
        await run(system, `busctl --system call ${ACCOUNTS} ${extraUserPath} ${USER_IFACE} SetPassword s '${hash}' 2>/dev/null || true`);
      }
    }
    const lockedStatus = await run(system, `busctl --system get-property ${ACCOUNTS} ${extraUserPath} ${USER_IFACE} Locked 2>/dev/null || true`);
    if (!/\bfalse\b/.test(lockedStatus)) {
      await run(system, `busctl --system call ${ACCOUNTS} ${extraUserPath} ${USER_IFACE} SetLocked b false 2>/dev/null || true`);
    }

    const users = await run(system, `busctl --system get-property ${ACCOUNTS} ${ACCOUNTS_PATH} ${ACCOUNTS} UserList 2>/dev/null || true`);
    console.log(`前置条件: Accounts1 用户列表: ${users.trim()}`);
  }

  /**
   * 右键点击任务栏关机（电源）图标：优先通过 AT-SPI 精确定位，失败时回退 AI 定位；
   * 直到弹出包含"切换用户"的菜单
   */
  async function rightClickPowerIcon(agent, device, system, uos) {
    const prompts = [
      '任务栏托盘区域的关机（电源）图标',
      '任务栏右侧托盘区域的电源/关机图标',
    ];
    for (let attempt = 1; attempt <= 3; attempt++) {
      console.log(`右键点击关机图标（第 ${attempt} 次尝试）`);
      const rect = await run(system, `${TRAY_CTRL} rclick 关机 2>/dev/null || true`);
      if (!rect.includes('RCLICK')) {
        const prompt = prompts[(attempt - 1) % prompts.length];
        console.log(`AT-SPI 未定位到关机图标，回退 AI: ${prompt}`);
        try {
          await agent.aiRightClick(prompt, { deepThink: true });
        } catch (e) {
          console.log(`右键点击关机图标异常: ${e.message}`);
        }
      }
      await sleep(1500);
      try {
        const opened = await agent.aiBoolean('关机右键菜单已弹出，菜单中包含"切换用户"选项', { deepThink: true });
        if (opened) {
          return;
        }
      } catch (e) {
        console.log(`判断关机右键菜单是否弹出异常: ${e.message}`);
      }
      await device.pressKey('ESC');
      await sleep(800);
      await uos.showDesktop();
      await sleep(800);
    }
    throw new Error('多次尝试后关机右键菜单仍未弹出');
  }

  /**
   * 收尾还原：切换用户后通过 loginctl 激活并解锁原会话回到桌面；
   * 若仍停留在登录界面，再回退为选择原用户并输入密码登录
   */
  async function restoreToDesktop(agent, device, uos, system, env) {
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';
    const currentUser = (await run(system, 'whoami')).trim();
    const originalUser = currentUser || env?.testUserName || process.env.TEST_USERNAME || 'uos';

    const sid = originalSessionId || await getSessionId(system, originalUser);
    if (sid) {
      console.log(`收尾: 激活并解锁原用户会话 ${originalUser} (session ${sid})`);
      await run(system, `loginctl activate ${sid} 2>/dev/null || true; loginctl unlock-session ${sid} 2>/dev/null || true`);
      await sleep(2500);
    }

    await device.pressKey('ESC');
    await sleep(800);

    let atLoginScreen = false;
    try {
      atLoginScreen = await agent.aiBoolean('当前停留在系统登录界面、锁屏界面或切换用户界面（显示用户头像、用户名、密码输入框或用户列表）', { deepThink: true });
    } catch (e) {
      console.log(`判断当前是否在登录/切换用户界面异常: ${e.message}`);
    }

    if (atLoginScreen) {
      console.log('收尾: 仍处于登录/切换用户界面，尝试登录回原用户桌面');
      try {
        await agent.aiTap(`登录界面中的用户"${originalUser}"的头像或用户名`, { deepThink: true });
        await sleep(1200);
      } catch (e) {
        console.log(`选择原用户 ${originalUser} 异常: ${e.message}`);
      }

      try {
        const hasPasswordBox = await agent.aiBoolean('当前显示密码输入框', { deepThink: true });
        if (hasPasswordBox) {
          await agent.aiTap('密码输入框');
          await device.typeAscii(passWord);
          await sleep(500);
        }
      } catch (e) {
        console.log(`输入原用户密码异常: ${e.message}`);
      }

      try {
        await agent.aiTap('登录按钮');
      } catch (e) {
        await device.pressKey('Enter');
      }
      await sleep(10000);
    }

    try {
      const hasWelcome = await agent.aiBoolean('桌面显示首次登录欢迎窗口', { deepThink: true });
      if (hasWelcome) {
        await agent.aiTap('欢迎窗口右上角关闭按钮');
        await sleep(1000);
      }
    } catch (e) {
      // 没有欢迎窗口则忽略
    }

    await uos.showDesktop();
    await sleep(1500);
  }

  beforeAll(async ({ system, uos, env }) => {
    console.log('1. beforeAll: 初始化测试套件及前置条件');
    await uos.showDesktop();
    originalSessionId = await ensureDesktopUnlocked(system);
    await ensureMultiAccount(system, env);
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(1000);
  });

  test('1847087-【任务栏】【托盘区域】【关机】关机右键菜单功能-切换用户', async ({ device, agent, uos, system, env }) => {
    // 步骤1: 右键点击任务栏上的关机（电源）图标
    console.log('步骤1: 右键点击任务栏上的关机（电源）图标');
    await rightClickPowerIcon(agent, device, system, uos);

    // 检查: 关机右键菜单弹出且包含"切换用户"
    await agent.aiAssert('关机右键菜单已弹出，菜单中包含"切换用户"选项', { deepThink: true });

    // 步骤2: 点击右键菜单中的"切换用户"
    // 关机右键菜单项由 dde-dconfig 的 contextMenu 配置顺序决定，按配置下标精确定位菜单项，
    // 避免小尺寸菜单上 AI 视觉定位把"切换用户"误点成"电源设置"
    console.log('步骤2: 点击右键菜单中的"切换用户"');
    const menuConfig = await run(system, 'dde-dconfig get -a org.deepin.dde.tray-loader -r org.deepin.dde.dock.plugin.shutdown -k contextMenu 2>/dev/null || true');
    const menuIds = [];
    const menuIdPattern = /"([A-Za-z]+)"/g;
    let menuIdMatch;
    while ((menuIdMatch = menuIdPattern.exec(menuConfig)) !== null) {
      menuIds.push(menuIdMatch[1]);
    }
    let switchMenuItemIndex = menuIds.indexOf('SwitchUser');
    if (switchMenuItemIndex < 0) switchMenuItemIndex = 6;
    console.log(`切换用户菜单项下标: ${switchMenuItemIndex} (${menuIds.join(',')})`);

    const switchScreenDesc = '已从关机右键菜单直接进入切换用户界面（用户切换界面，界面中显示用户头像、用户名、用户列表），当前已不在桌面';
    const clickSwitchMenuItem = async () => {
      const out = await run(system, `${TRAY_CTRL} clickmenuitem ${switchMenuItemIndex} 2>/dev/null || true`);
      console.log(`精确定位点击切换用户菜单项: ${out.trim()}`);
      if (!out.includes('MENUITEM')) {
        await agent.aiTap('关机右键菜单中的"切换用户"选项', { deepThink: true });
      }
    };

    let enteredSwitchScreen = false;
    for (let attempt = 1; attempt <= 2 && !enteredSwitchScreen; attempt++) {
      if (attempt > 1) {
        // 上一次菜单项点击未生效时，回到桌面重新右键打开菜单再点一次
        await device.pressKey('ESC');
        await sleep(500);
        await uos.showDesktop();
        await sleep(800);
        await rightClickPowerIcon(agent, device, system, uos);
      }
      await clickSwitchMenuItem();

      // 切换用户界面渲染需要一定时间，轮询等待界面出现后再做断言
      for (let i = 0; i < 8; i++) {
        await sleep(3000);
        try {
          enteredSwitchScreen = await agent.aiBoolean(switchScreenDesc, { deepThink: true });
        } catch (e) {
          console.log(`判断是否进入切换用户界面异常: ${e.message}`);
        }
        if (enteredSwitchScreen) break;
      }
    }

    // 断言1: 直接进入切换用户界面
    console.log('断言1: 直接进入切换用户界面');
    await agent.aiAssert(switchScreenDesc, { deepThink: true });

    // 断言2: 界面右下角展示切换用户插件图标入口
    console.log('断言2: 右下角展示切换用户插件图标入口');
    await agent.aiAssert('切换用户界面的右下角展示切换用户插件图标入口（用于切换/选择用户账户的多用户切换图标）', { deepThink: true });

    // 收尾: 登录回原用户桌面
    console.log('收尾: 登录回原用户桌面');
    await restoreToDesktop(agent, device, uos, system, env);
  }, { timeout: 600000, tags: ['1847087', 'level2', 'smoke', 'dock'] });

  afterEach(async ({ device, uos, agent, system, env }) => {
    console.log('4. afterEach: 每个测试后的清理还原');
    try {
      await restoreToDesktop(agent, device, uos, system, env);
    } catch (e) {
      console.log(`afterEach 还原桌面异常: ${e.message}`);
    }
  });

  afterAll(async ({ uos, agent, device, system, env }) => {
    console.log('5. afterAll: 清理测试套件');
    try {
      await restoreToDesktop(agent, device, uos, system, env);
    } catch (e) {
      console.log(`afterAll 还原桌面异常: ${e.message}`);
    }
    // 说明：Accounts1 删除账户需要 PolicyKit 认证（当前环境无法免密完成），
    // 删除失败会阻塞并弹出认证框影响后续用例；辅助账户属于本用例的前置条件，
    // 保留该多账户环境即可，下次执行时会直接复用，不再反复创建。
    extraUserPath = extraUserPath || await findUserPath(system, EXTRA_USER);
    console.log(`保留多账户前置环境：辅助账户 ${EXTRA_USER}${extraUserPath ? ` (${extraUserPath})` : ''}`);
    await ensureDesktopUnlocked(system);
    await device.pressKey('ESC');
    await uos.showDesktop();
  });
});
