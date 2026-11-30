/**
 * 用例 PMSID: 1813229
 * 用例标题: 【SMB】挂载smb-不勾选记住密码
 * 用例模块: 文件管理器/冒烟用例/SMB/FTP
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813229.html （v1，4 步）
 * 生成时间: 2026-11-05
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1813229）：
//   前置条件：已设置共享密码
//   步骤1 打开文件管理器-点击搜索-输入smb://IP地址-点击任一文件夹  预期：弹窗选择匿名访问或注册用户访问
//   步骤2 输入用户名和正确密码-点击连接                            预期：成功访问
//   步骤3 侧边栏该smb目录-右键点击卸载                             预期：成功卸载
//   步骤4 再次输入smb地址访问-检查是否弹出登录验证框                预期：弹出登录验证框，可选择匿名访问或用户访问
//
// 实现说明：
//   1) 前置用本机（测试机）共享实现：net usershare 创建共享（guest_ok=n），smbpasswd 设置用户
//      共享口令（等价于文件管理器「设置共享密码」），beforeAll 用 smbclient 客观校验前置成立；
//   2) 本用例核心是"不勾选记住密码"：步骤2 连接前显式校验"记住密码"复选框处于未勾选状态，
//      步骤3 卸载后用 mount 表（确定性证据）确认卸载成功，步骤4 再访问时必须重新弹出登录验证框；
//   3) 挂载/卸载结果同时用 mount 表与界面断言双重校验。
//
// 用例数据：共享名 share1813229，共享内文件 share1813229.txt

const CASEDIR = process.env.TESTCASE_DIR;
const HELPERS = `${CASEDIR}midscene_dde_file_manager/main_interface_area/external_device/smb/local_share_common.ts`;
const SMB_USERNAME = process.env.TEST_USERNAME;
const SMB_CREDENTIAL

const SHARE = 'share1813229';
const SHARE_FILE = '3229.txt';
const SHARE_PATH = `/home/${SMB_USERNAME}/Desktop/${SHARE}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('1813229-【SMB】挂载smb-不勾选记住密码', () => {
  let ip = '';
  let mountPath = '';
  // 前置资源运行时状态：用于清理时对称还原（本次启动的 smbd / 本次新建的 SMB 账号）
  let envState = { startedSmbd: false, accountCreated: true };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const H = await import(HELPERS);
    ip = await H.hostIp(system);
    mountPath = `/media/${SMB_USERNAME}/smbmounts/smb-share:server=${ip},share=${SHARE}`;
    console.log(`本机（smb 服务器）IP：${ip}`);

    // 前置条件：已设置共享密码
    const pwState = await H.ensureSmbPassword(system, SMB_USERNAME, SMB_PASSWORD);
    const shareState = await H.ensureLocalUsershare(system, SHARE, SHARE_PATH, '1813229-smb-mount-no-remember', SHARE_FILE);
    envState = { startedSmbd: shareState.startedSmbd, accountCreated: pwState.accountCreated };
    await H.verifyShareAccess(system, ip, SHARE, SMB_USERNAME, SMB_PASSWORD, SHARE_FILE);

    await system.exec('kill -TERM $(pidof dde-file-manager) 2>/dev/null; true');
    await sleep(2000);
    await uos.openApp('文件管理器');
    await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 40000, checkIntervalMs: 1000 });
  });

  beforeEach(async () => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1813229-【SMB】挂载smb-不勾选记住密码', async ({ device, agent, uos, system }) => {
    const H = await import(HELPERS);

    // 步骤1：打开文件管理器-点击搜索-输入 smb://IP地址-点击任一文件夹
    console.log('步骤1：点击搜索框并输入 smb://IP，打开共享文件夹');
    try {
      await agent.aiTap('文件管理器窗口右上角的"搜索"输入框', { deepThink: true });
    } catch (error) {
      console.log(`点击搜索框失败（改用 Ctrl+L 聚焦）: ${String(error).slice(0, 100)}`);
    }
    await H.browseSmbHost(device, ip);
    await agent.logScreenshot('1813229_step1_share_list');
    await H.openShareFolder(agent, SHARE);
    await agent.logScreenshot('1813229_step1_auth_dialog');
    await H.assertBothIdentityTabs(agent);
    // 预期1：弹窗选择匿名访问或注册用户访问
    await agent.aiAssert('弹窗提供"匿名"与"注册用户"两种连接身份供选择');
    console.log('预期1通过：授权弹窗提供匿名/注册用户两种身份');

    // 步骤2：输入用户名和正确密码-点击连接（不勾选"记住密码"）
    console.log('步骤2：以注册用户连接，且不勾选"记住密码"');
    await H.connectAsRegisteredUser(agent, device, { username: SMB_USERNAME, password: SMB_PASSWORD, remember: false });
    await agent.aiWaitFor(`文件管理器内容区域出现共享文件"${SHARE_FILE}"`, { timeoutMs: 60000, checkIntervalMs: 1000 });
    await agent.logScreenshot('1813229_step2_mounted');
    // 预期2：成功访问
    await agent.aiAssert(`文件管理器内容区域显示了共享文件夹内的文件 ${SHARE_FILE}`);
    if (!(await H.isMounted(system, ip, SHARE))) {
      throw new Error('注册用户连接后未建立 smb 挂载');
    }
    console.log('预期2通过：成功访问共享文件夹（未勾选记住密码）');

    // 步骤3：侧边栏该smb目录-右键点击卸载
    console.log('步骤3：侧边栏 smb 目录右键卸载');
    await H.unmountFromSidebar(agent, device, system, ip, 'plain');
    await sleep(1500);
    await agent.logScreenshot('1813229_step3_unmounted');
    // 预期3：成功卸载
    if (await H.isMounted(system, ip, SHARE)) {
      throw new Error(`右键卸载后共享仍处于挂载状态: ${mountPath}`);
    }
    console.log('预期3通过：smb 目录已成功卸载');

    // 步骤4：再次输入smb地址访问-检查是否弹出登录验证框
    console.log('步骤4：再次访问 smb 地址，检查是否重新弹出登录验证框');
    await H.browseSmbHost(device, ip);
    await H.openShareFolder(agent, SHARE);
    await agent.logScreenshot('1813229_step4_auth_dialog_again');
    // 预期4：弹出登录验证框，可选择匿名访问或用户访问（未记住密码）
    await agent.aiAssert('再次访问时重新弹出了需要授权来访问的登录验证框');
    await H.assertBothIdentityTabs(agent);
    console.log('预期4通过：未记住密码，再次访问重新弹出登录验证框');
    await H.cancelAuthDialog(agent);
  }, { timeout: 900000, tags: ['1813229', 'level2', 'smb', 'youwei'] });

  afterEach(async () => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const H = await import(HELPERS);
    try {
      if (await H.isMounted(system, ip, SHARE)) {
        await H.unmountFromSidebar(agent, device, system, ip, 'plain');
      }
    } catch (error) {
      console.log(`界面卸载失败，改用命令兜底: ${String(error).slice(0, 120)}`);
    }
    await system.exec(`umount '${mountPath}' 2>/dev/null; true`);
    if (await H.isMounted(system, ip, SHARE)) {
      await system.exec(`echo '${process.env.TEST_PASSWORD}' | sudo -S umount -l '${mountPath}' 2>/dev/null; true`);
    }
    await system.exec('kill -TERM $(pidof dde-file-manager) 2>/dev/null; true');
    // 先移除本次新建的 SMB 账号（smbd 需在运行态），再删共享/目录并还原 smbd 启停状态
    await H.removeSmbAccount(system, SMB_USERNAME, envState);
    await H.removeLocalUsershare(system, SHARE, SHARE_PATH, envState);
    await uos.showDesktop();
  });
});
