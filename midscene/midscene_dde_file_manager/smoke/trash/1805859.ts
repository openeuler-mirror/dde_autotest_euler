/**
 * 用例 PMSID: 1805859
 * 用例标题: 【回收站】清空回收站-回收站有内容时功能正常
 * 生成时间：2026-07-08
 * 用例编写人：UT006487（王薇）
 */

describe('1805859-【回收站】清空回收站-回收站有内容时功能正常', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await system.exec('rm -rf ~/.local/share/Trash/files/');
    await system.exec('rm -rf ~/.local/share/Trash/info/*');
  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.showDesktop();
    await system.exec("kill -TERM $(pidof dde-file-manager)");

    console.log('3. beforeEach: 保证回收站内有文件/文件夹');
    await system.exec('touch ~/Desktop/test_file.txt');
    await system.exec('mkdir -p ~/Desktop/test_folder');
    await system.exec('gio trash ~/Desktop/test_file.txt');
    await system.exec('gio trash ~/Desktop/test_folder');
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1805859-【回收站】清空回收站-回收站有内容时功能正常', async ({ device, agent, uos, system }) => {
    console.log('===== 步骤1: 打开文管窗口-侧边栏回收站目录右键-点击清空回收站 =====');
    await uos.openApp('文件管理器', { maximizeWindow: true });
    await agent.aiWaitFor('文件管理器界面已显示');
    await agent.aiRightClick('侧边栏的回收站目录');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('清空回收站');
    await agent.aiWaitFor('确认清空回收站弹窗已显示');
    await agent.aiAssert('确认弹窗包含提示文案');
    await agent.aiAssert('确认弹窗包含取消按钮');
    await agent.aiAssert('确认弹窗包含清空按钮');
    await agent.aiAssert('确认弹窗包含X关闭按钮');
    await agent.aiTap('取消');
    await agent.aiWaitFor('确认弹窗已关闭');
    console.log('===== 预期1: 弹出确认窗口，包含：提示文案、取消按钮、清空按钮、X关闭按钮 =====');

    console.log('===== 步骤2: 进入回收站目录-空白处右键-点击清空回收站 =====');
    await agent.aiTap('侧边栏的回收站目录');
    await agent.aiWaitFor('回收站目录已打开');
    await agent.aiRightClick('回收站右侧内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('清空回收站');
    await agent.aiWaitFor('确认清空回收站弹窗已显示');
    await agent.aiAssert('确认弹窗包含提示文案');
    await agent.aiAssert('确认弹窗包含取消按钮');
    await agent.aiAssert('确认弹窗包含清空按钮');
    await agent.aiAssert('确认弹窗包含X关闭按钮');
    await agent.aiTap('取消');
    await agent.aiWaitFor('确认弹窗已关闭');
    console.log('===== 预期2: 弹出确认窗口，包含：提示文案、取消按钮、清空按钮、X关闭按钮 =====');

    console.log('===== 步骤3: 进入回收站目录-点击右上角清空按钮 =====');
    await agent.aiTap('右上角清空按钮');
    await agent.aiWaitFor('确认清空回收站弹窗已显示');
    await agent.aiAssert('确认弹窗包含提示文案');
    await agent.aiAssert('确认弹窗包含取消按钮');
    await agent.aiAssert('确认弹窗包含清空按钮');
    await agent.aiAssert('确认弹窗包含X关闭按钮');
    await agent.aiTap('取消');
    await agent.aiWaitFor('确认弹窗已关闭');
    console.log('===== 预期3: 弹出确认窗口，包含：提示文案、取消按钮、清空按钮、X关闭按钮 =====');

    console.log('===== 步骤4: 桌面回收站图标右键-点击清空回收站 =====');
    await uos.closeCurrentWindow();
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiRightClick('桌面回收站图标');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('清空回收站');
    await agent.aiWaitFor('确认清空回收站弹窗已显示');
    await agent.aiAssert('确认弹窗包含提示文案');
    await agent.aiAssert('确认弹窗包含取消按钮');
    await agent.aiAssert('确认弹窗包含清空按钮');
    await agent.aiAssert('确认弹窗包含X关闭按钮');
    await agent.aiTap('取消');
    await agent.aiWaitFor('确认弹窗已关闭');
    console.log('===== 预期4: 弹出确认窗口，包含：提示文案、取消按钮、清空按钮、X关闭按钮 =====');

    console.log('===== 步骤5: 打开文管窗口-点击侧边栏桌面-选中回收站右键-点击清空回收站 =====');
    await uos.openApp('文件管理器', { maximizeWindow: true });
    await agent.aiWaitFor('文件管理器界面已显示');
    await agent.aiTap('侧边栏的桌面');
    await agent.aiWaitFor('桌面目录已打开');
    await agent.aiRightClick('桌面目录中的回收站图标');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('清空回收站');
    await agent.aiWaitFor('确认清空回收站弹窗已显示');
    await agent.aiAssert('确认弹窗包含提示文案');
    await agent.aiAssert('确认弹窗包含取消按钮');
    await agent.aiAssert('确认弹窗包含清空按钮');
    await agent.aiAssert('确认弹窗包含X关闭按钮');
    await agent.aiTap('取消');
    await agent.aiWaitFor('确认弹窗已关闭');
    console.log('===== 预期5: 弹出确认窗口，包含：提示文案、取消按钮、清空按钮、X关闭按钮 =====');

    console.log('===== 步骤6: 打开文管窗口-点击侧边栏数据盘-双击桌面-选中回收站右键-点击清空回收站 =====');
    await agent.aiTap('侧边栏的计算机');
    await agent.aiWaitFor('计算机目录已打开');
    await agent.aiDoubleClick('数据盘');
    await agent.aiWaitFor('数据盘目录已打开');
    await agent.aiDoubleClick('桌面');
    await agent.aiWaitFor('桌面目录已打开');
    await agent.aiRightClick('桌面目录中的回收站图标');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('清空回收站');
    await agent.aiWaitFor('确认清空回收站弹窗已显示');
    await agent.aiAssert('确认弹窗包含提示文案');
    await agent.aiAssert('确认弹窗包含取消按钮');
    await agent.aiAssert('确认弹窗包含清空按钮');
    await agent.aiAssert('确认弹窗包含X关闭按钮');
    console.log('===== 预期6: 弹出确认窗口，包含：提示文案、取消按钮、清空按钮、X关闭按钮 =====');

    console.log('===== 步骤7: 点击确认弹窗上的X按钮 =====');
    await agent.aiTap('确认弹窗上的X关闭按钮');
    await agent.aiWaitFor('确认弹窗已关闭');
    await agent.aiTap('文件管理器界面空白处');
    await agent.aiDoubleClick('回收站');
    await agent.aiWaitFor('回收站目录已打开');
    await agent.aiAssert('回收站的内容未被清空');
    console.log('===== 预期7: 点击确认弹窗上的X按钮后，回收站内容未被清空 =====');

    console.log('===== 步骤8: 点击弹窗中的清空按钮 =====');
    await agent.aiTap('右上角清空按钮');
    await agent.aiWaitFor('确认清空回收站弹窗已显示');
    await agent.aiTap('清空');
    await agent.aiWaitFor('弹窗已关闭');
    await agent.aiAssert('回收站的内容被清空');
    await agent.aiAssert('该界面右上角搜索框下方无“清空”两个字');
    console.log('===== 预期8: 点击弹窗中的清空按钮后，回收站内容被清空，且该界面右上角搜索框下方无“清空”两个字 =====');

    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiRightClick('桌面回收站图标');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('清空回收站');
    await agent.aiAssert('存在右键菜单，且右键菜单包含属性选项');
    await device.pressKey('Escape');

    console.log('✅ 测试用例执行完成');

  }, { timeout: 1200000, tags: ['1805859', 'level2', 'smoke', 'trash', 'wangwei'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await system.exec('rm -rf ~/.local/share/Trash/files/');
    await system.exec('rm -rf ~/.local/share/Trash/info/*');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await system.exec('rm -rf ~/.local/share/Trash/files/');
    await system.exec('rm -rf ~/.local/share/Trash/info/*');
  });
});
