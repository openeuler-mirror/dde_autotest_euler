/**
 * 用例 PMSID: 1830001
 * 用例标题: 【任务栏】【状态】任务栏一直隐藏时，注销登录后保持隐藏状态
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1830001-【任务栏】【状态】任务栏一直隐藏时，注销登录后保持隐藏状态', () => {
  beforeAll(async ({ device, uos, agent, system, env }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { ensureDesktopShown, recoverLoginToDesktopByCookie } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    await recoverLoginToDesktopByCookie(agent, device, system, uos, env);
    await ensureDesktopShown(system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('esc');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1830001-【任务栏】【状态】任务栏一直隐藏时，注销登录后保持隐藏状态', async ({ device, agent, uos, system, env }) => {
    // 前置: dconfig设置任务栏为一直隐藏并等待生效
    console.log('前置: dconfig设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');

    // 步骤1: 注销账户到登录界面，并重新登录，任务栏保持隐藏
    console.log('步骤1: 注销并重新登录');
    await device.pressKey('Control', 'Alt', 'Delete');
    await agent.aiWaitFor('电源管理界面已显示');
    await agent.aiTap('注销', { deepThink: true });
    await waitForShellExit(system);
    if (!(await loginGreeterToDesktop(system, env))) throw new Error('注销后登录失败');
    await agent.aiWaitFor('桌面已显示');
    await new Promise(r => setTimeout(r, 5000));
    await agent.aiAssert('屏幕上没有显示任务栏');
    console.log('步骤1验证完成：注销登录后任务栏保持隐藏');

    // 步骤2: 多次注销账户到登录界面，并重新登录，任务栏保持隐藏
    console.log('步骤2: 再次注销并重新登录');
    await device.pressKey('Control', 'Alt', 'Delete');
    await agent.aiWaitFor('电源管理界面已显示');
    await agent.aiTap('注销', { deepThink: true });
    await waitForShellExit(system);
    if (!(await loginGreeterToDesktop(system, env))) throw new Error('注销后登录失败');
    await agent.aiWaitFor('桌面已显示');
    await new Promise(r => setTimeout(r, 5000));
    await agent.aiAssert('屏幕上没有显示任务栏');
    console.log('步骤2验证完成：再次注销登录后任务栏保持隐藏');
  }, { timeout: 900000, tags: ['1830001', 'level3', 'remote'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 恢复任务栏为一直显示
    await setDockHideModeViaBusctl(system, '一直显示');
    await ensureDesktopShown(system);
    console.log('已恢复任务栏为一直显示');
  });
});
