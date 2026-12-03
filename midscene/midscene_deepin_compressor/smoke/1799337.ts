/**
 * 用例 PMSID: 1799337
 * 用例标题: 文件加密
 * 生成时间: 2026-06-09 10:03:10
 * 用例编写人： UT002899(胡诗敏)
 */

describe('1799337-文件加密', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 前置条件：创建一个测试文件
    await system.exec("touch /home/$USER/Desktop/test.txt");
  });

  test('1799337-文件加密', async ({ device, agent, uos }) => {
    // 步骤 1: 添加文件到应用窗口
    console.log("步骤 1: 添加文件到应用窗口")
    await uos.openApp("归档管理器");
    await agent.aiTap("选择文件");
    await agent.aiWaitFor("显示文件管理器窗口");
    await agent.aiTap("窗口左侧边栏的桌面选项");
    await agent.aiTap("test.txt");
    await agent.aiTap("打开按钮");
    await agent.aiAssert("归档管理器窗口显示test.txt");

    // 步骤 2: 点击下一步
    console.log("步骤 2: 点击下一步")
    await agent.aiTap("下一步");

    // 步骤 3: 开启高级选项
    console.log("步骤 3: 开启高级选项")
    await agent.aiTap("高级选项右侧的按钮");

    // 步骤 4: 设置文件加密
    console.log("步骤 4: 设置文件加密")
    await agent.aiScroll("高级选项",{direction:'down',distance: 5 });
    await agent.aiTap("加密文件下方的输入框");
    await device.typeText("123");
    await agent.aiAssert("显示3个掩码点");

    // 步骤 5: 点击密码显示按钮
    console.log("步骤 5: 点击密码显示按钮")
    await agent.aiTap("密码输入框右侧的小眼睛图标",{ deepThink: true });
    await agent.aiAssert("显示密码：123");
    await agent.aiTap("压缩");
    await agent.aiAssert("压缩成功");

  }, { timeout: 600000, tags:  ["1799337","smoke","hushimin","level1"]  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 删除测试文件
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15");
    await agent.aiWaitFor('归档管理器窗口已关闭');
    await system.exec("rm -rf /home/$USER/Desktop/test* ");
  });
});