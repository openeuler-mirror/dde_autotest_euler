/**
 * 用例 PMSID: 1798991
 * 用例标题: zip压缩包追加加密
 * 生成时间: 2026-06-5 10:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1798991-zip压缩包追加加密', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("touch /home/$USER/Desktop/test.txt");
    await system.exec("touch /home/$USER/Desktop/aaa.txt");
  });

  test('1798991-zip压缩包追加加密', async ({ device, agent, uos }) => {
    // 步骤 1: 压缩为zip格式
    console.log("步骤 1: 压缩为zip格式")
    await uos.openApp("归档管理器");
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("test.txt");
    await agent.aiTap("打开按钮");
    await agent.aiTap("下一步");
    await agent.aiTap("压缩");
    await agent.aiAssert("压缩成功");
    await agent.aiTap("窗口右上角关闭按钮:X");

    // 步骤 2: 通过选择文件或拖拽文件到归档应用窗口
    console.log("步骤 2: 通过选择文件或拖拽文件到归档应用窗口")
    await agent.aiDoubleClick("test.zip");
    await agent.aiAssert("显示归档管理器窗口");
    await agent.aiTap("标题栏上方的图标＋",{ deepThink: true });
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("aaa.txt");
    await agent.aiTap("打开按钮");
    await agent.aiAssert("显示追加文件弹窗");

    // 步骤 3: 勾选追加加密，输入密码，点击确定
    console.log("步骤 3: 勾选追加加密，输入密码，点击确定")
    await agent.aiTap("追加加密复选框");
    await agent.aiWaitFor("追加加密复选项显示已勾选");
    await agent.aiTap("追加密码下方的输入框");
    await device.typeText("123");
    await agent.aiTap("确认按钮");
    await agent.aiAssert("追加成功，压缩列表新增aaa.txt文件");
    await agent.aiTap("窗口右上角关闭按钮:X");


  }, { timeout: 600000, tags: ["1798991","smoke","hushimin","level1"] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 删除测试文件
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');
    await system.exec("rm -rf /home/$USER/Desktop/test* /home/$USER/Desktop/aaa.txt");
  });
});