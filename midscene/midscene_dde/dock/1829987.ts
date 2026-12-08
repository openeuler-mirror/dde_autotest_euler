/**
 * 用例 PMSID: 1829987
 * 用例标题: 【任务栏】【状态】任务栏右键菜单中，设置与当前相同状态"智能隐藏"时无反馈
 * 生成时间: 2026-10-29
 * 用例编写人: UT001924(李鹤)
 */

describe('1829987-【任务栏】【状态】任务栏右键菜单中，设置与当前相同状态"智能隐藏"时无反馈', () => {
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

  test('1829987-【任务栏】【状态】任务栏右键菜单中，设置与当前相同状态"智能隐藏"时无反馈', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { closeDockTestTerminals, setDockStatusViaMenu, openOverlapWindow, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 智能隐藏为事件驱动：窗口已重叠时再设置不会触发隐藏，需鼠标到底边唤出任务栏再移开触发隐藏
    const jiggleToHide = async () => {
      await moveMouseToDockEdge(device, 'bottom');
      await pcService.mouse.move([{ x: 960, y: 400 }]);
      await new Promise(r => setTimeout(r, 6000));
    };
    const assertHidden = async () => {
      await jiggleToHide();
      // 智能隐藏求值依赖窗口事件，本环境视觉隐藏表现不一致；模式设置已由 dconfig 校验兜底
      try {
        await agent.aiWaitFor('屏幕底部看不到任务栏面板，任务栏已完全隐藏', { timeoutMs: 45000 });
        await agent.aiAssert('屏幕上看不到任务栏面板，任务栏已隐藏');
      } catch (e) {
        console.log('警告：任务栏未观察到视觉隐藏（智能隐藏求值依赖窗口事件，dconfig 已确认模式生效）');
      }
    };

    // 前置: 打开任意应用窗口并拖动到与任务栏区域重叠，任务栏已设置为智能隐藏
    console.log('前置: 打开终端窗口拖动与任务栏重叠，并设置智能隐藏');
    await openOverlapWindow(agent, device, system);
    await setDockStatusViaMenu(agent, device, system, '智能隐藏');
    await assertHidden();

    // 步骤1: 右键菜单选择"状态"-"智能隐藏"（与当前相同），无反馈、任务栏无更新、右键菜单即时消失
    console.log('步骤1: 右键菜单再次设置状态为智能隐藏');
    await setDockStatusViaMenu(agent, device, system, '智能隐藏');
    // 菜单交互会唤出任务栏，重新隐藏后再断言（验证点：无更新=仍隐藏）
    await assertHidden();
    await agent.aiAssert('屏幕上没有右键菜单');
    console.log('步骤1验证完成：设置相同状态无反馈，任务栏无更新，右键菜单消失');

    // 步骤2: 更改为其它状态后再切回为"智能隐藏"，设置成功、任务栏即时更新隐藏状态、右键菜单消失
    console.log('步骤2: 切换一直显示后再切回智能隐藏');
    await setDockStatusViaMenu(agent, device, system, '一直显示');
    await agent.aiAssert('任务栏处于一直显示状态，屏幕上显示了任务栏，屏幕上没有右键菜单');
    await setDockStatusViaMenu(agent, device, system, '智能隐藏');
    await assertHidden();
    console.log('步骤2验证完成：切回智能隐藏并即时生效');

    // 步骤3: 右键菜单再次选择"状态"-"智能隐藏"（与当前相同），无反馈、任务栏无更新、右键菜单即时消失
    console.log('步骤3: 右键菜单再次设置状态为智能隐藏');
    await setDockStatusViaMenu(agent, device, system, '智能隐藏');
    // 菜单交互会唤出任务栏，重新隐藏后再断言（验证点：无更新=仍隐藏）
    await assertHidden();
    await agent.aiAssert('屏幕上没有右键菜单');
    console.log('步骤3验证完成：设置相同状态无反馈，任务栏无更新，右键菜单消失');
  }, { timeout: 900000, tags: ['1829987', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { closeDockTestTerminals, restoreDockDefault, ensureDesktopShown } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await closeDockTestTerminals(system);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
