/**
 * 用例 PMSID: 1799231
 * 用例标题: 删除文件
 * 生成时间: 2026-06-04 10:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1799231-删除文件', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("touch /home/$USER/Desktop/test.txt");
    await system.exec("touch /home/$USER/Desktop/bbb.txt");
  });

  test('1799231-删除文件', async ({ device, agent, uos }) => {
    // 步骤 1: 压缩为zip格式
    console.log("步骤 1: 压缩为zip格式")
    await uos.openApp("归档管理器");
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await device.keyDown("ctrl")
    await agent.aiTap("test.txt");
    await agent.aiTap("bbb.txt");
    await device.keyUp("ctrl")
    await agent.aiTap("打开按钮");
    await agent.aiTap("下一步");
    await agent.aiTap("压缩");
    await agent.aiAssert("压缩成功");
    await agent.aiTap("窗口右上角关闭按钮:X");

    // 步骤 2: 打开压缩文件
    await agent.aiDoubleClick("新建归档文件.zip");
    await agent.aiWaitFor("显示归档管理器窗口");
    await agent.aiRightClick("bbb.txt");
    await agent.aiAssert("右键菜单显示删除选项");

    // 步骤 3: 选择"删除"
    await agent.aiTap("删除");
    await agent.aiTap("确定");
    await agent.aiAssert("文件列表只显示test.txt，不显示bbb.txt");

  }, { timeout: 600000, tags: ["1799231","smoke","hushimin","level1"] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 删除测试文件
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');
    await system.exec("rm -rf /home/$USER/Desktop/test.txt /home/$USER/Desktop/bbb.txt /home/$USER/Desktop/新建归档文件.zip");
  });
});