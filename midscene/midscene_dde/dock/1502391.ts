/**
 * 用例 PMSID: 1502391
 * 用例标题: 【任务栏】【快捷面板】打开快捷面板后，接入多屏后可跟随任务栏位置保持正常展示
 * 生成时间: 2026-10-23
 * 用例编写人: UT002485（卢燕）
*/

const caseDir = process.env.TESTCASE_DIR;
let c; // multi-display-common 公共方法（beforeAll 中动态加载）


let originShowInPrimary = true;
let originPosition = 'bottom';
let originClone = true;

const verifyQuickPanel = async (agent) => {
  for (let i = 0; i < 2; i++) {
    try {
      await agent.aiAssert('任务栏上方显示展开的快捷面板，面板中包含多个快捷功能图标，并带有亮度调节滑块和音量调节滑块');
      return true;
    } catch (e) {
      if (i === 0) await c.sleep(1500);
    }
  }
  return false;
};

/**
 * AI 断言重试：视觉断言存在偶发误判（如把正常打开的竖版面板说成横版、面板已打开却说没有），
 * 失败后间隔 1.5 秒重试，重试次数用尽才抛错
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
describe('1502391-【任务栏】【快捷面板】打开快捷面板后，接入多屏后可跟随任务栏位置保持正常展示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    try {
    console.log('1. beforeAll: 初始化测试套件');
    const mod = await import(`${caseDir}midscene_dde/common/multi-display-common.js`);
    c = mod.default ?? mod;
    await uos.showDesktop();
    await c.requireDualScreen(system);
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

  test('1502391-【任务栏】【快捷面板】打开快捷面板后，接入多屏后可跟随任务栏位置保持正常展示', async ({ device, agent, uos, system }) => {
    if (envError) throw new Error(`环境校验失败：${envError}，前置条件"接入双屏（主屏+HDMI副屏）扩展模式"不满足`);
    { const __envXr = await system.exec('xrandr --query');
      const __envConn = __envXr.stdout.split('\n').filter((l) => / connected/.test(l) && !/disconnected/.test(l));
      if (__envConn.length < 2) throw new Error(`环境校验失败：实测仅 ${__envConn.length} 个显示器输出（${__envConn.join(', ') || '无'}），前置条件"多屏扩展模式"不满足`); }
    const monitors = await device.monitors();
    const eDP = await c.findPrimaryMonitor(monitors, c.PRIMARY_MONITOR, system);
    const hdmi = monitors.find((m) => m.name && m.name.startsWith(c.SECONDARY_MONITOR));
    const priBottomY = eDP.y + eDP.height - 10;
    const priCenterX = eDP.x + Math.floor(eDP.width / 2);
    const priCenterY = eDP.y + Math.floor(eDP.height / 2);
    const secBottomY = hdmi.y + hdmi.height - 10;
    const secCenterX = hdmi.x + Math.floor(hdmi.width / 2);
    const secCenterY = hdmi.y + Math.floor(hdmi.height / 2);

    // 步骤1：仅主屏展示时打开快捷面板
    console.log('步骤1：仅主屏展示时打开快捷面板');
    await c.setDockConfig(system, 'Show_In_Primary', 'true');
    let ok = await c.openQuickPanel(system, undefined, null, () => verifyQuickPanel(agent));
    if (!ok) throw new Error('步骤1失败：未能打开快捷面板');
    let screen = await c.getPopupScreen(system);
    console.log(`  快捷面板所在屏: ${screen}`);
    if (screen !== 'primary') throw new Error(`步骤1失败：快捷面板应在主屏打开（实际=${screen}）`);
    await aiAssertRetry(agent, '任务栏上方显示展开的快捷面板，面板中包含多个快捷功能图标，并带有亮度调节滑块和音量调节滑块');
    await device.pressKey('ESC');
    await c.sleep(800);

    // 步骤2：设置任务栏跟随鼠标，鼠标在副屏底部时尝试打开快捷面板
    console.log('步骤2：设置任务栏跟随鼠标，鼠标在副屏底部');
    await c.setDockConfig(system, 'Show_In_Primary', 'false');
    await system.exec(`xdotool mousemove ${secCenterX} ${secBottomY}`);
    console.log(`当前 Show_In_Primary 配置值: ${(await system.exec('dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Show_In_Primary')).stdout.trim()}（应为 false）`);
    let dockFollowed = false;
    // 首轮检查最多 3 轮（每轮约 31s）：实证 dde-shell 长时间运行后不实时响应 Show_In_Primary 变化，
    // 空等 10 轮（约 5 分钟）全部无效、最终仍靠重启 dde-shell 生效——等待过久曾直接耗尽 600s 测试预算导致超时，
    // 故减少轮次尽早走重启兜底（实证：重启后第 1 轮即生效）
    for (let i = 0; i < 3; i++) {
      // 兜底按 ESC 关闭可能残留的快捷面板：面板打开会钉住任务栏位置导致不跟随鼠标；桌面上按 ESC 无副作用
      await system.exec('xdotool key Escape');
      await c.sleep(500);
      await system.exec(`xdotool mousemove ${priCenterX} ${priCenterY}`);
      await c.sleep(300);
      await system.exec(`xdotool mousemove ${secCenterX} ${secCenterY}`);
      await c.sleep(300);
      await system.exec(`xdotool mousemove ${secCenterX} ${secBottomY}`);
      await c.sleep(5000);
      const dock = await c.getDockGeo(system);
      console.log(`  第${i + 1}轮 dock.x=${dock ? dock.x : 'null'}`);
      if (dock && dock.x >= hdmi.x) {
        dockFollowed = true;
        console.log(`  任务栏已跟随鼠标移动到副屏（第${i + 1}次检查，dock.x=${dock.x}）`);
        break;
      }
    }
    if (!dockFollowed) {
      // 兜底：dde-shell 长时间运行后可能不再实时响应 Show_In_Primary 变化（同公共方法 setTaskbarPosition 经验），
      // 重启 dde-shell 使 Show_In_Primary=false 生效（实证：dde-shell 刚重启后立即生效）
      console.log('任务栏未跟随，重启 dde-shell 使 Show_In_Primary=false 生效');
      try { await system.exec('systemctl --user restart dde-shell@DDE.service 2>/dev/null'); } catch (e) {}
      await c.sleep(9000);
      for (let i = 0; i < 6; i++) {
        await system.exec(`xdotool mousemove ${priCenterX} ${priCenterY}`);
        await c.sleep(300);
        await system.exec(`xdotool mousemove ${secCenterX} ${secCenterY}`);
        await c.sleep(300);
        await system.exec(`xdotool mousemove ${secCenterX} ${secBottomY}`);
        await c.sleep(5000);
        const dock = await c.getDockGeo(system);
        console.log(`  重启后第${i + 1}轮 dock.x=${dock ? dock.x : 'null'}`);
        if (dock && dock.x >= hdmi.x) {
          dockFollowed = true;
          console.log(`  重启 dde-shell 后任务栏已跟随鼠标移动到副屏（第${i + 1}次检查，dock.x=${dock.x}）`);
          break;
        }
      }
    }
    if (!dockFollowed) throw new Error('任务栏未跟随鼠标移动到副屏');
    ok = await c.openQuickPanel(system, undefined, null, () => verifyQuickPanel(agent));
    if (!ok) throw new Error('步骤2失败：未能打开快捷面板');
    screen = await c.getPopupScreen(system);
    console.log(`  快捷面板所在屏: ${screen}`);
    if (screen !== 'secondary') throw new Error(`步骤2失败：任务栏跟随鼠标所在屏展示，鼠标在副屏底部时快捷面板应在副屏展示（实际=${screen}）`);
    await aiAssertRetry(agent, '任务栏上方显示展开的快捷面板，面板中包含多个快捷功能图标，并带有亮度调节滑块和音量调节滑块');
    await device.pressKey('ESC');
    await c.sleep(800);

    // 步骤3：模拟拔掉主屏，再打开快捷面板
    console.log('步骤3：模拟拔掉主屏');
    await c.setOutputOff(system, c.PRIMARY_MONITOR);
    await system.exec(`xdotool mousemove ${secCenterX} ${secBottomY}`);
    await c.sleep(2000);
    ok = await c.openQuickPanel(system, undefined, null, () => verifyQuickPanel(agent));
    if (!ok) throw new Error('步骤3失败：拔掉主屏后未能打开快捷面板');
    await aiAssertRetry(agent, '任务栏上方显示展开的快捷面板，面板中包含多个快捷功能图标，并带有亮度调节滑块和音量调节滑块，界面展示正常');
    await device.pressKey('ESC');
    await c.sleep(800);

    // 步骤4：重新接好原主屏，再打开快捷面板
    console.log('步骤4：重新接好原主屏');
    await c.setOutputOn(system, c.PRIMARY_MONITOR, '1920x1080', '0x0');
    await c.setOutputOn(system, c.SECONDARY_MONITOR, '1920x1080', '1920x0');
    await c.setDockConfig(system, 'Show_In_Primary', 'true');
    await system.exec(`xdotool mousemove ${priCenterX} ${priBottomY}`);
    await c.sleep(2000);
    ok = await c.openQuickPanel(system, undefined, 'primary', () => verifyQuickPanel(agent));
    if (!ok) throw new Error('步骤4失败：重新接入主屏后未能打开快捷面板');
    screen = await c.getPopupScreen(system);
    console.log(`  快捷面板所在屏: ${screen}`);
    if (screen !== 'primary') throw new Error(`步骤4失败：重新接入主屏后快捷面板应在主屏打开（实际=${screen}）`);
    await aiAssertRetry(agent, '任务栏上方显示展开的快捷面板，面板中包含多个快捷功能图标，并带有亮度调节滑块和音量调节滑块，界面展示正常');
  // timeout 900s：本用例含 4 个步骤 + 多轮 AI 视觉断言（每次 30~90s），600s 曾被
  // 步骤2 的跟随等待（旧版空等 10 轮约 5 分钟）+ AI 调用耗时耗尽导致 Test timeout after 600000ms
  }, { timeout: 900000, tags: ['1502391', 'level4','multi-display'] });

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
      await c.setDockConfig(system, 'Show_In_Primary', originShowInPrimary ? 'true' : 'false');
      await c.setDockConfig(system, 'Position', originPosition);
      if (originClone) {
        await c.setCloneMode(system);
      } else {
        await c.setExtendedMode(system);
      }
    } catch (e) {
      console.log('afterAll 还原过程出错:', e);
    }
    try {
      await system.exec('killall dde-control-center 2>/dev/null || true');
      await c.closeUosAssistant(system);
      await c.sleep(1000);
    } catch (e) {}
    await uos.showDesktop();
    await c.sleep(1000);
    console.log('afterAll 完成，环境已恢复');
  });
});
