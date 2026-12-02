/**
 * 用例 PMSID: 1503851
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-左键插件面板点击开关按钮，生效正常
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503851-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-左键插件面板点击开关按钮，生效正常', () => {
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

  // 左键点击托盘区域勿扰模式图标 → 弹出插件面板 → 点击面板内开关
  // （Excel 步骤明确为"左键点击托盘区域勿扰模式开关按钮"，此前误用了快捷设置面板的模块）
  const tapDndSwitch = async (agent, device, system, expected) => {
    const { leftClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);
    let lastErr;
    for (let i = 0; i < 2; i++) {
      try {
        await leftClickTrayDnd(agent, system, device);
        await agent.aiWaitFor('勿扰模式插件面板已弹出', { timeoutMs: 600000 });
        await agent.aiTap(i === 0 ? '勿扰模式插件面板中的开关按钮' : '插件面板中"勿扰模式"名称右侧的开关', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 3000));
        const value = (await system.exec(GET_DND)).stdout.trim();
        if (value.includes('true') === expected) {
          return;
        }
        lastErr = new Error(`点击插件面板开关后状态未变为${expected}，实际配置值: ${value}`);
      } catch (e) {
        lastErr = e;
      }
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    throw lastErr;
  };

  // 校验托盘勿扰模式图标状态：月亮图标本体像素态（本版本托盘图标无底色胶囊，开启=黑色实心，关闭=灰色描边）
  // 说明：Excel 本项只要求"托盘区域勿扰模式图标变为开启/关闭状态"，未要求提示文字；
  //       部分状态下 paneltooltip 窗口不会展开，故以图标像素态确定性判定
  const assertTrayDndIcon = async (agent, system, expectedOn) => {
    const { assertTrayDndIconState } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await assertTrayDndIconState(agent, system, expectedOn);
  };

  // 关闭托盘图标左键弹出的插件面板：Escape 对非聚焦弹窗可能无效，改用点击桌面空白处使其收起
  const dismissTrayPopup = async (system) => {
    await system.exec('DISPLAY=:0 xdotool mousemove 960 300 click 1');
    await new Promise(resolve => setTimeout(resolve, 1200));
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

  test('1503851-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-左键插件面板点击开关按钮，生效正常', async ({ device, agent, uos, system }) => {
    const { leftClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1：勿扰模式为关闭状态，左键点击托盘区域勿扰模式开关按钮
    console.log('步骤 1: 勿扰模式为关闭状态，左键点击托盘区域勿扰模式开关-开启');
    await checkDnd(system, false);
    await tapDndSwitch(agent, device, system, true);

    // 校验1：勿扰模式开启生效，插件面板开关与托盘区域-勿扰模式图标都变为开启状态
    await checkDnd(system, true);
    // 重新左键弹出插件面板，确认面板内开关为开启态（开关点击后面板可能自动收起）
    await leftClickTrayDnd(agent, system, device);
    await agent.aiAssert('勿扰模式插件面板中的开关处于开启状态（滑块位于右侧、呈高亮活动色）');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await assertTrayDndIcon(agent, system, true);
    // 收起插件面板，避免遮挡右下角通知横幅区域影响后续通知校验
    await dismissTrayPopup(system);

    // 步骤2：在生效时间范围内，触发通知
    console.log('步骤 2: 勿扰模式下触发通知');
    await system.exec('notify-send -a "勿扰模式测试应用" "勿扰模式左键开启测试" "勿扰模式下不应展示横幅" -t 3000');
    await new Promise(resolve => setTimeout(resolve, 5000));

    // 校验2：桌面顶部不会展示横幅通知
    await agent.aiAssert('桌面顶部没有展示标题为"勿扰模式左键开启测试"的通知横幅');

    // 步骤3：勿扰模式为开启状态，左键点击托盘区域勿扰模式开关按钮
    console.log('步骤 3: 勿扰模式为开启状态，左键点击托盘区域勿扰模式开关-关闭');
    await checkDnd(system, true);
    await tapDndSwitch(agent, device, system, false);

    // 校验3：勿扰模式关闭生效，插件面板开关与托盘区域-勿扰模式图标都变为关闭状态
    await checkDnd(system, false);
    await leftClickTrayDnd(agent, system, device);
    await agent.aiAssert('勿扰模式插件面板中的开关处于关闭状态（滑块位于左侧、未高亮）');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await assertTrayDndIcon(agent, system, false);
    // 收起插件面板，确保通知横幅可在桌面右下角正常展示
    await dismissTrayPopup(system);

    // 步骤4：再直接触发通知
    console.log('步骤 4: 关闭勿扰模式后触发通知');
    await system.exec('notify-send -a "勿扰模式测试应用" "勿扰模式左键关闭测试" "关闭勿扰后应展示横幅"');

    // 校验4：桌面顶部及时展示横幅通知
    await agent.aiWaitFor('桌面出现标题为"勿扰模式左键关闭测试"的通知横幅', { timeoutMs: 600000 });

  }, { timeout: 600000, tags: ['1503851', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    const { clearNotifications, closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    console.log('4. afterAll: 清理测试套件');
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
