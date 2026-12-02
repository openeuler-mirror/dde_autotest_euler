/**
 * 用例 PMSID: 1503857
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，生效正常
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503857-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，生效正常', () => {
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

  // hover 托盘勿扰模式图标：tooltip 是否出现以 dde-shell/paneltooltip 窗口几何确定性判定（隐藏态为 10x10）
  const hoverTrayDnd = async (agent, system) => {
    const targets = [
      '任务栏右侧月亮形状的勿扰模式图标',
      '任务栏右下角月亮形状的勿扰模式图标',
      '任务栏最右侧月亮形状的图标'
    ];
    let lastErr;
    for (const t of targets) {
      try {
        await agent.aiHover(t, { deepThink: true });
        const tip = await waitTooltipVisible(system, 10000);
        if (!tip.visible) {
          throw new Error(`悬浮"${t}"后未出现 tooltip（paneltooltip 未展开，隐藏态为 10x10）`);
        }
        console.log(`托盘勿扰模式提示文字已显示：${tip.width}x${tip.height}+${tip.x}+${tip.y}`);
        return tip;
      } catch (e) {
        lastErr = e;
        console.log(`hover"${t}"未出现提示文字，重试: ${e.message}`);
        await agent.aiHover('屏幕中心空白区域', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    }
    throw lastErr;
  };

  // 按窗口名从 xwininfo -root -tree 解析窗口几何（不写死坐标）
  const getWindowGeomByName = async (system, name) => {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null');
    for (const line of (r.stdout || '').split('\n')) {
      if (!line.includes(name)) continue;
      const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
      if (!m) continue;
      // 优先取行尾"相对根窗口"的绝对坐标（父窗口挂载时首段恒为 +0+0）
      const abs = line.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
      const absX = abs ? Number(abs[1]) : Number(m[3]);
      const absY = abs ? Number(abs[2]) : Number(m[4]);
      return { width: Number(m[1]), height: Number(m[2]), x: absX, y: absY };
    }
    return null;
  };

  // 获取托盘 tooltip 窗口（dde-shell/paneltooltip）几何与可见状态（隐藏态 10x10，故宽高>20 判可见）
  const getPanelTooltipGeom = async (system) => {
    const g = await getWindowGeomByName(system, 'dde-shell/paneltooltip');
    if (!g) return { visible: false, width: 0, height: 0, x: 0, y: 0 };
    return { visible: g.width > 20 && g.height > 20, width: g.width, height: g.height, x: g.x, y: g.y };
  };

  // 轮询等待 tooltip 显示
  const waitTooltipVisible = async (system, timeoutMs = 600000) => {
    const deadline = Date.now() + timeoutMs;
    let last = { visible: false, width: 0, height: 0, x: 0, y: 0 };
    while (Date.now() < deadline) {
      last = await getPanelTooltipGeom(system);
      if (last.visible) return last;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    return last;
  };

  // 动态获取当前屏幕分辨率（不写死，兼容不同分辨率的机器）
  const getScreenSize = async (system) => {
    const r = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
    const m = (r.stdout || '').trim().match(/(\d+)x(\d+)/);
    if (!m) {
      throw new Error(`获取屏幕分辨率失败: ${r.stdout}`);
    }
    return { width: Number(m[1]), height: Number(m[2]) };
  };

  // 校验托盘勿扰模式图标状态：tooltip 几何（非 10x10，且位于屏幕下方托盘图标上方）+ 文案"勿扰模式开启/关闭"
  // + 月亮图标本体像素态双保险（本版本托盘图标无底色胶囊，开启=黑色实心，关闭=灰色描边）
  const assertTrayDndTooltip = async (agent, system, stateText, expectedOn) => {
    const { assertTrayDndIconState } = await import(`${caseDir}midscene_dde/common/common.ts`);
    const tip = await hoverTrayDnd(agent, system);
    const screen = await getScreenSize(system);
    if (tip.width <= 20 || tip.height <= 20) {
      throw new Error(`托盘勿扰模式提示文字几何异常：${tip.width}x${tip.height}（隐藏态应为 10x10）`);
    }
    if (tip.y < screen.height / 2) {
      throw new Error(`托盘勿扰模式提示文字位置异常，应显示在屏幕下方托盘图标上方，实际 y=${tip.y}，屏幕高度=${screen.height}`);
    }
    await agent.aiAssert(`勿扰模式图标上方显示包含"${stateText}"字样的提示文字`);
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await assertTrayDndIconState(agent, system, expectedOn);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：勿扰模式在任务栏托盘区域驻留
    await system.exec(SET_DND(false));
    await system.exec(SHOW_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503857-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，生效正常', async ({ device, agent, uos, system }) => {
    // 步骤1：勿扰模式为关闭状态，右键点击勿扰模式插件图标-开启
    console.log('步骤 1: 右键菜单开启勿扰模式');
    await checkDnd(system, false);
    await agent.aiAssert('任务栏右侧显示月亮形状的勿扰模式图标');
    await rightClickTray(agent, device, system);
    await agent.aiTap('开启勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 校验1：勿扰模式开启生效，托盘区域-勿扰模式插件图标变为开启状态
    await checkDnd(system, true);
    await assertTrayDndTooltip(agent, system, '勿扰模式开启', true);

    // 步骤2：在生效时间范围内，触发通知
    console.log('步骤 2: 勿扰模式下触发通知');
    await system.exec('notify-send -a "勿扰模式测试应用" "勿扰模式右键开启测试" "勿扰模式下不应展示横幅" -t 3000');
    await new Promise(resolve => setTimeout(resolve, 5000));

    // 校验2：桌面顶部不会展示横幅通知
    await agent.aiAssert('桌面顶部没有展示标题为"勿扰模式右键开启测试"的通知横幅');

    // 步骤3：勿扰模式为开启状态，右键点击勿扰模式插件-关闭
    console.log('步骤 3: 右键菜单关闭勿扰模式');
    await checkDnd(system, true);
    await rightClickTray(agent, device, system);
    await agent.aiTap('关闭勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 校验3：勿扰模式关闭生效，托盘区域-勿扰模式插件图标变为关闭状态
    await checkDnd(system, false);
    await assertTrayDndTooltip(agent, system, '勿扰模式关闭', false);

    // 步骤4：再直接触发通知
    console.log('步骤 4: 关闭勿扰模式后触发通知');
    await system.exec('notify-send -a "勿扰模式测试应用" "勿扰模式右键关闭测试" "关闭勿扰后应展示横幅" -t 3000');

    // 校验4：桌面顶部及时展示横幅通知
    await agent.aiWaitFor('桌面出现标题为"勿扰模式右键关闭测试"的通知横幅', { timeoutMs: 600000 });

  }, { timeout: 600000, tags: ['1503857', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    const { clearNotifications, closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await system.exec(SET_DND(false));
    try {
      await clearNotifications(agent, device, system);
    } catch (e) {
      console.log('清理通知失败:', e.message);
    }
    await system.exec(HIDE_TRAY);
    await closeQuickPanel(agent, device, system);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
