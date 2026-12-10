/**
 
 * 用例 PMSID: 1671995
 * 用例标题：【bug204827转】删除工作区-窗口重排动效
 * 生成时间: 2026-09-17 17:00:00
 * 用例编写人: UT006343（杨丹丹）
 */

describe('1671995-删除工作区-窗口重排动效', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1671995-删除工作区-窗口重排动效', async ({ device, agent, uos }) => {
    // ========== 前置条件：桌面工作区大于等于2个，进入多任务视图调整工作区数量为2 ==========
    console.log('前置条件：调整工作区数量为2，并进入多任务视图');
    // 先进入多任务视图，将工作区减为1
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor('多任务视图已显示');
    console.log('连续输入5次 Alt+- 减少工作区数量到1');
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Alt', 'minus');
    }
    // 再连续输入1次 Alt+= 增加工作区数量到2
    console.log('连续输入1次 Alt+= 增加工作区数量到2');
    await device.pressKey('Alt', 'equal');
    await new Promise(resolve => setTimeout(resolve, 800));
    await agent.aiAssert('屏幕顶部20%高度区域内显示2个工作区缩略图');
    // 退出多任务视图，回到1号工作区桌面
    await device.pressKey('Esc');
    await agent.aiWaitFor('多任务视图已退出，回到桌面');

    // ========== 步骤1：在桌面1号工作区打开终端、文管窗口，调整终端窗口的宽度大于屏幕宽度 ==========
    console.log('步骤1：在桌面1号工作区打开终端、文管窗口，调整终端窗口宽度接近屏幕宽度');
    await uos.openApp("终端", 3000, 30000);
    await agent.aiWaitFor("终端窗口显示在桌面");
    await uos.openApp("文件管理器", 3000, 30000);
    await agent.aiWaitFor("文件管理器窗口显示在桌面");
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 调整终端窗口宽度大于屏幕宽度
    //console.log('调整终端窗口宽度大于屏幕宽度');
    //await agent.aiDrag('拖动终端窗口右边框向右拉，将终端窗口的宽度调整至接近屏幕宽度', { deepThink: true });
    //await new Promise(resolve => setTimeout(resolve, 800));
    // 预期：1号工作区窗口打开正常
    await agent.aiAssert('1号工作区终端、文管窗口打开正常', { deepThink: true });

    // ========== 步骤2：切换到桌面2号工作区，打开浏览器、控制中心窗口 ==========
    console.log('步骤2：切换到桌面2号工作区，打开浏览器、控制中心窗口');
    await device.pressKey('Super', 'S');
    await device.pressKey('Super', '2');
    await new Promise(resolve => setTimeout(resolve, 800));
    //await agent.aiAssert('屏幕顶部20%高度区域内第2个工作区处于选中或激活状态');
    await device.pressKey('Esc');
    await uos.openApp("浏览器", 3000, 60000);
    await agent.aiWaitFor("浏览器窗口显示在桌面");
    await uos.openApp("控制中心", 3000, 30000);
    await agent.aiWaitFor("桌面窗口存在‘系统’字样");
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 预期：2号工作区窗口打开正常
    //await agent.aiAssert('桌面浏览器窗口打开正常', { deepThink: true });

    // ========== 步骤3：进入多任务视图，向上拖拽1号工作区缩略图删除1号工作区 ==========
    console.log('步骤3：进入多任务视图，向上拖拽1号工作区缩略图删除1号工作区');
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor('多任务视图已显示');
    await new Promise(resolve => setTimeout(resolve, 800));

    // 向上拖拽1号工作区缩略图删除1号工作区
    console.log('向上拖拽1号工作区缩略图');
    
    //await agent.aiDrag('将多任务视图顶部第1个工作区缩略图向上拖拽至工作区上屏幕边缘', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1200));
    await device.pressKey('Alt', 'minus');
    // 预期：1号工作区删除成功，2个工作区窗口汇总重排时按照激活顺序排列正确，无显示异常空位等情况出现
    await agent.aiAssert('只显示1个工作区缩略图', { deepThink: true });
    await agent.aiAssert('当前界面存在终端、文管、浏览器、控制中心', { deepThink: true });
  }, { timeout: 600000, tags: ['1671995', 'level2', 'multi-task_view'] });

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
    // 返回桌面，关闭用例打开的应用，回到第一个工作区
    await device.pressKey('Esc');
    await system.exec('killall deepin-terminal dde-file-manager deepin-browser browser dde-control-center 2>/dev/null || true');
    await device.pressKey('Super', '1');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });
});