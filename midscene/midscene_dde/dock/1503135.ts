/**
 * 用例 PMSID: 1503135
 * 用例标题: 【任务栏】【固定区域】【日历】多屏下打开日历插件面板，拔掉其中一屏后，面板保持跟随任务栏位置展示
 * 生成时间: 2026-10-23
 * 用例编写人: UT002485（卢燕）
*/

const caseDir = process.env.TESTCASE_DIR;
let c; // multi-display-common 公共方法（beforeAll 中动态加载）


let originShowInPrimary = true;
let originPosition = 'bottom';
let originClone = true;
let primaryFull = 'eDP-1'; // 运行时解析的主屏完整输出名（beforeAll 赋值）
let secondaryFull = 'HDMI-1'; // 运行时解析的副屏完整输出名（beforeAll 赋值）

/**
 * 日历面板内容校验：面板中需显示当前日期数字和月历表格（区别于网络等其他插件弹窗，
 * 这些弹窗几何尺寸同样满足面板判定，仅靠几何无法区分）
 */
const verifyCalendarPanel = async (agent) => {
  for (let i = 0; i < 2; i++) {
    try {
      await agent.aiAssert('任务栏上方弹出日历插件面板，面板中显示当前日期数字和月历表格');
      return true;
    } catch (e) {
      if (i === 0) await c.sleep(1500);
    }
  }
  return false;
};

/**
 * AI 断言重试：视觉断言存在偶发误判，失败后间隔 1.5 秒重试，重试次数用尽才抛错
 */
const aiAssertRetry = async (agent, text, retries = 1) => {
  for (let i = 0; ; i++) {
    try {
      await agent.aiAssert(text);
      return;
    } catch (e) {
      if (i >= retries) throw e;
      console.log(`AI 断言失败，进行第${i + 2}次尝试: ${text}`);
      await c.sleep(1500);
    }
  }
};

// 双屏环境校验双保险（批量改造 2026-11-13，参照 1956009 模式）：
// 测试框架对 beforeAll 抛错只记录失败钩子后仍会执行 test 主体，单屏环境下会假通过；
// 因此 beforeAll 捕获错误记入 envError（并跳过多屏环境设置），test 首步抛出置失败，
// 各钩子按 setupDone 跳过执行
let envError = '';  // beforeAll 捕获的环境初始化错误信息
let setupDone = false; // beforeAll 多屏环境设置是否成功
describe('1503135-【任务栏】【固定区域】【日历】多屏下打开日历插件面板，拔掉其中一屏后，面板保持跟随任务栏位置展示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    try {
    console.log('1. beforeAll: 初始化测试套件');
    const mod = await import(`${caseDir}midscene_dde/common/multi-display-common.js`);
    c = mod.default ?? mod;
    await uos.showDesktop();
    const pair = await c.requireDualScreen(system);
    primaryFull = pair.primaryFull;
    secondaryFull = pair.secondaryFull;
    originClone = await c.isCloneMode(system);
    originShowInPrimary = (await c.getDockConfig(system, 'Show_In_Primary')) === 'true';
    originPosition = await c.getDockConfig(system, 'Position');
    await c.setExtendedMode(system);
    await c.setDockConfig(system, 'Show_In_Primary', 'true');
    await c.setDockConfig(system, 'Position', 'bottom');
    console.log('已设置扩展模式 + 仅主屏显示');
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
    await c.sleep(800);
  });

  test('1503135-【任务栏】【固定区域】【日历】多屏下打开日历插件面板，拔掉其中一屏后，面板保持跟随任务栏位置展示', async ({ device, agent, uos, system }) => {
    if (envError) throw new Error(`环境校验失败：${envError}，前置条件"接入双屏（主屏+HDMI副屏）扩展模式"不满足`);
    { const __envXr = await system.exec('xrandr --query');
      const __envConn = __envXr.stdout.split('\n').filter((l) => / connected/.test(l) && !/disconnected/.test(l));
      if (__envConn.length < 2) throw new Error(`环境校验失败：实测仅 ${__envConn.length} 个显示器输出（${__envConn.join(', ') || '无'}），前置条件"多屏扩展模式"不满足`); }
    const monitors = await device.monitors();
    const eDP = await c.findPrimaryMonitor(monitors, c.PRIMARY_MONITOR, system);
    const hdmi = monitors.find((m) => m.name && m.name.startsWith(c.SECONDARY_MONITOR));
    const secCenterX = hdmi.x + Math.floor(hdmi.width / 2);
    const secBottomY = hdmi.y + hdmi.height - 10;

    // 步骤1：左键点击时间插件图标，打开日历面板
    console.log('步骤1：点击时间插件图标打开日历面板');
    let ok = await c.openCalendarPanel(system, undefined, null, () => verifyCalendarPanel(agent));
    if (!ok) throw new Error('步骤1失败：未能打开日历插件面板');
    await aiAssertRetry(agent, '任务栏上方弹出日历插件面板，显示日期、星期、日历信息');
    await device.pressKey('ESC');
    await c.sleep(800);

    // 步骤2：拔掉副屏，检查主屏界面展示
    console.log('步骤2：模拟拔掉副屏');
    await c.setOutputOff(system, c.SECONDARY_MONITOR);
    ok = await c.openCalendarPanel(system, undefined, null, () => verifyCalendarPanel(agent));
    if (!ok) throw new Error('步骤2失败：拔掉副屏后未能打开日历面板');
    await aiAssertRetry(agent, '画面中任务栏上方弹出日历插件面板，面板显示日期、星期、日历信息');
    await device.pressKey('ESC');
    await c.sleep(800);

    // 重新启用副屏，以便后续步骤
    await c.setOutputOn(system, c.SECONDARY_MONITOR, '1920x1080', '1920x0');

    // 步骤3：拔掉主屏，检查副屏界面展示
    console.log('步骤3：模拟拔掉主屏');
    await c.setOutputOff(system, c.PRIMARY_MONITOR);
    await system.exec(`xdotool mousemove ${secCenterX} ${secBottomY}`);
    await c.sleep(2000);
    ok = await c.openCalendarPanel(system, undefined, null, () => verifyCalendarPanel(agent));
    if (!ok) throw new Error('步骤3失败：拔掉主屏后未能打开日历面板');
    await aiAssertRetry(agent, '画面中任务栏上方弹出日历插件面板，面板显示日期、星期、日历信息');
    await device.pressKey('ESC');
    await c.sleep(800);

    // 步骤4：先设置仅外屏模式，再拔掉外屏，检查内屏界面展示
    console.log('步骤4：设置仅外屏模式后拔掉外屏');
    await c.run(system, `xrandr --output ${primaryFull} --off --output ${secondaryFull} --mode 1920x1080 --pos 0x0`, 2000);
    await c.run(system, 'busctl --user call org.deepin.dde.Display1 /org/deepin/dde/Display1 org.deepin.dde.Display1 ApplyChanges', 1500);
    await c.sleep(1500);
    // 模拟拔掉外屏，恢复内屏
    await c.run(system, `xrandr --output ${secondaryFull} --off --output ${primaryFull} --mode 1920x1080 --pos 0x0 --primary`, 2000);
    await c.run(system, 'busctl --user call org.deepin.dde.Display1 /org/deepin/dde/Display1 org.deepin.dde.Display1 ApplyChanges', 1500);
    ok = await c.openCalendarPanel(system, undefined, null, () => verifyCalendarPanel(agent));
    if (!ok) throw new Error('步骤4失败：拔掉外屏后内屏未能正常展示日历面板');
    await aiAssertRetry(agent, '画面中任务栏上方弹出日历插件面板，面板显示日期、星期、日历信息');
  }, { timeout: 600000, tags: ['1503135', 'level3','multi-display'] });

  afterEach(async ({ device, uos }) => {
    if (!setupDone) { console.log('[afterEach] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    if (!setupDone) { console.log('[afterAll] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      // 还原前尝试重新解析输出名（此时副屏可能处于关闭状态解析会失败，失败则沿用 beforeAll 解析值）
      try {
        const pair = await c.resolveMonitorPair(system);
        primaryFull = pair.primaryFull;
        secondaryFull = pair.secondaryFull;
      } catch (e) {
        console.log('afterAll 重新解析输出名失败，沿用 beforeAll 解析值:', e.message);
      }
      await c.setDockConfig(system, 'Show_In_Primary', originShowInPrimary ? 'true' : 'false');
      await c.setDockConfig(system, 'Position', originPosition);
      await c.run(system, `xrandr --output ${primaryFull} --mode 1920x1080 --pos 0x0 --primary --output ${secondaryFull} ${originClone ? '--same-as ' + primaryFull : '--mode 1920x1080 --pos 1920x0'}`, 2000);
      await c.run(system, 'busctl --user call org.deepin.dde.Display1 /org/deepin/dde/Display1 org.deepin.dde.Display1 ApplyChanges', 1500);
      await c.closeUosAssistant(system);
    } catch (e) {
      console.log('afterAll 还原过程出错:', e);
    }
    await uos.showDesktop();
    await c.sleep(1000);
    console.log('afterAll 完成，环境已恢复');
  });
});
