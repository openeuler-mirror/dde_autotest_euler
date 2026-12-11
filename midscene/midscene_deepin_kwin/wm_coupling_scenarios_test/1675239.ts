/**
 * 用例 PMSID: 1675239
 * 用例标题: 【bug248245转】显示桌面后tips显示检查
 * 生成时间: 2026-09-07
 * 用例编写人: UT003620（孙翠）
 */

describe('1675239-【bug248245转】显示桌面后tips显示检查', () => {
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

  test('1675239-【bug248245转】显示桌面后tips显示检查', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：键入super+D，显示桌面
    console.log('步骤1：键入super+D，显示桌面');
    await device.pressKey('LeftMeta', 'd');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('桌面已显示，无展开的应用窗口', { timeout: 1000 });

    // 步骤2：鼠标移动到任务栏左下角的启动器图标上，启动器图标上方显示启动器tips
    // 说明：AI hover定位落点漂移（曾落点屏幕中部导致断言失败），改用xdotool精确坐标定位
    console.log('步骤2：鼠标移动到任务栏左下角的启动器图标上，检查启动器tips显示');
    const screenRes = await system.exec('xdotool getdisplaygeometry');
    const screenParts = screenRes.stdout.trim().split(/\s+/);
    const screenW = parseInt(screenParts[0]);
    const screenH = parseInt(screenParts[1]);
    // 任务栏高约100px，启动器图标位于任务栏左下角（x≈40，y为任务栏高度居中）
    const dockCenterY = screenH - 50;
    await system.exec(`xdotool mousemove 40 ${dockCenterY}`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('任务栏左下角启动器图标上方显示"启动器"文字提示tips', { timeout: 5000 });

    // 步骤3：鼠标移动到任务栏右下角位置，右下角上方显示显示桌面tips
    // 说明：显示桌面小竖条位于任务栏最右端，用xdotool精确移动到屏幕右下角（x=宽-5，y=任务栏高度居中）
    console.log('步骤3：鼠标移动到任务栏右下角位置，检查显示桌面tips显示');
    await system.exec(`xdotool mousemove ${screenW - 5} ${dockCenterY}`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('任务栏右下角图标上方显示"显示桌面"文字提示tips', { timeout: 5000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675239', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
