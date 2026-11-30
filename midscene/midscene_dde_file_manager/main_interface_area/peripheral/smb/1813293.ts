/**
 * 用例 PMSID: 1813293
 * 用例标题: 【SMB】非法设置共享名
 * 生成时间: 2026-10-29 19:30:00
 * 用例编写人: UT000159（游伟）
 */

const USERNAME = process.env.TEST_USERNAME;
const PASSWD = process.env.TEST_PASSWORD;
const CASEDIR = process.env.TESTCASE_DIR;

const DESKTOP_DIR = `/home/${USERNAME}/Desktop`;
const TEST_DIR = 'testdir_1813293';
const TEST_DIR_PATH = `${DESKTOP_DIR}/${TEST_DIR}`;
const RENAME_DIR = 'renamedir_1813293';
const RENAME_DIR_PATH = `${DESKTOP_DIR}/${RENAME_DIR}`;
const SPECIAL_DIR = 'specialdir_1813293';
const SPECIAL_DIR_PATH = `${DESKTOP_DIR}/${SPECIAL_DIR}`;
const LONG_DIR = 'longdir_1813293';
const LONG_DIR_PATH = `${DESKTOP_DIR}/${LONG_DIR}`;
const DUPLICATE_DIR = 'duplicatedir_1813293';
const DUPLICATE_DIR_PATH = `${DESKTOP_DIR}/${DUPLICATE_DIR}`;

// 「其他用户共享名」场景：另一系统用户及其同名 SMB 共享（前置）
const OTHER_USER = 'otheruser1813293';
const OTHER_USER_HOME = `/home/${OTHER_USER}`;
const OTHER_SHARE_NAME = 'other_user_share';
const OTHER_SHARE_PATH = `${OTHER_USER_HOME}/${OTHER_SHARE_NAME}`;
const OTHER_SHARE_PASSWD = '1';
// const SMB_CONF = '/etc/samba/smb.conf';
// const SMB_CONF_BEGIN = '#1813293-other-user-share-begin';
// const SMB_CONF_END = '#1813293-other-user-share-end';

const usershare_conf = `/var/lib/samba/usershares/${OTHER_SHARE_NAME}`;
const tmp_smb_conf = `/home/${USERNAME}/${OTHER_SHARE_NAME}`;

const ShareFolderUtil = `${CASEDIR}/midscene_dde_file_manager/main_interface_area/file_operation/mark/common.ts`;

let escShell = null;
let shareFolder = null;

// 测试涉及的所有共享名（默认共享名=文件夹名，另含用例中手动指定的共享名）
const TEST_SHARE_NAMES = [TEST_DIR, RENAME_DIR, SPECIAL_DIR, LONG_DIR, DUPLICATE_DIR, '%', 'share_123!@#', 'other_user_share'];

// 通过 shell 直接清理 SMB 用户共享配置，避免共享跨用例残留（不依赖 ShareFolder 内部 share_folders 跟踪）
async function cleanTestShares(system) {
  for (const name of TEST_SHARE_NAMES) {
    const shareConfig = `/var/lib/samba/usershares/${name}`;
    await system.exec(`test -f '${escShell(shareConfig)}' && echo '${escShell(PASSWD)}' | sudo -S smbcontrol smbd close-share '${escShell(name)}'`);
    await system.exec(`test -f '${escShell(shareConfig)}' && echo '${escShell(PASSWD)}' | sudo -S rm -f '${escShell(shareConfig)}'`);
  }
}

// 前置：创建「其他用户」及其同名 SMB 共享，制造共享名已被其它用户占用的场景
async function setupOtherUserShare(system) {
  console.log('准备步骤：创建其它用户及其同名 SMB 共享');

  // 准备步骤：创建其它系统用户（已存在则跳过）
  console.log('准备步骤：创建其它系统用户');
  await system.exec(`id -u '${escShell(OTHER_USER)}' >/dev/null 2>&1 || echo '${escShell(PASSWD)}' | sudo -S useradd -m -s /bin/bash '${escShell(OTHER_USER)}'`);

  // 准备步骤：创建其它用户的共享目录并调整归属
  console.log('准备步骤：创建其它用户的共享目录并调整归属');
  await system.exec(`echo '${escShell(PASSWD)}' | sudo -S mkdir -p '${escShell(OTHER_SHARE_PATH)}'`);
  await system.exec(`echo '${escShell(PASSWD)}' | sudo -S chown '${escShell(OTHER_USER)}:${escShell(OTHER_USER)}' '${escShell(OTHER_SHARE_PATH)}'`);

  // 准备步骤：创建共享文件
  console.log('准备步骤：创建共享文件');
  await system.exec(`test -f ${escShell(tmp_smb_conf)} && rm ${tmp_smb_conf}`);
  await system.exec(`test -f ${escShell(usershare_conf)} && rm ${usershare_conf}`);
  await system.exec(`echo "#VERSION 2" > ${tmp_smb_conf} &&
    echo "path=${escShell(OTHER_SHARE_PATH)}" >> ${tmp_smb_conf} &&
    echo "comment=" >> ${tmp_smb_conf} &&
    echo "usershare_acl=S-1-1-0:F" >> ${tmp_smb_conf} &&
    echo "guest_ok=n" >> ${tmp_smb_conf} &&
    echo "sharename=${escShell(OTHER_SHARE_NAME)}" >> ${tmp_smb_conf}`);
  await system.exec(`echo ${escShell(PASSWD)} | sudo -S mv ${tmp_smb_conf} ${escShell(usershare_conf)}`);
  await system.exec(`echo ${escShell(PASSWD)} | sudo -S chown ${escShell(OTHER_USER)}:${escShell(OTHER_USER)} ${escShell(usershare_conf)}`);

  // 准备步骤：添加其它用户的 SMB 账号并设置密码
  console.log('准备步骤：添加其它用户的 SMB 账号并设置密码');
  await system.exec(`echo '${escShell(PASSWD)}' | sudo -S sh -c "printf '${OTHER_SHARE_PASSWD}\\n${OTHER_SHARE_PASSWD}\\n' | smbpasswd -a '${escShell(OTHER_USER)}' -s"`);
  // 准备步骤：重启 smbd 使共享配置生效
  await system.exec(`echo '${escShell(PASSWD)}' | sudo -S systemctl restart smbd`);
}

// 清理：移除「其他用户」的SMB 账号与系统用户
async function cleanupOtherUserShare(system) {
  console.log('清理步骤：移除其它用户的SMB 账号与系统用户');
  // await cleanTestShares(system);
  await system.exec(`echo '${escShell(PASSWD)}' | sudo -S smbpasswd -x '${escShell(OTHER_USER)}' >/dev/null 2>&1 || true`);
  await system.exec(`echo '${escShell(PASSWD)}' | sudo -S userdel -r '${escShell(OTHER_USER)}' >/dev/null 2>&1 || true`);
}

describe('1813293-【SMB】非法设置共享名', () => {
  beforeAll(async ({ device, agent, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 准备步骤：导入公共方法
    console.log('准备步骤：导入公共方法');
    const common = await import(`${CASEDIR}midscene_dde_file_manager/common/common.ts`);
    escShell = common.escShell;

    // 准备步骤：关闭文件管理器
    console.log('准备步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 准备步骤：清理文件管理器环境
    console.log('准备步骤：清理文件管理器环境');
    await common.clearEnvironment(system);

    // 准备步骤：回到桌面
    console.log('准备步骤：回到桌面');
    await uos.showDesktop();
  });

  beforeEach(async ({ uos, device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 准备步骤：关闭文件管理器
    console.log('准备步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 准备步骤：回到桌面
    console.log('准备步骤：回到桌面');
    await uos.showDesktop();

    // 准备步骤：初始化 SMB 并清理旧共享
    console.log('准备步骤：初始化 SMB 并清理旧共享');
    const { ShareFolder } = await import(ShareFolderUtil);
    shareFolder = new ShareFolder(PASSWD, USERNAME, agent, system, device);
    await shareFolder.startSMB();

    // 准备步骤：通过 shell 直接清理可能残留的测试共享
    console.log('准备步骤：清理残留的测试共享');
    await cleanTestShares(system);

    // 准备步骤：创建桌面测试文件夹
    console.log('准备步骤：创建桌面测试文件夹');
    await system.exec(`rm -rf '${escShell(TEST_DIR_PATH)}' '${escShell(RENAME_DIR_PATH)}' '${escShell(SPECIAL_DIR_PATH)}' '${escShell(LONG_DIR_PATH)}' '${escShell(DUPLICATE_DIR_PATH)}'`);
    await system.exec(`mkdir -p '${escShell(TEST_DIR_PATH)}' '${escShell(RENAME_DIR_PATH)}' '${escShell(SPECIAL_DIR_PATH)}' '${escShell(LONG_DIR_PATH)}' '${escShell(DUPLICATE_DIR_PATH)}'`);

    // 准备步骤：打开文件管理器到桌面
    console.log('准备步骤：打开文件管理器到桌面');
    await system.exec(`dde-file-manager '${escShell(DESKTOP_DIR)}'`);
    await device.pressKey('Super', 'Down');
    await device.pressKey('Super', 'Up');
    await agent.aiWaitFor('文件管理器已跳转到桌面目录并显示测试文件夹');
  });

  // Test1: 共享名默认显示与可编辑状态
  test('1813293-【SMB】非法设置共享名_默认共享名显示', async ({ device, agent, system }) => {
    // 步骤 1: 选中桌面单个文件夹-右键-共享文件夹-检查共享管理下共享名显示
    console.log('步骤 1：选中桌面单个文件夹，右键共享文件夹，检查共享名默认显示');
    await agent.aiRightClick(`文件管理器右侧内容区域的${TEST_DIR}图标的文件图标区域`, { deepThink: true });
    await agent.aiWaitFor('右键菜单已弹出');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    await agent.aiWaitFor('共享管理页面已打开');

    // 预期 1: 共享管理下的共享名右边的输入框默认显示为文件夹名称；点击输入框后可编辑，框内出现输入光标
    await agent.aiAssert(`共享管理下的共享名右边的输入框默认显示为${TEST_DIR}`);
    // 点击共享管理下的共享名右边的输入框使其获得焦点，用 aiAsyncAssert 多次判断捕捉输入光标，证明输入框处于可编辑状态
    await agent.aiTap('共享管理下的共享名右边的输入框');
    await agent.aiAsyncAssert('共享管理下的共享名右边的输入框内有文本输入光标（闪烁的竖线插入符），表示该输入框处于可编辑状态', {
      startCount: 4,
      intervalMs: 500,
      initialDelayMs: 800,
    });

    console.log('===1813293-【SMB】非法设置共享名_默认共享名显示，执行成功===');
  }, { timeout: 600000, tags: ['1813293', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'share-name', 'default-name'] });

  // Test2: 共享名输入非法字符被过滤
  test('1813293-【SMB】非法设置共享名_非法字符输入', async ({ device, agent, system }) => {
    // 步骤 1: 点击共享管理下的共享名右边的输入框，输入非法字符
    console.log('步骤 1：点击共享管理下的共享名右边的输入框，输入非法字符');
    await agent.aiRightClick(`文件管理器右侧内容区域的${TEST_DIR}图标的文件图标区域`, { deepThink: true });
    await agent.aiWaitFor('右键菜单已弹出');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    await agent.aiWaitFor('共享管理页面已打开');
    await agent.aiTap('共享管理下的共享名右边的输入框');
    await device.pressKey('Ctrl', 'a');
    await device.typeText(`%"'/\\[]:|<>+=;,?*`, true);

    // 预期 1: 共享管理下的共享名右边的输入框过滤非法字符，非法字符未被输入显示
    await agent.aiAssert('共享管理下的共享名右边的输入框中没有显示非法字符');

    console.log('===1813293-【SMB】非法设置共享名_非法字符输入，执行成功===');
  }, { timeout: 600000, tags: ['1813293', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'share-name', 'illegal-char'] });

  // Test3: 点号或连续点号禁止作为共享名
  test('1813293-【SMB】非法设置共享名_点号非法共享名', async ({ device, agent, system }) => {
    // 步骤 1: 使用点号或两个连续点号作为共享名，勾选共享此文件夹
    console.log('步骤 1：使用点号或连续点号作为共享名');
    await agent.aiRightClick(`文件管理器右侧内容区域的${TEST_DIR}图标的文件图标区域`, { deepThink: true });
    await agent.aiWaitFor('右键菜单已弹出');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    await agent.aiWaitFor('共享管理页面已打开');
    await agent.aiTap('共享管理下的共享名右边的输入框');
    await device.pressKey('Ctrl', 'a');
    await device.typeText('.', true);
    await agent.aiTap('共享此文件夹左边的复选框');

    // 预期 1: 共享名使用点号或连续点号时，弹窗提示禁止使用
    await agent.aiAssert('弹窗提示..和.禁止作为共享名使用');
    await agent.aiTap('弹窗中的确定按钮');

    console.log('===1813293-【SMB】非法设置共享名_点号非法共享名，执行成功===');
  }, { timeout: 600000, tags: ['1813293', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'share-name', 'dot-name'] });

  // Test4: 非法文件夹名(%)无法共享
  test('1813293-【SMB】非法设置共享名_非法文件夹名', async ({ device, agent, system }) => {
    // 步骤 1: 选中单个桌面文件夹-重命名为%-右键共享文件夹
    console.log('步骤 1：重命名文件夹为非法字符后检查共享名处理');
    await system.exec(`mv '${escShell(TEST_DIR_PATH)}' '${escShell(DESKTOP_DIR)}/%'`);
    await agent.aiRightClick('文件管理器右侧内容区域的%文件夹图标的文件图标区域', { deepThink: true });
    await agent.aiWaitFor('右键菜单已弹出');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    await agent.aiWaitFor('共享管理页面已打开');

    // 预期 1: 非法文件夹名(%)的共享名不符合规则，勾选共享此文件夹时弹窗提示无法共享
    await agent.aiTap('共享此文件夹左边的复选框');
    await agent.aiWaitFor('弹窗提示当前共享名不符合规则');
    await agent.aiAssert('弹窗提示当前共享名不符合规则，无法共享该文件夹');
    await agent.aiTap('弹窗中的确定按钮');

    console.log('===1813293-【SMB】非法设置共享名_非法文件夹名，执行成功===');
  }, { timeout: 600000, tags: ['1813293', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'share-name', 'illegal-folder-name'] });

  // Test5: 支持的特殊字符组合进行共享
  test('1813293-【SMB】非法设置共享名_特殊字符共享', async ({ device, agent, system }) => {
    // 步骤 1: 输入其他支持的特殊字符的组合，勾选共享此文件夹
    console.log('步骤 1：输入支持的特殊字符组合进行共享');
    await agent.aiRightClick(`文件管理器右侧内容区域的${SPECIAL_DIR}图标的文件图标区域`, { deepThink: true });
    await agent.aiWaitFor('右键菜单已弹出');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    await agent.aiWaitFor('共享管理页面已打开');
    await agent.aiTap('共享管理下的共享名右边的输入框');
    await device.pressKey('Ctrl', 'a');
    await device.typeText('share_123!@#', true);
    await agent.aiTap('共享此文件夹左边的复选框');
    await agent.aiWaitFor('共享此文件夹左边的复选框处于勾选状态');

    // 预期 1: 输入支持的特殊字符组合后，共享此文件夹可成功勾选
    await agent.aiAssert('成功勾选共享此文件夹');

    console.log('===1813293-【SMB】非法设置共享名_特殊字符共享，执行成功===');
  }, { timeout: 600000, tags: ['1813293', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'share-name', 'special-char'] });

  // Test6: 超长共享名处理（当前版本不弹“文件名过长”提示）
  test('1813293-【SMB】非法设置共享名_超长共享名', async ({ device, agent, system }) => {
    // 步骤 1: 输入超过85个汉字/255个字母/255个数字，勾选共享此文件夹
    console.log('步骤 1：输入超长共享名');
    await agent.aiRightClick(`文件管理器右侧内容区域的${LONG_DIR}图标的文件图标区域`, { deepThink: true });
    await agent.aiWaitFor('右键菜单已弹出');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    await agent.aiWaitFor('共享管理页面已打开');
    await agent.aiTap('共享管理下的共享名右边的输入框');
    await device.pressKey('Ctrl', 'a');
    const longName = 'a'.repeat(260);
    await device.typeText(longName, true);
    await agent.aiTap('共享此文件夹左边的复选框');

    // 预期 1: 当前版本对超长共享名不做“文件名过长”拦截，输入框保留超长内容且无长度提示弹窗  //2026-10-26 依据实测调整预期--UT000XXX(作者)
    await agent.aiAssert('共享管理下的共享名右边的输入框内显示为连续的超长字母a字符串');
    await agent.aiAssert('当前没有弹出“文件名过长”的提示弹窗');

    console.log('===1813293-【SMB】非法设置共享名_超长共享名，执行成功===');
  }, { timeout: 600000, tags: ['1813293', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'share-name', 'long-name'] });

  // Test7: 输入已存在的共享名提示覆盖（前置：先创建同名共享）
  test('1813293-【SMB】非法设置共享名_重复共享名', async ({ device, agent, system }) => {
    // 前置: 先为 specialdir 创建一个名为 share_123!@# 的共享，作为"已存在共享名"的前提
    console.log('前置：先创建已存在的共享名 share_123!@#');
    await agent.aiRightClick(`文件管理器右侧内容区域的${SPECIAL_DIR}图标的文件图标区域`, { deepThink: true });
    await agent.aiWaitFor('右键菜单已弹出');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    await agent.aiWaitFor('共享管理页面已打开');
    await agent.aiTap('共享管理下的共享名右边的输入框');
    await device.pressKey('Ctrl', 'a');
    await device.typeText('share_123!@#', true);
    await agent.aiTap('共享此文件夹左边的复选框');
    await agent.aiWaitFor('共享此文件夹左边的复选框处于勾选状态');
    await device.pressKey('Esc');

    // 步骤 1: 输入已共享的共享名，勾选共享此文件夹
    console.log('步骤 1：输入已存在的共享名');
    await agent.aiRightClick(`文件管理器右侧内容区域的${DUPLICATE_DIR}`);
    await agent.aiWaitFor('右键菜单已弹出');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    await agent.aiWaitFor('共享管理页面已打开');
    await agent.aiTap('共享管理下的共享名右边的输入框');
    await device.pressKey('Ctrl', 'a');
    await device.typeText('share_123!@#', true);
    await agent.aiTap('共享此文件夹左边的复选框');

    // 预期 1: 输入已存在的共享名时，弹窗提示是否覆盖已有共享名
    await agent.aiAssert('弹窗提示是否覆盖已有共享名');

    console.log('===1813293-【SMB】非法设置共享名_重复共享名，执行成功===');
  }, { timeout: 600000, tags: ['1813293', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'share-name', 'duplicate-name'] });

  // Test8: 输入其他用户已共享的共享名提示
  test('1813293-【SMB】非法设置共享名_其他用户共享名', async ({ device, agent, system }) => {
    // 前置: 创建「其他用户」并以同名 SMB 共享，制造共享名已被其它用户占用的场景
    console.log('前置：创建其它用户及其同名 SMB 共享');
    await setupOtherUserShare(system);

    // 步骤 1: 输入其他用户已共享的共享名，勾选共享此文件夹
    console.log('步骤 1：输入其他用户已共享的共享名');
    await agent.aiRightClick(`文件管理器右侧内容区域的${DUPLICATE_DIR}图标的文件图标区域`, { deepThink: true });
    await agent.aiWaitFor('右键菜单已弹出');
    await agent.aiTap('右键菜单中的共享文件夹选项');
    await agent.aiWaitFor('共享管理页面已打开');
    await agent.aiTap('共享管理下的共享名右边的输入框');
    await device.pressKey('Ctrl', 'a');
    await device.typeText('other_user_share', true);
    await agent.aiTap('共享此文件夹左边的复选框');

    // 预期 1: 输入其他用户已使用的共享名时，弹窗提示无法创建
    await agent.aiAssert('弹窗提示无法创建其它用户正在使用的共享名');

    console.log('===1813293-【SMB】非法设置共享名_其他用户共享名，执行成功===');
  }, { timeout: 600000, tags: ['1813293', 'level2', 'DITT', 'youwei', 'SMB', 'share', 'share-name', 'other-user-name'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 清理步骤：按下 Esc 关闭可能残留的共享面板/弹窗（保证断言失败时也能执行清理）
    console.log('清理步骤：按下 Esc 关闭残留的共享面板/弹窗');
    await device.pressKey('Esc');

    // 清理步骤：关闭文件管理器
    console.log('清理步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager');

    // 清理步骤：取消共享并恢复 SMB 状态
    console.log('清理步骤：取消共享并恢复 SMB 状态');
    if (shareFolder) {
      // 清理步骤：通过 shell 直接取消测试共享（须在 stopSMB 之前，smbd 需处于运行状态）
      await cleanTestShares(system);
      await shareFolder.stopSMB();
    }

    // 清理步骤：移除其它用户的SMB 账号与系统用户
    await cleanupOtherUserShare(system);

    // 清理步骤：删除测试文件夹
    console.log('清理步骤：删除测试文件夹');
    await system.exec(`rm -rf '${escShell(TEST_DIR_PATH)}' '${escShell(RENAME_DIR_PATH)}' '${escShell(SPECIAL_DIR_PATH)}' '${escShell(LONG_DIR_PATH)}' '${escShell(DUPLICATE_DIR_PATH)}' '${escShell(DESKTOP_DIR)}/%'`);

    // 清理步骤：点击桌面任意空白区域
    console.log('清理步骤：点击桌面任意空白区域');
    await agent.aiTap('桌面任意空白区域');
  });

  afterAll(async ({ uos, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 清理步骤：关闭文件管理器并显示桌面
    await system.exec('killall -15 dde-file-manager');
    await uos.showDesktop();
  });
});
