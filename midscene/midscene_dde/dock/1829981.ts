/**
 * 用例 PMSID: 1829981
 * 用例标题: 【任务栏】【状态】任务栏右键菜单中，设置状态"一直显示"即时生效
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1829981-【任务栏】【状态】任务栏右键菜单中，设置状态"一直显示"即时生效', () => {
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

  test('1829981-【任务栏】【状态】任务栏右键菜单中，设置状态"一直显示"即时生效', async ({ device, agent, uos, system }) => {
    const { setDockStatusViaMenu } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1: 右键菜单选择"状态"-"一直隐藏"，任务栏即时隐藏
    console.log('步骤1: 右键菜单设置状态为一直隐藏');
    await setDockStatusViaMenu(agent, device, system, '一直隐藏');
    await agent.aiAssert('任务栏处于隐藏状态');
    console.log('步骤1验证完成：一直隐藏即时生效');

    // 步骤2: 右键菜单选择"状态"-"一直显示"，任务栏即时展示
    console.log('步骤2: 右键菜单设置状态为一直显示');
    await setDockStatusViaMenu(agent, device, system, '一直显示');
    await agent.aiAssert('任务栏处于一直显示状态，屏幕上没有右键菜单');
    console.log('步骤2验证完成：一直显示即时生效');

    // 步骤3: 切换"智能隐藏"后，再切回"一直显示"，任务栏即时生效
    console.log('步骤3: 切换智能隐藏后再切回一直显示');
    await setDockStatusViaMenu(agent, device, system, '智能隐藏');
    await setDockStatusViaMenu(agent, device, system, '一直显示');
    await agent.aiAssert('任务栏处于一直显示状态，屏幕上没有右键菜单');
    console.log('步骤3验证完成：切回一直显示并即时生效');
  }, { timeout: 600000, tags: ['1829981', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
