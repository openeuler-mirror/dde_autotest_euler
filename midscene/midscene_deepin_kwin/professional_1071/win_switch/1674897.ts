/**
 * 用例 PMSID: 1674897
 * 用例标题: 【x11】窗口切换器最佳性能属性展示
 * 生成时间: 2026-07-22 14:00:52
 * 用例编写人: UT006415（孙忻心）
 */

describe('1674897-【x11】窗口切换器最佳性能属性展示', () => {
  beforeAll(async ({ uos, agent }) => {
    await uos.showDesktop();
    await uos.setWindowEffect("最佳性能");
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });

  test('1674897-【x11】窗口切换器最佳性能属性展示', async ({ device, agent, uos }) => {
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
    await agent.aiWaitFor('在屏幕居中位置，窗口切换器已打开,显示应用图标缩略图', {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });

    for (let i = 0; i < 8; i++) {
      await device.pressKey('Tab');
    };

    await agent.aiAssert("窗口切换器中的应用从左向右依次切换，被选中的窗口显示黑色底色");

    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕居中位置，不会显示应用图标缩略图", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
  }, { timeout: 600000, tags: ['1674897', 'level2', 'professional_1071', 'win_switch'] });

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
