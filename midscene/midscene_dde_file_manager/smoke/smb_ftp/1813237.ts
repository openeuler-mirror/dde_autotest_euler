/**
 * 用例 PMSID: 1813237
 * 用例标题: 【SMB】挂载smb-通过搜索挂载smb
 * 用例模块: 文件管理器/冒烟用例/SMB/FTP
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813237.html （v1，5 步）
 * 生成时间: 2026-11-05
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1813237）：
//   前置条件：1. 不允许匿名访问  2. 已设置共享密码
//   步骤1 打开文件管理器-点击搜索-输入smb://IP地址   预期：显示此IP地址下所有的共享文件夹
//   步骤2 点击某个文件夹                              预期：弹窗选择匿名访问或注册用户访问
//   步骤3 点击匿名切换到匿名tab-点击连接              预期：弹窗提示挂载设备出错
//   步骤4 再重新访问smb地址-输入用户名和正确密码-连接   预期：打开该文件夹，左侧侧边栏新增该文件夹smb目录
//   步骤5 点击侧边栏计算机-观察显示                   预期：计算机磁盘下显示刚挂载的smb文件夹目录
//
// 实现说明：
//   1) 前置用本机（测试机）共享实现：net usershare 创建共享（guest_ok=n → 不允许匿名访问），
//      smbpasswd 设置用户共享口令（等价于文件管理器「设置共享密码」），beforeAll 用 smbclient
//      客观校验"匿名被拒 + 注册用户可访问"，前置不成立直接失败；
//   2) 定位策略：界面元素按无障碍优先、AI 兜底；挂载结果同时用 mount 表（确定性证据）与
//      界面断言双重校验，不看图猜结论；
//   3) 步骤1 的"点击搜索"在本版本文件管理器中即顶部地址/搜索输入框：点击后按 Ctrl+L 切到地址
//      输入模式，输入 smb://IP 回车即列出该服务器全部共享文件夹（与用例预期一致）。
//
// 用例数据：共享名 share1813237，共享内文件 share1813237.txt

const CASEDIR = process.env.TESTCASE_DIR;
const HELPERS = `${CASEDIR}midscene_dde_file_manager/main_interface_area/external_device/smb/local_share_common.ts`;
const SMB_USERNAME = process.env.TEST_USERNAME;
const SMB_CREDENTIAL

const SHARE = 'share1813237';
const SHARE_FILE = '3237.txt';
const SHARE_PATH = `/home/${SMB_USERNAME}/Desktop/${SHARE}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('1813237-【SMB】挂载smb-通过搜索挂载smb', () => {
  let ip = '';
  // 前置资源运行时状态：用于清理时对称还原（本次启动的 smbd / 本次新建的 SMB 账号）
  let envState = { startedSmbd: false, accountCreated: true };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const H = await import(HELPERS);
    ip = await H.hostIp(system);
    console.log(`本机（smb 服务器）IP：${ip}`);

    // 前置条件1：不允许匿名访问；前置条件2：已设置共享密码
    const pwState = await H.ensureSmbPassword(system, SMB_USERNAME, SMB_PASSWORD);
    const shareState = await H.ensureLocalUsershare(system, SHARE, SHARE_PATH, '1813237-smb-mount-by-search', SHARE_FILE);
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

  test('1813237-【SMB】挂载smb-通过搜索挂载smb', async ({ device, agent, uos, system, dogtail }) => {
    const H = await import(HELPERS);

    // 步骤1：打开文件管理器-点击搜索-输入 smb://IP地址
    console.log('步骤1：点击搜索框并输入 smb://IP');
    try {
      await agent.aiTap('文件管理器窗口右上角的"搜索"输入框', { deepThink: true });
    } catch (error) {
      console.log(`点击搜索框失败（改用 Ctrl+L 聚焦）: ${String(error).slice(0, 100)}`);
    }
    await H.browseSmbHost(device, ip);
    await agent.logScreenshot('1813237_step1_share_list');
    // 预期1：显示此IP地址下所有的共享文件夹
    await agent.aiAssert(`文件管理器内容区域列出了服务器 ${ip} 上的共享文件夹，其中包含本次测试的共享目录"${SHARE}"（图标名称可能折行显示），另外还有 print$ 等共享`);
    console.log('预期1通过：搜索结果列出了该 IP 下的共享文件夹');

    // 步骤2：点击某个文件夹
    console.log('步骤2：双击共享文件夹');
    await H.openShareFolder(agent, SHARE);
    await agent.logScreenshot('1813237_step2_auth_dialog');
    await H.assertBothIdentityTabs(agent);
    // 预期2：弹窗选择匿名访问或注册用户访问
    await agent.aiAssert('弹窗提供"匿名"与"注册用户"两种连接身份供选择');
    console.log('预期2通过：授权弹窗提供匿名/注册用户两种身份');

    // 步骤3：点击匿名切换到匿名tab-点击连接
    console.log('步骤3：切换匿名身份并连接');
    await H.connectAsAnonymous(agent);
    await agent.aiWaitFor('出现挂载失败的错误提示弹窗', { timeoutMs: 40000, checkIntervalMs: 1000 });
    await agent.logScreenshot('1813237_step3_anonymous_failed');
    // 预期3：弹窗提示挂载设备出错
    await agent.aiAssert('弹窗提示挂载失败、不允许匿名挂载');
    if (await H.isMounted(system, ip, SHARE)) {
      throw new Error('匿名连接不应挂载成功（预期挂载设备出错）');
    }
    await agent.aiTap('错误提示弹窗中的"确定"按钮');
    await sleep(1500);
    console.log('预期3通过：匿名连接被拒绝，未建立挂载');

    // 步骤4：再重新访问smb地址-输入用户名和正确密码-点击连接
    console.log('步骤4：重新访问 smb 地址并以注册用户连接');
    await H.browseSmbHost(device, ip);
    await H.openShareFolder(agent, SHARE);
    await H.connectAsRegisteredUser(agent, device, { username: SMB_USERNAME, password: SMB_PASSWORD, remember: true });
    await agent.aiWaitFor(`文件管理器内容区域出现共享文件"${SHARE_FILE}"`, { timeoutMs: 60000, checkIntervalMs: 1000 });
    await agent.logScreenshot('1813237_step4_mounted');
    if (!(await H.isMounted(system, ip, SHARE))) {
      throw new Error('注册用户连接后未建立 smb 挂载');
    }
    // 预期4：打开该文件夹，左侧侧边栏新增该文件夹 smb 目录
    await agent.aiAssert(`文件管理器内容区域显示了共享文件夹内的文件 ${SHARE_FILE}`);
    await agent.aiAssert(`文件管理器左侧边栏网络分组下新增了目录"${ip}"`);
    console.log('预期4通过：文件夹已打开，侧边栏新增 smb 目录');

    // 步骤5：点击侧边栏计算机-观察显示
    console.log('步骤5：点击侧边栏计算机并检查磁盘列表');
    await agent.aiTap('文件管理器左侧边栏的"计算机"');
    await sleep(1500);
    await agent.logScreenshot('1813237_step5_computer');
    // 预期5：计算机磁盘下显示刚挂载的smb文件夹目录
    await agent.aiAssert(`文件管理器"计算机"页面的磁盘列表中显示刚挂载的目录"${ip}"`);
    console.log('预期5通过：计算机磁盘列表显示刚挂载的 smb 目录');
  }, { timeout: 900000, tags: ['1813237', 'level2', 'smb', 'youwei'] });

  afterEach(async () => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const H = await import(HELPERS);
    const mountPath = `/media/${SMB_USERNAME}/smbmounts/smb-share:server=${ip},share=${SHARE}`;
    try {
      // 本次勾选了记住密码，卸载时用"取消记住密码并卸载"
      await H.unmountFromSidebar(agent, device, system, ip, 'forget');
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
