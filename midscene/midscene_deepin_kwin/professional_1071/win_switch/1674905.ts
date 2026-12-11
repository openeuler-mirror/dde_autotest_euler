/**
 * 用例 PMSID: 1674905
 * 用例标题: 窗口切换窗口器滑动效果
 * 生成时间: 2026-07-20 14:00:52
 * 用例编写人: UT006415（孙忻心）
 */

describe('1674905-窗口切换窗口器滑动效果', () => {
  beforeAll(async ({ uos, agent }) => {
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });

  test('1674905-窗口切换窗口器滑动效果', async ({ device, agent, uos }) => {
    await uos.openApp("终端");
    await uos.openApp("文件管理器");
    await uos.openApp("文本编辑器");
    await uos.openApp("控制中心");
    await uos.openApp("计算器");
    await uos.openApp("画板");
    await uos.openApp("日历");
    await uos.openApp("相册");
    await uos.openApp("音乐");

    await uos.openApp("看图");
    await uos.openApp("看图");

    await device.keyDown("Alt");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    for (let i = 0; i < 10; i++) {
      await device.pressKey("Tab");
    }

    await agent.aiAssert("窗口切换器中被蓝色边框选中的窗口完整显示在切换器中，没有内容显示不全的情况");

    await device.keyUp("Alt");
    await agent.aiWaitFor("底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    await device.keyDown("Alt");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    await agent.aiTap("看图窗口缩略图");
    await agent.aiAssert("底部任务窗口预览中，'看图'窗口被蓝色边框高亮选中");

    for (let i = 0; i < 4; i++) {
      await device.pressKey('`');
    }

    await agent.aiAssert("按`键后，窗口切换器在看图的2个窗口之间循环切换");
  }, { timeout: 600000, tags: ['1674905', 'level1', 'professional_1071', 'win_switch'] });

  afterEach(async ({ device }) => {
    // 每个测试后的清理
  });

  afterAll(async ({ device, uos, agent, system }) => {
    await device.releaseAllKeys();
    const apps = ['deepin-terminal', 'dde-file-manager', 'deepin-editor',
      'dde-control-center', 'deepin-calculator', 'deepin-draw',
      'dde-calendar', 'deepin-image-viewer', 'deepin-album', 'deepin-music'];
    for (const app of apps) {
      await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    }
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await uos.setWindowEffect("最佳视觉");
    await cleanDesktopEnvironment(device, uos, agent);
  });
});
