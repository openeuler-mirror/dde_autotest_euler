/**
 
 * 用例 PMSID: 1672075
 * 用例标题：鼠标拖拽工作区位置调整
 * 生成时间: 2026-09-16 17:00:00
 * 用例编写人: UT006343（杨丹丹）
 */

describe('1672075-鼠标拖拽工作区位置调整', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672075-鼠标拖拽工作区位置调整', async ({ device, agent, uos }) => {
    // ========== 前置条件：工作区数量为6，进入多任务视图界面 ==========
    console.log('前置条件：调整工作区数量为6，并进入多任务视图');
    // 先进入多任务视图，将工作区减为1
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor('多任务视图已显示');
    // 连续输入5次 Alt+- 减少工作区数量到1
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
    await agent.aiAssert('屏幕顶部20%高度区域内显示6个工作区缩略图');

    // ========== 步骤1：鼠标向右拖拽第1个工作区至第4工作区上方并超过下方工作区2/3后释放鼠标 ==========
    console.log('步骤1：鼠标向右拖拽第1个工作区至第4工作区上方并超过下方工作区2/3后释放鼠标');
    await agent.aiDrag('将第1个工作区缩略图向右拖拽至第4个工作区上方，且拖拽位置超过下方工作区2/3的位置后松开鼠标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 预期：触发交换动效，第2、3、4工作区向左侧空位依次补位，被拖动工作区插入4号工作区位置
    await agent.aiAssert('当前依旧为6个工作区', { deepThink: true });

    // ========== 步骤2：拖动6号工作区向5号工作区移动，6号工作区的左侧边超过5号工作区的从右向左计算2/3的位置后释放鼠标 ==========
    console.log('步骤2：拖动6号工作区向5号工作区移动，左侧边超过5号工作区从右向左计算2/3的位置后释放鼠标');
    await agent.aiDrag('将第6个工作区缩略图向左拖拽至第5个工作区处，使6号工作区的左侧边超过5号工作区从右向左计算2/3的位置后松开鼠标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 预期：6号工作区插入原5号工作区位置
    await agent.aiAssert('当前依旧为6个工作区', { deepThink: true });
  }, { timeout: 600000, tags: ['1672075', 'level3', 'Multi-task_view'] });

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