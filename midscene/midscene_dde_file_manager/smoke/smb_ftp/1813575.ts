/**
 * 用例 PMSID: 1813575
 * 用例标题: 【SMB】共享管理-修改共享名_
 * 生成时间: 2026-10-29 19:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1813575-【SMB】共享管理-修改共享名_', () => {

  const USERNAME = process.env.TEST_USERNAME || 'uos';
  const PASSWD = process.env.TEST_PASSWORD || '';
  const CASEDIR = process.env.TESTCASE_DIR;

  const DESKTOP_DIR = `/home/${USERNAME}/Desktop`;
  const TEST_DIR = 'testdir_1813575';
  const TEST_DIR_PATH = `${DESKTOP_DIR}/${TEST_DIR}`;
  const OLD_SHARE_NAME = TEST_DIR;
  const NEW_SHARE_NAME = '新建文件夹!@#$^&()_{}lksdfggggggggggggggggggggggggggggyyhbblue';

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
    await system.exec(`rm -rf '${escShell(TEST_DIR_PATH)}'`);
    const { ShareFolder } = await import(ShareFolderUtil);
    shareFolder = new ShareFolder(PASSWD, USERNAME, agent, system, device);
    await shareFolder.startSMB();
    await shareFolder.removeUsershare(OLD_SHARE_NAME);
    await shareFolder.removeUsershare(NEW_SHARE_NAME);

    // 准备步骤：创建桌面测试文件夹及示例文件
    console.log('准备步骤：创建桌面测试文件夹及示例文件');
    await system.exec(`mkdir -p '${escShell(TEST_DIR_PATH)}'`);
    await system.exec(`echo 'share rename case 1813575' > '${escShell(`${TEST_DIR_PATH}/sample.txt`)}'`);

    // 准备步骤：使用 ShareFolder 共享桌面文件夹
    console.log('准备步骤：使用 ShareFolder 共享桌面文件夹');
    shareFolder.share_folders = [];
    await shareFolder.shareFolder(TEST_DIR, DESKTOP_DIR);

    // 处理共享过程中可能出现的密码/替换确认弹窗
    if (await agent.aiBoolean('是否弹出了请输入共享密码的对话框')) {
      await device.typeText(PASSWD);
      await agent.aiTap('确定');
      await agent.aiWaitFor('请输入共享密码的对话框已关闭');
    }
    if (await agent.aiBoolean('有 该共享名已存在, 是否替换原有共享文件夹 的弹窗')) {
      await agent.aiTap('替换');
      await agent.aiWaitFor('该共享名已存在, 是否替换原有共享文件夹 的弹窗已关闭');
    }

    // 预期：前置共享成功
    console.log('预期：前置共享成功');
    assertTrue(
      await shareFolder.usershareExists(OLD_SHARE_NAME),
      `前置条件失败：共享文件夹 ${OLD_SHARE_NAME} 未创建成功（samba usershare 配置不存在）`,
    );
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
      await shareFolder.removeUsershare(OLD_SHARE_NAME);
      await shareFolder.removeUsershare(NEW_SHARE_NAME);
    }

    // 清理步骤：删除测试目录
    console.log('清理步骤：删除测试目录');
    await system.exec(`rm -rf '${escShell(TEST_DIR_PATH)}'`);

    // 清理步骤：点击桌面任意空白区域
    console.log('清理步骤：点击桌面任意空白区域');
    await agent.aiTap('桌面任意空白区域');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
  });

  test('1813575-【SMB】共享管理-修改共享名_', async ({ device, agent, system, uos }) => {
    // 步骤 1: 在文件管理器中选中已共享的桌面文件夹，右键属性-共享管理
    console.log('步骤 1：右键已共享的文件夹，打开属性-共享管理');
    await agent.aiRightClick(`文件管理器右侧内容区域的${TEST_DIR}`);
    await agent.aiWaitFor('右键菜单已弹出且包含属性选项');
    await agent.aiTap('右键菜单中的属性选项');
    await agent.aiWaitFor('属性对话框窗口已打开');
    await agent.aiTap('共享管理');
    await agent.aiWaitFor('属性对话框的共享管理页面已展开，显示共享此文件夹勾选框和共享名输入框');

    // 预期 1: 共享已勾选且共享名输入框显示当前共享名
    console.log('预期 1：共享已勾选且共享名输入框显示当前共享名');
    await agent.aiAssert('共享此文件夹选项左边的勾选框处于勾选状态');
    await agent.aiAssert(`共享名输入框中显示当前的共享名${OLD_SHARE_NAME}`);

    // 关闭属性页面，避免后续 renameShareName 右键时被属性弹窗遮挡
    await agent.aiTap('关闭属性页面');
    await agent.aiWaitFor('属性页面已关闭');

    // 步骤 2: 修改共享名为超长特殊字符名称
    console.log('步骤 2：将共享名修改为超长特殊字符名称');
    await shareFolder.renameShareName(TEST_DIR, NEW_SHARE_NAME);

    // 预期 2: samba usershare 配置已使用新的共享名
    console.log('预期 2：samba usershare 配置已使用新的共享名');
    assertTrue(await shareFolder.usershareExists(NEW_SHARE_NAME), `共享名修改失败：samba usershare 配置中不存在 ${NEW_SHARE_NAME}`);
    assertFalse(await shareFolder.usershareExists(OLD_SHARE_NAME), `共享名修改失败：旧共享名 ${OLD_SHARE_NAME} 的配置仍然存在`);

    // 步骤 3: 打开文件管理器左侧栏“我的共享”，校验共享名已更新
    console.log('步骤 3：打开文件管理器左侧栏“我的共享”，校验共享名已更新');
    await agent.aiTap('文件管理器左侧边栏中的"我的共享"');
    await agent.aiWaitFor('我的共享目录已打开');

    // 预期 3: 我的共享中显示新共享名且不再显示旧共享名
    console.log('预期 3：我的共享中显示新共享名且不再显示旧共享名');
    await agent.aiAssert('我的共享目录中存在一个名称较长、包含"yhblue"字样（名称中间被省略号截断，显示形如"新建文件 ···yhblue"）的共享项');
    await agent.aiAssert(`我的共享目录中不再显示旧的共享名${OLD_SHARE_NAME}`);

    console.log('===1813575-【SMB】共享管理-修改共享名_，执行成功===');
  }, { timeout: 600000, tags: ['1813575', 'level3', 'DITT', 'youwei', 'SMB', 'share', 'share-management', 'rename'] });
});
