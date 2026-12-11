/**
 * 用例 PMSID: 1675291
 * 用例标题: 【236023bug转】【三方应用】杀毒软件使用
 * 生成时间: 2026-09-02
 * 用例编写人: UT003620（孙翠）
 */

describe('1675291-【236023bug转】【三方应用】杀毒软件使用', () => {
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

  test('1675291-【236023bug转】【三方应用】杀毒软件使用', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash, ensureAppInstalled } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：确保360终端安全防护系统已安装，若未安装则从应用商店安装
    console.log('步骤1：确保360终端安全防护系统已安装（未安装则从应用商店安装）');
    await ensureAppInstalled('360终端安全防护系统V10.0', device, uos, agent, system, {
      searchTimeout: 30000,
      installTimeout: 1000000,
    });

    // 步骤2：打开360终端安全防护系统
    console.log('步骤2：打开360终端安全防护系统');
    await uos.openApp('360终端安全防护系统V10.0');
    await agent.aiWaitFor('360终端安全防护系统主窗口已显示', { timeout: 20000 });

    // 步骤3：点击左侧选项病毒查杀
    console.log('步骤3：点击左侧选项病毒查杀');
    await agent.aiTap('360终端安全防护系统窗口左侧导航栏的病毒查杀选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('病毒查杀页面已显示', { timeout: 10000 });

    // 步骤4：点击右上角快速查杀（存在两种情况：未扫描时显示快速查杀按钮需点击；扫描中则显示停止/暂停按钮，直接等待扫描完成即可）
    console.log('步骤4：点击右上角快速查杀');
    const isScanning = await agent.aiQuery('360病毒查杀页面当前是否正在扫描中，右上角显示的是停止或暂停按钮而不是快速查杀按钮', { timeout: 8000 });
    if (isScanning === true) {
      console.log('360正在进行扫描，右上角显示停止/暂停按钮，无需点击快速查杀，直接等待扫描完成');
    } else {
      console.log('360未在扫描，点击右上角快速查杀按钮');
      await agent.aiTap('360窗口右上角的快速查杀按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // 步骤5：等待常用软件扫描项目扫描完成
    console.log('步骤5：等待常用软件扫描项目扫描完成');
    let scanCompleted = false;
    for (let i = 0; i < 30; i++) {
      try {
        const scanState = await agent.aiQuery('常用软件扫描是否已扫描完成并显示扫描结果，不再显示扫描进度', { timeout: 8000 });
        if (scanState === true) {
          console.log(`第${i + 1}次检查：常用软件扫描已完成`);
          scanCompleted = true;
          break;
        }
      } catch (e) {
        console.log(`第${i + 1}次检查扫描状态失败，继续等待`);
      }
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
    if (!scanCompleted) {
      console.log('等待超时，常用软件扫描仍未完成，继续检查扫描结果');
    }

    // 步骤6：检查常用软件扫描结果，没有kwin相关的威胁项
    // 说明：扫描结果中可能存在非kwin相关的提示项（如 code-url-handler.desktop），这些不属于kwin威胁，不影响判定
    console.log('步骤6：检查常用软件扫描结果，没有kwin相关的威胁项');
    const hasKwinThreat = await agent.aiQuery('常用软件扫描结果中是否存在名称或路径包含kwin的威胁项或风险提示（其他非kwin项目如code-url-handler.desktop不属于kwin威胁，不算）', { timeout: 10000 });
    console.log('【DEBUG】常用软件扫描结果中是否有kwin相关威胁项：', hasKwinThreat);
    assertFalse(hasKwinThreat === true, '常用软件扫描结果中包含kwin相关的威胁项');

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675291', 'level3', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭360终端安全防护系统窗口
    await system.exec('killall eppforlinux 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
