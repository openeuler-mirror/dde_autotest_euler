/**
 * 用例 PMSID: 1830139
 * 用例标题: 【任务栏】【模式】任务栏右键菜单中，设置经典模式即时生效
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1830139-【任务栏】【模式】任务栏右键菜单中，设置经典模式即时生效', () => {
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

  test('1830139-【任务栏】【模式】任务栏右键菜单中，设置经典模式即时生效', async ({ device, agent, uos, system }) => {
    const { setDockModeViaMenu } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    // 步骤1: 设置"模式"-"经典模式"，设置即时生效
    console.log('步骤1: 设置经典模式');
    await setDockModeViaMenu(agent, device, system, '经典模式');
    await agent.aiAssert('任务栏处于经典模式（图标从左到右排列，任务栏横贯屏幕底部）');
    console.log('步骤1验证完成：经典模式设置成功并即时生效');

    // 步骤2: 切换其它模式后，再选择切回"经典模式"，设置即时生效
    console.log('步骤2: 切换居中模式后再切回经典模式');
    await setDockModeViaMenu(agent, device, system, '居中模式');
    console.log('已切换为居中模式');
    await setDockModeViaMenu(agent, device, system, '经典模式');
    await agent.aiAssert('任务栏处于经典模式（图标从左到右排列，任务栏横贯屏幕底部）');
    console.log('步骤2验证完成：切回经典模式并即时生效');
  }, { timeout: 600000, tags: ['1830139', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { setDockModeViaMenu, ensureDesktopShown } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    // 恢复默认经典模式
    try {
      await setDockModeViaMenu(agent, device, system, '经典模式');
      console.log('已恢复任务栏为经典模式');
    } catch (e) {
      console.log('恢复任务栏模式失败');
    }
    await ensureDesktopShown(system);
  });
});
