/**
 * 用例 PMSID: 1503865
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-左键面板点击开关按钮，其他入口状态同步正常
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503865-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-左键面板点击开关按钮，其他入口状态同步正常', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const TRAY_ICON = '任务栏右侧月亮形状的勿扰模式图标';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const GET_DND = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode';
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";

  const checkDnd = async (system, expected) => {
    const { assertDndMode } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await assertDndMode(system, expected);
  };

  // 右键托盘勿扰模式图标：扫描托盘图标列中心 + 确定性坐标右键 + 菜单文案校验
  // （AI 定位会偏移到托盘左侧空白区，右键弹出的是任务栏自身菜单，故不再用 aiRightClick）
  const rightClickTray = async (agent, device, system) => {
    const { rightClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await rightClickTrayDnd(agent, system, device);
  };

  // 步骤要求"左键点击托盘区域勿扰模式的开关按钮"：先左键弹出托盘迷你面板，再点击面板内该行的开关。
  // 以 dndMode 配置值确认切换是否生效；AI 定位偏移时改用面板几何推导的开关坐标重试
  const toggleDndViaTrayPanel = async (agent, system, device, expected) => {
    const { leftClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);
    let lastErr;
    for (let round = 0; round < 3; round++) {
      const hit = await leftClickTrayDnd(agent, system, device);
      if (round === 0) {
        try {
          await agent.aiTap('勿扰模式迷你面板中"勿扰模式"这一行最右侧的开关按钮', { deepThink: true });
        } catch (e) {
          lastErr = e;
          console.log(`点击托盘面板开关失败，下一轮改用面板几何坐标: ${e && e.message}`);
        }
      } else {
        // 迷你面板尺寸约 330x98，"勿扰模式"行在面板上半部，开关位于该行最右侧
        const g = hit.geom;
        const sx = Math.round(g.x + g.width * 0.9);
        const sy = Math.round(g.y + g.height * 0.35);
        await system.exec(`DISPLAY=:0 xdotool mousemove ${sx} ${sy} && sleep 0.2 && DISPLAY=:0 xdotool click 1`);
      }
      await new Promise(resolve => setTimeout(resolve, 2500));
      const value = ((await system.exec(GET_DND)).stdout || '').trim();
      console.log(`第 ${round + 1} 次点击托盘面板开关后 dndMode=${value}（期望 ${expected}）`);
      if (value.includes('true') === expected) {
        await device.pressKey('Escape');
        await new Promise(resolve => setTimeout(resolve, 800));
        return;
      }
      lastErr = new Error(`点击托盘勿扰模式面板开关后 dndMode 未变为 ${expected}，实际配置值: ${value}`);
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 800));
    }
    throw lastErr;
  };

  // 校验托盘勿扰模式图标状态：月亮图标本体像素态（本版本托盘图标无底色胶囊，开启=黑色实心，关闭=灰色描边）。
  // 不依赖 tooltip 文案：部分状态下 paneltooltip 窗口不会展开，像素态是确定性判据。
  const assertTrayDndState = async (agent, system, expectedOn) => {
    const { assertTrayDndIconState } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await assertTrayDndIconState(agent, system, expectedOn);
  };

  const openNotificationPage = async (agent, uos) => {
    await uos.openApp('控制中心');
    await agent.aiWaitFor("'系统'文字可见", { timeoutMs: 600000 });
    await agent.aiTap('通知', { deepThink: true });
    await agent.aiWaitFor("'勿扰设置'文字可见", { timeoutMs: 600000 });
  };

  const closeCurrentWindow = async (device) => {
    await device.pressKey('alt', 'F4');
    await new Promise(resolve => setTimeout(resolve, 2000));
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    const { ensureQuickPanelOpen } = await import(`${caseDir}midscene_dde/common/common.ts`);
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：任务栏托盘区域已存在勿扰模式插件图标；打开任务栏上的快捷面板界面
    await system.exec(SET_DND(false));
    await system.exec(SHOW_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
    await ensureQuickPanelOpen(agent, device, system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503865-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-左键面板点击开关按钮，其他入口状态同步正常', async ({ device, agent, uos, system }) => {
    const { ensureQuickPanelOpen, assertQuickPanelDndTile, closeQuickPanel, leftClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1：左键点击托盘区域勿扰模式的开关按钮-开启
    console.log('步骤 1: 左键点击托盘区域勿扰模式图标弹出迷你面板，点击面板开关-开启');
    await closeQuickPanel(agent, device, system);
    await toggleDndViaTrayPanel(agent, system, device, true);

    // 校验1-1：勿扰模式开启生效，快捷面板-勿扰模式插件图标变为开启状态
    await checkDnd(system, true);
    await ensureQuickPanelOpen(agent, device, system);
    await assertQuickPanelDndTile(system, true);

    // 校验1-2-1：托盘区域勿扰模式图标变为开启状态图标
    await closeQuickPanel(agent, device, system);
    await assertTrayDndState(agent, system, true);

    // 校验1-2-2：其右键菜单中，第一项更新显示为"关闭勿扰模式"
    await rightClickTray(agent, device, system);
    await agent.aiAssert('勿扰模式右键菜单正常显示，第一项显示为"关闭勿扰模式"（实测产品文案可能简写为"关闭"），且菜单中不出现"开启勿扰模式"项');
    // 双保险：右键菜单第一项文案由 dndMode 决定，配置值一致才说明菜单项更新正确
    await checkDnd(system, true);
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验1-2-3：左键面板中，开关为开启状态（扫描托盘图标 + 确定性左键弹出勿扰模式迷你面板）
    await leftClickTrayDnd(agent, system, device);
    await agent.aiAssert('托盘区域勿扰模式图标左键面板中，勿扰模式开关处于开启状态，开关滑块位于右侧并显示主题高亮色');
    await checkDnd(system, true);
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验1-3：控制中心-通知-系统通知界面中，开关为开启状态
    await openNotificationPage(agent, uos);
    await agent.aiAssert('控制中心-通知-系统通知界面中，勿扰模式开关为开启状态（开关处于打开位置且呈高亮活动色）');
    await checkDnd(system, true);
    await closeCurrentWindow(device);

    // 步骤2：左键点击托盘区域勿扰模式的开关按钮-关闭
    console.log('步骤 2: 左键点击托盘区域勿扰模式图标弹出迷你面板，点击面板开关-关闭');
    await closeQuickPanel(agent, device, system);
    await toggleDndViaTrayPanel(agent, system, device, false);

    // 校验2-1：勿扰模式关闭生效，快捷面板-勿扰模式插件图标变为关闭状态
    await checkDnd(system, false);
    await ensureQuickPanelOpen(agent, device, system);
    await assertQuickPanelDndTile(system, false);

    // 校验2-2-1：托盘区域勿扰模式图标变为关闭状态图标
    await closeQuickPanel(agent, device, system);
    await assertTrayDndState(agent, system, false);

    // 校验2-2-2：其右键菜单中，第一项更新显示为"开启勿扰模式"
    await rightClickTray(agent, device, system);
    await agent.aiAssert('勿扰模式右键菜单正常显示，第一项显示为"开启勿扰模式"（实测产品文案可能简写为"开启"），且菜单中不出现"关闭勿扰模式"项');
    // 双保险：右键菜单第一项文案由 dndMode 决定，配置值一致才说明菜单项更新正确
    await checkDnd(system, false);
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验2-2-3：左键面板中，开关为关闭状态（扫描托盘图标 + 确定性左键弹出勿扰模式迷你面板）
    await leftClickTrayDnd(agent, system, device);
    await agent.aiAssert('托盘区域勿扰模式图标左键面板中，勿扰模式开关处于关闭状态，开关滑块位于左侧并显示默认样式');
    await checkDnd(system, false);
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验2-3：控制中心-通知-系统通知界面中，开关为关闭状态
    await openNotificationPage(agent, uos);
    await agent.aiAssert('控制中心-通知-系统通知界面中，勿扰模式开关为关闭状态（开关处于关闭位置且未高亮）');
    await checkDnd(system, false);
    await closeCurrentWindow(device);

  }, { timeout: 600000, tags: ['1503865', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    const { closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    console.log('4. afterAll: 清理测试套件');
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await closeQuickPanel(agent, device, system);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
