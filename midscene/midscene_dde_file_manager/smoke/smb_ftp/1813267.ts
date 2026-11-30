/**
 * 用例 PMSID: 1813267
 * 用例标题:  [054]我的共享-选中单个文件夹右键菜单
 * 生成时间: 2026-11-06 16:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1813267- [054]我的共享-选中单个文件夹右键菜单', () => {

  const USERNAME = process.env.TEST_USERNAME || 'uos';
  const PASSWD = process.env.TEST_PASSWORD || '';
  const CASEDIR = process.env.TESTCASE_DIR;

  const desktop_dir = `/home/${USERNAME}/Desktop`;
  const test_dir = 'testdir_1813267';
  const test_dir_path = `${desktop_dir}/${test_dir}`;
  const ShareFolderUtil = `${CASEDIR}/midscene_dde_file_manager/main_interface_area/file_operation/mark/common.ts`;

  let escShell = null;
  let shareFolder = null;


  async function rightClickFolder(agent, dir = test_dir) {
    // 步骤: 右击${dir}文件夹
    console.log(`步骤：右击${dir}文件夹`);
    await agent.aiTap(`文件管理器中的${dir}文件夹`, { deepThink: true });
    await agent.aiRightClick(`文件管理器中的${dir}文件夹`);
    await agent.aiWaitFor('右键菜单已弹出');
  }

  beforeAll(async ({ agent, device, system, uos }) => {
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

    // 准备步骤: 关闭任务栏合并应用图标
    console.log('准备步骤：关闭任务栏合并应用图标');
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.taskmanager -k noTaskGrouping -v true');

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
    await system.exec(`echo 'share rename case 1813267' > '${escShell(`${test_dir_path}/sample.txt`)}'`);

    // 准备步骤：使用 ShareFolder 共享桌面文件夹
    console.log('准备步骤：使用 ShareFolder 共享桌面文件夹');
    shareFolder.share_folders = [];
    await shareFolder.shareFolder(test_dir, desktop_dir);

    // 准备步骤：回到桌面
    console.log('准备步骤：回到桌面');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');

    // 准备步骤: 关闭文件管理器
    console.log('准备步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 准备步骤: 打开我的共享项
    console.log('准备步骤：打开测试目录');
    await system.exec(`dde-file-manager '${escShell(desktop_dir)}'`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor('文件管理器已跳转到桌面目录');
    await agent.aiTap('侧边栏的我的共享项', { deepThink: true });
    await agent.aiWaitFor('文件管理器已跳转到我的共享目录');

    // 准备步骤: 右击${test_dir}文件夹
    console.log(`准备步骤：右击${test_dir}文件夹`);
    await agent.aiTap(`文件管理器中的${test_dir}文件夹`, { deepThink: true });
    await agent.aiRightClick(`文件管理器中的${test_dir}文件夹`);
    await agent.aiWaitFor('右键菜单已弹出');

  });

  afterEach(async ({ device, agent, system, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');

    // 清理步骤：关闭文件管理器
    console.log('清理步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 清理步骤：点击桌面任意空白区域
    console.log('清理步骤：点击桌面任意空白区域');
    await agent.aiTap('桌面任意空白区域');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');

    // 清理步骤: 关闭任务栏合并应用图标
    console.log('清理步骤：关闭任务栏合并应用图标');
    await system.exec('dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.taskmanager -k noTaskGrouping -v false');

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

    // 清理步骤：关闭文件管理器
    console.log('清理步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 清理步骤: 回到桌面
    console.log('清理步骤：回到桌面');
    await uos.showDesktop();

    // 清理步骤：点击桌面任意空白区域
    console.log('清理步骤：点击桌面任意空白区域');
    await agent.aiTap('桌面任意空白区域');
  });

  test('1813267- [054]我的共享-选中单个文件夹右键菜单_确认右键菜单内容', async ({ device, agent, system, uos }) => {

    // 预期 1: 右键菜单中有打开、在新窗口打开、在新标签中打开、添加到快捷访问、取消共享、属性项
    console.log('预期 1：右键菜单中有打开、在新窗口打开、在新标签中打开、添加到快捷访问、取消共享、属性项');
    await agent.aiAssert('右键菜单中有打开、在新窗口打开、在新标签中打开、添加到快捷访问、取消共享、属性项');

  }, { timeout: 600000, tags: ['1813267', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'my share', 'right click menu', 'content'] });

  test('1813267- [054]我的共享-选中单个文件夹右键菜单_打开', async ({ device, agent, system, uos }) => {
    // 步骤 1: 点击打开
    console.log('步骤 1：点击打开');
    await agent.aiTap('右键菜单中的打开');

    // 预期 1: 打开${test_dir}文件夹成功
    console.log(`预期 1：打开${test_dir}文件夹成功`);
    await agent.aiAssert(`文件管理器已跳转到${test_dir}文件夹`);

  }, { timeout: 600000, tags: ['1813267', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'my share', 'right click menu', 'open'] });

  test('1813267- [054]我的共享-选中单个文件夹右键菜单_在新窗口打开', async ({ device, agent, system, uos }) => {
    // 步骤 1: 点击在新窗口打开
    console.log('步骤 1：点击在新窗口打开');
    await agent.aiTap('右键菜单中的在新窗口打开');

    // 预期 1: 打开${test_dir}文件夹成功
    console.log(`预期 1：打开${test_dir}文件夹成功`);
    await agent.aiAssert(`文件管理器已打开到${test_dir}文件夹`);
    await agent.aiAssert('任务栏上有两个或者两个以上的文件管理器图标');

  }, { timeout: 600000, tags: ['1813267', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'my share', 'right click menu', 'open in new window'] });

  test('1813267- [054]我的共享-选中单个文件夹右键菜单_在新标签中打开', async ({ device, agent, system, uos }) => {
    // 步骤 1: 点击在新标签中打开
    console.log('步骤 1：点击在新标签中打开');
    await agent.aiTap('右键菜单中的在新标签中打开');

    // 预期 1: 打开${test_dir}文件夹成功
    console.log(`预期 1：打开${test_dir}文件夹成功`);
    await agent.aiAssert(`文件管理器已跳转到${test_dir}文件夹`);
    await agent.aiAssert('文件管理器有两个或者两个以上的标签');

  }, { timeout: 600000, tags: ['1813267', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'my share', 'right click menu', 'open in new tab'] });

  test('1813267- [054]我的共享-选中单个文件夹右键菜单_添加到快捷访问', async ({ device, agent, system, uos }) => {
    // 步骤 1: 点击在添加到快捷访问
    console.log('步骤 1：点击添加到快捷访问');
    await agent.aiTap('右键菜单中的添加到快捷访问');

    // 预期 1: 书签添加成功
    console.log('预期 1：书签添加成功');
    await agent.aiAssert(`文件管理器左边侧边栏中有${test_dir}文件夹的书签`);
    await agent.aiRightClick(`文件管理器左边侧边栏中的${test_dir}文件夹的书签`);
    await agent.aiTap('右键菜单中的从快捷访问中删除');
    await agent.aiWaitFor(`文件管理器左边侧边栏中没有${test_dir}文件夹的书签`);
  }, { timeout: 600000, tags: ['1813267', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'my share', 'right click menu', 'add to bookmarks'] });

  // test('1813267- [054]我的共享-选中单个文件夹右键菜单_病毒查杀', async ({ device, agent, system, uos }) => {
  //   // 步骤 1: 点击病毒查杀
  //   console.log('步骤 1：点击病毒查杀');
  //   await agent.aiTap('右键菜单中的病毒查杀');

  //   // 预期 1: 打开安全中心
  //   console.log('预期 1：打开安全中心');
  //   await agent.aiAssert('安全中心已打开');
  //   await system.exec('killall deepin-defender');
  //   await agent.aiWaitFor('安全中心已关闭');

  // }, { timeout: 600000, tags: ['1813267', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'my share', 'right click menu', 'Scan Virus'] });

  test('1813267- [054]我的共享-选中单个文件夹右键菜单_属性', async ({ device, agent, system, uos }) => {
    // 步骤 1: 点击在属性
    console.log('步骤 1：点击属性');
    await agent.aiTap('右键菜单中的属性');

    // 预期 1: 打开属性窗口
    console.log('预期 1：打开属性窗口');
    await agent.aiAssert('属性窗口已打开');
    await agent.aiAssert('属性窗口中有基本信息, 权限信息, 共享管理');
    await agent.aiTap('属性窗口右上角的关闭按钮X');
    await agent.aiWaitFor('属性窗口已关闭');

  }, { timeout: 600000, tags: ['1813267', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'my share', 'right click menu', 'property'] });

  test('1813267- [054]我的共享-选中单个文件夹右键菜单_取消共享', async ({ device, agent, system, uos }) => {
    // 步骤 1: 点击取消共享
    console.log('步骤 1：点击取消共享');
    await agent.aiTap('右键菜单中的取消共享');

    // 预期 1: 取消共享成功
    console.log('预期 1：取消共享成功');
    if (await agent.aiBoolean('是否弹出了需要输入密码, 右下角按钮是确定的认证对话框')) {
      await agent.aiTap('认证对话框中的密码输入框');
      await device.typeText(PASSWD);
      await agent.aiTap('确定按钮');
    };
    assertTrue(
      await agent.aiBoolean(`文件管理器侧边栏没有我的共享项`) || await agent.aiBoolean(`文件管理器我的共享目录中没有${test_dir}文件夹`),
      `取消共享失败`
    );

  }, { timeout: 600000, tags: ['1813267', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'my share', 'right click menu', 'unshare'] });
});
