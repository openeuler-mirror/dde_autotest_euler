/**
 * 用例 PMSID: 1799033
 * 用例标题: 解压过程注释-编辑注释
 * 生成时间: 2026-06-05 10:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1799033-解压过程注释-编辑注释', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("touch /home/$USER/Desktop/test.txt");
  });

  test('1799033-解压过程注释-编辑注释', async ({ device, agent, uos }) => {
    // 步骤 1: 压缩为zip格式，并添加注释
    console.log("步骤 1: 压缩为zip格式，并添加注释")
    await uos.openApp("归档管理器");
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("test.txt");
    await agent.aiTap("打开按钮");
    await agent.aiTap("下一步");
    await agent.aiTap("高级选项右侧的按钮");
    await agent.aiScroll("高级选项",{direction:'down',distance: 10});
    await agent.aiTap("注释输入框");
    await device.typeText("注释内容");
    await agent.aiTap("压缩");
    await agent.aiAssert("压缩成功");
    await agent.aiTap("窗口右上角关闭按钮:X");

    // 步骤 2: 打开有注释的zip压缩包，打开注释窗口
    console.log("步骤 2: 打开有注释的zip压缩包，打开注释窗口")
    await agent.aiDoubleClick("test.zip");
    await agent.aiAssert("显示归档管理器窗口");
    await agent.aiTap("标题栏上方的图标①，位于＋右侧",{ deepThink: true });
    await agent.aiWaitFor("文件信息窗口已显示");

    // 步骤 3: 删除注释窗口上部分或全部注释
    console.log("步骤 3: 删除注释窗口上部分或全部注释")
    await agent.aiTap("注释内容");
    await device.pressKey("ctrl","a");
    await device.pressKey("delete");
    await agent.aiTap("文件信息窗口右上角x按钮");
    await agent.aiTap("窗口右上角关闭按钮:X");

  }, { timeout: 600000, tags: ["1799033","smoke","hushimin","level1"]});

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 删除测试文件
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');
    await system.exec("rm -rf /home/$USER/Desktop/test*");
  });
});