/**
 
 * 用例 PMSID: 1672083
 * 用例标题：多任务视图下截图后查看文件
 * 生成时间: 2026-09-16 17:00:00
 * 用例编写人: UT006343（杨丹丹）
 */

describe('1672083-多任务视图下截图后查看文件', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672083-多任务视图下截图后查看文件', async ({ device, agent, uos, system }) => {
    // ========== 前置条件：进入多任务视图界面 ==========
    console.log('前置条件：进入多任务视图界面');
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor('多任务视图已显示');

    // ========== 步骤1：Ctrl+Alt+A调起截图，选择区域后点击保存截图，检查弹出的截图完成横幅通知 ==========
    console.log('步骤1：Ctrl+Alt+A调起截图，选择区域后点击保存截图，检查截图完成横幅通知');
    await device.pressKey('Ctrl', 'Alt', 'a');
    await agent.aiAssert("窗口展示正常，多任务视图模式正常");
    await agent.aiTap("桌面空白处");
    await device.pressKey('Enter');

    // 点击对号按钮保存截图
    console.log('点击对号按钮保存截图');
    await agent.aiTap('截图面板上的对号确认按钮', { deepThink: true });

    // 检查弹出的截图完成横幅通知显示正常（显示清晰，有背景模糊效果）
    console.log('检查截图完成横幅通知显示正常');
    await agent.aiAsyncAssert('桌面右下角弹出截图完成横幅通知，显示清晰，有背景模糊效果', {
      startCount: 20,      // 启动多次密集检查
      intervalMs: 100,     // 每次间隔 100ms
      initialDelayMs: 200, // 首次检查延迟 200ms
    });

    // ========== 步骤2：在弹出横幅通知时，点击【查看】按钮，退出多任务视图并打开图片 ==========
    console.log('步骤2：在截图完成横幅通知出现时，点击【查看】按钮');
    await device.pressKey('Ctrl', 'Alt', 'A');
    await agent.aiWaitFor('截图区域已显示');
    await agent.aiTap('截图框选区域', { deepThink: true });
    await agent.aiWaitFor('截图面板已显示');
    await agent.aiTap('截图面板上的对号确认按钮', { deepThink: true });

    // 等待横幅通知出现，点击【查看】按钮
    await agent.aiWaitFor('截图完成横幅通知已显示', { timeout: 10000 });
    await agent.aiTap('截图完成横幅通知中的查看按钮', { deepThink: true });

    // 预期：退出多任务视图，桌面打开截图文件（图片查看器）
    console.log('预期：退出多任务视图，桌面打开截图文件');
    await agent.aiWaitFor('多任务视图已退出，回到桌面');
    await agent.aiWaitFor('图片查看器已打开，显示刚保存的截图文件', { timeout: 10000 });

    // 关闭图片查看器，为下一步骤做准备
    await device.pressKey('Esc');
    await new Promise(resolve => setTimeout(resolve, 500));

    // ========== 步骤3：再次进入多任务视图，截图保存后点击【打开文件夹】 ==========
    console.log('步骤3：再次进入多任务视图，截图保存后点击【打开文件夹】');
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor('多任务视图已显示');

    await device.pressKey('Ctrl', 'Alt', 'A');
    await agent.aiWaitFor('截图区域已显示');
    await agent.aiTap('截图框选区域', { deepThink: true });
    await agent.aiWaitFor('截图面板已显示');
    await agent.aiTap('截图面板上的对号确认按钮', { deepThink: true });

    // 等待横幅通知出现，点击【打开文件夹】按钮
    await agent.aiWaitFor('截图完成横幅通知已显示', { timeout: 10000 });
    await agent.aiTap('截图完成横幅通知中的【打开文件夹】按钮', { deepThink: true });

    // 预期：退出多任务视图，桌面打开截图所在目录（文件管理器）
    console.log('退出多任务视图，桌面打开截图所在目录');
    await agent.aiWaitFor('多任务视图已关闭，回到桌面为 {截图目录}文件夹', { timeout: 10000 });
    await agent.aiAssert('文件管理器已打开，显示截图所在目录及保存的截图文件', { timeout: 10000 });
  }, { timeout: 600000, tags: ['1672083', 'level1', 'multi-task_view'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 释放所有按键，避免按键一直处于按下状态
    try {
      await device.releaseAllKeys();
    } catch (e) {
      // 忽略错误
    }
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 返回桌面并关闭截图查看相关窗口
    await device.pressKey('Esc');
    await system.exec('killall deepin-screen-recorder 2>/dev/null || true');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });
});