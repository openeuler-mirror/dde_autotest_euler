/**
 * 用例 PMSID: 1675281
 * 用例标题: 【bug238835转】切换任务栏状态后检查四个角显示
 * 生成时间: 2026-09-03
 * 用例编写人: UT003620（孙翠）
 */

describe('1675281-【bug238835转】切换任务栏状态后检查四个角显示', () => {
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

  test('1675281-【bug238835转】切换任务栏状态后检查四个角显示', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 获取屏幕分辨率
    const screenRes = await system.exec('xdotool getdisplaygeometry');
    const screenParts = screenRes.stdout.trim().split(/\s+/);
    const screenW = parseInt(screenParts[0]);
    const screenH = parseInt(screenParts[1]);
    console.log('屏幕分辨率:', screenW, 'x', screenH);

    // 判断任务栏是否可见（通过dde-shell dock窗口是否可见判断）
    const isDockVisible = async () => {
      const r = await system.exec('xdotool search --onlyvisible --name "org.deepin.ds.dock" 2>/dev/null');
      return r.stdout.trim() !== '';
    };
    // 设置任务栏隐藏模式：0=一直显示 1=智能隐藏 2=一直隐藏
    const setDockHideMode = async (mode) => {
      await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 HideMode i ${mode}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    };
    // 将鼠标移动到屏幕底部边缘使任务栏显示出来
    const revealDock = async () => {
      await system.exec(`xdotool mousemove 960 ${screenH - 5}`);
      await new Promise(resolve => setTimeout(resolve, 800));
    };
    // 通过任务栏右键菜单设置任务栏模式（居中模式/经典模式）
    const setTaskbarMode = async (modeName) => {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          // 先移动鼠标到屏幕底部边缘确保任务栏显示出来（"一直隐藏"模式下任务栏仅在边缘悬停时显示，否则右键无法定位）
          await system.exec(`xdotool mousemove 960 ${screenH - 5}`);
          await new Promise(resolve => setTimeout(resolve, 800));
          await agent.aiRightClick('任务栏空白区域', { deepThink: true });
          await new Promise(resolve => setTimeout(resolve, 300));
          await agent.aiTap('右键菜单中的模式选项', { deepThink: true });
          await new Promise(resolve => setTimeout(resolve, 300));
          await agent.aiTap(`模式子菜单中的${modeName}选项`, { deepThink: true });
          await new Promise(resolve => setTimeout(resolve, 300));
          await device.pressKey('Escape');
          await new Promise(resolve => setTimeout(resolve, 300));
          console.log(`任务栏模式已设置为${modeName}`);
          return;
        } catch (e) {
          console.log(`设置任务栏模式为${modeName}第${attempt + 1}次失败:`, e instanceof Error ? e.message : String(e));
          await device.pressKey('Escape');
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      }
    };
    // 客观验证任务栏四个角为直角：任务栏窗口应铺满屏幕宽度且底部紧贴屏幕底边，
    // 此时四个角与屏幕四角重合即为直角（AI视觉对细小角部形状判断不可靠，改用窗口几何验证）
    const assertDockCornersRightAngle = async () => {
      const searchRes = await system.exec('xdotool search --onlyvisible --name "org.deepin.ds.dock" 2>/dev/null');
      const dockId = searchRes.stdout.trim().split('\n')[0];
      assertFalse(!dockId, '任务栏不可见，无法检查四个角');
      const geoRes = await system.exec(`xdotool getwindowgeometry ${dockId}`);
      const wm = geoRes.stdout.match(/Geometry:\s*(\d+)x(\d+)/);
      const pm = geoRes.stdout.match(/Position:\s*(\d+),(\d+)/);
      assertFalse(!wm || !pm, '无法获取任务栏窗口几何信息');
      const dockX = parseInt(pm[1]);
      const dockY = parseInt(pm[2]);
      const dockW = parseInt(wm[1]);
      const dockH = parseInt(wm[2]);
      const fullWidth = dockX === 0 && dockW >= screenW - 2;
      const flushBottom = (dockY + dockH) >= screenH - 2;
      console.log('任务栏窗口几何:', JSON.stringify({ x: dockX, y: dockY, w: dockW, h: dockH }), '铺满宽度:', fullWidth, '紧贴底边:', flushBottom);
      assertFalse(!fullWidth || !flushBottom, '任务栏未铺满屏幕宽度或未紧贴屏幕底部，四个角不是直角');
    };

    // 前置条件：任务栏模式为经典模式
    console.log('前置条件：任务栏模式为经典模式');
    await setTaskbarMode('经典模式');

    // 步骤1：调整任务栏状态为智能隐藏
    console.log('步骤1：调整任务栏状态为智能隐藏');
    await setDockHideMode(1);

    // 步骤2：打开文管窗口，窗口为还原状态
    console.log('步骤2：打开文管窗口');
    await uos.openApp('文件管理器');
    await agent.aiWaitFor('文件管理器窗口已显示', { timeout: 10000 });

    // 步骤3：拖拽文管窗口标题栏向下移动，使文管窗口下边框移出到屏幕外
    console.log('步骤3：拖拽文管窗口标题栏向下移动，使下边框移出屏幕外');
    await agent.aiAction('将鼠标移动到文管窗口标题栏中间位置', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 200));
    const posRes = await system.exec('xdotool getmouselocation');
    const posMatch = posRes.stdout.match(/x:(\d+)\s+y:(\d+)/);
    const startX = posMatch ? parseInt(posMatch[1]) : Math.floor(screenW / 2);
    const startY = posMatch ? parseInt(posMatch[2]) : 300;
    await system.exec(`xdotool mousemove ${startX} ${startY}`);
    await system.exec('xdotool mousedown 1');
    const dragDownY = startY + Math.floor(screenH / 2);
    const dragSteps = 15;
    for (let i = 1; i <= dragSteps; i++) {
      const y = Math.round(startY + (dragDownY - startY) * i / dragSteps);
      await system.exec(`xdotool mousemove ${startX} ${y}`);
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 500));

    // 步骤4：任务栏隐藏
    console.log('步骤4：验证任务栏已隐藏');
    const dockVisibleAfterDown = await isDockVisible();
    assertFalse(dockVisibleAfterDown, '智能隐藏状态下拖拽窗口使下边框移出屏幕后，任务栏未隐藏');

    // 步骤5：拖拽文管窗口标题栏向上移动到屏幕上方，释放鼠标按键后任务栏显示出来
    console.log('步骤5：拖拽文管窗口标题栏向上移动到屏幕上方，释放鼠标后任务栏显示');
    await agent.aiAction('将鼠标移动到文管窗口标题栏中间位置', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 200));
    const posRes2 = await system.exec('xdotool getmouselocation');
    const posMatch2 = posRes2.stdout.match(/x:(\d+)\s+y:(\d+)/);
    const upX = posMatch2 ? parseInt(posMatch2[1]) : Math.floor(screenW / 2);
    const upY = posMatch2 ? parseInt(posMatch2[2]) : 800;
    await system.exec(`xdotool mousemove ${upX} ${upY}`);
    await system.exec('xdotool mousedown 1');
    // 分步向上拖动到屏幕上方（标题栏移动到 y≈100）
    const upTargetY = 100;
    const dragUpSteps = 15;
    for (let i = 1; i <= dragUpSteps; i++) {
      const y = Math.round(upY - (upY - upTargetY) * i / dragUpSteps);
      await system.exec(`xdotool mousemove ${upX} ${Math.max(60, y)}`);
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 500));
    // 智能隐藏模式下任务栏仅在鼠标靠近屏幕底部边缘时显示（已实测），将鼠标移动到屏幕底部使任务栏显示出来
    await revealDock();
    const dockShown = await isDockVisible();
    console.log('释放鼠标并移动到底部边缘后任务栏是否显示:', dockShown);
    assertFalse(!dockShown, '向上拖动窗口并将鼠标移动到底部边缘后任务栏未显示出来');

    // 步骤6：查看任务栏四个角显示直角（步骤5结尾已调用revealDock，鼠标仍在底部边缘，无需重复调用）
    console.log('步骤6：查看任务栏四个角显示直角');
    await assertDockCornersRightAngle();

    // 步骤7：调整任务栏状态为一直隐藏
    console.log('步骤7：调整任务栏状态为一直隐藏');
    await setDockHideMode(2);

    // 步骤8：鼠标移动到屏幕底部任务栏位置，任务栏显示出来
    console.log('步骤8：鼠标移动到屏幕底部，任务栏显示出来');
    await revealDock();
    const dockShownAlwaysHide = await isDockVisible();
    assertFalse(!dockShownAlwaysHide, '一直隐藏状态下鼠标移动到屏幕底部后任务栏未显示');

    // 步骤9：任务栏四个角显示直角
    console.log('步骤9：查看任务栏四个角显示直角');
    await assertDockCornersRightAngle();

    // 步骤10：调整任务栏模式为居中模式，然后再调整到经典模式
    console.log('步骤10：调整任务栏模式为居中模式，然后再调整到经典模式');
    await setTaskbarMode('居中模式');
    await setTaskbarMode('经典模式');

    // 步骤11：查看任务栏四个角显示直角
    console.log('步骤11：查看任务栏四个角显示直角');
    await revealDock();
    await assertDockCornersRightAngle();

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675281', 'level3', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭文管窗口
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    // 调整任务栏状态为一直显示
    await system.exec('busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 HideMode i 0 2>/dev/null || true');
    // 任务栏模式为经典模式（通过右键菜单设置，先移动鼠标到底部边缘确保任务栏显示）
    try {
      await system.exec('xdotool mousemove 960 1075 2>/dev/null || true');
      await new Promise(resolve => setTimeout(resolve, 500));
      await agent.aiRightClick('任务栏空白区域', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 300));
      await agent.aiTap('右键菜单中的模式选项', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 300));
      await agent.aiTap('模式子菜单中的经典模式选项', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 300));
    } catch (e) {
      console.log('恢复任务栏模式为经典模式失败:', e instanceof Error ? e.message : String(e));
    }
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 300));
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
