/**
 * 用例 PMSID: 1799545
 * 用例标题: [010]压缩包重命名
 * 生成时间: 2026-06-11 16:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1799545-[010]压缩包重命名', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("touch /home/$USER/Desktop/test.txt");
  });

  test('1799545-[010]压缩包重命名', async ({ device, agent, uos }) => {
    // 步骤 1: 加密压缩tar.gz格式压缩包
    console.log("步骤 1: 加密压缩tar.gz格式压缩包")
    await uos.openApp("归档管理器");
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("test.txt");
    await agent.aiTap("打开按钮");
    await agent.aiAssert("归档管理器窗口显示test.txt");
    await agent.aiTap("下一步");
    await agent.aiTap("zip下拉框");
    await agent.aiTap("tar.gz");
    await agent.aiTap("压缩");
    await agent.aiAssert("压缩成功");
    await agent.aiTap("窗口右上角关闭按钮:X");

    // 步骤 2: 右键压缩包，点击重命名
    console.log("步骤 2: 右键压缩包，点击重命名")
    await agent.aiRightClick("test.tar.gz");
    await agent.aiTap("重命名");
    await agent.aiAssert("test.tar文字背景是蓝色");
    await agent.aiTap("桌面任意空白位置");

  }, { timeout: 600000, tags: ["1799545","smoke","hushimin","level1"] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 删除测试文件
    await system.exec("rm -rf /home/$USER/Desktop/test* ");
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');
  });
});