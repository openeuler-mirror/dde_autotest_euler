/**
 * 用例 PMSID: 1672045
 * 用例标题: 多任务视图内切换工作区应用窗口展示
 * 生成时间: 2026-09-07
 * 用例编写人: UT004667（高帅帅）
 */

describe('1672045-多任务视图内切换工作区应用窗口展示', () => {
  beforeAll(async ({ device, uos }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672045-多任务视图内切换工作区应用窗口展示', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    // 保证只有一个工作区
    await device.pressKey('Super', 'S');
    // 连续输入5次快捷键alt+-，使工作区的数量为1
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Alt', 'minus');
    }
    // 添加工作区到4个，并回到第一个工作区
    await device.pressKey('Alt', 'equal');
    await device.pressKey('Alt', 'equal');
    await device.pressKey('Alt', 'equal');
    await device.pressKey("Esc");
    await device.pressKey('Ctrl','Alt','1');
    // 第二个工作区打开终端
    await device.pressKey('Ctrl','Alt','2');
    await device.pressKey('Ctrl', 'Alt', 'T');
    await sleep(1000);
    await agent.aiAssert('终端页面已打开');
    // 第三个工作区打开文管
    await device.pressKey('Ctrl','Alt','3');
    await device.pressKey("Super", "E");
    await sleep(1000);
    await agent.aiAssert('文件管理器页面已打开，显示主目录、桌面、视频等文字');
    // 第四个工作区打开浏览器
    await device.pressKey('Ctrl','Alt','4');
    await uos.openApp("浏览器");
    await sleep(1000);
    await agent.aiAssert('浏览器页面已打开');
    // 返回第一个工作区
    await device.pressKey('Ctrl','Alt','1');
    // 步骤1：选中第2个工作区缩略图
    await device.pressKey('Super', 'S');
    await agent.aiAction("点击第二个工作区（从左向右数，蓝色长方形框住的是第一个）", { deepThink: true });
    await agent.aiAssert('终端页面已显示');
    // 步骤2：选中第3个工作区缩略图
    await agent.aiAction("点击第三个工作区（从左向右数，蓝色长方形框住的是第二个）", { deepThink: true });
    await agent.aiAssert('文件管理器页面已显示，显示主目录、桌面、视频等文字');
    // 步骤3：选中第4个工作区缩略图
    await agent.aiAction("点击第四个工作区（从左向右数，蓝色长方形框住的是第三个）", { deepThink: true });
    await agent.aiAssert('浏览器页面已显示');
  }, {
    timeout: 600000,
    tags: ['1672045', 'level3', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭用例打开的应用（终端/文件管理器/浏览器），即使断言中断也执行
    // 保证只有一个工作区
    await device.pressKey('Alt', 'minus');
    await device.pressKey('Alt', 'minus');
    await device.pressKey('Alt', 'minus');
    await device.pressKey('Esc');
    await system.exec('killall deepin-terminal dde-file-manager browser 2>/dev/null || true');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
    await device.releaseAllKeys();
  });
});
