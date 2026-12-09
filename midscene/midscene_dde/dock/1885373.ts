/**
 * 用例 PMSID: 1885373
 * 用例标题: 【任务栏】【多屏展示】仅多屏扩展模式下存在多屏显示设置
 * 生成时间: 2026-10-23
 * 用例编写人: UT002485（卢燕）
*/

const caseDir = process.env.TESTCASE_DIR;
// multi-display-common 公共方法（beforeAll 中动态加载后解构赋值）
let PRIMARY_MONITOR, SECONDARY_MONITOR, SCREEN_W, SCREEN_H,
    sleep, run, getConnectedOutputs, requireDualScreen, isCloneMode,
    setExtendedMode, setCloneMode,
    getDockGeo, getDockConfig, setDockConfig, closeControlCenter, closeUosAssistant,
    activateAndMoveWindow, getWindowGeo, ensureControlCenterOpen;

let originClone = true;
let originShowInPrimary = true;
let originPosition = 'bottom';
let primaryFull = 'eDP-1'; // 运行时解析的主屏完整输出名（beforeAll 赋值）
let secondaryFull = 'HDMI-1'; // 运行时解析的副屏完整输出名（beforeAll 赋值）

// 双屏环境校验双保险（批量改造 2026-11-13，参照 1956009 模式）：
// 测试框架对 beforeAll 抛错只记录失败钩子后仍会执行 test 主体，单屏环境下会假通过；
// 因此 beforeAll 捕获错误记入 envError（并跳过多屏环境设置），test 首步抛出置失败，
// 各钩子按 setupDone 跳过执行
let envError = '';  // beforeAll 捕获的环境初始化错误信息
let setupDone = false; // beforeAll 多屏环境设置是否成功
describe('1885373-【任务栏】【多屏展示】仅多屏扩展模式下存在多屏显示设置', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    try {
    console.log('1. beforeAll: 初始化测试套件');
    const mod = await import(`${caseDir}midscene_dde/common/multi-display-common.js`);
    ({ PRIMARY_MONITOR, SECONDARY_MONITOR, SCREEN_W, SCREEN_H,
      sleep, run, getConnectedOutputs, requireDualScreen, isCloneMode,
      setExtendedMode, setCloneMode,
      getDockGeo, getDockConfig, setDockConfig, closeControlCenter, closeUosAssistant,
      activateAndMoveWindow, getWindowGeo, ensureControlCenterOpen,
    } = mod.default ?? mod);
    await uos.showDesktop();
    const pair = await requireDualScreen(system);
    primaryFull = pair.primaryFull;
    secondaryFull = pair.secondaryFull;
    // 记录原始环境，供 afterAll 还原
    originClone = await isCloneMode(system);
    originShowInPrimary = (await getDockConfig(system, 'Show_In_Primary')) === 'true';
    originPosition = await getDockConfig(system, 'Position');
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Show_In_Primary', 'true');
      setupDone = true;
    } catch (e) {
      envError = (e && e.message) ? e.message : String(e);
      console.log(`[beforeAll] 环境初始化失败（test 首步将置失败）: ${envError}`);
    }
  });

  beforeEach(async ({ device }) => {
    if (!setupDone) { console.log('[beforeEach] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await sleep(800);
  });

  // 辅助函数：按正确操作路径检查"多屏显示"设置项
  // 操作路径：控制中心 → 个性化 → 桌面和任务栏 → 检查"多屏显示"设置项
  const checkMultiScreenSetting = async (uos, system, dogtail, agent, device, scenario) => {
    // 通过 D-Bus ShowModule 直接拉起控制中心并进入任务栏设置页
    // （扩展模式下 openApp 启动器搜索不可靠：回车打开失败且 AI 兜底会误点桌面图标）
    const showRes = await system.exec('busctl --user call org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1 ShowModule s "personalization/dock"');
    if (showRes.stderr && String(showRes.stderr).trim()) {
      console.log(`    → ShowModule busctl 返回错误(由 ensureControlCenterOpen 兜底重试): ${String(showRes.stderr).trim()}`);
    }
    await sleep(3000);
    // 确保控制中心窗口真正打开且可见（公共方法：IsViewable 校验 + 激活/killall 重拉兜底
    await ensureControlCenterOpen(system);
    let wins = await device.windows();
    let ccWin = wins.find(w => w.appName === 'dde-control-center');
    if (!ccWin) {
      await sleep(2500);
      wins = await device.windows();
      ccWin = wins.find(w => w.appName === 'dde-control-center');
    }
    if (!ccWin) {
      throw new Error(`${scenario}：ShowModule 未拉起控制中心窗口`);
    }
    // 确保窗口最大化
    const idHex0 = '0x' + ('00000000' + ccWin.id.toString(16)).slice(-8);
    await system.exec(`wmctrl -i -r ${idHex0} -b add,maximized_vert,maximized_horz`);
    await sleep(1000);

    // 扩展模式下窗口可能开在副屏（midscene 截图仅主屏，会导致 aiTap 误点桌面），先激活窗口并移至主屏
    {
      const geo = await getWindowGeo(system, ccWin.id);
      const idHex = '0x' + ('00000000' + ccWin.id.toString(16)).slice(-8);
      if (geo && geo.x >= SCREEN_W) {
        console.log(`    → ${scenario}: 控制中心窗口在副屏(x=${geo.x})，移至主屏(100,100)`);
        await system.exec(`wmctrl -i -r ${idHex} -b remove,maximized_vert,maximized_horz`);
        await sleep(500);
        await activateAndMoveWindow(system, device, ccWin.id, 100, 100);
        await sleep(1000);
      } else {
        await system.exec(`xdotool windowactivate ${ccWin.id}`);
        await sleep(800);
      }
    }

    // 验证"多屏显示"设置项存在（位置无关的两级策略）：
    let items = await dogtail.findAppChildren('dde-control-center', '多屏显示', { exact: true, onlyVisible: false, timeoutMs: 5000 });
    let locatedIn = '任务栏设置主页面';
    if (!items || items.length === 0) {
      console.log(`    → ${scenario}: 任务栏设置主页面未找到"多屏显示"，尝试进入"插件区域"子页（兼容旧版布局）`);
      // 确认任务栏设置页有"插件区域"入口（避免盲点）
      const pluginArea = await dogtail.findAppChildren('dde-control-center', '插件区域', { exact: true, onlyVisible: false, timeoutMs: 5000 });
      if (!pluginArea || pluginArea.length === 0) {
        throw new Error(`${scenario}：任务栏设置主页面无"多屏显示"项，且未找到"插件区域"入口，无法继续查找`);
      }
      // 单击"插件区域"进入插件区域页面：优先固定坐标点击（最大化窗口下该行位于(562,467)附近，保证确定性），
      // 未生效再用 AI 点击兜底；每次点击后用 dogtail 复查
      await system.exec('xdotool mousemove 562 467 click 1');
      await sleep(2000);
      items = await dogtail.findAppChildren('dde-control-center', '多屏显示', { exact: true, onlyVisible: false, timeoutMs: 5000 });
      locatedIn = '插件区域页面';
      if (!items || items.length === 0) {
        console.log(`    → ${scenario}: 坐标点击未进入插件区域页面，尝试 AI 点击兜底`);
        await agent.aiTap('控制中心窗口内的"插件区域"选项（副标题为"选择显示在任务栏插件区域的图标"），只点击控制中心窗口内的元素');
        await sleep(2000);
        items = await dogtail.findAppChildren('dde-control-center', '多屏显示', { exact: true, onlyVisible: false, timeoutMs: 5000 });
      }
    }
    const hasMultiScreen = items && items.length > 0;
    console.log(`    → ${scenario}: ${locatedIn} dogtail 查找"多屏显示"，找到 ${items ? items.length : 0} 个节点`);
    if (!hasMultiScreen) {
      throw new Error(`${scenario}：任务栏设置（主页面及插件区域子页）应存在"多屏显示"设置项，但 dogtail 未找到`);
    }
    // AI 断言：位置随版本布局而异（主页面/插件区域），不写死位置，只断言设置项本身显示正常
    await agent.aiAssert('控制中心任务栏设置页面显示"多屏显示"设置项，界面无空白或渲染异常');

    try { await uos.closeCurrentWindow(); } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1000));
  };

  test('1885373-【任务栏】【多屏展示】仅多屏扩展模式下存在多屏显示设置', async ({ device, agent, uos, system, dogtail }) => {
    if (envError) throw new Error(`环境校验失败：${envError}，前置条件"接入双屏（主屏+HDMI副屏）扩展模式"不满足`);
    { const __envXr = await system.exec('xrandr --query');
      const __envConn = __envXr.stdout.split('\n').filter((l) => / connected/.test(l) && !/disconnected/.test(l));
      if (__envConn.length < 2) throw new Error(`环境校验失败：实测仅 ${__envConn.length} 个显示器输出（${__envConn.join(', ') || '无'}），前置条件"多屏扩展模式"不满足`); }
    // 步骤1：多屏复制模式下查看个性化任务栏，预期：有多屏显示设置
    console.log('步骤1：多屏复制模式下检查"多屏显示"设置项（预期：有多屏显示设置）');
    await setCloneMode(system);
    await sleep(2000);
    await checkMultiScreenSetting(uos, system, dogtail, agent, device, '复制模式');

    // 步骤2：多屏扩展模式下查看个性化任务栏，预期：有多屏显示设置
    console.log('步骤2：多屏扩展模式下检查"多屏显示"设置项（预期：有多屏显示设置）');
    await setExtendedMode(system);
    await sleep(2000);
    await checkMultiScreenSetting(uos, system, dogtail, agent, device, '扩展模式');

    // 补充行为验证：扩展模式下 Show_In_Primary=true 任务栏固定主屏，false 跟随鼠标
    await setDockConfig(system, 'Show_In_Primary', 'true', 2000);
    const dockPrimaryOnly = await getDockGeo(system);
    console.log(`扩展模式 Show_In_Primary=true 任务栏位置: x=${dockPrimaryOnly?.x} (主屏)`);
    if (dockPrimaryOnly && dockPrimaryOnly.x >= SCREEN_W) {
      throw new Error('扩展模式 Show_In_Primary=true 时任务栏应在主屏(x<1920)，实际在副屏');
    }

    await setDockConfig(system, 'Show_In_Primary', 'false', 2000);
    await system.exec(`xdotool mousemove ${SCREEN_W + SCREEN_W / 2} ${SCREEN_H - 10}`);
    await sleep(3000);
    const dockFollowMouse = await getDockGeo(system);
    console.log(`扩展模式 Show_In_Primary=false 鼠标在副屏时任务栏位置: x=${dockFollowMouse?.x}`);
    if (!dockFollowMouse || dockFollowMouse.x < SCREEN_W) {
      throw new Error('扩展模式 Show_In_Primary=false 时任务栏应跟随鼠标到副屏(x>=1920)，实际未跟随');
    }

    await setDockConfig(system, 'Show_In_Primary', 'true', 2000);
    await system.exec(`xdotool mousemove ${SCREEN_W / 2} ${SCREEN_H - 10}`);
    await sleep(2000);
  }, { timeout: 600000, tags: ['1885373', 'level3','multi-display'] });

  afterEach(async ({ device, uos, system }) => {
    if (!setupDone) { console.log('[afterEach] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await closeControlCenter(system);
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    if (!setupDone) { console.log('[afterAll] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      // 还原前重新解析输出名（若解析失败沿用 beforeAll 解析值）
      try {
        const pair = await requireDualScreen(system);
        primaryFull = pair.primaryFull;
        secondaryFull = pair.secondaryFull;
      } catch (e) {
        console.log('afterAll 重新解析输出名失败，沿用 beforeAll 解析值:', e.message);
      }
      await closeControlCenter(system);
      await closeUosAssistant(system);
      await run(system, `xrandr --output ${primaryFull} --mode 1920x1080 --pos 0x0 --primary --output ${secondaryFull} ${originClone ? '--same-as ' + primaryFull : '--mode 1920x1080 --pos 1920x0'}`, 2000);
      await run(system, 'busctl --user call org.deepin.dde.Display1 /org/deepin/dde/Display1 org.deepin.dde.Display1 ApplyChanges', 1500);
      await setDockConfig(system, 'Position', originPosition);
      await setDockConfig(system, 'Show_In_Primary', originShowInPrimary ? 'true' : 'false');
    } catch (e) {
      console.log('afterAll 还原过程出错:', e);
    }
    await uos.showDesktop();
    await sleep(1000);
    console.log('afterAll 完成，环境已恢复');
  });
});
