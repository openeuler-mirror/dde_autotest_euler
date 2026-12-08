/**
 * 用例 PMSID: 1829999
 * 用例标题: 【任务栏】【状态】任务栏一直隐藏时，设置不同位置保持隐藏状态
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1829999-【任务栏】【状态】任务栏一直隐藏时，设置不同位置保持隐藏状态', () => {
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

  test('1829999-【任务栏】【状态】任务栏一直隐藏时，设置不同位置保持隐藏状态', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { setDockHideModeViaBusctl, setDockPositionViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 右键菜单设置任务栏为一直隐藏
    console.log('前置: 设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');
    // 焦点移出，任务栏隐藏
    await pcService.mouse.move([{ x: 960, y: 540 }]);
    await new Promise(r => setTimeout(r, 2000));

    const cases = [
      { menu: '上', edge: 'top' },
      { menu: '左', edge: 'left' },
      { menu: '右', edge: 'right' },
      { menu: '下', edge: 'bottom' }
    ];
    let currentEdge = 'bottom'; // 任务栏初始位置(底部)
    for (const item of cases) {
      console.log(`步骤: 右键菜单设置任务栏位置为${item.menu}`);
      // 在当前所在边缘唤出任务栏后右键设置位置
      await moveMouseToDockEdge(device, currentEdge);
      await setDockPositionViaBusctl(system, item.menu);
      currentEdge = item.edge;
      // 焦点移出，任务栏保持隐藏
      await pcService.mouse.move([{ x: 960, y: 540 }]);
      await new Promise(r => setTimeout(r, 3000));
      await agent.aiAssert(`任务栏位置设置为${item.menu}边成功，屏幕上没有显示任务栏`);
      console.log(`${item.menu}边设置成功，任务栏保持隐藏`);
    }
  }, { timeout: 600000, tags: ['1829999', 'level3'] });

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
