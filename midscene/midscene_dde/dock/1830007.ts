/**
 * 用例 PMSID: 1830007
 * 用例标题: 【任务栏】【状态】任务栏一直隐藏时，hover到任务栏上移出后会自动消失
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1830007-【任务栏】【状态】任务栏一直隐藏时，hover到任务栏上移出后会自动消失', () => {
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

  test('1830007-【任务栏】【状态】任务栏一直隐藏时，hover到任务栏上移出后会自动消失', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { setDockHideModeViaBusctl, setDockPositionViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 右键菜单设置任务栏为一直隐藏（一直隐藏无需打开窗口）
    console.log('前置: 设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');

    const cases = [
      { menu: '上', edge: 'top' },
      { menu: '下', edge: 'bottom' },
      { menu: '左', edge: 'left' },
      { menu: '右', edge: 'right' }
    ];
    let currentEdge = 'bottom'; // 任务栏初始位置(底部)
    for (const item of cases) {
      console.log(`步骤: 任务栏位置设置为${item.menu}，验证hover展现、移出消失`);
      // 位置切换偶发不生效，验证失败自动重试
      let revealed = false;
      for (let attempt = 1; attempt <= 3 && !revealed; attempt++) {
        await moveMouseToDockEdge(device, currentEdge);   // 在当前所在边缘唤出任务栏
        await setDockPositionViaBusctl(system, item.menu);  // 右键切换位置
        currentEdge = item.edge;                          // 更新当前位置
        await moveMouseToDockEdge(device, item.edge);     // hover 新位置边界，任务栏自动展现
        try {
          await agent.aiWaitFor(`屏幕${item.menu}侧显示了任务栏`, { timeoutMs: 20000 });
          revealed = true;
        } catch (e) {
          console.log(`第${attempt}次设置任务栏位置${item.menu}未生效，重试`);
        }
      }
      if (!revealed) {
        throw new Error(`任务栏位置设置为${item.menu}失败（多次重试后仍未在${item.menu}侧展现）`);
      }
      await agent.aiAssert(`屏幕${item.menu}侧显示了任务栏`);
      console.log(`${item.menu}边：任务栏自动展现`);
      // 鼠标移出后任务栏自动消失（一直隐藏模式下离开边缘必然隐藏）
      await pcService.mouse.move([{ x: 960, y: 540 }]);
      await new Promise(r => setTimeout(r, 3000));
      await agent.aiAssert('屏幕上没有显示任务栏');
      console.log(`${item.menu}边：移出后任务栏自动消失`);
    }
  }, { timeout: 900000, tags: ['1830007', 'level3'] });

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
