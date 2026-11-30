/**
 * 用例 PMSID: 1805861
 * 用例标题: [079]清空回收站-回收站无内容时不可操作
 * 生成时间：2026-07-08
 * 用例编写人：UT006487（王薇）
 */

describe('1805861-[079]清空回收站-回收站无内容时不可操作', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('rm -rf ~/.local/share/Trash/files/');
    await system.exec('rm -rf ~/.local/share/Trash/info/*');
    await system.exec('killall dde-file-manager', 500);
  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('rm -rf ~/.local/share/Trash/files/');
    await system.exec('rm -rf ~/.local/share/Trash/info/*');
    await system.exec('killall dde-file-manager', 500);
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1805861-[079]清空回收站-回收站无内容时不可操作', async ({ device, agent, uos, system }) => {
    console.log('===== 步骤1: 打开文件管理器窗口-侧边栏回收站目录右键-点击清空回收站 =====');
    await uos.openApp('文件管理器', { maximizeWindow: true });
    await agent.aiWaitFor('文件管理器界面已显示');
    await agent.aiRightClick('侧边栏的回收站目录');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiHover('清空回收站');
    await agent.aiWaitFor('鼠标悬浮清空回收站不存在蓝色底色');
    await device.pressKey('Escape');
    console.log('===== 预期1: 清空回收站按钮灰显不可点击 =====');

    console.log('===== 步骤2: 进入回收站目录-空白处右键-点击清空回收站 =====');
    await agent.aiTap('侧边栏的回收站目录');
    await agent.aiWaitFor('回收站目录已打开');
    await agent.aiRightClick('回收站右侧内容区域空白处');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiHover('清空回收站');
    await agent.aiWaitFor('鼠标悬浮清空回收站不存在蓝色底色');
    await device.pressKey('Escape');
    console.log('===== 预期2: 清空回收站按钮灰显不可点击 =====');

    console.log('===== 步骤3: 进入回收站目录-观察右上角显示 =====');
    await agent.aiAssert('右上角无清空回收站按钮');
    console.log('===== 预期3: 右上角无清空回收站按钮 =====');

    console.log('===== 步骤4: 桌面回收站图标右键-点击清空回收站 =====');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiRightClick('桌面回收站图标');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiHover('清空回收站');
    await agent.aiWaitFor('鼠标悬浮清空回收站不存在蓝色底色');
    await device.pressKey('Escape');
    console.log('===== 预期4: 清空回收站按钮灰显不可点击 =====');

    console.log('===== 步骤5: 打开文管窗口-点击侧边栏桌面-选中回收站右键-点击清空回收站 =====');
    await uos.openApp('文件管理器', { maximizeWindow: true });
    await agent.aiWaitFor('文件管理器界面已显示');
    await agent.aiTap('侧边栏的桌面');
    await agent.aiWaitFor('桌面目录已打开');
    await agent.aiRightClick('桌面目录中的回收站图标');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiHover('清空回收站');
    await agent.aiWaitFor('鼠标悬浮清空回收站不存在蓝色底色');
    await device.pressKey('Escape');
    console.log('===== 预期5: 清空回收站按钮灰显不可点击 =====');

    console.log('===== 步骤6: 打开文管窗口-点击侧边栏数据盘-双击桌面-选中回收站右键-点击清空回收站 =====');
    await agent.aiTap('侧边栏的计算机');
    await agent.aiWaitFor('计算机目录已打开');
    await agent.aiDoubleClick('数据盘');
    await agent.aiWaitFor('数据盘目录已打开');
    await agent.aiDoubleClick('桌面');
    await agent.aiWaitFor('桌面目录已打开');
    await agent.aiRightClick('桌面目录中的回收站图标');
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiHover('清空回收站');
    await agent.aiWaitFor('鼠标悬浮清空回收站不存在蓝色底色');
    await device.pressKey('Escape');
    console.log('===== 预期6: 清空回收站按钮灰显不可点击 =====');

    console.log('✅ 测试用例执行完成');

  }, { timeout: 600000, tags: ['1805861', 'level2', 'smoke', 'trash','wangwei'] });

  afterEach(async ({ device, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await system.exec('killall dde-file-manager', 500);
    await system.exec('rm -rf ~/.local/share/Trash/files/*');
    await system.exec('rm -rf ~/.local/share/Trash/info/*');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec('killall dde-file-manager', 500);
    await system.exec('rm -rf ~/.local/share/Trash/files/*');
    await system.exec('rm -rf ~/.local/share/Trash/info/*');
  });
});
