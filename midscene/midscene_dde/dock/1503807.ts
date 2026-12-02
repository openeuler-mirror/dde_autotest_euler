/**
 * 用例 PMSID: 1503807
 * 用例标题: 【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，生效正常
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503807-【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，生效正常', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const QUICK_DND = '快捷设置面板内月亮形状的勿扰模式模块';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const GET_DND = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode';

  const checkDnd = async (system, expected) => {
    const { assertDndMode } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await assertDndMode(system, expected);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { ensureQuickPanelOpen } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：打开任务栏上的快捷面板界面（勿扰模式保持关闭状态）
    await system.exec(SET_DND(false));
    await new Promise(resolve => setTimeout(resolve, 2000));
    await ensureQuickPanelOpen(agent, device, system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503807-【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单点击开启/关闭，生效正常', async ({ device, agent, uos, system }) => {
    const { ensureQuickPanelOpen, closeQuickPanel, assertQuickPanelDndTile } =
      await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1：勿扰模式为关闭状态，右键点击勿扰模式插件-开启
    console.log('步骤 1: 快捷面板右键菜单开启勿扰模式');
    await ensureQuickPanelOpen(agent, device, system);
    await checkDnd(system, false);
    await agent.aiRightClick(QUICK_DND, { deepThink: true });
    await agent.aiWaitFor('勿扰模式模块的右键菜单已显示', { timeoutMs: 600000 });
    await agent.aiTap('开启勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 校验1：勿扰模式开启生效，快捷面板-勿扰模式插件图标变为开启状态，高亮活动色
    await checkDnd(system, true);
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiAssert('快捷设置面板中勿扰模式模块（月亮图标）变为开启状态，图标底色为高亮活动色');
    await assertQuickPanelDndTile(system, true);

    // 步骤2：在生效时间范围内，触发通知
    console.log('步骤 2: 勿扰模式下触发通知');
    await closeQuickPanel(agent, device, system);
    await system.exec('notify-send -a "勿扰模式测试应用" "快捷面板右键开启测试" "勿扰模式下不应展示横幅" -t 3000');
    await new Promise(resolve => setTimeout(resolve, 5000));

    // 校验2：桌面顶部不会展示横幅通知
    await agent.aiAssert('桌面顶部没有展示标题为"快捷面板右键开启测试"的通知横幅');

    // 步骤3：勿扰模式为开启状态，右键点击勿扰模式插件-关闭
    console.log('步骤 3: 快捷面板右键菜单关闭勿扰模式');
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiRightClick(QUICK_DND, { deepThink: true });
    await agent.aiWaitFor('勿扰模式模块的右键菜单已显示', { timeoutMs: 600000 });
    await agent.aiTap('关闭勿扰模式', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 校验3：勿扰模式关闭生效，快捷面板-勿扰模式插件图标变为关闭状态，恢复默认状态
    await checkDnd(system, false);
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiAssert('快捷设置面板中勿扰模式模块（月亮图标）恢复为关闭状态，图标底色恢复默认样式');
    await assertQuickPanelDndTile(system, false);

    // 步骤4：再直接触发通知
    console.log('步骤 4: 关闭勿扰模式后触发通知');
    await closeQuickPanel(agent, device, system);
    await system.exec('notify-send -a "勿扰模式测试应用" "快捷面板右键关闭测试" "关闭勿扰后应展示横幅" -t 3000');

    // 校验4：桌面顶部及时展示横幅通知
    await agent.aiWaitFor('桌面出现标题为"快捷面板右键关闭测试"的通知横幅', { timeoutMs: 600000 });

  }, { timeout: 600000, tags: ['1503807', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    const { clearNotifications, closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await system.exec(SET_DND(false));
    await closeQuickPanel(agent, device, system);
    try {
      await clearNotifications(agent, device, system);
    } catch (e) {
      console.log('清理通知失败:', e.message);
    }
    await uos.showDesktop();
  });
});
