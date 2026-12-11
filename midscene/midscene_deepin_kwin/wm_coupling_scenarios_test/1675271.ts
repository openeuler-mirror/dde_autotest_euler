/**
 * 用例 PMSID: 1675271
 * 用例标题: 【235263bug转】调出浏览器自定义及控制菜单
 * 生成时间: 2026-09-07
 * 用例编写人: UT003620（孙翠）
 */

describe('1675271-【235263bug转】调出浏览器自定义及控制菜单', () => {
  let suiteStartTime = '';
  beforeAll(async ({ device, uos, agent }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1675271-【235263bug转】调出浏览器自定义及控制菜单', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：打开浏览器
    console.log('步骤1：打开浏览器');
    await uos.openApp('浏览器');
    await agent.aiWaitFor('浏览器窗口已显示', { timeout: 10000 });

    // 步骤2：点击浏览器窗口右上角三条横线的菜单按钮
    console.log('步骤2：点击浏览器窗口右上角三条横线的菜单按钮');
    await agent.aiTap('浏览器窗口右上角的三条横线菜单按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('浏览器下拉菜单已弹出显示', { timeout: 10000 });

    // 步骤3：验证浏览器下拉菜单内容完整显示
    console.log('步骤3：验证浏览器下拉菜单显示打开新的标签页、打开新的窗口、书签和清单、帮助、主题、设置、退出');
    await agent.aiAssert('浏览器下拉菜单中显示打开新的标签页、打开新的窗口、书签和清单、帮助、主题、设置、退出这些菜单项', { timeout: 5000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675271', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭浏览器窗口
    console.log('后置条件：关闭浏览器窗口');
    await system.exec('killall browser 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
