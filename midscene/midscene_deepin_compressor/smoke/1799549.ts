/**
 * 用例 PMSID: 1799549
 * 用例标题: 根目录添加文件
 * 生成时间: 2026-06-11 10:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1799549-根目录添加文件', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("mkdir /home/$USER/Desktop/aaa");
    await system.exec("touch /home/$USER/Desktop/bbb.txt");
  });

  test('1799549-根目录添加文件', async ({ device, agent, uos }) => {
    // 步骤 1: 启动应用
    await uos.openApp("归档管理器");
    await agent.aiWaitFor("归档管理器窗口已显示");

    // 步骤 2: 添加一个文件夹到应用
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("aaa");
    await agent.aiTap("打开按钮");
    await agent.aiAssert("列表显示aaa");

    // 步骤 3: 再次添加一个文件或文件夹到应用窗口
    await agent.aiTap("标题栏上方的图标＋",{ deepThink: true });
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("bbb.txt");
    await agent.aiTap("打开按钮");
    await agent.aiAssert("列表显示aaa和bbb.txt");
    await agent.aiTap("下一步按钮");
    await agent.aiTap("压缩");
    await agent.aiAssert("压缩成功");
    await agent.aiTap("窗口右上角关闭按钮:X");

    // 步骤 4: 压缩包中包含此文件和文件夹
    await agent.aiDoubleClick("新建归档文件.zip");
    await agent.aiAssert("列表显示aaa和bbb.txt");
    await agent.aiTap("窗口右上角关闭按钮:X");

  }, { timeout: 600000, tags: ["1799549","smoke","hushimin","level1"] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 删除测试文件
    await system.exec("rm -rf /home/$USER/Desktop/aaa  /home/$USER/Desktop/bbb.txt /home/$USER/Desktop/新建归档文件.zip ");
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');
  });
});