/**
 * 用例 PMSID: 1832701
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，设置不同位置且无重叠窗口时自动展示
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1832701-【任务栏】【状态】任务栏智能隐藏时，设置不同位置且无重叠窗口时自动展示', () => {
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

  test('1832701-【任务栏】【状态】任务栏智能隐藏时，设置不同位置且无重叠窗口时自动展示', async ({ device, agent, uos, system }) => {
    const { setDockHideModeViaBusctl, setDockPositionViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 确保屏幕四边界都无应用窗口重叠，设置任务栏为智能隐藏、默认位置下
    console.log('前置: 关闭所有窗口，设置智能隐藏');
    await ensureDesktopShown(system);
    await setDockHideModeViaBusctl(system, '智能隐藏');

    const cases = [
      { menu: '上', edge: 'top' },
      { menu: '左', edge: 'left' },
      { menu: '右', edge: 'right' },
      { menu: '下', edge: 'bottom' }
    ];
    for (const item of cases) {
      console.log(`步骤: 右键菜单设置任务栏位置为${item.menu}`);
      // 唤出任务栏后右键设置位置
      await moveMouseToDockEdge(device, item.edge);
      await setDockPositionViaBusctl(system, item.menu);
      // 无重叠窗口时任务栏自动展示，显示正常
      await agent.aiAssert(`任务栏位置设置为${item.menu}边成功，屏幕上显示了任务栏`);
      console.log(`${item.menu}边设置成功，任务栏自动展示`);
    }
  }, { timeout: 600000, tags: ['1832701', 'level3'] });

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
