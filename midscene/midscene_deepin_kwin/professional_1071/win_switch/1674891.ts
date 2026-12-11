/**
 * 用例 PMSID: 1674891
 * 用例标题: 窗口切换器均衡模式属性展示
 * 生成时间: 2026-07-20 14:00:52
 * 用例编写人: UT006415（孙忻心）
 */

describe('1674891-窗口切换器均衡模式属性展示', () => {
  beforeAll(async ({ uos, agent }) => {
    await uos.showDesktop();
    await uos.openApp('控制中心');
    await agent.aiWaitFor('控制中心的系统设置已打开');

    await agent.aiTap('左侧个性化');
    await agent.aiAssert("打开个性化页面，右侧设置列表有'窗口效果'选项");

    await agent.aiTap('右侧设置列表窗口效果');
    await agent.aiAssert('显示有均衡选项');

    await agent.aiTap('界面效果区域中的"均衡"选项');
    await agent.aiAssert('均衡选项被选中');

    await uos.closeCurrentWindow();
    await agent.aiAssert("控制中心已关闭");
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });

  test('1674891-窗口切换器均衡模式属性展示', async ({ device, agent, uos }) => {
    await uos.openApp("终端");
    await uos.openApp("文件管理器");
    await uos.openApp("文本编辑器");
    await uos.openApp("控制中心");
    await uos.openApp("计算器");
    await uos.openApp("相册");
    await uos.openApp("音乐");
    await uos.openApp("日历");
    await uos.openApp("画板");
    await uos.openApp("看图");

    await device.keyDown('Alt');
    await device.pressKey('Tab');
    await agent.aiWaitFor('屏幕底部窗口切换器已打开', {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    for (let i = 0; i < 8; i++) {
      await device.pressKey('Tab');
    };

    await agent.aiAssert("窗口切换器中的应用从左向右依次切换，被蓝色边框选中的窗口完整显示在切换器中，最右侧其他超出屏幕宽度的缩略图窗口显示被遮挡");

    await device.pressKey('Alt', 'Tab');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    await device.keyUp('Alt');
  }, { timeout: 600000, tags: ['1674891', 'level2', 'professional_1071', 'win_switch'] });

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
