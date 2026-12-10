/**
 * 用例 PMSID: 1967633
 * 用例标题: 【bug271089转】录屏时操作添加和删除工作区
 * 生成时间: 2026-07-29 20:08:00
 * 用例编写人: UT006439(韩铨定)
 */
describe('1967633-【bug271089转】录屏时操作添加和删除工作区', () => {
  beforeAll(async ({ device, uos, agent }) => {
    // 初始化：显示桌面
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });
  //测试用例步骤
  test('1967633-【bug271089转】录屏时操作添加和删除工作区', async ({ device, agent, uos }) => {
    // 步骤 1: 快捷键唤起录屏
    await device.pressKey('Ctrl', 'Alt','R');
    //点击框选屏幕的中部
    await agent.aiTap("点击页面中心位置");
    //点击右上角的确定录屏符号
    await agent.aiTap("点击右上角的确定录屏符号",{deepThink: true });
    //验证截图录屏唤醒成功
    await agent.aiAssert("页面的右下角显示00:00:00格式的录屏时间",{deepThink: true });
    //快捷键进入多任务视图
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor("页面上方存在窗口缩略图", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    //验证进入多任务视图成功
    await agent.aiAssert("页面进入多任务视图界面");
    //添加工作区数量
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
   //验证窗口缩略图添加成功
    await agent.aiAssert("页面的窗口缩略图数量为6个");
   
    //删除工作区
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    //验证删除窗口缩略图成功
    await agent.aiAssert("页面的窗口缩略图只剩1个");
    //键入esc
    await device.pressKey('esc');
    //验证退出多任务视图
    await agent.aiAssert("退出了多任务视图界面");
    //快捷键结束录屏
    await device.pressKey('Ctrl', 'Alt','R');
  }, {
    timeout: 600000,
    tags: ['1967633', 'level3','smoke','kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    // 每个测试后的清理
  });

  afterAll(async ({ uos, agent, device }) => {
    // 恢复默认工作区数量（2）
    //快捷键进入多任务视图
    await device.pressKey('Super', 'S');
    //添加工作区数量
    await device.pressKey('Alt', '+');
    //退出多任务视图
    await device.pressKey('esc');
    //必须进行环境清理
    try {
    await agent.aiTap("窗口右上角关闭按钮:X");
  } catch (e) {
    // 如果关闭失败，尝试其他方式
    await device.pressKey("Alt", "F4");
  }
  // 恢复桌面状态
    await uos.showDesktop();
  
});
});
