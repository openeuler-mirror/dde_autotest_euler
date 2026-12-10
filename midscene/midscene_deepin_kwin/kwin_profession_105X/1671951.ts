/**
 * 用例 PMSID: 1671951
 * 用例标题: 进入多任务视图查看背景
 * 生成时间: 2026-07-16 20:08:00
 * 用例编写人: UT006439(韩铨定)
 */
describe('1671951-进入多任务视图查看背景', () => {
  beforeAll(async ({ device, uos, agent }) => {
    // 初始化：显示桌面
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });
  //测试用例步骤
  test('1671951-进入多任务视图查看背景', async ({ device, agent, uos }) => {
    //快捷键进入多任务视图
    await device.pressKey('Super', 'S');
    //添加工作区为数量6个
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await device.pressKey('Alt', '+');
    await agent.aiWaitFor("页面上方存在窗口缩略图", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    //验证进入多任务视图成功
    await agent.aiAssert("页面进入多任务视图界面");
    //验证多任务视图背景
    await agent.aiAssert("当前处于多任务视图，背景壁纸呈现轻微的模糊效果");
    //切换窗口缩略图点击切换第5个工作区
    await agent.aiTap("点击顶部的从左至右的第五个缩略图",{deepThink: true });
    //验证多任务视图背景
    await agent.aiAssert("桌面整体背景偏暗，中间显示文字为“无打开的窗口");
    //减少工作区
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    await device.pressKey('Alt', '-');
    //键入esc
    await device.pressKey('esc');
    //验证退出多任务视图
    await agent.aiAssert("退出了多任务视图界面");
    await agent.aiWaitFor("文件管理器窗口已关闭", {
      timeoutMs: 30000,
      checkIntervalMs: 5000,
    });
  }, {
    timeout: 600000,
    tags: ['1671951', 'level3','smoke','kwin_professional_105X'],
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
