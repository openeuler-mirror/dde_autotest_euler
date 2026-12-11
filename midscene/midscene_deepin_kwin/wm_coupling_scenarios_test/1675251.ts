/**
 * 用例 PMSID: 1675251
 * 用例标题: 【237629bug转】Dock已打开窗口，hover气泡预览窗口
 * 生成时间: 2026-09-07
 * 用例编写人: UT003620（孙翠）
 */

describe('1675251-【237629bug转】Dock已打开窗口，hover气泡预览窗口', () => {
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

  test('1675251-【237629bug转】Dock已打开窗口，hover气泡预览窗口', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：打开控制中心并最小化
    console.log('步骤1：打开控制中心并最小化');
    await uos.openApp('控制中心');
    // 说明：控制中心界面显示为"系统设置"，AI视觉识别窗口名为"系统设置窗口"，故用此描述
    await agent.aiWaitFor('系统设置窗口已显示', { timeout: 3000 });
    await agent.aiTap('系统设置窗口右上角"-"号的最小化按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiAssert('桌面上不显示系统设置窗口', { timeout: 3000 });

    // 步骤2：鼠标移入到任务栏控制中心的应用图标上，应用图标上方显示预览窗口
    // 说明：aiHover落点漂移导致鼠标未停在任务栏图标上（曾落点屏幕中部），
    // 改用aiAction描述悬停动作（与1675283任务栏图标悬停一致），失败则重试
    console.log('步骤2：鼠标移入任务栏控制中心应用图标上，显示预览窗口');
    let previewShown = false;
    for (let attempt = 0; attempt < 3 && !previewShown; attempt++) {
      try {
        await agent.aiAction('将鼠标移动到任务栏上控制中心的应用图标上并悬停', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1000));
        await agent.aiAssert('任务栏控制中心应用图标上方显示预览窗口', { timeout: 3000 });
        previewShown = true;
      } catch (e) {
        console.log(`预览窗口未显示，重试 (第${attempt + 1}次)`);
        await system.exec('xdotool mousemove 960 1040');
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    assertTrue(previewShown, '任务栏控制中心应用图标上方未显示预览窗口');

    // 步骤3：鼠标hover到预览窗口上，桌面显示控制中心窗口
    console.log('步骤3：鼠标hover到预览窗口上，桌面显示控制中心窗口');
    await agent.aiHover('控制中心应用图标上方的预览窗口', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('桌面显示系统设置窗口', { timeout: 3000 });

    // 步骤4：鼠标从预览窗口移开，预览窗口消失，桌面不显示控制中心窗口
    console.log('步骤4：鼠标从预览窗口移开，预览窗口消失，桌面不显示控制中心窗口');
    await agent.aiHover('任务栏下方的桌面空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('控制中心预览窗口已消失，桌面上不显示系统设置窗口', { timeout: 3000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675251', 'level4', 'wm_coupling_scenarios_test'] });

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
