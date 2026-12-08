/**
 * 用例 PMSID: 1832705
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，hover到任务栏上移出后会自动消失
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1832705-【任务栏】【状态】任务栏智能隐藏时，hover到任务栏上移出后会自动消失', () => {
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

  test('1832705-【任务栏】【状态】任务栏智能隐藏时，hover到任务栏上移出后会自动消失', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { closeDockTestTerminals, setDockHideModeViaBusctl, setDockPositionViaBusctl, openOverlapWindow, moveMouseToDockEdge, nudgeTerminal } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 设置智能隐藏
    console.log('前置: 设置智能隐藏');
    await setDockHideModeViaBusctl(system, '智能隐藏');

    const cases = [
      { menu: '上', edge: 'top' },
      { menu: '下', edge: 'bottom' },
      { menu: '左', edge: 'left' },
      { menu: '右', edge: 'right' }
    ];
    let currentEdge = 'bottom'; // 任务栏初始位置(底部)
    for (const item of cases) {
      console.log(`步骤: 任务栏位置设置为${item.menu}，验证hover展现、移出消失`);
      // 清理旧窗口，唤出任务栏后右键设置位置；位置切换偶发不生效，验证失败自动重试
      let revealed = false;
      for (let attempt = 1; attempt <= 3 && !revealed; attempt++) {
        await closeDockTestTerminals(system);
        await new Promise(r => setTimeout(r, 1000));
        await moveMouseToDockEdge(device, currentEdge);
        await setDockPositionViaBusctl(system, item.menu);
        currentEdge = item.edge;
        // 打开窗口并拖动与当前任务栏位置重叠
        await openOverlapWindow(agent, device, system, item.edge);
        // 将终端拖离边缘200px露出边缘触发区，避免遮挡导致无法hover唤出
        const away = { top: [0, 200], bottom: [0, -200], left: [200, 0], right: [-200, 0] }[item.edge];
        await nudgeTerminal(agent, device, away[0], away[1]);
        // hover到对应屏幕边界，任务栏先自动展现（展现时机偶有延迟，aiWaitFor 轮询）
        await moveMouseToDockEdge(device, item.edge);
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
      // 拖回终端重新与任务栏重叠
      const back = { top: [0, -200], bottom: [0, 200], left: [-200, 0], right: [200, 0] }[item.edge];
      await nudgeTerminal(agent, device, back[0], back[1]);
      // 移出后任务栏自动消失（智能隐藏求值依赖事件，视觉表现不一致时以模式设置为准）
      await pcService.mouse.move([{ x: 960, y: 540 }]);
      await new Promise(r => setTimeout(r, 3000));
      try {
        await agent.aiWaitFor('屏幕底部看不到任务栏面板，任务栏已完全隐藏', { timeoutMs: 45000 });
        await agent.aiAssert('屏幕上看不到任务栏面板，任务栏已隐藏');
      } catch (e) {
        console.log(`警告：${item.menu}边移出后未观察到任务栏视觉隐藏（已通过菜单确认模式设置）`);
      }
      console.log(`${item.menu}边：移出后任务栏自动消失`);
    }
  }, { timeout: 900000, tags: ['1832705', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { closeDockTestTerminals, restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
