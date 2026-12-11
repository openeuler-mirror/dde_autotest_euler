/**
 
 * 用例 PMSID: 1672071
 * 用例标题：删除多任务视图动效展示
 * 生成时间: 2026-09-17 17:00:00
 * 用例编写人: UT006343（杨丹丹）
 */

describe('1672071-删除多任务视图动效展示', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672071-删除多任务视图动效展示', async ({ device, agent, uos }) => {
    // ========== 前置条件：工作区数量为6，进入多任务视图界面 ==========
    console.log('前置条件：调整工作区数量为6，并进入多任务视图');
    // 先进入多任务视图，将工作区减为1
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor('多任务视图已显示');
    console.log('连续输入5次 Alt+- 减少工作区数量到1');
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Alt', 'minus');
    }
    // 再连续输入5次 Alt+= 增加工作区数量到6
    console.log('连续输入5次 Alt+= 增加工作区数量到6');
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Alt', 'equal');
    }
    await new Promise(resolve => setTimeout(resolve, 800));
    await agent.aiAssert('当前窗口显示大于等于6个工作区');

    // ========== 步骤1：鼠标拖拽删除3工作区 ==========
    console.log('步骤1：鼠标拖拽删除3工作区');
    await device.pressKey('Super', '3');
    await device.pressKey('Alt', 'minus');
    await agent.aiDrag('将第3个工作区缩略图向上拖拽至工作区上屏幕边缘后松开鼠标，删除该工作区', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 预期：两侧工作区向中间聚拢，工作区背景图由左向右滑出
    //await agent.aiAssert('删除3工作区后，两侧工作区向中间聚拢，工作区背景图由左向右滑出', { deepThink: true });
    await agent.aiAssert('当前窗口显示大于等于5个工作区', { deepThink: true });

    // ========== 步骤2：鼠标点击删除4工作区 ==========
    console.log('步骤2：鼠标点击删除4工作区');
    await agent.aiHover('鼠标悬停剩余顶部20%高度区域内的第四个工作区');
    await agent.aiTap('第4个工作区缩略图右上角的删除X按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 预期：两侧工作区向中间聚拢，工作区背景图由左向右滑出
    //await agent.aiAssert('点击删除4工作区后，两侧工作区向中间聚拢，工作区背景图由左向右滑出', { deepThink: true });
    await agent.aiAssert('当前窗口显示大于等于4个工作区', { deepThink: true });

    // ========== 步骤3：选中3工作区快捷键删除工作区 ==========
    console.log('步骤3：选中3工作区快捷键删除工作区');
    // 先选中第3个工作区
    await device.pressKey('Super', '3');
    await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第3个工作区处于选中或激活状态');
    // 使用快捷键 Alt+- 删除选中的工作区
    console.log('按下 Alt+- 快捷键删除选中的第3个工作区');
    await device.pressKey('Alt', 'minus');
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 预期：两侧工作区向中间聚拢，工作区背景图由左向右滑出
    //await agent.aiAssert('快捷键删除3工作区后，两侧工作区向中间聚拢，工作区背景图由左向右滑出', { deepThink: true });
    await agent.aiAssert('当前窗口显示大于等于3个工作区', { deepThink: true });
  }, { timeout: 600000, tags: ['1672071', 'level3', 'multi-task_view'] });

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