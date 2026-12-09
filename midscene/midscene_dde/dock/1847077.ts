/**
 * 用例 PMSID: 1847077
 * 用例标题: 【任务栏】【托盘区域】【关机】关机右键菜单功能-重启
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const TESTCASE_DIR = process.env.TESTCASE_DIR || '/home/uos/midscene-uos-latest-x86_64/apps/';
const TRAY_CTRL = `python3 ${TESTCASE_DIR}midscene_dde/common/tray_ctrl.py`;
const SHUTDOWN_APP = 'org.deepin.dde.tray-loader';
const SHUTDOWN_RES = 'org.deepin.dde.dock.plugin.shutdown';

const commandOutput = (result) => {
  if (result === undefined || result === null) return '';
  if (typeof result === 'string') return result;
  if (result.stdout !== undefined) return String(result.stdout);
  if (result.output !== undefined) return String(result.output);
  return String(result);
};

const run = async (system, command) => commandOutput(await system.exec(command));

describe('1847077-【任务栏】【托盘区域】【关机】关机右键菜单功能-重启', () => {
  const MENU_ASSERT = '关机（电源）右键菜单已弹出，菜单中包含“关机”“重启”“待机/休眠”“锁屏”“注销”“电源设置”等选项';
  const RESTART_DIALOG_ASSERT = '屏幕弹出了重启确认对话框/确认界面：界面中包含“重启”相关提示（如“您确定要重启吗？”）以及“取消”和“重启”两个按钮';
  const DESKTOP_AFTER_RESTART_ASSERT = '当前处于正常桌面环境：可以看到桌面壁纸和底部任务栏（任务栏托盘区域显示关机/电源图标），说明系统已重启成功并登录回桌面';

  // 读取关机插件右键菜单配置，返回菜单项 ID 列表（如 Shutdown,Reboot,Suspend,...）
  async function getMenuIds(system) {
    const cfg = await run(system, `dde-dconfig get -a ${SHUTDOWN_APP} -r ${SHUTDOWN_RES} -k contextMenu 2>/dev/null || true`);
    const ids = [];
    const pattern = /"([A-Za-z]+)"/g;
    let m;
    while ((m = pattern.exec(cfg)) !== null) {
      if (ids.indexOf(m[1]) === -1) ids.push(m[1]);
    }
    return ids;
  }

  // 右键点击任务栏关机（电源）图标：优先用 AT-SPI 精确右键，失败回退 AI；直到弹出包含“重启”的菜单
  async function rightClickPowerIcon(agent, device, system, uos) {
    const prompts = [
      '任务栏托盘区域的关机（电源）图标',
      '任务栏右侧托盘区域的电源/关机图标',
    ];
    for (let attempt = 1; attempt <= 4; attempt++) {
      console.log(`右键点击关机图标（第 ${attempt} 次尝试）`);
      let clicked = false;
      try {
        const rect = await run(system, `${TRAY_CTRL} rclick 关机 2>/dev/null || true`);
        if (rect.includes('RCLICK')) {
          clicked = true;
          console.log(`AT-SPI 右键关机图标成功: ${rect.trim()}`);
        }
      } catch (e) {
        console.log(`AT-SPI 右键关机图标异常: ${e.message}`);
      }
      if (!clicked) {
        const prompt = prompts[(attempt - 1) % prompts.length];
        console.log(`AT-SPI 未定位到关机图标，回退 AI: ${prompt}`);
        try {
          await agent.aiRightClick(prompt, { deepThink: true });
        } catch (e) {
          console.log(`AI 右键关机图标异常: ${e.message}`);
        }
      }
      await sleep(1800);
      try {
        const opened = await agent.aiBoolean(MENU_ASSERT, { deepThink: true });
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

  // 重启后等待远端服务随系统恢复（最多 5 分钟）
  async function waitForServiceBack(system, timeoutMs = 300000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      await sleep(5000);
      try {
        const res = await system.exec('echo ok', 8000);
        if (res && res.success !== false) {
          console.log(`远端服务已恢复（等待${Math.round((Date.now() - start) / 1000)}秒）`);
          return;
        }
        console.log(`重启中...（已等待${Math.round((Date.now() - start) / 1000)}秒）`);
      } catch (e) {
        console.log(`重启中...（已等待${Math.round((Date.now() - start) / 1000)}秒）`);
      }
    }
    throw new Error(`重启后远端服务未在${Math.round(timeoutMs / 1000)}秒内恢复`);
  }

  // 重启后登录回到桌面：未自动登录则选中用户并输入密码，关闭欢迎窗口，等待桌面就绪
  // 登录失败时重试（重新点击密码框并输入，最后回退点击“登录”按钮），最多尝试3次
  async function loginToDesktop(agent, device, passWord) {
    await sleep(10000);
    let needLogin = false;
    for (let i = 0; i < 4; i++) {
      try {
        needLogin = await agent.aiBoolean('当前屏幕是否为登录界面或锁屏界面（有用户头像和密码输入框）', { deepThink: true });
      } catch (e) {
        console.log(`判断登录界面异常: ${e.message}`);
      }
      if (needLogin) break;
      await sleep(4000);
    }
    if (needLogin) {
      console.log('检测到登录界面，选择用户并输入密码登录');
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (attempt > 1) console.log(`重新尝试登录（第 ${attempt} 次）`);
        try {
          await agent.aiTap('登录界面用户列表中当前用户（uos）的头像或用户名', { deepThink: true });
          await sleep(1200);
        } catch (e) {
          // 可能已默认选中用户，忽略
        }
        try {
          await agent.aiTap('登录界面的密码输入框', { deepThink: true });
        } catch (e) {
          // 输入框可能已聚焦，忽略
        }
        await sleep(500);
        await device.typeAscii(passWord);
        await device.pressKey('Enter');
        await sleep(8000);
        try {
          const onDesktop = await agent.aiBoolean('当前已登录进入桌面（可以看到桌面壁纸和底部任务栏）', { deepThink: true });
          if (onDesktop) break;
        } catch (e) {
          console.log(`判断是否登录成功异常: ${e.message}`);
        }
        // 未登录成功：输入框可能未聚焦，重新点击密码框再试；最后一次尝试点击“登录”按钮
        if (attempt >= 3) {
          try {
            await agent.aiTap('登录界面的“登录”按钮', { deepThink: true });
            await sleep(6000);
          } catch (e) {
            console.log(`点击登录按钮异常: ${e.message}`);
          }
        }
      }
    } else {
      console.log('未检测到登录界面，按已自动登录处理');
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
  }

  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(1000);
  });

  test('1847077-【任务栏】【托盘区域】【关机】关机右键菜单功能-重启', async ({ device, agent, uos, system, env }) => {
    const passWord = env?.testPassword || process.env.TEST_PASSWORD || '';

    // 步骤1: 鼠标右键点击任务栏托盘区域的关机（电源）图标
    console.log('步骤1: 右键点击任务栏托盘区域的关机（电源）图标');
    await rightClickPowerIcon(agent, device, system, uos);

    // 检查1: 关机右键菜单弹出，菜单项完整
    console.log('检查1: 校验关机右键菜单项');
    await agent.aiAssert(MENU_ASSERT, { deepThink: true });

    // 步骤2: 点击右键菜单中的“重启”
    console.log('步骤2: 点击右键菜单中的“重启”');
    const menuIds = await getMenuIds(system);
    let rebootIndex = menuIds.indexOf('Reboot');
    if (rebootIndex < 0) rebootIndex = 1;
    console.log(`重启菜单项下标: ${rebootIndex} (${menuIds.join(',')})`);

    const clickReboot = async () => {
      const out = await run(system, `${TRAY_CTRL} clickmenuitem ${rebootIndex} 2>/dev/null || true`);
      console.log(`精确定位点击重启菜单项: ${out.trim()}`);
      if (!out.includes('MENUITEM')) {
        await agent.aiTap('关机右键菜单中的“重启”选项', { deepThink: true });
      }
    };

    let dialogShown = false;
    for (let attempt = 1; attempt <= 2 && !dialogShown; attempt++) {
      if (attempt > 1) {
        // 上一次点击未弹出确认框时，重新打开菜单再点一次
        await device.pressKey('ESC');
        await sleep(600);
        await uos.showDesktop();
        await sleep(800);
        await rightClickPowerIcon(agent, device, system, uos);
      }
      await clickReboot();
      // 重启确认框渲染需要一定时间，轮询等待出现
      for (let i = 0; i < 8; i++) {
        await sleep(2000);
        try {
          dialogShown = await agent.aiBoolean(RESTART_DIALOG_ASSERT, { deepThink: true });
        } catch (e) {
          console.log(`判断重启确认框是否弹出异常: ${e.message}`);
        }
        if (dialogShown) break;
      }
    }
    if (!dialogShown) {
      throw new Error('点击“重启”后未弹出重启确认对话框');
    }

    // 检查2: 弹出重启确认对话框
    console.log('检查2: 校验重启确认对话框');
    await agent.aiAssert(RESTART_DIALOG_ASSERT, { deepThink: true });

    // 步骤3: 点击确认对话框中的“重启”按钮，真正执行重启流程
    console.log('步骤3: 点击重启确认对话框中的“重启”按钮，执行重启');
    await agent.aiTap('重启确认对话框中的“重启”按钮（确认执行重启的按钮，而非“取消”按钮）', { deepThink: true });
    await sleep(3000);

    // 若存在“以下程序阻止重启”的阻塞对话框，点击“重启”按钮继续重启
    try {
      const isBlocked = await agent.aiBoolean('屏幕显示“以下程序阻止重启”的提示对话框（列出阻止重启的程序），并显示“重启”和“取消”按钮', { deepThink: true });
      if (isBlocked) {
        console.log('检测到阻止重启对话框，点击“重启”按钮强制重启');
        await agent.aiTap('阻止重启对话框中的“重启”按钮', { deepThink: true });
        await sleep(2000);
      }
    } catch (e) {
      console.log(`判断阻止重启对话框异常: ${e.message}`);
    }

    // 步骤4: 等待系统重启完成，远端服务恢复后桌面会话就绪
    console.log('步骤4: 等待系统重启完成，远端服务恢复');
    await waitForServiceBack(system);
    await sleep(10000);

    // 步骤5: 处理登录界面（未自动登录则输入密码），回到桌面
    console.log('步骤5: 登录并回到桌面');
    await loginToDesktop(agent, device, passWord);

    // 检查3: 重启后桌面正常显示（证明真实重启流程已走通）
    console.log('检查3: 校验重启后桌面正常显示');
    await agent.aiAssert(DESKTOP_AFTER_RESTART_ASSERT, { deepThink: true });

    console.log('用例执行完成：关机右键菜单“重启”功能正常，系统成功重启并登录回桌面');
  }, { timeout: 900000, tags: ['1847077', 'level2', 'smoke', 'dock', 'remote'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, device }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
  });
});
