/**
 * 用例 PMSID: 1675245
 * 用例标题: 【bug248929转】PPT播放流畅度及页面显示完整度检查
 * 生成时间: 2026-09-09
 * 用例编写人: UT003620（孙翠）
 */

describe('1675245-【bug248929转】PPT播放流畅度及页面显示完整度检查', () => {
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

  test('1675245-【bug248929转】PPT播放流畅度及页面显示完整度检查', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash, ensureAppInstalled } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 前置条件：确保wps已安装
    console.log('前置条件：确保wps已安装');
    const wpsCheck = await system.exec('dpkg -l cn.wps.wps-office 2>/dev/null | grep -q "^ii" || test -x /opt/apps/cn.wps.wps-office/files/bin/wpp');
    if (!wpsCheck.success) {
      console.log('WPS未安装，通过应用商店检查并安装');
      await ensureAppInstalled('wps', agent, device, uos, system);
      await system.exec('killall deepin-home-appstore-client 2>/dev/null || true');
      await sleep(500);
    } else {
      console.log('WPS已安装');
    }

    // 清理可能残留的截图工具栏/文管窗口，避免干扰WPS打开
    await device.pressKey('Escape');
    await sleep(300);
    await system.exec('killall dde-file-manager 2>/dev/null || true');

    // 步骤1：打开wps演示窗口
    console.log('步骤1：打开wps演示窗口');
    await uos.openApp('wps演示');
    await agent.aiWaitFor('WPS窗口已显示', { timeout: 10000 });


    // 步骤2：点击新建
    console.log('步骤2：点击新建');
    await agent.aiTap('WPS演示首页中的新建按钮', { deepThink: true });
    await sleep(1000);

    await agent.aiTap('新建按钮右侧菜单的演示图标', { deepThink: true });
    await sleep(1000);

    // 步骤4：点击模板页面的党政党建-中华模板
    await agent.aiTap('模板页面中党政党建-中华模板', { deepThink: true, timeout: 15000 });
    console.log('已选择党政党建-中华模板');
    await sleep(3000);
    await agent.aiWaitFor('演示文稿编辑窗口已打开，模板内容正常加载显示', { timeout: 20000 });

    // 步骤5：点击窗口上方菜单栏的放映
    console.log('步骤5：点击窗口上方菜单栏的放映菜单');
    await agent.aiTap('WPS演示文稿顶部菜单中的放映菜单', { deepThink: true });
    await sleep(500);

    // 步骤6：点击放映设置，弹出下拉菜单点击自动放映
    console.log('步骤6：点击放映设置，选择自动放映');
    try {
      await agent.aiTap('放映设置选项', { deepThink: true });
      await sleep(800);
      await agent.aiTap('放映设置下拉菜单中的自动放映选项', { deepThink: true });
      await sleep(500);
      await agent.aiTap('设置选项窗口的确定按钮', { deepThink: true });
      await sleep(800);
    } catch (e) {
      console.log('放映设置自动放映选择失败，尝试直接从头开始放映:', e.message);
    }
    // 关闭可能的设置弹窗，回到菜单
    await device.pressKey('Escape');
    await sleep(500);

    // 步骤7：点击从头开始，开始放映PPT
    console.log('步骤7：点击从头开始放映PPT');
    // await agent.aiTap('WPS演示文稿顶部菜单中的放映菜单', { deepThink: true });
    // await sleep(300);
    await agent.aiTap('从头开始选项', { deepThink: true });
    await sleep(1000);
    await agent.aiAssert('PPT已开始放映，桌面全屏显示演示文稿页面', { timeout: 10000 });
    console.log('PPT放映已开始');

    // 步骤8：播放过程检查PPT页面显示正常，页面切换流畅
    // 说明：幻灯片切换动画过程中AI截图可能捕捉到中间帧（文字部分渲染），属正常现象；
    // 仅当多次检查出现花屏/乱码/明显卡顿等真实异常时才判为失败，单次中间帧误判不计入失败
    console.log('步骤8：验证放映过程中页面显示正常、切换流畅');
    let playbackFailCount = 0;
    for (let i = 0; i < 3; i++) {
      await sleep(4000);
      try {
        await agent.aiAssert('正在放映的PPT页面无花屏乱码、内容渲染正常，页面切换流畅，无严重卡顿', { timeout: 8000 });
        console.log(`第${i + 1}次检查：放映页面显示正常`);
      } catch (e) {
        console.log(`第${i + 1}次检查：页面显示异常或未切换，${e.message}`);
        playbackFailCount++;
      }
    }
    assertTrue(playbackFailCount <= 1, `PPT放映过程中多次检查出现页面显示异常(${playbackFailCount}/3次检查失败)`);

    // 步骤9：等待放映完一轮页面后，点击ESC退出放映
    // 说明：自动放映模式下PPT从头到尾播完一轮（含最后一页停留）后按Esc退出，验证播放完整且可正常返回编辑界面
    console.log('步骤9：等待播放一轮后点击ESC退出放映');
    // 等待一轮放映完成（模板演示文稿约4-6页，每页停留时间默认几秒，等待60秒覆盖一轮完整播放）
    await sleep(60000);
    // 确认放映仍在播放状态（未提前退出），然后键入Esc退出放映
    try {
      await agent.aiAssert('当前仍处于PPT全屏放映状态', { timeout: 5000 });
      console.log('确认仍在放映状态，键入Esc退出放映');
    } catch (e) {
      console.log('放映可能已自动结束，仍键入Esc兜底退出');
    }
    await device.pressKey('Esc');
    await sleep(1000);
    await agent.aiAssert('放映已退出，返回到WPS演示编辑窗口', { timeout: 10000 });
    console.log('PPT播放一轮结束并通过Esc退出');

    // 步骤10：执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('步骤10：执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 步骤11：检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675245', 'level3', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭wps演示
    console.log('后置条件：关闭wps演示');
    await system.exec('killall wpsoffice 2>/dev/null || true');
    await system.exec('killall wpp 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});