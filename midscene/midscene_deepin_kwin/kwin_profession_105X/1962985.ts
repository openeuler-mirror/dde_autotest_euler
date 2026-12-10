/**
 * 用例 PMSID: 1962985
 * 用例标题: 【bug343837转】调出搜狗输入法，快捷键进入多任务视图后切换工作区/新增工作区
 * 生成时间: 2026-07-28 20:08:00
 * 用例编写人: UT006439(韩铨定)
 */
describe('1962985-【bug343837转】调出搜狗输入法，快捷键进入多任务视图后切换工作区/新增工作区', () => {
  beforeAll(async ({ device, uos, agent }) => {
    // 初始化：显示桌面
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });
  //测试用例步骤
  test('1962985-【bug343837转】调出搜狗输入法，快捷键进入多任务视图后切换工作区/新增工作区', async ({ device, agent, uos }) => {
    // 步骤 1: 打开终端窗口
    await uos.openApp("终端", 3000, 30000);
    //切换当前输入法为搜狗输入法
    await device.pressKey('Ctrl', 'Space');
    //快捷键进入多任务视图
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor("页面上方存在窗口图", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    //验证进入多任务视图成功
    await agent.aiAssert("页面进入多任务视图界面");
    //添加工作区数量
    await device.pressKey('Alt', 'equal');
    await device.pressKey('Alt', 'equal');
    //切换窗口缩略图点击切换第2个工作区
    await agent.aiTap("点击顶部的从左至右的第2个缩略图",{deepThink: true });
    //验证不会退出多任务视图
    await agent.aiAssert("页面是多任务视图界面，显示窗口图",{deepThink: true });
    await agent.aiWaitFor("页面顶部的右上角显示加号符号", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    //验证存在缩略图
    await agent.aiAssert("页面顶部显示缩略图,并记录下缩略图的数量",{deepThink: true });
    //点击添加工作区
    await agent.aiTap("点击页面顶部的右上角的加号符号",{deepThink: true });
    //点击添加工作区
    await agent.aiTap("点击页面顶部的右上角的加号符号",{deepThink: true });
    //点击添加工作区
    await agent.aiTap("点击页面顶部的右上角的加号符号",{deepThink: true });
    //验证页面新增一个工作区
    await agent.aiAssert("页面顶部缩略图数量6个缩略图",{deepThink: true });
    //验证不会退出多任务视图
    await agent.aiAssert("页面不退出多任务视图");
    //减少工作区
    await device.pressKey('Alt', 'minus');
    await device.pressKey('Alt', 'minus');
    await device.pressKey('Alt', 'minus');
    await device.pressKey('Alt', 'minus');
    await device.pressKey('Alt', 'minus');
    //键入esc
    await device.pressKey('esc');
    //验证退出多任务视图
    await agent.aiAssert("退出了多任务视图界面");
    await agent.aiWaitFor("文件管理器窗口已关闭", {
      timeoutMs: 30000,
      checkIntervalMs: 5000,
    });
    //关闭搜狗输入法
    //切换当前输入法为搜狗输入法
    await device.pressKey('Ctrl', 'Space');
  }, {
    timeout: 600000,
    tags: ['1962985', 'level3','smoke','kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    // 每个测试后的清理
  });

  afterAll(async ({ uos, agent, device }) => {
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
