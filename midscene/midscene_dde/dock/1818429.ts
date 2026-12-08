/**
 * 用例 PMSID: 1818429
 * 用例标题: 【任务栏】【快捷面板】【声音】快捷操作面板界面，音量图标解除静音功能检查
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1818429
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/快捷面板/声音
 */

describe('1818429-【任务栏】【快捷面板】【声音】快捷操作面板界面，音量图标解除静音功能检查', () => {
  let pasi73Env;

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const { snapshotPasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    pasi73Env = await snapshotPasi73Env(system);
    await uos.showDesktop();
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1818429-【任务栏】【快捷面板】【声音】快捷操作面板界面，音量图标解除静音功能检查', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1818429: 【任务栏】【快捷面板】【声音】快捷操作面板界面，音量图标解除静音功能检查');

    const caseDir = process.env.TESTCASE_DIR;
    const { ensureQuickPanelOpen, closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await closeQuickPanel(agent, device, system);
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 400));
    await system.exec('pactl set-sink-mute @DEFAULT_SINK@ 1 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 600));

    // 步骤 1: 点击声音&快捷面板组合键，在快捷操作面板点击声音插件上的静音图标
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiWaitFor('快捷操作面板已显示', { timeout: 10000 });
    await agent.aiTap('快捷操作面板中声音插件上的静音图标', { deepThink: true });
    // 期望 1: 静音图标显示为音量小喇叭图标，小喇叭旁边显示音量等级，系统解除静音
    let unmuted = false;
    let muteState = '';
    for (let i = 0; i < 6; i++) {
      const r = await system.exec('pactl get-sink-mute @DEFAULT_SINK@ 2>/dev/null || true');
      muteState = String(r.stdout || '').trim();
      if (/否|no|false|0/i.test(muteState)) {
        unmuted = true;
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    if (!unmuted) throw new Error(`解除静音后系统仍处于静音状态：${muteState}`);
    await agent.aiAssert('快捷操作面板音量区域的图标为未静音的小喇叭（无叉号），旁边显示音量滑块/音量等级指示，系统已解除静音', { timeout: 10000 });
    // 步骤 2: 点击声音插件上的设备图标按钮进入声音面板设置界面
    await agent.aiTap('快捷操作面板中声音插件上的设备图标按钮', { deepThink: true });
    await agent.aiWaitFor('声音面板设置界面已打开', { timeout: 15000 });
    // 期望 2: 显示音量小喇叭图标
    await agent.aiAssert('声音面板设置界面显示音量小喇叭图标', { timeout: 10000 });
    // 步骤 3: 打开控制中心-声音-输出，检查音量图标展示
    await uos.openApp('控制中心', { maximizeWindow: true });
    await agent.aiTap('控制中心中的"声音"', { deepThink: true });
    await agent.aiTap('声音设置中的"输出"', { deepThink: true });
    // 期望 3: 显示音量小喇叭图标
    await agent.aiAssert('控制中心-声音-输出界面显示音量小喇叭图标', { timeout: 10000 });

    console.log('用例 1818429 执行完毕');
  }, { timeout: 600000, tags: ['1818429', 'level3'] });

  afterEach(async ({ device, agent, uos, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
  });

  afterAll(async ({ uos, device, agent, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
    await uos.showDesktop();
  });
});
