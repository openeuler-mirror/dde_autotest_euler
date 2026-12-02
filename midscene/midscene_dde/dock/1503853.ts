/**
 * 用例 PMSID: 1503853
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-右键菜单勿扰模式设置功能
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

// 确定性等待控制中心窗口（AI 会把新版页面标题读成"系统设置"，故用 wmctrl 判窗口，不靠语义）
const waitControlCenterOpen = async (system, timeoutMs = 600000) => {
  const deadline = Date.now() + timeoutMs;
  let last = '';
  while (Date.now() < deadline) {
    const wins = (await system.exec('wmctrl -l')).stdout || '';
    const line = wins.split('\n').find(l => l.includes('控制中心'));
    if (line) {
      console.log(`控制中心窗口已打开: ${line.trim()}`);
      return line.trim();
    }
    last = wins.trim();
    await new Promise(r => setTimeout(r, 800));
  }
  throw new Error(`控制中心窗口未打开，当前窗口列表: ${last}`);
};

describe('1503853-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-右键菜单勿扰模式设置功能', () => {
  const TRAY_ICON = '任务栏右侧托盘区域中的勿扰模式（通知）图标';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";

  // 右键托盘勿扰模式图标：多描述 + 重试，规避 section-locate 定位抖动
  const rightClickTray = async (agent) => {
    const targets = ['勿扰模式（通知）图标', '任务栏托盘区域的勿扰模式图标', '勿扰模式图标'];
    let lastErr;
    for (const t of targets) {
      try {
        await agent.aiRightClick(t, { deepThink: true });
        await agent.aiWaitFor('勿扰模式图标的右键菜单已显示', { timeoutMs: 600000 });
        return;
      } catch (e) {
        lastErr = e;
        console.log(`右键"${t}"失败，重试: ${e.message}`);
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }
    throw lastErr;
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：勿扰模式在任务栏托盘区域驻留
    await system.exec(SET_DND(false));
    await system.exec(SHOW_TRAY);
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503853-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-右键菜单勿扰模式设置功能', async ({ device, agent, uos, system }) => {
    // 步骤1：未打开控制中心界面，右键点击勿扰模式插件-勿扰模式设置
    console.log('步骤 1: 控制中心未打开时，右键菜单点击勿扰模式设置');
    await agent.aiAssert('当前桌面没有打开控制中心窗口');
    await rightClickTray(agent);
    await agent.aiTap('勿扰模式设置', { deepThink: true });
    await waitControlCenterOpen(system, 30000);
    await agent.aiWaitFor("'勿扰设置'文字可见", { timeoutMs: 600000 });

    // 校验1：打开控制中心定位到通知-系统通知页面，且页面显示正常
    await agent.aiAssert('设置窗口已打开并显示通知（勿扰设置）相关页面，页面内容显示正常');

    // 关闭控制中心，准备步骤 2
    await device.pressKey('alt', 'F4');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 步骤2：已打开控制中心界面，右键点击勿扰模式插件-勿扰模式设置
    console.log('步骤 2: 控制中心已打开时，右键菜单点击勿扰模式设置');
    await uos.openApp('控制中心');
    await agent.aiWaitFor("'系统'文字可见", { timeoutMs: 600000 });
    await waitControlCenterOpen(system, 10000);
    await rightClickTray(agent);
    await agent.aiTap('勿扰模式设置', { deepThink: true });
    await agent.aiWaitFor("'勿扰设置'文字可见", { timeoutMs: 600000 });

    // 校验2：调起控制中心定位到通知-系统通知页面，且页面显示正常
    await agent.aiAssert('设置窗口被调起到前台并显示通知（勿扰设置）相关页面，页面内容显示正常');

  }, { timeout: 600000, tags: ['1503853', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
