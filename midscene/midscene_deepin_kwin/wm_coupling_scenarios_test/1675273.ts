/**
 * 用例 PMSID: 1675273
 * 用例标题: 【bug242275转】开关窗口特效后文件属性窗口显示
 * 生成时间: 2026-09-03
 * 用例编写人: UT003620（孙翠）
 */

describe('1675273-【bug242275转】开关窗口特效后文件属性窗口显示', () => {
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

  test('1675273-【bug242275转】开关窗口特效后文件属性窗口显示', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：关闭窗口特效（设置为最佳性能）
    console.log('步骤1：关闭窗口特效');
    await uos.setWindowEffect('最佳性能');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 步骤2：再打开窗口特效（设置为最佳视觉）
    console.log('步骤2：再打开窗口特效');
    await uos.setWindowEffect('最佳视觉');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 步骤3：桌面新建一个文件夹
    console.log('步骤3：桌面新建一个文件夹');
    await agent.aiAction('在桌面空白区域点击鼠标右键', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiTap('右键菜单中的新建文件夹选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('桌面上出现新建的文件夹图标', { timeout: 5000 });

    // 步骤4：右键点击文件夹图标，弹出右键菜单
    console.log('步骤4：右键点击文件夹图标，弹出右键菜单');
    await agent.aiRightClick('桌面上新建的文件夹图标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiAssert('文件夹图标的右键菜单已弹出，菜单中包含属性选项', { timeout: 5000 });

    // 步骤5：点击属性，属性窗口正常显示出来，不会出现异常闪烁的现象
    console.log('步骤5：点击属性，验证属性窗口正常显示');
    await agent.aiTap('右键菜单中的属性选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiWaitFor('文件属性窗口已显示', { timeout: 10000 });
    await agent.aiAssert('文件属性窗口正常显示，窗口内容清晰，没有出现异常闪烁或显示异常', { timeout: 5000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675273', 'level3', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭属性窗口
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
    // 后置条件：删除新建的文件夹
    await system.exec('find "$HOME/Desktop" -maxdepth 1 -name "新建文件夹*" -exec rm -rf {} + 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
