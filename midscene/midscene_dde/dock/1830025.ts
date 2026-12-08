/**
 * 用例 PMSID: 1830025
 * 用例标题: 【任务栏】【状态】任务栏一直隐藏时，打开应用区图标右键菜单后会可见
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1830025-【任务栏】【状态】任务栏一直隐藏时，打开应用区图标右键菜单后会可见', () => {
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

  test('1830025-【任务栏】【状态】任务栏一直隐藏时，打开应用区图标右键菜单后会可见', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { closeDockTestTerminals, openDockTestTerminal, setDockHideModeViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 右键菜单设置任务栏为一直隐藏
    console.log('前置: 设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');

    // 步骤1: 鼠标hover到任务栏区域，任务栏自动展现
    console.log('步骤1: hover任务栏区域');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');

    // 步骤2: 鼠标在任务应用区任意驻留图标上右键点击，任务栏可见
    console.log('步骤2: 右键点击驻留应用图标');
    let menuOpened = false;
    for (let attempt = 0; attempt < 3 && !menuOpened; attempt++) {
      await agent.aiRightClick('屏幕底部任务栏左侧应用区的驻留应用图标（如文件管理器图标）', { deepThink: true });
      await new Promise(r => setTimeout(r, 2000));
      try {
        await agent.aiAssert('驻留应用的右键菜单已打开，任务栏可见');
        menuOpened = true;
      } catch (e) {
        console.log(`第${attempt + 1}次右键未弹出菜单，重试`);
        await device.pressKey('esc');
        await new Promise(r => setTimeout(r, 1000));
      }
    }
    if (!menuOpened) throw new Error('驻留应用右键菜单未打开');
    console.log('步骤2验证完成：驻留应用右键菜单打开，任务栏可见');
    await device.pressKey('esc');
    await new Promise(r => setTimeout(r, 1000));

    // 步骤3: 打开新的应用，任务栏自动消失
    console.log('步骤3: 打开新的应用');
    await openDockTestTerminal(device, system);
    await new Promise(r => setTimeout(r, 3000));
    // 打开应用后，将鼠标移动到桌面（离开任务栏区域），任务栏才会隐藏
    await pcService.mouse.move([{ x: 960, y: 400 }]);
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('终端应用窗口已打开，屏幕上看不到任务栏面板，任务栏已隐藏');
    console.log('步骤3验证完成：打开新应用后任务栏消失');

    // 步骤4: 鼠标在新应用图标上右键点击，任务栏可见
    console.log('步骤4: 右键点击新应用的图标');
    await moveMouseToDockEdge(device, 'bottom');
    let menuOpenedNew = false;
    for (let attempt = 0; attempt < 3 && !menuOpenedNew; attempt++) {
      await agent.aiRightClick('屏幕底部任务栏左侧应用区中新打开的终端应用图标', { deepThink: true });
      await new Promise(r => setTimeout(r, 2000));
      try {
        await agent.aiAssert('终端应用的右键菜单已打开，任务栏可见');
        menuOpenedNew = true;
      } catch (e) {
        console.log(`第${attempt + 1}次右键未弹出菜单，重试`);
        await device.pressKey('esc');
        await new Promise(r => setTimeout(r, 1000));
      }
    }
    if (!menuOpenedNew) throw new Error('终端应用右键菜单未打开');
    console.log('步骤4验证完成：新应用图标右键菜单打开，任务栏可见');

    // 步骤5: 鼠标移出焦点到桌面，任务栏可见
    console.log('步骤5: 焦点移出到桌面');
    await pcService.mouse.move([{ x: 960, y: 400 }]);
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏可见');
    console.log('步骤5验证完成：任务栏可见');
  }, { timeout: 600000, tags: ['1830025', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { closeDockTestTerminals, openDockTestTerminal, restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
