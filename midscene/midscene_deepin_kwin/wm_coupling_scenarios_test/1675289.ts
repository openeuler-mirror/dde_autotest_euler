/**
 * 用例 PMSID: 1675289
 * 用例标题: 【bug240125&314567转】任务栏和大启动器显示
 * 生成时间: 2026-09-02
 * 用例编写人: UT003620（孙翠）
 */

describe('1675289-【bug240125&314567转】任务栏和大启动器显示', () => {
  let suiteStartTime = '';
  beforeAll(async ({ device, uos, agent }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1675289-【bug240125&314567转】任务栏和大启动器显示', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 前置条件：设置任务栏显示模式，并切换启动器为全屏模式
    console.log('前置条件：设置任务栏显示模式，并切换启动器为全屏模式');
    // 右键点击任务栏空白区域，弹出菜单
    await agent.aiRightClick('任务栏空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    // 点击模式
    await agent.aiTap('右键菜单中的模式选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    // 判断当前任务栏是否居中模式，若是则无需操作，若不是则点击居中模式选项
    const isCenteredMode = await agent.aiQuery('任务栏是否处于居中模式，即任务栏上的应用图标在任务栏中间区域显示', { timeout: 8000 });
    if (isCenteredMode === true) {
      console.log('当前任务栏已是居中模式，无需切换');
    } else {
      console.log('当前任务栏不是居中模式，点击模式子菜单中的居中模式选项');
      await agent.aiTap('模式子菜单中的居中模式选项', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    // 关闭可能仍打开的右键菜单/模式子菜单
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
    // 点击启动器
    await device.pressKey('Super');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiWaitFor('启动器窗口已显示', { timeout: 10000 });
    // 判断启动器是否已为全屏模式，若是则无需操作，若不是则点击右下角的全屏模式按钮
    const isLauncherFullscreen = await agent.aiQuery('启动器当前是否为全屏模式，即启动器窗口铺满整个屏幕', { timeout: 8000 });
    if (isLauncherFullscreen === true) {
      console.log('启动器已是全屏模式，无需切换');
    } else {
      console.log('启动器不是全屏模式，点击右下角切换全屏模式的按钮');
      await agent.aiTap('启动器窗口右下角的切换全屏模式的按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    // 关闭启动器
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));

    // 依次调整任务栏位置为 左/上/右/下，打开启动器，验证除任务栏外启动器窗口铺满屏幕
    // dde-shell 任务栏位置枚举：0=上 1=右 2=下 3=左
    const taskbarPositions = [
      { label: '左侧', value: 3 },
      { label: '上侧', value: 0 },
      { label: '右侧', value: 1 },
      { label: '下侧', value: 2 },
    ];
    for (const pos of taskbarPositions) {
      console.log(`调整任务栏位置为${pos.label}，打开启动器，验证启动器窗口铺满屏幕`);
      // 通过 DBus 调整任务栏位置（dde-shell 任务栏实时生效，枚举 0=上 1=右 2=下 3=左）
      await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 Position i ${pos.value}`);
      await new Promise(resolve => setTimeout(resolve, 2000));
      // 打开启动器
      await device.pressKey('Super');
      await new Promise(resolve => setTimeout(resolve, 1000));
      await agent.aiWaitFor('启动器窗口已显示', { timeout: 10000 });
      // 验证启动器窗口除任务栏外铺满屏幕
      await agent.aiAssert(`任务栏位于屏幕${pos.label}，启动器窗口铺满屏幕，仅任务栏所在区域除外`, { timeout: 10000 });
      // 关闭启动器
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // 恢复任务栏位置为下侧（默认）
    await system.exec('busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 Position i 2');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675289', 'level3', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
     // 还原启动器全屏模式为小窗口模式
    console.log('还原启动器为小窗口模式');
    await device.pressKey('Super');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiWaitFor('启动器窗口已显示', { timeout: 5000 });
    const isFullscreenNow = await agent.aiQuery('启动器当前是否为全屏模式，即启动器窗口铺满整个屏幕', { timeout: 8000 });
    if (isFullscreenNow === true) {
      console.log('启动器当前为全屏模式，点击右下角按钮切换回小窗口模式');
      await agent.aiTap('启动器窗口右上角的切换窗口模式的按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1000));
    } else {
      console.log('启动器已是小窗口模式，无需切换');
    }
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));

    // 调整任务栏模式为经典模式
    console.log('还原任务栏模式为经典模式');
    await agent.aiRightClick('任务栏空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiTap('右键菜单中的模式选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    const isClassicMode = await agent.aiQuery('任务栏是否处于经典模式', { timeout: 5000 });
    if (isClassicMode === true) {
      console.log('任务栏已是经典模式，无需切换');
    } else {
      console.log('任务栏不是经典模式，点击模式子菜单中的经典模式选项');
      await agent.aiTap('模式子菜单中的经典模式选项', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
    // 后置条件：无（恢复任务栏位置为下侧）
    await system.exec('busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 Position i 2 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
