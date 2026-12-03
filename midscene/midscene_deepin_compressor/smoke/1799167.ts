/**
 * 用例 PMSID: 1799167
 * 用例标题: 设置-压缩后删除原来的文件3
 * 生成时间: 2026-06-5 10:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1799167-设置-压缩后删除原来的文件3', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("touch /home/$USER/Desktop/test.txt");
  });

  test('1799167-设置-压缩后删除原来的文件3', async ({ device, agent, uos }) => {
    // 步骤 1: 勾选压缩后删除原来的文件
    console.log("步骤 1: 勾选压缩后删除原来的文件")
    await uos.openApp("归档管理器");
    await agent.aiTap("右上角主菜单");
    await agent.aiTap("设置")
    await agent.aiWaitFor("显示设置窗口");
    await agent.aiTap("压缩后删除原来的文件前面的复选框")
    await agent.aiAssert("复选框显示已勾选");
    await agent.aiTap("窗口右上角关闭按钮:X");

    // 步骤 2: 压缩一个文件
    console.log("步骤 2: 压缩一个文件")
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("test.txt");
    await agent.aiTap("打开按钮");
    await agent.aiTap("下一步");
    await agent.aiTap("压缩");
    await agent.aiAssert("压缩成功");
    await agent.aiTap("窗口右上角关闭按钮:X");
    await agent.aiAssert("桌面不显示test.txt");

  }, { timeout: 600000, tags:  ["1799167","smoke","hushimin","level1"] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 环境恢复
    await uos.openApp("归档管理器");
    await agent.aiTap("右上角主菜单");
    await agent.aiTap("设置")
    await agent.aiWaitFor("显示设置窗口");
    await agent.aiTap("压缩后删除原来的文件前面的复选框")
    await agent.aiAssert("复选框显示未勾选");
    await agent.aiTap("窗口右上角关闭按钮:X");
    await agent.aiTap("窗口右上角关闭按钮:X");
    // 删除测试文件
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');
    await system.exec("rm -rf /home/$USER/Desktop/test*");
  });
});