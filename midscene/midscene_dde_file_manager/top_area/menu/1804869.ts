/**
 * 用例 PMSID: 1804869
 * 用例标题:  设置--"视图"
 * 生成时间: 2026-11-06 10:00:00
 * 用例编写人: UT005160(蓝雁玲)
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1804869-设置--"视图"', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件，恢复文管默认设置');
    await uos.showDesktop();
  });

  beforeEach(async ({ uos, device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备，创建测试文件和文件夹');
    const { clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await clearEnvironment(system);

    // 前置条件1：关闭所有已打开的文件管理器窗口
    await system.exec("kill -TERM $(pidof dde-file-manager) 2>/dev/null || true");
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 前置条件2：恢复文管默认设置
    await uos.openApp("文件管理器", 3000, 20000, true);
    await agent.aiTap("文件管理器窗口右上角主菜单按钮", { deepThink: true });
    await agent.aiTap("设置");
    await agent.aiTap("默认目录");
    await agent.aiScroll('默认目录', { direction: 'down', distance: 1000 });
    await agent.aiTap("恢复默认");
    await device.pressKey("Alt+F4");

    // 前置条件3：创建桌面测试文件夹
    await system.exec(`mkdir -p ~/Desktop/1804869`);
    await system.exec(`touch ~/Desktop/1804869/1804869-1.txt`);
    await system.exec(`touch ~/Desktop/1804869/1804869-2.txt`);
    await system.exec(`touch ~/Desktop/1804869/1804869-3.txt`);
  });

  test('1804869-设置--"视图"', async ({ device, agent, uos, system }) => {
    await agent.aiWaitFor("桌面已显示");

    // 步骤1：进入文件管理器设置，点击"默认大小"
    console.log('===== 步骤1：进入设置，点击默认大小 =====');
    await uos.openApp("文件管理器", 3000, 20000, true);
    await agent.aiTap("文件管理器窗口右上角主菜单按钮", { deepThink: true });
    await agent.aiTap("设置");

    // 点击"视图"设置项
    await agent.aiTap("视图");
    await agent.aiAssert("看到'视图'设置页面，包含'默认图标大小'和'默认视图'选项");

    // 点击"默认大小"下拉框
    await agent.aiTap("默认图标大小右侧的蓝色标尺");
    for (let i = 1; i <= 5; i++) {
      console.log(`执行第 ${i} 次 Ctrl+Up 调大图标`);
      await device.pressKey("Ctrl+Up");
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    await device.pressKey("Alt+F4"); // 关闭设置窗口

    // 步骤2：重新打开一个文件管理器窗口，查看当前图标大小
    console.log('===== 步骤2：重新打开文件管理器，查看图标大小 =====');
    await system.exec("kill -TERM $(pidof dde-file-manager) 2>/dev/null || true");
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.openApp("文件管理器", 3000, 20000, true);
    await agent.aiTap("文件管理器左侧栏的桌面");
    await agent.aiDoubleClick("桌面上的1804869文件夹");
    // 预期结果2：新建文件夹下的文件大小为设置的大小（大图标）
    await agent.aiAssert("1804869文件夹下的文件图标以'大图标'模式显示");

    // 步骤3：点击"默认视图"下拉框
    console.log('===== 步骤3：点击默认视图下拉框 =====');
    await agent.aiTap("文件管理器窗口右上角主菜单按钮", { deepThink: true });
    await agent.aiTap("设置");
    await agent.aiTap("视图");
    // 预期结果3："默认视图"展示出下拉列表，可以选择
    await agent.aiTap("默认视图下拉框");
    await agent.aiAssert("'默认视图'展示出下拉列表，可以选择");
    // 选择任意栏目（例如列表视图）
    await agent.aiTap("下拉列表中的'列表视图'选项");
    await agent.aiAssert("'默认视图'已选择为'列表视图'");
    await device.pressKey("Alt+F4"); // 关闭设置窗口

    // 步骤4：重新打开一个文件管理器窗口，查看视图模式
    console.log('===== 步骤4：重新打开文件管理器，查看视图模式 =====');
    await system.exec("kill -TERM $(pidof dde-file-manager) 2>/dev/null || true");
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.openApp("文件管理器", 3000, 20000, true);
    await agent.aiTap("文件管理器左侧栏的桌面");
    await agent.aiDoubleClick("桌面上的1804869文件夹");
    // 预期结果4：新建文件夹下的文件模式为选择的模式（列表视图）
    await agent.aiAssert("1804869文件夹下的文件以'列表视图'模式显示");

  }, { timeout: 1200000, tags: ["1804869", 'level3', 'menu', 'DITT', 'lanyanling'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件，恢复设置并删除测试文件');

    // 恢复文管默认设置
      await uos.openApp("文件管理器", 3000, 20000, true);
      await agent.aiTap("文件管理器窗口右上角主菜单按钮", { deepThink: true });
      await agent.aiTap("设置");
      await agent.aiTap("默认目录");
      await agent.aiScroll('默认目录', { direction: 'down', distance: 1000 });
      await agent.aiTap("恢复默认");
      // 关闭设置窗口
      await device.pressKey("Alt+F4"); 

    // 删除测试创建的文件和文件夹
    await system.exec(`rm -rf ~/Desktop/1804869`);

    // 关闭所有文件管理器窗口
    const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await closeFileManager(system);
  });
});