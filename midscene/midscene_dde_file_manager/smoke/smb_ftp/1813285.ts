/**
 * 用例 PMSID: 1813285
 * 用例标题: 【SMB】匿名访问
 * 生成时间: 2026-11-06 16:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1813285-【SMB】匿名访问', () => {
  const username = process.env.TEST_USERNAME;
  const passwd = process.env.TEST_PASSWORD;
  const caseDir = process.env.TESTCASE_DIR;

  const desktopDir = `/home/${username}/Desktop`;
  const testFolder = 'share_perm_1813285';
  const testFolderPath = `${desktopDir}/${testFolder}`;
  const shareUtilPath = `${caseDir}midscene_dde_file_manager/main_interface_area/file_operation/mark/common.ts`;
  const commonPath = `${caseDir}midscene_dde_file_manager/common/common.ts`;

  let escShell = null;
  let shareFolder = null;

  async function cleanSmbMounts(agent, ip) {
    await agent.aiRightClick(`侧边栏中的${ip}文本`);
    await agent.aiWaitFor("出现重命名文本");
    if (await agent.aiBoolean(`页面出现取消记住密码并卸载选项`)) {
      await agent.aiTap("取消记住密码并卸载选项");
    } else {
      await agent.aiTap("移除选项");
    }
  }

  beforeAll(async ({ device, agent, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('killall -15 dde-file-manager');

    // 准备步骤：导入公共方法
    console.log('准备步骤：导入公共方法');
    const common = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    escShell = common.escShell;

    // 准备步骤：清理并创建桌面测试文件夹
    console.log('准备步骤：清理并创建桌面测试文件夹');
    await system.exec(`rm -rf '${escShell(testFolderPath)}'`);
    await system.exec(`mkdir -p '${escShell(testFolderPath)}'`);

    // 准备步骤：回到桌面
    console.log('准备步骤：回到桌面');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('killall -15 dde-file-manager');
    await uos.showDesktop();

    // 准备步骤：初始化 SMB 环境并清理旧共享
    console.log('准备步骤：初始化 SMB 环境并清理旧共享');
    const { ShareFolder } = await import(shareUtilPath);
    shareFolder = new ShareFolder(passwd, username, agent, system, device);
    await shareFolder.startSMB();
    await shareFolder.unshareFolder(testFolder);
    await shareFolder.removeUsershare(testFolder);

    // 准备步骤：重建桌面测试文件夹
    console.log('准备步骤：重建桌面测试文件夹');
    await system.exec(`rm -rf '${escShell(testFolderPath)}'`);
    await system.exec(`mkdir -p '${escShell(testFolderPath)}'`);

    // 准备步骤：打开文件管理器到桌面
    console.log('准备步骤：打开文件管理器到桌面');
    await system.exec(`dde-file-manager '${escShell(desktopDir)}'`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor('文件管理器已跳转到桌面目录');
  });

  async function openShareManagement(device, agent, passwd) {
    await agent.aiRightClick(`文件管理器右侧内容区域的${testFolder}文件夹`);
    await agent.aiWaitFor('右键菜单已显示');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    if (await agent.aiBoolean('是否弹出了需要输入密码的认证对话框')) {
      await agent.aiTap('认证对话框中的密码输入框');
      await device.typeText(passwd);
      await agent.aiTap('确定');
    }
    await expandShareManagement(agent);
  }

  async function expandShareManagement(agent) {
    if (!await agent.aiBoolean('共享管理菜单已展开')) {
      await agent.aiTap('共享管理');
    }
    await agent.aiWaitFor('共享管理菜单已展开');
  }

  test('1813285-【SMB】匿名访问', async ({ device, agent, uos, system }) => {
    // 步骤 1: 选中桌面单个文件夹-右键-共享文件夹-勾选共享此文件夹-检查共享管理下匿名访问显示
    console.log('步骤 1：选中桌面单个文件夹-右键-共享文件夹-勾选共享此文件夹-检查共享管理下匿名访问显示');
    await openShareManagement(device, agent, passwd);
    await agent.aiAssert('共享此文件夹左边的复选框处于未勾选状态');

    // 预期 1: 勾选共享此文件夹后匿名默认不允许
    console.log('预期 1：勾选共享此文件夹后默认可读写');
    await agent.aiTap('共享此文件夹左边的复选框');
    await agent.aiWaitFor('共享此文件夹左边的复选框处于勾选状态');
    await agent.aiAssert('共享管理下匿名显示为不允许');

    // 步骤 2: 点击共享管理下匿名选中允许
    console.log('步骤 2：点击共享管理下匿名选中允许');
    await expandShareManagement(agent);
    await agent.aiTap('共享管理下匿名下的不允许选项');
    await agent.aiTap('共享管理下匿名下拉菜单中的允许选项');
    await agent.aiWaitFor('共享管理下匿名显示为允许');

    // 预期 2: 共享管理下匿名设置允许成功
    console.log('预期 2：共享管理下匿名设置允许成功');
    await agent.aiAssert('共享管理下匿名显示为允许');

    // 步骤 3: 关闭共享管理窗口和文件管理器
    console.log('步骤 3：关闭共享管理窗口和文件管理器');
    await device.pressKey('Escape');
    await system.exec('killall -15 dde-file-manager');
    await agent.aiWaitFor('没有文件管理器窗口');

    // 步骤 3: 访问匿名共享的文件夹
    console.log('步骤 3：访问匿名共享的文件夹');
    await system.exec(`dde-file-manager`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor('已打开文件管理器计算机页面');
    await device.pressKey('Ctrl', 'L');
    await device.pressKey('Ctrl', 'A');
    await device.pressKey('Delete');
    await device.typeText(`smb://127.0.0.1/${testFolder}`);
    await device.pressKey('Enter');
    while (await agent.aiBoolean('是否弹出了需要输入密码, 右下角按钮是确定的认证对话框')) {
      await agent.aiTap('认证对话框中的密码输入框');
      await device.typeText(passwd);
      await agent.aiTap('确定');
      await agent.aiWaitFor('认证对话框已关闭或者弹出了需要输入密码的认证对话框');
    }
    await agent.aiWaitFor(`弹出了需要授权来访问smb://127.0.0.1/${testFolder}的对话框`);
    await agent.aiTap('对话框上的匿名按钮');
    await agent.aiWaitFor('对话框上匿名选项被选中');
    await agent.aiTap('对话框上的连接按钮');
    await agent.aiWaitFor(`已打开文件管理器127.0.0.1上的 ${testFolder}文件夹`);

    // 预期 3: 可以正常访问文件夹, 并可对文件夹进行读写
    console.log('预期 3：可以正常访问文件夹，并可对文件夹进行读写');
    const smbpath = `/media/${username}/smbmounts/smb-share:server=127.0.0.1,share=${testFolder}`;
    // 验证可写
    let result = await system.exec(`echo "test" > ${smbpath}/test.txt`);
    assertTrue(result.success, '写入文件失败');
    // 验证可读
    result = await system.exec(`cat ${smbpath}/test.txt`);
    assertTrue(result.success, '读取文件失败');

    console.log('===1813285-【SMB】匿名访问，执行成功===');
  }, { timeout: 600000, tags: ['1813285', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'anonymous'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 清理步骤: 清理smb挂载的文件夹
    console.log('清理步骤：清理smb挂载的文件夹');
    await cleanSmbMounts(agent, "127.0.0.1");

    // 清理步骤: 关闭文件管理器
    console.log('清理步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 清理步骤: 关闭可能的密码认证对话框
    console.log('清理步骤：关闭可能的密码认证对话框');
    if (await agent.aiBoolean('是否弹出了需要输入密码的认证对话框')) {
      await agent.aiTap('认证对话框中的密码输入框');
      await device.typeText(passwd);
      await agent.aiTap('确定');
    }

    // 清理步骤：取消共享并清理 SMB 状态
    console.log('清理步骤：取消共享并清理 SMB 状态');
    if (shareFolder) {
      await shareFolder.unshareFolder(testFolder);
      await shareFolder.stopSMB();
    }

    // 清理步骤：删除测试文件夹
    console.log('清理步骤：删除测试文件夹');
    await system.exec(`test -d '${escShell(testFolderPath)}' && rm -rf '${escShell(testFolderPath)}'`);

    // 清理步骤：点击桌面任意空白区域
    console.log('清理步骤：点击桌面任意空白区域');
    await agent.aiTap('桌面任意空白区域');
  });

  afterAll(async ({ uos, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall -15 dde-file-manager');
    await uos.showDesktop();
  });
});
