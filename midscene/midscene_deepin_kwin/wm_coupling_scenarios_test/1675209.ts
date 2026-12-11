/**
 * 用例 PMSID: 1675209
 * 用例标题: 【bug243457转】拖动桌面文件到任务栏应用图标上释放
 * 生成时间: 2026-09-09
 * 用例编写人: UT003620（孙翠）
 */

describe('1675209-【bug243457转】拖动桌面文件到任务栏应用图标上释放', () => {
  let suiteStartTime = '';
  beforeAll(async ({ device, uos, agent, system }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    // 前置条件：设置窗口特效为最佳视觉，保证拖拽过程显示流畅
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1675209-【bug243457转】拖动桌面文件到任务栏应用图标上释放', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 前置条件：打开文管、控制中心、终端、浏览器、wps、微信，均最小化或者显示桌面
    // 说明：打开的应用会在任务栏上生成对应图标，供后续拖拽操作作为拖放目标
    console.log('前置条件：打开文管、控制中心、终端、浏览器、wps、微信');
    const appOpenList = [
      { name: '文件管理器', windowDesc: '文件管理器窗口已显示' },
      { name: '控制中心', windowDesc: '控制中心窗口已显示' },
      { name: '终端', windowDesc: '终端窗口已显示' },
      { name: '浏览器', windowDesc: '浏览器窗口已显示' },
    ];
    for (const app of appOpenList) {
      try {
        await uos.openApp(app.name);
        await agent.aiWaitFor(app.windowDesc, { timeout: 20000 });
      } catch (e) {
        console.log(`${app.name}打开失败（不阻断，仅记录）:`, e.message);
      }
      await uos.showDesktop();
      await sleep(500);
    }
    // wps 与微信为非自研应用，打开后窗口形态各异，仅确保进程拉起并出现在任务栏
    for (const appName of ['wps', '微信']) {
      try {
        console.log(`打开应用: ${appName}`);
        await uos.openApp(appName);
        await sleep(3000);
      } catch (e) {
        console.log(`${appName}打开失败（不阻断）:`, e.message);
      }
      await uos.showDesktop();
      await sleep(500);
    }
    // 最终统一显示桌面，确保所有应用窗口均已最小化
    await uos.showDesktop();
    await sleep(1000);

    // 步骤1：在桌面创建文本文件
    console.log('步骤1：在桌面创建文本文件');
    await system.exec('rm -f /home/uos/Desktop/测试拖拽文件.txt 2>/dev/null || true');
    await system.exec('touch /home/uos/Desktop/测试拖拽文件.txt');
    await sleep(1000);

    // 步骤2：定位桌面文本文件图标位置，作为拖拽起点
    console.log('步骤2：定位桌面文本文件图标位置');
    await agent.aiHover('桌面上的测试拖拽文件.txt文本文件图标', { deepThink: true });
    await sleep(300);
    const srcPosResult = await system.exec('xdotool getmouselocation');
    const srcPosMatch = srcPosResult.stdout.match(/x:(\d+)\s+y:(\d+)/);
    const srcX = srcPosMatch ? parseInt(srcPosMatch[1]) : Math.floor(1920 / 2);
    const srcY = srcPosMatch ? parseInt(srcPosMatch[2]) : 700;
    console.log(`桌面文件图标位置: (${srcX}, ${srcY})`);
    // 用xdotool重新定位鼠标，确保与系统状态同步
    await system.exec(`xdotool mousemove ${srcX} ${srcY}`);
    await sleep(300);

    // 步骤3：定位任务栏上控制中心的应用图标位置，作为拖放目标
    console.log('步骤3：定位任务栏上控制中心的应用图标位置');
    await agent.aiHover('任务栏上控制中心的应用图标', { deepThink: true });
    await sleep(300);
    const dstPosResult = await system.exec('xdotool getmouselocation');
    const dstPosMatch = dstPosResult.stdout.match(/x:(\d+)\s+y:(\d+)/);
    const dstX = dstPosMatch ? parseInt(dstPosMatch[1]) : Math.floor(1920 / 2);
    const dstY = dstPosMatch ? parseInt(dstPosMatch[2]) : 1050;
    console.log(`控制中心图标位置: (${dstX}, ${dstY})`);

    // 步骤4：按住左键，将桌面文本文件图标拖拽到任务栏控制中心图标处并释放
    console.log('步骤4：拖拽桌面文本文件图标到任务栏控制中心图标处释放');
    try {
      await system.exec(`xdotool mousemove ${srcX} ${srcY}`);
      await sleep(300);
      await system.exec('xdotool mousedown 1');
      await sleep(300);

      // 分步移动鼠标，模拟真实拖拽过程
      const steps = 12;
      const dx = Math.floor((dstX - srcX) / steps);
      const dy = Math.floor((dstY - srcY) / steps);
      for (let j = 1; j <= steps; j++) {
        const moveX = srcX + dx * j;
        const moveY = srcY + dy * j;
        await system.exec(`xdotool mousemove ${moveX} ${moveY}`);
        await sleep(50);
      }
      // 确保最终准确到达任务栏控制中心图标处
      await system.exec(`xdotool mousemove ${dstX} ${dstY}`);
      await sleep(600);

      // 释放左键，完成拖拽
      await system.exec('xdotool mouseup 1');
      console.log('已在控制中心图标处释放左键，拖拽完成');
    } finally {
      await system.exec('xdotool mouseup 1');
      console.log('鼠标左键已确保释放');
    }
    await sleep(1000);

    // 步骤5：验证拖拽后桌面显示正常，无崩溃
    console.log('步骤5：验证拖拽后桌面显示正常，无崩溃');
    await agent.aiAssert('拖拽文件释放后，系统桌面、任务栏显示正常，未出现应用崩溃或者窗口消失异常', { timeout: 10000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

    // 清理桌面测试文件，避免残留
    await system.exec('rm -f /home/uos/Desktop/测试拖拽文件.txt 2>/dev/null || true');

  }, { timeout: 1800000, tags: ['1675209', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭文管、控制中心、终端、浏览器、wps、微信
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await system.exec('killall deepin-terminal 2>/dev/null || true');
    await system.exec('killall browser 2>/dev/null || true');
    await system.exec('killall wpsoffice 2>/dev/null || true');
    await system.exec('killall wps 2>/dev/null || true');
    await system.exec('killall wechat 2>/dev/null || true');
    await system.exec('killall WeChat 2>/dev/null || true');
    // 清理桌面测试文件
    await system.exec('rm -f /home/uos/Desktop/测试拖拽文件.txt 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});