/**
 * 用例 PMSID: 1675215
 * 用例标题: 【bug237905转】赫兹列表检查
 * 生成时间: 2026-09-07
 * 用例编写人: UT003620（孙翠）
 */

describe('1675215-【bug237905转】赫兹列表检查', () => {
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

  test('1675215-【bug237905转】赫兹列表检查', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：打开控制中心
    console.log('步骤1：打开控制中心');
    await uos.openApp('控制中心');
    await agent.aiWaitFor('系统设置窗口已显示', { timeout: 10000 });

    // 步骤2：点击系统
    console.log('步骤2：点击系统');
    await agent.aiTap('控制中心左侧导航栏的系统选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('系统设置页面已显示', { timeout: 5000 });

    // 步骤3：点击系统常用设置下的显示
    console.log('步骤3：点击系统常用设置下的显示');
    await agent.aiTap('系统设置页面的显示选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('显示设置页面已显示', { timeout: 5000 });

    // 步骤4：点击刷新率右侧的下向箭头，弹出下拉菜单
    console.log('步骤4：点击刷新率右侧的下向箭头，弹出下拉菜单');
    await agent.aiTap('刷新率右侧的下向箭头按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('刷新率下拉菜单已弹出显示', { timeout: 5000 });

    // 步骤5：验证刷新率列表显示且有一个推荐选项
    console.log('步骤5：验证刷新率列表显示且有一个推荐选项');
    await agent.aiAssert('刷新率下拉菜单中显示刷新率列表，且其中一个选项标注为推荐', { timeout: 5000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675215', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭控制中心窗口
    console.log('后置条件：关闭控制中心窗口');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
