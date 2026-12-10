/**
 * 用例 PMSID: 1671983
 * 用例标题: 窗口缩略图置顶
 * 生成时间: 2026-07-16 17:08:00
 * 用例编写人: UT006439(韩铨定)
 */
describe('1671983-窗口缩略图置顶', () => {
  beforeAll(async ({ device, uos, agent }) => {
    // 初始化：显示桌面
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });
  //测试用例步骤
  test('1671983-窗口缩略图置顶', async ({ device, agent, uos }) => {
    // 步骤 1: 打开文件管理器
    await uos.openApp("文件管理器", 3000, 30000);
    //验证文件管理器的窗口被打开
    await agent.aiAssert("文件管理器窗口显示在桌面");
    //打开终端
    await uos.openApp("日历", 3000, 30000);
    //验证终端的窗口被打开
    await agent.aiAssert("日历窗口显示在桌面");
    //快捷键进入多任务视图
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor("页面存在窗口缩略图", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    //验证进入多任务视图界面
    await agent.aiAssert("进入多任务视图界面，页面显示窗口缩略图");
    //鼠标移至缩略图上方
    await agent.aiHover('中部右边的工作区窗口的中间上方',{ deepThink: true });
    await agent.aiWaitFor("存在中部偏右的工作区窗口", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    //验证文件管理器窗口缩略图被选中
    await agent.aiAssert("中部偏右的工作区窗口显示蓝色边框");
    //点击左上角的总在最前按钮
    await agent.aiTap("点击窗口的左上角的边角处图标",{deepThink: true });
    //键入esc-退出多任务视图
    await device.pressKey('esc');
    //验证退出多任务视图
    await agent.aiAssert("退出了多任务视图界面");
    //验证文件管理器窗口在上层显示
    await agent.aiAssert("桌面显示文件管理器窗口");
    //关闭文件管理器缩略图的窗口
    await agent.aiTap("点击文件管理器窗口工作区右上角的关闭按钮", { deepThink: true });
    //验证页面还存在日历窗口
    await agent.aiAssert("页面存在日历窗口");
    //关闭日历应用的窗口
    await agent.aiTap("点击日历应用右上角的关闭按钮", { deepThink: true });
    //键入esc
    await device.pressKey('esc');
    await agent.aiWaitFor("文件管理器窗口已关闭", {
      timeoutMs: 30000,
      checkIntervalMs: 5000,
    });
  }, {
    timeout: 600000,
    tags: ['1671983', 'level3','smoke','kwin_professional_105X'],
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
