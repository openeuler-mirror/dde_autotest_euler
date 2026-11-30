/**
 * 用例 PMSID: 1813275
 * 用例标题:  [027][core]取消共享-取消共享文件到smb
 * 生成时间: 2026-11-06 16:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1813275- [027][core]取消共享-取消共享文件到smb', () => {

  const USERNAME = process.env.TEST_USERNAME || 'uos';
  const PASSWD = process.env.TEST_PASSWORD || '';
  const CASEDIR = process.env.TESTCASE_DIR;

  const desktop_dir = `/home/${USERNAME}/Desktop`;
  const test_dir = 'testdir_1813275';
  const test_dir_path = `${desktop_dir}/${test_dir}`;
  const ShareFolderUtil = `${CASEDIR}/midscene_dde_file_manager/main_interface_area/file_operation/mark/common.ts`;

  let escShell = null;
  let shareFolder = null;

  beforeAll(async ({ system, uos }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();

    // 准备步骤：关闭文件管理器
    console.log('准备步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 准备步骤：加载公共工具并清理环境
    console.log('准备步骤：加载公共工具并清理环境');
    const common = await import(`${CASEDIR}midscene_dde_file_manager/common/common.ts`);
    escShell = common.escShell;
    await common.clearEnvironment(system);

    // 准备步骤：回到桌面
    console.log('准备步骤：回到桌面');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');

    // 准备步骤：关闭文件管理器
    console.log('准备步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 准备步骤：回到桌面
    console.log('准备步骤：回到桌面');
    await uos.showDesktop();

    // 准备步骤：清理测试目录与残留共享配置
    console.log('准备步骤：清理测试目录与残留共享配置');
    await system.exec(`rm -rf '${escShell(test_dir_path)}'`);
    const { ShareFolder } = await import(ShareFolderUtil);
    shareFolder = new ShareFolder(PASSWD, USERNAME, agent, system, device);
    await shareFolder.removeUsershare(test_dir);
    await shareFolder.startSMB();

    // 准备步骤：创建桌面测试文件夹及示例文件
    console.log('准备步骤：创建桌面测试文件夹及示例文件');
    await system.exec(`mkdir -p '${escShell(test_dir_path)}'`);
    await system.exec(`echo 'share rename case 1813275' > '${escShell(`${test_dir_path}/sample.txt`)}'`);

    // 准备步骤：使用 ShareFolder 共享桌面文件夹
    console.log('准备步骤：使用 ShareFolder 共享桌面文件夹');
    shareFolder.share_folders = [];
    await shareFolder.shareFolder(test_dir, desktop_dir);

    // 准备步骤: 关闭文件管理器
    console.log('准备步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 准备步骤: 打开测试目录
    console.log('准备步骤：打开测试目录');
    await system.exec(`dde-file-manager '${escShell(desktop_dir)}'`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor('文件管理器已跳转到桌面目录');
  });

  afterEach(async ({ device, agent, system, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');

    // 清理步骤：关闭文件管理器
    console.log('清理步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 清理步骤：取消共享并恢复 SMB 初始状态
    console.log('清理步骤：取消共享并恢复 SMB 初始状态');
    if (shareFolder) {
      await shareFolder.unshareFolder();
      await shareFolder.stopSMB();
      await shareFolder.removeUsershare(test_dir);
    }

    // 清理步骤：删除测试目录
    console.log('清理步骤：删除测试目录');
    await system.exec(`rm -rf '${escShell(test_dir_path)}'`);

    // 清理步骤：点击桌面任意空白区域
    console.log('清理步骤：点击桌面任意空白区域');
    await agent.aiTap('桌面任意空白区域');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
  });

  test('1813275- [027][core]取消共享-取消共享文件到smb_我的共享取消共享', async ({ device, agent, system, uos }) => {
    // 步骤 1: 点击侧边栏的我的共享项
    console.log('步骤 1：点击侧边栏的我的共享项');
    await agent.aiTap('侧边栏的我的共享项', { deepThink: true });
    await agent.aiWaitFor('文件管理器已跳转到我的共享目录');

    // 步骤 2: 右键取消共享文件
    console.log('步骤 2：右键取消共享文件');
    await agent.aiRightClick(`文件管理器右侧内容区域的${test_dir}文件夹`);
    await agent.aiWaitFor('右键菜单已显示');

    // 步骤 3: 点击取消共享
    console.log('步骤 3：点击取消共享');
    await agent.aiTap('右键菜单中的取消共享');

    // 预期 3: 取消共享成功
    console.log('预期 3：取消共享成功');
    if (await agent.aiBoolean('是否弹出了需要输入密码, 右下角按钮是确定的认证对话框')) {
      await agent.aiTap('认证对话框中的密码输入框');
      await device.typeText(PASSWD);
      await agent.aiTap('确定按钮');
    };
    assertTrue(
      await agent.aiBoolean(`文件管理器侧边栏没有我的共享项`) || await agent.aiBoolean(`文件管理器我的共享目录中没有${test_dir}文件夹`),
      `取消共享失败`
    );
  }, { timeout: 600000, tags: ['1813275', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'my share', 'unshare'] });

  test('1813275- [027][core]取消共享-取消共享文件到smb_文件夹右键取消共享', async ({ device, agent, system, uos }) => {
    // 步骤 1: 右键取消共享文件
    console.log('步骤 1：右键取消共享文件');
    await agent.aiRightClick(`文件管理器右侧内容区域的${test_dir}文件夹`);
    await agent.aiWaitFor('右键菜单已显示');

    // 步骤 2: 点击取消共享
    console.log('步骤 2：点击取消共享');
    await agent.aiTap('右键菜单中的取消共享');

    // 预期 2: 取消共享成功
    console.log('预期 2：取消共享成功');
    if (await agent.aiBoolean('是否弹出了需要输入密码, 右下角按钮是确定的认证对话框')) {
      await agent.aiTap('认证对话框中的密码输入框');
      await device.typeText(PASSWD);
      await agent.aiTap('确定按钮');
    };
    assertTrue(
      await agent.aiBoolean(`文件管理器侧边栏没有我的共享项`) || await agent.aiBoolean(`文件管理器我的共享目录中没有${test_dir}文件夹`),
      `取消共享失败`
    );
  }, { timeout: 600000, tags: ['1813275', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'right click menu', 'unshare'] });

  test('1813275- [027][core]取消共享-取消共享文件到smb_属性页面取消共享', async ({ device, agent, system, uos }) => {
    // 步骤 1: 右键取消共享文件
    console.log('步骤 1：右键取消共享文件');
    await agent.aiRightClick(`文件管理器右侧内容区域的${test_dir}文件夹`);
    await agent.aiWaitFor('右键菜单已显示');

    // 步骤 2: 点击属性
    console.log('步骤 2：点击属性');
    await agent.aiTap('右键菜单中的属性');

    // 步骤 3: 点击取消共享
    console.log('步骤 3：点击取消共享');
    if (!await agent.aiBoolean('共享管理菜单已展开')) {
      await agent.aiTap('共享管理');
    }
    await agent.aiWaitFor('共享管理菜单已展开');
    await agent.aiTap('共享此文件夹左边的复选框');

    // 预期 3: 取消共享成功
    console.log('预期 3：取消共享成功');
    if (await agent.aiBoolean('是否弹出了需要输入密码, 右下角按钮是确定的认证对话框')) {
      await agent.aiTap('认证对话框中的密码输入框');
      await device.typeText(PASSWD);
      await agent.aiTap('确定按钮');
    }
    await agent.aiAssert('共享此文件夹左边的复选框处于未勾选状态');
    await device.pressKey('Esc');
    await agent.aiWaitFor('属性界面已关闭');
    assertTrue(
      await agent.aiBoolean(`文件管理器侧边栏没有我的共享项`) || await agent.aiBoolean(`文件管理器我的共享目录中没有${test_dir}文件夹`),
      `取消共享失败`
    );
  }, { timeout: 600000, tags: ['1813275', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'property', 'unshare'] });

  test('1813275- [027][core]取消共享-取消共享文件到smb_删除文件夹', async ({ device, agent, system, uos }) => {
    // 步骤 1: 右键取消共享文件
    console.log('步骤 1：右键取消共享文件');
    await agent.aiRightClick(`文件管理器右侧内容区域的${test_dir}文件夹`);
    await agent.aiWaitFor('右键菜单已显示');

    // 步骤 2: 点击删除
    console.log('步骤 2：点击删除');
    await agent.aiTap('右键菜单中的删除');

    // 预期 2: 取消共享成功
    console.log('预期 2：取消共享成功');
    assertTrue(
      await agent.aiBoolean(`文件管理器侧边栏没有我的共享项`) || await agent.aiBoolean(`文件管理器我的共享目录中没有${test_dir}文件夹`),
      `取消共享失败`
    );
  }, { timeout: 600000, tags: ['1813275', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'delete', 'unshare'] });
});
