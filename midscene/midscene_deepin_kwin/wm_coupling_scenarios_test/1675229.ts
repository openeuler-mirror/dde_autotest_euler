/**
 * 用例 PMSID: 1675229
 * 用例标题: 【bug245015转】第三方应用勾选框
 * 生成时间: 2026-09-07
 * 用例编写人: UT003620（孙翠）
 */

describe('1675229-【bug245015转】第三方应用勾选框', () => {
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

  test('1675229-【bug245015转】第三方应用勾选框', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：打开控制中心
    console.log('步骤1：打开控制中心');
    await uos.openApp('控制中心');
    await agent.aiWaitFor('系统设置窗口已显示', { timeout: 10000 });

    // 步骤2：点击UOS ID
    console.log('步骤2：点击UOS ID');
    await agent.aiTap('控制中心左侧导航栏的UOS ID选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('UOS ID设置页面已显示', { timeout: 10000 });

    // 步骤3：点击云同步下的登录UOS ID
    console.log('步骤3：点击云同步下的登录UOS ID');
    await agent.aiTap('UOS ID设置页面云同步下方的登录UOS ID按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('UOS ID登录界面已弹出显示', { timeout: 10000 });

    // 步骤4：点击登录界面下方的我已阅读并同意前面的方框，可以选中并显示白色对钩
    console.log('步骤4：点击我已阅读并同意前面的方框，验证可选中并显示白色对钩');
    await agent.aiTap('UOS ID登录界面下方的我已阅读并同意前面的勾选框', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('我已阅读并同意前面的勾选框已被选中，方框内显示白色对钩', { timeout: 5000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675229', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：先关闭UOSID登录界面，再关闭控制中心窗口
    // 说明：UOSID登录界面是独立于控制中心的弹窗，直接killall控制中心不会关闭它，
    // 故先激活并点击其关闭按钮，失败则Esc/兜底killall相关进程，最后关闭控制中心
    console.log('后置条件：关闭UOSID登录界面');
    try {
      await agent.aiTap('UOSID登录界面右上角的关闭按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (e) {
      console.log('点击UOSID登录界面关闭按钮失败，尝试Alt+F4关闭');
      try {
        await device.pressKey('Alt', 'F4');
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (e2) {
        console.log('Alt+F4关闭UOSID登录界面失败');
      }
    }
    // 兜底：强制关闭UOSID登录界面相关进程
    await system.exec('killall deepin-account 2>/dev/null || killall dde-uosid 2>/dev/null || killall deepin-uosid 2>/dev/null || killall dde-account-service 2>/dev/null || true');

    console.log('后置条件：关闭控制中心窗口');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
