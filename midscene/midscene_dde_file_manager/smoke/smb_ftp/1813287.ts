/**
 * 用例 PMSID: 1813287
 * 用例标题: 共享管理-权限
 * 生成时间: 2026-10-29 19:30:00
 * 用例编写人: UT000159（游伟）
 */

describe('1813287-共享管理-权限', () => {
  const username = process.env.TEST_USERNAME;
  const passwd = process.env.TEST_PASSWORD;
  const caseDir = process.env.TESTCASE_DIR;

  const desktopDir = `/home/${username}/Desktop`;
  const testFolder = 'share_perm_1813287';
  const testFolderPath = `${desktopDir}/${testFolder}`;
  const shareUtilPath = `${caseDir}midscene_dde_file_manager/main_interface_area/file_operation/mark/common.ts`;

  let escShell = null;
  let shareFolder = null;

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

  test('1813287-共享管理-权限', async ({ device, agent, uos, system }) => {
    // 步骤 1: 选中桌面单个文件夹，右键打开共享管理，检查默认权限为可读写
    console.log('步骤 1：选中桌面单个文件夹，右键打开共享管理，检查默认权限为可读写');
    await openShareManagement(device, agent, passwd);
    await agent.aiAssert('共享此文件夹左边的复选框处于未勾选状态');

    // 预期 1: 勾选共享此文件夹后默认可读写，所有访问者可读写
    console.log('预期 1：勾选共享此文件夹后默认可读写');
    await agent.aiTap('共享此文件夹左边的复选框');
    await agent.aiWaitFor('共享此文件夹左边的复选框处于勾选状态');
    await agent.aiAssert('共享管理下权限显示为可读写');

    // 步骤 2: 点击共享管理下权限选择只读
    console.log('步骤 2：点击共享管理下权限选择只读');
    await expandShareManagement(agent);
    await agent.aiTap('共享管理下权限下的可读写选项');
    await agent.aiTap('共享管理下权限下拉菜单中的只读选项');
    await agent.aiWaitFor('共享管理下权限显示为只读');

    // 预期 2: 非共享者访问 smb 此文件夹只有读权限
    console.log('预期 2：验证只读权限生效');
    await agent.aiAssert('共享管理下共享管理下权限项显示为只读');

    // 步骤 3: 选择只读文件夹，右键共享，共享管理下权限选择读写
    console.log('步骤 3：选择只读文件夹，右键共享，共享管理下权限选择读写');
    await expandShareManagement(agent);
    await agent.aiTap('共享管理下权限下的可读写选项');
    await agent.aiTap('共享管理下权限下拉菜单中的可读写选项');
    await agent.aiWaitFor('共享管理下权限显示为可读写');

    // 预期 3: 共享成功，文件夹权限为 755
    // 参考用例 1690619-2备注2, 掩码改为 002, 文件夹默认权限变为了 775
    console.log('预期 3：共享成功，文件夹权限为 775');
    await agent.aiAssert('共享此文件夹左边的复选框处于勾选状态');
    await agent.aiAssert('共享管理下权限显示为可读写');
    const result = await system.exec(`stat -c %a '${escShell(testFolderPath)}'`);
    const perm = String(result.stdout || result).trim();
    assertTrue(perm === '775', `共享后文件夹权限应为 775，实际为 ${perm}`);

  }, { timeout: 600000, tags: ['1813287', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'permission'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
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
