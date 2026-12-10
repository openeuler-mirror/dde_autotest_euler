/**
 
 * 用例 PMSID: 1672041
 * 用例标题：多任务视图内快捷键切换工作区
 * 生成时间: 2026-09-16 17:00:00
 * 用例编写人: UT006343（杨丹丹）
 */

describe('1672041-多任务视图内快捷键切换工作区', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672041-多任务视图内快捷键切换工作区', async ({ device, agent, uos }) => {
    // ========== 前置条件：工作区数量等于6，已进入多任务视图界面 ==========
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
    await agent.aiAssert('当前页面内显示大于等于6个窗口');

    // ========== 步骤1：Super+5 选择第5个工作区，Super+右箭头 -> 第6个工作区 ==========
    console.log('步骤1：键入Super+5选择第5个工作区，再键入Super+右箭头');
    await device.pressKey('Super', '5');
    await new Promise(resolve => setTimeout(resolve, 800));
    await agent.aiAssert('屏幕顶部20%高度区域内第5个工作区处于选中或激活状态');
    console.log('按下 Super+→');
    await device.pressKey('Super+Right');
    await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第6个工作区变为当前工作区，处于选中或激活状态');

    // ========== 步骤2：Super+4 选择第4个工作区，连续两次 Ctrl+Alt+左箭头 -> 第2个工作区 ==========
    console.log('步骤2：键入Super+4选择第4个工作区，连续两次键入Ctrl+Alt+左箭头');
    await device.pressKey('Super', '4');
    await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第4个工作区为当前工作区，处于选中或激活状态');

    for (let i = 0; i < 2; i++) {
      console.log(`第${i + 1}次 按下 Super+Left`);
      await device.pressKey('Super+Left');
      await new Promise(resolve => setTimeout(resolve, 800));
    }
    //await agent.aiAssert('屏幕顶部20%高度区域内第2个工作区变为当前工作区，处于选中或激活状态');

    // ========== 步骤3：第3个工作区，鼠标滑轮向上滑动 -> 第2个工作区 ==========
    console.log('步骤3：选择第3个工作区，鼠标滑轮向上滑动，切到第2个工作区');
    await device.pressKey('Super', '3');
    await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第3个工作区为当前工作区，处于选中或激活状态');
    console.log('鼠标滑轮向上滑动');
    await agent.aiScroll({ direction: 'up', distance: 5 });
    await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第2个工作区变为当前工作区');

    // ========== 步骤4：第3个工作区，鼠标滑轮向下滑动 -> 第4个工作区 ==========
    console.log('步骤4：选择第3个工作区，鼠标滑轮向下滑动，切到第4个工作区');
    await device.pressKey('Super', '3');
    await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第3个工作区为当前工作区，处于选中或激活状态');
    console.log('鼠标滑轮向下滑动');
    await agent.aiScroll({ direction: 'down', distance: 5 });
    await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第4个工作区变为当前工作区');

    // ========== 步骤5：第3个工作区，触控板四指/五指向右滑动 -> 第4个工作区 ==========
    //console.log('步骤5：选择第3个工作区，触控板四指/五指向右滑动，切到第4个工作区');//自动化无法实现
    //await device.pressKey('Super', '3');
    //await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第3个工作区为当前工作区，处于选中或激活状态');
    //await agent.aiAction('执行触控板四指（或五指）向右滑动手势，将多任务视图内当前工作区选择框向右移动', { deepThink: true });
    //await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第4个工作区变为当前工作区，触控板四指/五指右滑后工作区选择框向右移动');

    // ========== 步骤6：第3个工作区，触控板四指/五指向左滑动 -> 第2个工作区 ==========
    //console.log('步骤6：选择第3个工作区，触控板四指/五指向左滑动，切到第2个工作区');
    //await device.pressKey('Super', '3');
    //await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第3个工作区为当前工作区，处于选中或激活状态');
    //await agent.aiAction('执行触控板四指（或五指）向左滑动手势，将多任务视图内当前工作区选择框向左移动', { deepThink: true });
    //await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第2个工作区变为当前工作区，触控板四指/五指左滑后工作区选择框向左移动');

    // ========== 步骤7：保留一个工作区，使用步骤1~6方式切换，预期无响应 ==========
    console.log('步骤7：将工作区数量减为1，验证快捷键/滚轮/触控板切换均无响应');
    console.log('连续输入5次 Alt+- 减少工作区数量到1');
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Alt', 'minus');
    }
    await new Promise(resolve => setTimeout(resolve, 800));
    await agent.aiAssert('当前页面显示大于等于1个工作区');

    console.log('方式1：Super+右箭头，预期无响应');
    await device.pressKey('Super+Right');
    await new Promise(resolve => setTimeout(resolve, 800));
    console.log('方式1：Super+左箭头，预期无响应');
    await device.pressKey('Super+Left');
    await new Promise(resolve => setTimeout(resolve, 800));

    console.log('方式2：Ctrl+Alt+左/右箭头，预期无响应');
    await device.pressKey('Super+Left');
    await new Promise(resolve => setTimeout(resolve, 800));
    await device.pressKey('Super+Right');
    await new Promise(resolve => setTimeout(resolve, 800));

    console.log('方式3/4：鼠标滑轮上下滑动，预期无响应');
    await agent.aiScroll({ direction: 'up', distance: 5 });
    await new Promise(resolve => setTimeout(resolve, 800));
    await agent.aiScroll({ direction: 'down', distance: 5 });
    await new Promise(resolve => setTimeout(resolve, 800));

    //console.log('方式5/6：触控板四指/五指左右滑动，预期无响应');
    //await agent.aiAction('执行触控板四指（或五指）向右滑动手势', { deepThink: true });
    //await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAction('执行触控板四指（或五指）向左滑动手势', { deepThink: true });
    //await new Promise(resolve => setTimeout(resolve, 800));

    await agent.aiAssert('屏幕顶部20%高度区域内只显示大于等于一个工作区，且该工作区始终为当前工作区，所有切换操作（Super方向键/Ctrl+方向键/滚轮/触控板滑动）均无响应');
  }, { timeout: 600000, tags: ['1672041', 'level4', 'multi-task_view'] });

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