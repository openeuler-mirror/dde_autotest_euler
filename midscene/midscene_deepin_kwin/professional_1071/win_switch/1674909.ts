/**
 * 用例 PMSID: 1674909
 * 用例标题: 窗口切换器退出
 * 生成时间: 2026-07-20 14:00:52
 * 用例编写人: UT006415（孙忻心）
 */

describe('1674909-窗口切换器退出', () => {
  beforeAll(async ({ uos, agent }) => {
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });

  test('1674909-窗口切换器退出', async ({ device, agent, uos }) => {
    // 步骤1：打开两个看图窗口
    await uos.openApp("看图");
    await uos.openApp("看图");
    await agent.aiAssert("看图可正常打开两个窗口");

    // 步骤2：键入快捷键，松开快捷键，退出窗口切换器
    // 2.1 Alt+Tab
    await device.keyDown("Alt");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await device.keyUp("Alt");
    await agent.aiWaitFor("底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    // 2.2 Alt+Shift+Tab
    await device.keyDown("Alt", "Shift");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await device.keyUp("Alt", "Shift");
    await agent.aiWaitFor("底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    // 2.3 Alt+`
    await device.keyDown("Alt");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiTap("看图窗口");
    await device.pressKey("`");
    await device.keyUp("Alt");
    await agent.aiWaitFor("底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    // 2.4 Alt+Shift+`
    await device.keyDown("Alt", "Shift");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiTap("看图窗口");
    await device.pressKey("Shift", "`");
    await device.keyUp("Alt", "Shift");
    await agent.aiWaitFor("底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    // 步骤3：键入快捷键，鼠标点击空白处，退出窗口切换器，桌面窗口状态不变
    // 3.1 Alt+Tab
    await device.keyDown("Alt");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiTap("屏幕空白处");
    await agent.aiWaitFor("底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiAssert("桌面新增两个图片查看窗口，窗口之间存在遮挡");

    // 3.2 Alt+Shift+Tab
    await device.keyDown("Alt", "Shift");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiTap("屏幕空白处");
    await agent.aiWaitFor("底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiAssert("桌面新增两个图片查看窗口，窗口之间存在遮挡");

    // 3.3 Alt+`
    await device.keyDown("Alt");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiTap("看图窗口");
    await device.pressKey("`");
    await agent.aiTap("屏幕空白处");
    await agent.aiWaitFor("底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiAssert("桌面新增两个图片查看窗口，窗口之间存在遮挡");

    // 3.4 Alt+Shift+`
    await device.keyDown("Alt", "Shift");
    await device.pressKey("Tab");
    await agent.aiWaitFor("窗口切换器已显示", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiTap("看图窗口");
    await device.pressKey("Shift", "`");
    await agent.aiTap("屏幕空白处");
    await agent.aiWaitFor("底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await agent.aiAssert("桌面新增两个图片查看窗口，窗口之间存在遮挡");
  }, { timeout: 600000, tags: ['1674909', 'level4', 'professional_1071', 'win_switch'] });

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
