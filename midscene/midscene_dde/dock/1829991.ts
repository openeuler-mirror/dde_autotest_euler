/**
 * 用例 PMSID: 1829991
 * 用例标题: 【任务栏】【状态】任务栏一直显示时，设置不同位置保持状态展示
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1829991-【任务栏】【状态】任务栏一直显示时，设置不同位置保持状态展示', () => {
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

  test('1829991-【任务栏】【状态】任务栏一直显示时，设置不同位置保持状态展示', async ({ device, agent, uos, system }) => {
    const { setDockPositionViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 确保任务栏为一直显示（dconfig恢复默认）
    console.log('前置: 确保任务栏为一直显示');
    await setDockHideModeViaBusctl(system, '一直显示');

    const cases = [
      { menu: '上', edge: 'top' },
      { menu: '左', edge: 'left' },
      { menu: '右', edge: 'right' },
      { menu: '下', edge: 'bottom' }
    ];
    for (const item of cases) {
      console.log(`步骤: 设置任务栏位置为${item.menu}`);
      // 右键设置位置（一直显示时任务栏始终可见）
      await setDockPositionViaBusctl(system, item.menu);
      // 任务栏可见
      await agent.aiAssert(`任务栏位置设置为${item.menu}边，任务栏可见`);
      console.log(`${item.menu}边设置成功，任务栏可见`);
    }
  }, { timeout: 600000, tags: ['1829991', 'level3'] });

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
