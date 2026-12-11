/**
 * 用例 PMSID: 1675277
 * 用例标题: 【bug238279转】控制中心二级菜单显示正常
 * 生成时间: 2026-09-03
 * 用例编写人: UT003620（孙翠）
 */

describe('1675277-【bug238279转】控制中心二级菜单显示正常', () => {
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

  test('1675277-【bug238279转】控制中心二级菜单显示正常', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：打开控制中心
    console.log('步骤1：打开控制中心');
    await uos.openApp('控制中心');
    await agent.aiWaitFor('系统设置窗口已显示', { timeout: 10000 });

    // 步骤2：点击个性化，切换到个性化页面
    console.log('步骤2：点击个性化，切换到个性化页面');
    await agent.aiTap('控制中心左侧导航栏的个性化选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('个性化设置页面已显示', { timeout: 10000 });

    // 步骤3：个性化页面窗口图片和标题清晰展示，不会变成灰色失焦情况
    console.log('步骤3：验证个性化页面图片和标题清晰展示，无灰色失焦');
    await agent.aiAssert('个性化设置页面正常显示，页面中的图片和标题清晰可见，没有变成灰色或失焦模糊', { timeout: 5000 });

    // 步骤4：点击电源管理，切换到电源管理页面
    console.log('步骤4：点击电源管理，切换到电源管理页面');
    await agent.aiTap('控制中心左侧导航栏的电源管理选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('电源管理设置页面已显示', { timeout: 10000 });

    // 步骤5：电源管理页面主题字体显示清晰，无失焦情况
    console.log('步骤5：验证电源管理页面主题字体显示清晰，无失焦');
    await agent.aiAssert('电源管理设置页面正常显示，页面中的主题和字体清晰可见，没有失焦模糊或灰色', { timeout: 5000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675277', 'level3', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭控制中心窗口
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
