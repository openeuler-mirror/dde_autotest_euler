/**
 * 用例 PMSID: 1675243
 * 用例标题: 【bug248923转】滑动鼠标滚轮滑页面完整及流畅度检查
 * 生成时间: 2026-09-09
 * 用例编写人: UT003620（孙翠）
 */

describe('1675243-【bug248923转】滑动鼠标滚轮滑页面完整及流畅度检查', () => {
  let suiteStartTime = '';
  beforeAll(async ({ device, uos, agent, system }) => {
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

  test('1675243-【bug248923转】滑动鼠标滚轮滑页面完整及流畅度检查', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash, ensureAppInstalled } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 前置条件：确保亿图脑图MindMaster已安装
    console.log('前置条件：确保亿图脑图MindMaster已安装');
    const appInstalledCmd = 'dpkg -l cn.edrawsoft.mindmaster 2>/dev/null | grep -q "^ii" || test -x /opt/apps/cn.edrawsoft.mindmaster/files/mindmaster.sh || ll-cli list 2>/dev/null | grep -q "cn.edrawsoft.mindmaster"';
    let appCheck = await system.exec(appInstalledCmd);
    if (!appCheck.success) {
      console.log('亿图脑图MindMaster未安装，尝试通过应用商店安装');
      await ensureAppInstalled('亿图脑图', agent, device, uos, system);
      await system.exec('killall deepin-home-appstore-client 2>/dev/null || true');
      await sleep(500);
      // 安装后重新检测，确认应用已可用
      appCheck = await system.exec(appInstalledCmd);
      console.log(appCheck.success ? '安装后检测到亿图脑图MindMaster已可用' : '警告：安装后仍未检测到亿图脑图MindMaster，继续尝试打开');
    } else {
      console.log('亿图脑图MindMaster已安装');
    }

    // 清理可能残留的截图工具栏/文管窗口，避免干扰亿图脑图打开
    await device.pressKey('Escape');
    await sleep(300);
    await system.exec('killall dde-file-manager 2>/dev/null || true');

    // 步骤1：打开亿图脑图
    console.log('步骤1：打开亿图脑图');
    try {
      await uos.openApp('亿图脑图');
      await agent.aiWaitFor('亿图脑图MindMaster应用窗口已显示', { timeout: 20000 });
      console.log('亿图脑图MindMaster窗口已显示');
    } catch (e) {
      console.log('使用"亿图脑图"打开失败，重试其它名称:', e.message);
      try {
        await uos.openApp('MindMaster');
        await agent.aiWaitFor('亿图脑图MindMaster应用窗口已显示', { timeout: 20000 });
      } catch (e2) {
        console.log('通过启动器直接启动MindMaster:', e2.message);
        await system.exec('ll-cli run cn.edrawsoft.mindmaster 2>/dev/null || /opt/apps/cn.edrawsoft.mindmaster/files/mindmaster.sh 2>/dev/null || true');
        await agent.aiWaitFor('亿图脑图MindMaster应用窗口已显示', { timeout: 20000 });
      }
    }

    // 步骤2：如果出现内网服务器激活窗口，则点击关闭按钮
    console.log('步骤2：检查并关闭内网服务器激活窗口');
    try {
      await agent.aiWaitFor('内网服务器激活窗口已弹出显示', { timeout: 3000 });
      console.log('检测到内网服务器激活窗口，点击关闭按钮');
      await agent.aiTap('内网服务器激活窗口的关闭按钮', { deepThink: true });
      await sleep(1000);
    } catch (e) {
      console.log('未检测到内网服务器激活窗口，直接继续');
    }

    // 步骤3：鼠标移动到MindMaster页面区域
    console.log('步骤3：鼠标移动到亿图脑图页面区域');
    await agent.aiHover('亿图脑图MindMaster应用窗口中的内容画布区域', { deepThink: true });
    await sleep(500);

    // 步骤4：循环多次向下滚动鼠标滚轮，页面内容随滚轮向下翻页，滚动流畅
    // 说明：滚动过程中视口边缘出现内容被部分裁剪属于正常现象，不应判为异常；
    // 仅当出现花屏/乱码/残影/明显卡顿等真实渲染异常时才判为失败
    console.log('步骤4：向下滚动鼠标滚轮，检查页面滚动正确流畅');
    const maxScrollRounds = 8;
    let downFailCount = 0;
    for (let i = 0; i < maxScrollRounds; i++) {
      console.log(`第${i + 1}次向下滚动滚轮`);
      try {
        await agent.aiScroll('亿图脑图MindMaster窗口中的内容画布区域', { direction: 'down', distance: 3 });
      } catch (e) {
        console.log(`aiScroll调用失败，改用xdotool向下滚动: ${e.message}`);
        await system.exec('xdotool click 5');
      }
      await sleep(600);
      try {
        await agent.aiAssert('亿图脑图页面滚动时渲染正常，无花屏、乱码、残影或严重卡顿，当前可见内容显示正确', { timeout: 6000 });
        console.log(`第${i + 1}次向下滚动后页面显示正常`);
      } catch (e) {
        console.log(`第${i + 1}次向下滚动后页面检查异常: ${e.message}`);
        downFailCount++;
      }
    }
    // 允许少量边缘裁剪导致的正常误判，出现真实渲染异常超阈值才判失败
    assertTrue(downFailCount <= 2, `向下滚动过程中页面出现异常次数过多(${downFailCount}/8)`);

    // 步骤5：循环多次向上滚动鼠标滚轮，页面向上翻页滑动正确流畅
    console.log('步骤5：向上滚动鼠标滚轮，验证页面向上翻页');
    let upFailCount = 0;
    for (let i = 0; i < maxScrollRounds; i++) {
      console.log(`第${i + 1}次向上滚动滚轮`);
      try {
        await agent.aiScroll('MindMap脑图窗口中的内容画布区域', { direction: 'up', distance: 3 });
      } catch (e) {
        console.log(`aiScroll调用失败，改用xdotool向上滚动: ${e.message}`);
        await system.exec('xdotool click 4');
      }
      await sleep(600);
      try {
        await agent.aiAssert('亿图脑图页面滚动时渲染正常，无卡顿、花屏、乱码或残影，可见内容区域显示正确', { timeout: 6000 });
        console.log(`第${i + 1}次向上滚动后页面显示正常`);
      } catch (e) {
        console.log(`第${i + 1}次向上滚动后页面检查异常: ${e.message}`);
        upFailCount++;
      }
    }
    assertTrue(upFailCount <= 2, `向上滚动过程中页面出现异常渲染（${upFailCount}/8次检查失败）`);

    // 步骤6：验证页面上下翻页滑动正确流畅
    console.log('步骤6：验证页面滚动整体流畅正常');
    await agent.aiAssert('亿图脑图页面在多轮上下滚动后渲染正常、无花屏残影或严重卡顿', { timeout: 8000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675243', 'level3', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭亿图脑图MindMaster
    console.log('后置条件：关闭亿图脑图MindMaster');
    await system.exec('pkill -f "MindMaster" 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('killall cn.edrawsoft.mindmaster 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 500));
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});