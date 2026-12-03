/**
 * 用例 PMSID: 1798937
 * 用例标题: 解压tar.7z压缩包
 * 生成时间: 2026-06-05 10:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1798937-解压tar.7z压缩包', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("touch /home/$USER/Desktop/test.png");
  });

  test('1798937-解压tar.7z压缩包', async ({ device, agent, uos }) => {
    // 步骤 1: 打开归档管理器
    console.log("步骤 1: 打开归档管理器")
    await uos.openApp("归档管理器");
    await agent.aiAssert("显示归档管理器窗口");

    // 步骤 2: 添加一张图片并压缩成tar.7z格式
    console.log("步骤 2: 添加一张图片并压缩成tar.7z格式")
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("test.png");
    await agent.aiTap("打开按钮");
    await agent.aiTap("下一步");
    await agent.aiTap("zip下拉框");
    await agent.aiTap("tar.7z");
    await agent.aiTap("压缩按钮");
    await agent.aiAssert("压缩成功");
    await agent.aiTap("窗口右上角关闭按钮:X");

    // 步骤 3: 解压上述压缩包
    console.log("步骤 3: 解压上述压缩包")
    await agent.aiRightClick("test.tar.7z");
    await agent.aiTap("解压");
    await agent.aiAssert("显示归档管理器窗口");
    await agent.aiTap("解压");
    await agent.aiAssert("解压成功");

  }, { timeout: 600000, tags: ["1798937","smoke","hushimin","level1"] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 数据清理：关闭窗口
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');

    // 删除测试文件
    await system.exec("rm -rf /home/$USER/Desktop/test*");
  });
});