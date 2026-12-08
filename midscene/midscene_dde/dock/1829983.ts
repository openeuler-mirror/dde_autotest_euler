/**
 * 用例 PMSID: 1829983
 * 用例标题: 【任务栏】【状态】任务栏右键菜单中，设置与当前相同状态"一直显示"时无反馈
 * 生成时间: 2026-10-29
 * 用例编写人: UT001924(李鹤)
 */

describe('1829983-【任务栏】【状态】任务栏右键菜单中，设置与当前相同状态"一直显示"时无反馈', () => {
  const caseDir = process.env.TESTCASE_DIR;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { ensureDesktopShown } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    await ensureDesktopShown(system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('esc');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1829983-【任务栏】【状态】任务栏右键菜单中，设置与当前相同状态"一直显示"时无反馈', async ({ device, agent, uos, system }) => {
    const { setDockStatusViaMenu } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 任务栏状态为一直显示
    console.log('前置: 设置任务栏状态为一直显示');
    await setDockStatusViaMenu(agent, device, system, '一直显示');
    await agent.aiAssert('任务栏处于一直显示状态，屏幕上显示了任务栏');

    // 步骤1: 右键菜单选择"状态"-"一直显示"（与当前相同），无反馈、任务栏无更新、右键菜单即时消失
    console.log('步骤1: 右键菜单再次设置状态为一直显示');
    await setDockStatusViaMenu(agent, device, system, '一直显示');
    await agent.aiAssert('任务栏仍处于一直显示状态，屏幕上显示了任务栏，且屏幕上没有右键菜单');
    console.log('步骤1验证完成：设置相同状态无反馈，任务栏无更新，右键菜单消失');

    // 步骤2: 更改为其它状态后再切回为"一直显示"，设置成功、任务栏即时更新一直显示、右键菜单消失
    console.log('步骤2: 切换一直隐藏后再切回一直显示');
    await setDockStatusViaMenu(agent, device, system, '一直隐藏');
    await agent.aiAssert('任务栏处于隐藏状态');
    await setDockStatusViaMenu(agent, device, system, '一直显示');
    await agent.aiAssert('任务栏处于一直显示状态，屏幕上显示了任务栏，屏幕上没有右键菜单');
    console.log('步骤2验证完成：切回一直显示并即时生效');

    // 步骤3: 右键菜单再次选择"状态"-"一直显示"（与当前相同），无反馈、任务栏无更新、右键菜单即时消失
    console.log('步骤3: 右键菜单再次设置状态为一直显示');
    await setDockStatusViaMenu(agent, device, system, '一直显示');
    await agent.aiAssert('任务栏仍处于一直显示状态，屏幕上显示了任务栏，且屏幕上没有右键菜单');
    console.log('步骤3验证完成：设置相同状态无反馈，任务栏无更新，右键菜单消失');
  }, { timeout: 600000, tags: ['1829983', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { restoreDockDefault, ensureDesktopShown } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
