/**
 * 用例 PMSID: 1671985
 * 用例标题: 鼠标激活窗口缩略图
 * 生成时间: 2026-07-13 17:08:00
 * 用例编写人: UT006439(韩铨定)
 */
describe('1671985-鼠标激活窗口缩略图', () => {
  beforeAll(async ({ device, uos, agent }) => {
    // 初始化：显示桌面
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });
  //测试用例步骤
  test('1671985-鼠标激活窗口缩略图', async ({ device, agent, uos }) => {
    // 步骤 1: 打开文件管理器
    await uos.openApp("文件管理器", 3000, 30000);
    //验证文件管理器的窗口被打开
    await agent.aiAssert("文件管理器窗口显示在桌面");
    //快捷键进入多任务视图
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor("页面上方存在窗口缩略图", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    //验证进入多任务视图界面
    await agent.aiAssert("页面进入多任务视图界面，页面中有窗口缩略图",{ deepThink: true });
    //验证中部存在预览栏
    await agent.aiAssert("页面显示文件管理器窗口");
    //鼠标移至缩略图上方
    await agent.aiHover('桌面中部文件管理器窗口的中间部分',{ deepThink: true });
    //验证缩略图边框为蓝色
    await agent.aiAssert("文件管理器工作区窗口显示蓝色边框");
    //左键单击
    await agent.aiTap("点击左边第一个窗口预览栏正中间部分");
    //验证文件管理器的窗口被打开
    await agent.aiAssert("文件管理器窗口显示在桌面");
    //验证退出多任务视图
    await agent.aiAssert("退出了多任务视图界面");
    //关闭文件管理器窗口
    await agent.aiTap("点击文件管理器窗口关闭按钮", { deepThink: true });
    await agent.aiWaitFor("文件管理器窗口已关闭", {
      timeoutMs: 30000,
      checkIntervalMs: 5000,
    });
  }, {
    timeout: 600000,
    tags: ['1671985', 'level1','smoke','kwin_professional_105X'],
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
