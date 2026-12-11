/**
 * 用例 PMSID: 1675231
 * 用例标题: 【bug251531转】应用内移动鼠标，查看鼠标状态
 * 生成时间: 2026-09-07
 * 用例编写人: UT003620（孙翠）
 */

describe('1675231-【bug251531转】应用内移动鼠标，查看鼠标状态', () => {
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

  test('1675231-【bug251531转】应用内移动鼠标，查看鼠标状态', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：打开浏览器
    console.log('步骤1：打开浏览器');
    await uos.openApp('浏览器');
    await agent.aiWaitFor('浏览器窗口已显示', { timeout: 10000 });

    // 步骤2：操作鼠标在浏览器窗口频繁随机移动1分钟，鼠标移动效果正常无明显延迟或者拖尾情况
    console.log('步骤2：操作鼠标在浏览器窗口频繁随机移动1分钟');
    await agent.aiAction('将鼠标移动到浏览器窗口中间位置', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));

    // 获取屏幕分辨率，在浏览器窗口区域内随机移动鼠标1分钟
    const screenResult = await system.exec('xdotool getdisplaygeometry');
    const screenParts = screenResult.stdout.trim().split(/\s+/);
    const screenWidth = parseInt(screenParts[0]);
    const screenHeight = parseInt(screenParts[1]);

    const mouseMoveEndTime = Date.now() + 60000; // 持续1分钟
    while (Date.now() < mouseMoveEndTime) {
      const rx = Math.floor(Math.random() * (screenWidth - 300)) + 150;
      const ry = Math.floor(Math.random() * (screenHeight - 300)) + 150;
      await system.exec(`xdotool mousemove ${rx} ${ry}`);
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    console.log('鼠标在浏览器窗口频繁随机移动1分钟完成');

    // 步骤3：验证鼠标移动效果正常，无明显延迟或者拖尾情况
    console.log('步骤3：验证鼠标移动效果正常，无明显延迟或拖尾');
    await agent.aiAssert('鼠标在浏览器窗口内移动正常，无明显延迟或拖尾情况，界面显示正常', { timeout: 5000 });

    // 步骤4：检查桌面是否有测试视频文件，如果没有则从 resources 拷贝到桌面
    console.log('步骤4：检查桌面是否有测试视频文件');
    const srcVideo = `${process.cwd()}/apps/midscene_deepin_kwin/resources/十二生肖_1920x1080_30FPS_44kHz.mp4`;
    const desktopVideo = `~/Desktop/十二生肖_1920x1080_30FPS_44kHz.mp4`;
    const checkFile = await system.exec(`ls ${desktopVideo}`);
    if (!checkFile.success) {
      console.log('桌面上未找到视频文件，从 resources 拷贝到桌面');
      await system.exec(`cp ${srcVideo} ~/Desktop/`);
      console.log('拷贝结果:', (await system.exec(`ls ${desktopVideo}`)).success);
    } else {
      console.log('桌面上已存在视频文件，无需拷贝');
    }

    // 步骤5：打开影院播放视频
    console.log('步骤5：打开影院播放视频');
    await uos.openApp('影院');
    await agent.aiWaitFor('影院窗口已显示', { timeout: 5000 });
    await agent.aiAction('在影院窗口内打开桌面上的十二生肖_1920x1080_30FPS_44kHz.mp4视频文件并播放', { deepThink: true, timeout: 15000 });
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiWaitFor('影院窗口正在播放视频', { timeout: 10000 });

    // 步骤6：播放视频过程中，从启动器打开文本编辑器窗口
    // 说明：原通过桌面右键新建文本文档流程繁琐易受桌面图标干扰，改为直接从启动器打开文本编辑器
    console.log('步骤6：播放视频过程中，从启动器打开文本编辑器窗口');
    await uos.openApp('文本编辑器');
    await agent.aiWaitFor('文本文档编辑窗口已显示', { timeout: 10000 });

    // 步骤7：鼠标移动到文本文档窗口空白处，鼠标显示正常，无闪烁现象
    console.log('步骤7：鼠标移动到文本文档窗口空白处，验证鼠标显示正常无闪烁');
    await agent.aiAction('将鼠标移动到文本文档编辑窗口的空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('鼠标移动到文本文档窗口空白处显示正常，无闪烁现象，窗口界面显示正常', { timeout: 5000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675231', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭浏览器、影院、文本编辑器窗口
    await system.exec('killall browser 2>/dev/null || true');
    await system.exec('killall deepin-movie 2>/dev/null || true');
    await system.exec('killall deepin-editor 2>/dev/null || true');
    // 清理桌面上的测试视频文件和新建的文本文件
    await system.exec('rm -f ~/Desktop/十二生肖_1920x1080_30FPS_44kHz.mp4 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
