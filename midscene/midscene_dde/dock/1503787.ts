/**
 * 用例 PMSID: 1503787
 * 用例标题: 【任务栏】【快捷面板】【勿扰模式】检查快捷面板勿扰模式默认状态展示
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503787-【任务栏】【快捷面板】【勿扰模式】检查快捷面板勿扰模式默认状态展示', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const GET_DND = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode';

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：Excel 前置为空，此处保证勿扰模式为默认关闭状态
    await system.exec(SET_DND(false));
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503787-【任务栏】【快捷面板】【勿扰模式】检查快捷面板勿扰模式默认状态展示', async ({ device, agent, uos, system }) => {
    const { ensureQuickPanelOpen, closeQuickPanel, assertQuickPanelDndTile } =
      await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1：打开快捷面板，检查快捷面板界面-勿扰模式展示
    console.log('步骤 1: 打开快捷面板检查勿扰模式默认展示');
    await ensureQuickPanelOpen(agent, device, system);

    // 确定性校验：默认勿扰模式配置为关闭
    const dndValue = (await system.exec(GET_DND)).stdout.trim();
    if (!dndValue.includes('false')) {
      throw new Error(`勿扰模式默认状态异常，当前配置值: ${dndValue}`);
    }

    // 校验1-1：正常显示勿扰模式图标，默认关闭状态
    await agent.aiAssert('快捷设置面板中正常显示月亮形状的勿扰模式模块图标');
    await assertQuickPanelDndTile(system, false);

    // 校验1-2：固定名称文案：勿扰模式，可点击状态
    await agent.aiAssert('勿扰模式模块下方显示固定名称文案"勿扰模式"');
    // 可点击状态用"点击后状态翻转"做确定性校验，并用像素取样确认图标同步切换为开启态
    const before = (await system.exec(GET_DND)).stdout.trim();
    await agent.aiTap('快捷设置面板中月亮形状的勿扰模式模块', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));
    const after = (await system.exec(GET_DND)).stdout.trim();
    if (before.includes('true') === after.includes('true')) {
      throw new Error(`点击勿扰模式模块后状态未发生变化，说明模块不可点击。before: ${before}, after: ${after}`);
    }
    await ensureQuickPanelOpen(agent, device, system);
    await assertQuickPanelDndTile(system, true);

    await closeQuickPanel(agent, device, system);

  }, { timeout: 600000, tags: ['1503787', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    // 点击可能开启勿扰模式，恢复为默认关闭
    await system.exec(SET_DND(false));
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    const { closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await system.exec(SET_DND(false));
    await closeQuickPanel(agent, device, system);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
