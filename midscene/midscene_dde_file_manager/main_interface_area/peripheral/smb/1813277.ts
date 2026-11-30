/**
 * 用例 PMSID: 1813277
 * 用例标题: 共享-更改文件所有者为其他成员或属组成员不能共享文件夹
 * 生成时间: 2026-11-14
 * 用例编写人：UT000686(李双双)
 */
// @ts-nocheck
require('dotenv/config');

const fs = require('fs');

const USERNAME = process.env.TEST_USERNAME;
const PASSWD = process.env.TEST_PASSWORD;

const DOC_DIR = `/home/${USERNAME}/Documents`;
const OTHER_USER = 'lp';

// 277-1：所有者改为其他成员，当前用户不是所有者，右键无“共享文件夹”
const OWNER_CHANGED_DIR = '277-1';
// 277-2：属组改为 lp，所有者仍是当前用户，右键仍有“共享文件夹”且可共享
const GROUP_CHANGED_DIR = '277-2';

const OWNER_CHANGED_PATH = `${DOC_DIR}/${OWNER_CHANGED_DIR}`;
const GROUP_CHANGED_PATH = `${DOC_DIR}/${GROUP_CHANGED_DIR}`;

// samba 用户共享配置目录，共享成功后会在该目录生成与共享名同名的配置文件
const USERSHARE_DIR = '/var/lib/samba/usershares';
// samba 共享账号密码，与公共方法 ShareFolder 的默认共享密码保持一致
const SMB_SHARE_PASSWORD = '1';

let shareFolderUtil = null;

const COMMON_SUFFIX = 'midscene_dde_file_manager/main_interface_area/file_operation/mark/common.ts';

// TESTCASE_DIR 在本机配置为不存在的 apps 目录，这里按目录逐级回退，保证公共方法能正确加载
function findCommonDir() {
  const candidates = [
    process.env.TESTCASE_DIR,
    process.env.TESTCASE_DIR ? process.env.TESTCASE_DIR.replace(/apps\/?$/, '') : null,
    `${process.cwd()}/`,
  ].filter(Boolean);

  for (const dir of candidates) {
    const base = dir.endsWith('/') ? dir : `${dir}/`;
    if (fs.existsSync(`${base}${COMMON_SUFFIX}`)) {
      return base;
    }
  }
  throw new Error(`无法定位公共方法文件: ${COMMON_SUFFIX}`);
}

// 判断指定共享是否已生效（以 samba usershare 配置文件为准）
async function usershareExists(system, shareName) {
  const result = await system.exec(`test -f '${USERSHARE_DIR}/${shareName}' && echo exists`);
  return String(result?.stdout || '').includes('exists');
}

// 轮询等待共享生效，避免固定 sleep 造成不稳定
async function waitUsershare(system, shareName, timeoutMs = 30000) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    if (await usershareExists(system, shareName)) {
      return true;
    }
    await system.exec('sleep 1');
  }
  return false;
}

// 右键指定文件夹并等待菜单弹出，失败时重试一次，规避偶发点击未命中
async function rightClickFolder(agent, folderName) {
  for (let attempt = 0; attempt < 2; attempt++) {
    await agent.aiRightClick(`文件管理器右侧内容区域中的${folderName}文件夹图标`, { deepThink: true });
    try {
      await agent.aiWaitFor('已弹出文件右键菜单', { timeoutMs: 15000 });
      return;
    } catch (error) {
      if (attempt === 1) {
        throw error;
      }
    }
  }
}

// 关闭残留的属性窗口/弹窗，避免影响后续用例
async function closeResidualDialogs(agent, device) {
  for (let i = 0; i < 2; i++) {
    if (await agent.aiBoolean('当前存在打开的文件夹属性窗口或弹窗')) {
      await agent.aiTap('当前弹窗右上角的关闭按钮X');
    } else {
      break;
    }
  }
  await device.pressKey('Esc');
}

describe('1813277-共享-更改文件所有者为其他成员或属组成员不能共享文件夹', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');

    console.log('准备步骤：关闭文件管理器');
    await system.exec('killall -15 dde-file-manager >/dev/null 2>&1 || true');

    console.log('准备步骤：清理历史共享与测试目录');
    await system.exec(
      `echo '${PASSWD}' | sudo -S sh -c "smbcontrol smbd close-share '${GROUP_CHANGED_DIR}' >/dev/null 2>&1 || true; rm -f '${USERSHARE_DIR}/${GROUP_CHANGED_DIR}'"`,
    );
    await system.exec(`rm -rf '${OWNER_CHANGED_PATH}' '${GROUP_CHANGED_PATH}'`);

    console.log('准备步骤：创建277-1、277-2测试目录');
    await system.exec(`mkdir -p '${OWNER_CHANGED_PATH}' '${GROUP_CHANGED_PATH}'`);

    console.log('准备步骤：277-1所有者改为其他成员lp；277-2属组改为lp且所有者保持为当前用户');
    await system.exec(`echo '${PASSWD}' | sudo -S chown '${OTHER_USER}:${OTHER_USER}' '${OWNER_CHANGED_PATH}'`);
    await system.exec(`echo '${PASSWD}' | sudo -S chown '${USERNAME}:${USERNAME}' '${GROUP_CHANGED_PATH}'`);
    await system.exec(`echo '${PASSWD}' | sudo -S chgrp -R '${OTHER_USER}' '${GROUP_CHANGED_PATH}'`);

    // 前置初始化 samba 账号与 smbd 服务：账号缺失时共享会弹出“设置共享密码”弹窗，干扰共享流程
    console.log('准备步骤：初始化samba共享账号与服务');
    const { ShareFolder } = await import(`${findCommonDir()}${COMMON_SUFFIX}`);
    shareFolderUtil = new ShareFolder(PASSWD, USERNAME, null, system, null);
    await shareFolderUtil.startSMB();

    console.log('准备步骤：回到桌面');
    await uos.showDesktop();
  });

  test('1813277-共享-更改文件所有者为其他成员或属组成员不能共享文件夹', async ({ device, agent, uos, system }) => {
    console.log('步骤1：启动文件管理器，进入文档目录');
    await uos.openApp('文件管理器', 2000, 100000);
    await uos.maximizeWindow();
    await agent.aiWaitFor('文件管理器窗口已显示');
    await agent.aiTap('左侧边栏的文档');
    await agent.aiWaitFor(`文件管理器右侧内容区域显示${OWNER_CHANGED_DIR}和${GROUP_CHANGED_DIR}文件夹`);

    console.log('步骤2：右键所有者为其他成员的277-1，断言右键菜单无“共享文件夹”');
    await rightClickFolder(agent, OWNER_CHANGED_DIR);
    await agent.aiAssert(`文件右键菜单中不存在"共享文件夹"选项`);
    console.log('断言通过：277-1右键菜单无“共享文件夹”选项');
    await device.pressKey('Esc');
    await agent.aiWaitFor('文件右键菜单已关闭');

    console.log('步骤3：右键属组为其他组成员的277-2，断言右键菜单有“共享文件夹”');
    await rightClickFolder(agent, GROUP_CHANGED_DIR);
    await agent.aiAssert(`文件右键菜单中存在"共享文件夹"选项`);
    console.log('断言通过：277-2右键菜单有“共享文件夹”选项');

    console.log('步骤4：点击“共享文件夹”，勾选“共享此文件夹”');
    await agent.aiTap('右键菜单中的"共享文件夹"选项');
    await agent.aiWaitFor('文件夹属性窗口已打开且显示共享管理区域');

    let isShared = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      isShared = await agent.aiBoolean('共享管理区域中“共享此文件夹”左侧的复选框已勾选（方框内有对勾）', { deepThink: true });
      if (isShared) {
        break;
      }
      await agent.aiTap('共享管理区域中“共享此文件夹”左侧的方形复选框', { deepThink: true });
      await system.exec('sleep 1');
    }
    if (!isShared && !(await agent.aiBoolean('共享管理区域中“共享此文件夹”左侧的复选框已勾选（方框内有对勾）', { deepThink: true }))) {
      throw new Error('勾选“共享此文件夹”失败，无法继续验证共享结果');
    }

    console.log('步骤4：若弹出共享密码设置弹窗，输入共享密码');
    if (await agent.aiBoolean('弹出标题包含“共享密码”的窗口（要求设置或输入共享密码）')) {
      await device.typeText(SMB_SHARE_PASSWORD);
      await agent.aiTap('共享密码窗口中的“确定”按钮');
      await agent.aiWaitFor('共享密码窗口已关闭');
    }

    console.log('步骤4：等待共享配置生效');
    if (!(await waitUsershare(system, GROUP_CHANGED_DIR))) {
      throw new Error(`共享未生效：未生成 ${USERSHARE_DIR}/${GROUP_CHANGED_DIR}`);
    }

    console.log('步骤5：关闭属性窗口，断言277-2文件夹右下角出现共享图标');
    await agent.aiTap('文件夹属性窗口右上角的关闭按钮X');
    await agent.aiWaitFor('文件夹属性窗口已关闭');
    await device.pressKey('F5');
    await agent.aiWaitFor(
      `文件管理器内容区域中的${GROUP_CHANGED_DIR}文件夹图标右下角显示共享标识（共享角标）`,
      { timeoutMs: 30000 },
    );
    console.log('断言通过：277-2文件夹右下角显示共享图标');

    console.log('===1813277-共享-更改文件所有者为其他成员或属组成员不能共享文件夹，执行成功===');
  }, { timeout: 600000, tags: ['1813277', 'level4', 'smb', 'DITT', 'lishuangshuang'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 仅关闭可能残留的属性窗口/弹窗，保留文件管理器现场便于失败排查
    await closeResidualDialogs(agent, device);
  });

  afterAll(async ({ uos, system }) => {
    console.log('5. afterAll: 清理测试套件');

    console.log('清理步骤：取消277-2共享并删除共享配置');
    await system.exec(
      `echo '${PASSWD}' | sudo -S sh -c "smbcontrol smbd close-share '${GROUP_CHANGED_DIR}' >/dev/null 2>&1 || true; rm -f '${USERSHARE_DIR}/${GROUP_CHANGED_DIR}'"`,
    );

    console.log('清理步骤：恢复测试目录所有者与属组，并删除测试目录');
    await system.exec(`echo '${PASSWD}' | sudo -S chown -R '${USERNAME}:${USERNAME}' '${OWNER_CHANGED_PATH}' '${GROUP_CHANGED_PATH}' 2>/dev/null || true`);
    await system.exec(`rm -rf '${OWNER_CHANGED_PATH}' '${GROUP_CHANGED_PATH}'`);

    console.log('清理步骤：恢复samba服务与共享账号初始状态');
    if (shareFolderUtil) {
      await shareFolderUtil.stopSMB();
    }

    console.log('清理步骤：关闭文件管理器并回到桌面');
    await system.exec('killall -15 dde-file-manager >/dev/null 2>&1 || true');
    await uos.showDesktop();
  });
});
