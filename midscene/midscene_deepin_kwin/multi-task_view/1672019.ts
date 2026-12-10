/**
 
 * 用例 PMSID: 1672019
 * 用例标题：点击空白处退出多任务视图
 * 生成时间: 2026-09-16 17:00:00
 * 用例编写人: UT006343（杨丹丹）
 */

describe('1672019-点击空白处退出多任务视图', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672019-点击空白处退出多任务视图', async ({ device, agent, uos }) => {
    // ========== 前置条件：进入多任务视图界面 ==========
    console.log('前置条件：进入多任务视图界面');
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor('多任务视图已显示');

    // ========== 步骤1：点击窗口选择区空白处，预期退出多任务视图界面，桌面显示正常 ==========
    console.log('步骤1：点击窗口选择区空白处');
    await agent.aiTap('窗口选择区空白处', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 800));
    // 预期：退出多任务视图界面，桌面显示正常
    await agent.aiAssert('多任务视图已退出，回到桌面，桌面显示正常');

    // ========== 步骤2：再次进入多任务视图，点击工作区缩略图空白处 ==========
    console.log('步骤2：再次进入多任务视图，点击工作区缩略图空白处');
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor('多任务视图已显示');
    await agent.aiTap('工作区缩略图空白处', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 800));
    // 预期：退出多任务视图界面，桌面显示正常
    await agent.aiAssert('多任务视图已退出，回到桌面，桌面显示正常');

    // ========== 步骤3：再次进入多任务视图，点击任务栏空白处 ==========
    console.log('步骤3：再次进入多任务视图，点击任务栏空白处');
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor('多任务视图已显示');
    await agent.aiTap('任务栏空白处', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 800));
    // 预期：退出多任务视图界面，桌面显示正常
    await agent.aiAssert('多任务视图已退出，回到桌面，桌面显示正常');
  }, { timeout: 600000, tags: ['1672019', 'level2', 'multi-task_view'] });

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
    // 返回桌面，并回到第一个工作区
    await device.pressKey('Esc');
    await device.pressKey('Super', '1');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });
});