/**
 * 用例 PMSID: 1798829
 * 用例标题: 修改CPU线程数选项
 * 生成时间: 2026-06-05 10:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1798829-修改CPU线程数选项', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("touch /home/$USER/Desktop/test.txt");
  });

  test('1798829-修改CPU线程数选项', async ({ device, agent, uos }) => {
    // 步骤 1: 启动应用，点击选择文件按钮，添加任意文件到窗口，点击下一步按钮，选择tar.gz格式，打开高级选项
    console.log("步骤 1: 启动应用，点击选择文件按钮，添加任意文件到窗口，点击下一步按钮，选择tar.gz格式，打开高级选项")
    await uos.openApp("归档管理器");
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("test.txt");
    await agent.aiTap("打开按钮");
    await agent.aiTap("下一步");
    await agent.aiTap("zip下拉框");
    await agent.aiTap("tar.gz");
    await agent.aiTap("高级选项右侧的按钮");
    await agent.aiAssert("CPU线程数默认显示八线程");

    // 步骤 2: 点击CPU线程数选项，选择双线程
    console.log("步骤 2: 点击CPU线程数选项，选择双线程")
    await agent.aiTap("CPU线程数下拉菜单");
    await agent.aiTap("双线程");
    await agent.aiAssert("CPU线程数下拉选项显示为双线程");

    // 步骤 3: 点击CPU线程数选项，选择单线程
    console.log("步骤 3: 点击CPU线程数选项，选择单线程")
    await agent.aiTap("CPU线程数下拉菜单");
    await agent.aiTap("单线程");
    await agent.aiAssert("CPU线程数下拉选项显示为单线程");

  }, { timeout: 600000, tags: ["1798829","smoke","hushimin","level1"] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 数据清理：关闭窗口
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');
    // 删除测试文件
    await system.exec("rm -rf /home/$USER/Desktop/test.txt");

  });
});