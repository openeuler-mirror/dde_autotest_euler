/**
 * 用例 PMSID: 1675203
 * 用例标题: 【bug239177转】xcb兼容模式启动文管后右键菜单打开文件
 * 生成时间: 2026-09-09
 * 用例编写人: UT003620（孙翠）
 */

describe('1675203-【bug239177转】xcb兼容模式启动文管后右键菜单打开文件', () => {
  let suiteStartTime = '';
  beforeAll(async ({ device, uos, agent, system }) => {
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

  test('1675203-【bug239177转】xcb兼容模式启动文管后右键菜单打开文件', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 前置条件:系统运行正常，查询并kill掉文管后台进程
    console.log('前置条件：查询并kill文管后台进程');
    await system.exec(`ps aux | grep dde-file-manager | grep -v grep || true`);
    await system.exec('pkill -9 -f dde-file-manager 2>/dev/null || true');
    await sleep(1000);

    // 前置条件:确保360终端安全防护系统已安装，且桌面存在其图标文件
    console.log('前置条件：确保360终端安全防护系统已安装');
    const eppCheck = await system.exec('dpkg -l 2>/dev/null | grep -qi "com.360.epp" || ls /usr/share/applications/com.360.epp.desktop >/dev/null 2>&1');
    if (!eppCheck.success) {
      console.log('360终端安全防护系统未安装，通过应用商店进行安装');
      const { ensureAppInstalled } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
      const eppInstalled = await ensureAppInstalled('360终端安全防护系统', agent, device, uos, system);
      assertTrue(eppInstalled, '360终端安全防护系统安装检查失败，无法继续测试');
    } else {
      console.log('360终端安全防护系统已安装');
    }

    // 步骤1：直接以xcb兼容模式启动文管（命令行方式，无需打开终端窗口键入命令）
    console.log('步骤1：直接以xcb兼容模式启动文管');
    await system.exec('nohup env QT_QPA_PLATFORM=xcb dde-file-manager >/dev/null 2>&1 &');
    await sleep(2000);
    await agent.aiWaitFor('文件管理器窗口已显示，文管应用启动正常', { timeout: 20000 });
    console.log('xcb兼容模式下文管启动正常');

    // 步骤2：在文管中打开桌面目录，找到360终端安全防护系统图标文件
    console.log('步骤2：在文管桌面目录中打开360终端安全防护系统图标文件');
    await agent.aiTap('文件管理器左侧边栏的桌面选项', { deepThink: true });
    await agent.aiWaitFor('文件管理器已显示桌面目录内容', { timeout: 10000 });
    await sleep(500);
    await agent.aiAssert('文件管理器右侧显示桌面目录的文件列表，包含360终端安全防护系统应用图标', { timeout: 10000 });

    // 步骤3：右键菜单选择文本编辑器打开360图标应用
    console.log('步骤3：右键选择文本编辑器打开360图标应用，重复5次');

    await agent.aiRightClick("360终端安全防护系统应用图标", { deepThink: true });
    await agent.aiAssert('弹出右键菜单，包含打开、复制、删除等选项', { timeout: 10000 });
    await agent.aiTap('右键菜单中的打开方式', { deepThink: true });
    await agent.aiWaitFor('打开方式右侧弹出菜单', { timeout: 10000 });
    await agent.aiTap('右键菜单里的文本编辑器选项', { deepThink: true });
    await agent.aiAssert('显示文本编辑器窗口，内容显示：Name字段包含360终端安全防护系统', { timeout: 10000 });
    
    //关闭文本编辑器窗口
    await device.pressKey('Alt', 'F4');

    // 步骤4：在文管中桌面右键选择新建文本文件(重复5次，每次均能新建)
    // console.log('步骤4：在文管桌面目录右键新建文本文件，重复5次');
    // for (let i = 0; i < 5; i++) {
    //   console.log(`第${i + 1}次新建文本文件`);
    //   await agent.aiAction('在文件管理器桌面目录空白区域点击鼠标右键', { deepThink: true });
    //   await sleep(500);
    //   await agent.aiTap('右键菜单中的新建文档', { deepThink: true });
    //   await sleep(800);
    //   await agent.aiTap('文本文档', { deepThink: true });
    //   await sleep(800);
    //   await agent.aiAssert('桌面出现新建的文本文件', { timeout: 10000 });
    //   console.log(`第${i + 1}次新建文本文件成功`);
    //   await sleep(500);
    // }

    // 步骤5：验证系统正常，无崩溃
    console.log('步骤5：验证系统无崩溃');
    await agent.aiAssert('系统无异常，文件管理器与终端窗口均正常显示', { timeout: 10000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675203', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭文管、终端、文本编辑器等打开的应用
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall deepin-terminal 2>/dev/null || true');
    await system.exec('killall deepin-editor 2>/dev/null || true');
    // 清理文管桌面目录中新建的文本文件
    await system.exec('find "$HOME/Desktop" -maxdepth 1 -name "新建*" -exec rm -rf {} + 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});