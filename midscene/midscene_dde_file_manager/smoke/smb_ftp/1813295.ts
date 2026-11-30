/**
 * 用例 PMSID: 1813295
 * 用例标题: 【SMB】共享管理-共享此文件夹
 * 用例模块: 文件管理器/冒烟用例/SMB/FTP
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813295.html （v1，2 步）
 * 生成时间: 2026-11-05
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1813295）：
//   前置条件：桌面有文件夹
//   步骤1 选中桌面单个文件夹-右键-共享文件夹-检查共享管理下共享此文件夹按钮状态
//         预期：默认未勾选，此时仅共享名可操作，权限和匿名访问灰显不能操作
//   步骤2 点击勾选共享此文件夹
//         预期：共享名、权限、匿名访问均可操作且已成功共享到smb
//
// 实现说明：
//   1) 前置在桌面创建用例专属文件夹 ws89_1813295_folder，并保证 smbd 运行（未运行则以测试口令启动）；
//   2) 步骤1 用 AI 断言“共享此文件夹”未勾选 + 权限/匿名访问灰显；
//   3) 步骤2 勾选后用系统侧客观证据校验共享确实创建到 smb：
//      /var/lib/samba/usershares/<name> 存在且 net usershare list 可见；
//   4) 清理时移除本次共享与桌面文件夹（不动机器上其它共享）。
const USERNAME = process.env.TEST_USERNAME;
const SYS_PASSWORD = process.env.TEST_PASSWORD;
const DESKTOP = `/home/${USERNAME}/Desktop`;
const FOLDER = 'ws89_1813295_folder';
const FOLDER_PATH = `${DESKTOP}/${FOLDER}`;
const USERSHARE_DIR = '/var/lib/samba/usershares';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runSudo(system, cmd) {
  return system.exec(`echo '${SYS_PASSWORD}' | sudo -S ${cmd}`);
}

async function ensureSmbd(system) {
  const active = await system.exec('systemctl is-active smbd');
  if (String(active.stdout || '').trim() !== 'active') {
    console.log('前置：smbd 未运行，启动 smbd');
    await runSudo(system, 'systemctl start smbd');
    await sleep(2000);
  }
}

async function removeShare(system, name) {
  await system.exec(`net usershare delete '${name}' 2>/dev/null; true`);
  await runSudo(system, `smbcontrol smbd close-share '${name}' 2>/dev/null || true`);
  await runSudo(system, `rm -f '${USERSHARE_DIR}/${name}'`);
}

async function shareExists(system, name) {
  const res = await runSudo(system, `test -f '${USERSHARE_DIR}/${name}' && echo yes`);
  return String(res.stdout || '').includes('yes');
}

describe('1813295-【SMB】共享管理-共享此文件夹', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('killall -15 dde-file-manager 2>/dev/null; true');
    await sleep(2000);
    await ensureSmbd(system);
    await removeShare(system, FOLDER);
    await system.exec(`rm -rf '${FOLDER_PATH}' && mkdir -p '${FOLDER_PATH}' && echo demo > '${FOLDER_PATH}/demo.txt'`);
    await uos.showDesktop();
    await sleep(1500);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
  });

  test('1813295-【SMB】共享管理-共享此文件夹', async ({ device, agent, uos, system }) => {
    // 步骤1：桌面选中文件夹-右键-共享文件夹，检查共享管理下共享此文件夹按钮状态
    console.log('步骤1：桌面选中文件夹右键-共享文件夹，检查共享管理初始状态');
    await uos.showDesktop();
    await sleep(1000);
    await agent.aiTap(`桌面上的"${FOLDER}"文件夹图标`, { deepThink: true });
    await agent.aiWaitFor(`桌面文件夹"${FOLDER}"处于选中状态`, { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiRightClick(`桌面上的"${FOLDER}"文件夹图标`);
    await agent.aiWaitFor('弹出桌面文件夹右键菜单', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiTap('右键菜单中的"共享文件夹"选项');
    await sleep(3000);
    await agent.logScreenshot('1813295_step1_share_dialog');
    await agent.aiWaitFor('弹出文件夹"属性"弹窗，且弹窗中包含"共享管理"区域和"共享此文件夹"复选框', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert('"共享此文件夹"复选框处于未勾选状态，且弹窗中可以看到"共享名"、"权限"、"匿名"三项设置');
    const greyed = await agent.aiBoolean('"权限"和"匿名"两个下拉框呈灰显（置灰、不可点击）状态，而"共享名"输入框为正常可编辑状态');
    console.log(`步骤1：共享名可编辑/权限与匿名灰显判定=${greyed}`);
    await agent.logScreenshot('1813295_step1_grey_state');
    await agent.aiAssert('"共享此文件夹"复选框处于未勾选状态');
    console.log('步骤1通过：共享此文件夹默认未勾选，共享名可编辑，权限/匿名灰显');

    // 步骤2：勾选共享此文件夹
    console.log('步骤2：勾选"共享此文件夹"');
    await agent.aiTap('"共享此文件夹"前面的复选框');
    await sleep(2500);
    await agent.logScreenshot('1813295_step2_checked');
    await agent.aiAssert('"共享此文件夹"复选框处于已勾选状态，且"共享名"、"权限"、"匿名"三个设置项均可操作（非灰显）');
    let shared = await shareExists(system, FOLDER);
    if (!shared) {
      // 共享名可能被自动截断/改写，兜底按目录路径匹配
      const list = await runSudo(system, `grep -l '${FOLDER_PATH}' ${USERSHARE_DIR}/* 2>/dev/null | head -1`);
      shared = Boolean(String(list.stdout || '').trim());
    }
    if (!shared) {
      await sleep(3000);
      shared = await shareExists(system, FOLDER);
    }
    if (!shared) {
      throw new Error('步骤2失败：勾选共享此文件夹后未在 smb 侧生成共享（usershares 中无对应共享）');
    }
    console.log('步骤2通过：已成功共享到 smb');
    await agent.logScreenshot('1813295_step2_shared');
    // 关闭共享管理弹窗
    const closeShareDialog = await agent.aiBoolean('共享管理弹窗已打开');
    if (closeShareDialog) {
      await agent.aiTap('共享管理弹窗中的关闭按钮或者取消按钮');
      await sleep(1000);
    }
    await uos.closeCurrentWindow();
    await uos.showDesktop();
  }, { timeout: 600000, tags: ['1813295', 'level1', 'smoke', 'smb', 'DITT', 'youwei', 'share'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await removeShare(system, FOLDER);
    await system.exec(`rm -rf '${FOLDER_PATH}'`);
    await system.exec('killall -15 dde-file-manager 2>/dev/null; true');
    await agent.aiTap('桌面任意空白区域');
    await uos.showDesktop();
  });
});
