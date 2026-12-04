/**
 * 用例 PMSID: 1799427
 * 用例标题: 提取文件5
 * 生成时间: 2026-06-10 10:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1799427-提取文件5', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("touch /home/$USER/Desktop/test.txt");

  });

  test('1799427-提取文件5', async ({ device, agent, uos }) => {
    // 步骤 1: 加密压缩zip格式压缩包
    console.log("步骤 1: 加密压缩zip格式压缩包")
    await uos.openApp("归档管理器");
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("test.txt");
    await agent.aiTap("打开按钮");
    await agent.aiAssert("归档管理器窗口显示test.txt");
    await agent.aiTap("下一步");
    await agent.aiTap("高级选项右侧的按钮");
    await agent.aiScroll("高级选项",{direction:'down',distance: 5 });
    await agent.aiTap("加密文件下方的输入框");
    await device.typeText("123");
    await agent.aiTap("压缩");
    await agent.aiAssert("压缩成功");
    await agent.aiTap("窗口右上角关闭按钮:X");

    // 步骤 2: 选择一个压缩包文件到应用窗口，点击提取
    console.log("选择一个压缩包文件到应用窗口，点击提取")
    await agent.aiRightClick("test.zip");
    await agent.aiTap("解压");
    await agent.aiAssert("归档管理器显示test.txt");
    await agent.aiRightClick("test.txt");
    await agent.aiTap("提取");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的下载选项");
    await agent.aiTap("打开按钮");
    await agent.aiAssert("显示解压密码输入弹窗");

    // 步骤 3: 输入正确密码
    console.log("步骤 3: 输入正确密码")
    await device.typeText("123");
    await agent.aiTap("确定");
    await agent.aiTap("窗口右上角关闭按钮:X");
    await uos.openApp("文件管理器");
    await agent.aiTap("窗口左侧边栏的下载选项")
    await agent.aiAssert("存在test.txt文件");
    await agent.aiTap("窗口右上角关闭按钮:X");

  }, { timeout: 600000, tags: ["1799427","smoke","hushimin","level1"] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 删除测试文件
    await system.exec("rm -rf /home/$USER/Desktop/test* /home/$USER/Downloads/test.txt ");
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');
  });
});