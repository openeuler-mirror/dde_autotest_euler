/**
 * 用例 PMSID: 1830027
 * 用例标题: 【任务栏】【状态】任务栏一直隐藏时，打开托盘区应用图标的右键菜单后会保持展示
 * 生成时间: 2026-11-16
 * 用例编写人: UT001924(李鹤)
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 通过任务栏窗口 Map State 判定其是否可见（一直隐藏模式下窗口会 unmap） */
async function isDockVisible(system) {
  const tree = (await system.exec('xwininfo -root -tree')).stdout;
  const line = tree.split('\n').find((l) => l.includes('org.deepin.ds.dock'));
  if (!line) return false;
  const id = (line.match(/0x[0-9a-f]+/) || [])[0];
  if (!id) return false;
  const info = (await system.exec(`xwininfo -id ${id}`)).stdout;
  return /Map State:\s*IsViewable/.test(info);
}

describe('1830027-【任务栏】【状态】任务栏一直隐藏时，打开托盘区应用图标的右键菜单后会保持展示', () => {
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

  test('1830027-【任务栏】【状态】任务栏一直隐藏时，打开托盘区应用图标的右键菜单后会保持展示', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { setDockHideModeViaBusctl, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 设置任务栏为一直隐藏（托盘区含网络/蓝牙/音量等应用图标）
    console.log('前置: 设置任务栏为一直隐藏');
    await setDockHideModeViaBusctl(system, '一直隐藏');

    // 步骤1: 鼠标hover到任务栏区域，任务栏自动展现
    console.log('步骤1: hover任务栏区域');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');

    // 步骤2: 右键任务托盘区应用图标，打开右键菜单，任务栏保持展示
    console.log('步骤2: 右键托盘区应用图标');
    await agent.aiRightClick('任务栏托盘区域的网络图标（或其它托盘应用图标）', { deepThink: true });
    await new Promise(r => setTimeout(r, 1500));
    await agent.aiAssert('已打开该托盘应用图标的右键菜单，任务栏保持一直展示，不会消失');
    console.log('步骤2验证完成：托盘图标右键菜单打开，任务栏保持展示');

    // 步骤3: 鼠标焦点移出到桌面，任务栏保持展示（确定性校验窗口 Map State）
    console.log('步骤3: 鼠标焦点移出到桌面');
    await pcService.mouse.move([{ x: 960, y: 400 }]);
    await sleep(2000);
    for (let i = 0; i < 5; i++) {
      if (!(await isDockVisible(system))) {
        throw new Error('任务栏未保持展示：鼠标焦点移出到桌面后任务栏消失');
      }
      await sleep(1000);
    }
    console.log('步骤3验证完成：焦点移出后任务栏保持展示');
  }, { timeout: 600000, tags: ['1830027', 'level3'] });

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
