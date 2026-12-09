/**
 * 用例 PMSID: 1833675
 * 用例标题: 【任务栏】【状态】【一直隐藏】任务栏一直隐藏后，再拖动折叠区图标移动过程会一直保持展示
 * 生成时间: 2026-11-16
 * 用例编写人: UT001924(李鹤)
 */

describe('1833675-【任务栏】【状态】【一直隐藏】任务栏一直隐藏后，再拖动折叠区图标移动过程会一直保持展示', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // 按下左键后按住图标分段拖动到目标偏移，过程中不松开
  const dragHold = async (agent, device, hoverPrompt, dx, dy) => {
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 1072 }]);
    await sleep(1500);
    await agent.aiHover(hoverPrompt, { deepThink: true });
    await sleep(800);
    const p = await pc.mouse.getPosition();
    await pc.mouse.pressButton(0);
    await sleep(400);
    const steps = 12;
    for (let i = 1; i <= steps; i++) {
      await pc.mouse.move([{ x: Math.round(p.x + dx * i / steps), y: Math.round(p.y + dy * i / steps) }]);
      await sleep(50);
    }
    await sleep(300);
    return p;
  };

  const releaseDrag = async (device) => {
    const pc = device.getPCService();
    await pc.mouse.releaseButton(0);
    await sleep(800);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { ensureDesktopShown } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    await system.exec('killall dde-control-center dde-file-manager dde-calendar deepin-terminal 2>/dev/null || true');
    await uos.showDesktop();
    // 前置：展开托盘折叠区（用例要求"折叠区域默认有图标，默认展开"）
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k isCollapsed -v false');
    await new Promise(r => setTimeout(r, 1000));
    await system.exec('systemctl --user restart dde-shell@DDE');
    await new Promise(r => setTimeout(r, 12000));
    await ensureDesktopShown(system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('esc');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1833675-【任务栏】【状态】【一直隐藏】任务栏一直隐藏后，再拖动折叠区图标移动过程会一直保持展示', async ({ device, agent, uos, system }) => {
    const { setDockHideModeViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 设置任务栏为一直隐藏
    console.log('前置: 设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');

    // 步骤1: 鼠标移入到任务栏上，任务栏正常展现
    console.log('步骤1: 鼠标移入任务栏');
    await moveMouseToDockEdge(device, 'bottom');
    await new Promise(r => setTimeout(r, 3000));
    const dockVisible = await agent.aiBoolean('屏幕底部是否显示了任务栏（任务栏可见）');
    if (!dockVisible) throw new Error('任务栏未唤出');

    // 步骤2: 拖动折叠区域图标在折叠区内移动，不松开
    console.log('步骤2: 折叠区图标在折叠区内拖动');
    await dragHold(agent, device, '任务栏托盘区域折叠收纳区内的某个图标', 60, 0);
    await agent.aiAssert('任务栏仍然可见（未消失）');
    await releaseDrag(device);
    console.log('步骤2验证完成：任务栏保持展示');

    // 步骤3: 继续拖动图标在桌面区域移动，不松开
    console.log('步骤3: 拖动图标到桌面区域');
    await dragHold(agent, device, '任务栏托盘区域折叠收纳区内的某个图标', 0, -400);
    await agent.aiAssert('任务栏仍然可见（未消失）');
    await releaseDrag(device);
    console.log('步骤3验证完成：任务栏保持展示');

    // 步骤4: 继续拖动图标在常显区域移动，不松开
    console.log('步骤4: 拖动图标到常显区域');
    await dragHold(agent, device, '任务栏托盘区域折叠收纳区内的某个图标', 120, 0);
    await agent.aiAssert('任务栏仍然可见（未消失）');
    await releaseDrag(device);
    console.log('步骤4验证完成：任务栏保持展示');

    // 步骤5: 继续拖动图标在应用区域移动，不松开
    console.log('步骤5: 拖动图标到应用区域');
    await dragHold(agent, device, '任务栏托盘区域折叠收纳区内的某个图标', -400, 0);
    await agent.aiAssert('任务栏仍然可见（未消失）');
    await releaseDrag(device);
    console.log('步骤5验证完成：任务栏保持展示');

    // 步骤6: 拖动应用图标到托盘窗口面板内移动，不松开
    console.log('步骤6: 拖动图标到托盘窗口面板内');
    await agent.aiTap('任务栏托盘区域最左侧的^向上箭头折叠图标', { deepThink: true });
    await sleep(1500);
    await dragHold(agent, device, '任务栏上方托盘窗口面板内的某个图标', 40, 0);
    await agent.aiAssert('任务栏和托盘窗口面板仍然可见（未消失）');
    await releaseDrag(device);
    console.log('步骤6验证完成：任务栏和托盘窗口面板保持展示');
  }, { timeout: 600000, tags: ['1833675', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    // 恢复托盘折叠区为折叠状态
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k isCollapsed -v true');
    await new Promise(r => setTimeout(r, 1000));
    await system.exec('systemctl --user restart dde-shell@DDE');
    await new Promise(r => setTimeout(r, 12000));
    await ensureDesktopShown(system);
  });
});
