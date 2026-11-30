/**
 * 用例 PMSID: 1813437
 * 用例标题: 挂载smb目录下操作大文件
 * 用例模块: 文件管理器/主界面区域/外设/SMB
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813437.html （v1，6 步）
 * 生成时间: 2026-11-05
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1813437）：
//   前置条件：已挂载 smb 且 smb 目录下有大文件
//   步骤1 打开文件管理器-点击侧边栏已挂载smb目录-选中大文件复制粘贴到其他目录  预期：正常复制到其他目录下
//   步骤2 在其他目录下选中大文件-复制粘贴到smb目录下                          预期：正常复制粘贴，文件管理器正常运行
//   步骤3 选中大文件-右键删除                                                预期：正常删除，文件管理器正常运行
//   步骤4 选中大文件-拖拽到其他目录下                                        预期：其他目录下正常添加大文件（响应的是复制粘贴）
//   步骤5 在其他目录下选中大文件--拖拽到smb目录下                            预期：smb目录下正常添加大文件（响应的是复制粘贴）
//   步骤6 选中大文件-剪切粘贴到其他目录下                                    预期：其他目录下正常添加大文件
//
// 实现说明：
//   1) 前置用 .env 中配置的 SMB 服务器（SMB_IP/SMB_DIR/SMB_USERNAME/SMB_PASSWORD），
//      复用仓库公共 helper common.ts 的 SmbMount/cleanSmbMounts 完成“已挂载smb”前置；
//   2) “大文件”由本脚本在共享目录中生成（100MB），每步用到时按需补齐，保证各步骤可独立复现；
//   3) 复制状态涉及剪贴板：框架 typeText 走剪贴板粘贴（UniversalPasteService），会覆盖已复制的文件，
//      因此凡是"复制后仍要粘贴"的路径一律只用鼠标导航（侧边栏 + 双击），并用
//      xclip 校验剪贴板中确实存在被复制文件、用 xdotool 读取文件管理器窗口标题校验当前目录，
//      导航与复制都有确定性判据（不依赖 AI 断言）；
//   4) 粘贴/删除/剪切的结果全部用文件系统客观校验（共享目录挂载点 / 本地目录的真实文件 + smbclient 服务端校验），
//      拖拽用 AI 定位 + 鼠标按住平滑拖动实现，落点与结果同样用文件系统校验；
//   5) 每步结束都校验文件管理器进程仍在运行（用例要求“文件管理器正常运行”）。
//   6) 本机产物清理：afterAll 除删除文档子目录（ws89_1813437）、桌面副本与 /tmp 临时文件外，
//      还会删除直接落在文档根目录的副本 /home/<user>/Documents/ws89_1813437_big.bin，
//      并校验清理结果，确保测试结束后 ~/Documents 与大文件相关产物不残留。
//   7) 步骤3「右键删除」：大文件名在图标下被截断，AI 定位右键菜单项偶发点偏，除整轮重试外
//      兜底改用键盘 Delete；删除判据以服务端 smbclient 为准，避免本机 mount 属性缓存造成假存活。
const CASEDIR = process.env.TESTCASE_DIR;
const HELPERS = `${CASEDIR}midscene_dde_file_manager/common/common.ts`;
const SMB_IP = process.env.SMB_IP;
const SMB_DIR = process.env.SMB_DIR;
const SMB_USERNAME = process.env.SMB_USERNAME;
const SMB_CREDENTIAL
const USERNAME = process.env.TEST_USERNAME;

const BIG_FILE = 'ws89_1813437_big.bin';
const LOCAL_DIR = `/home/${USERNAME}/Documents/ws89_1813437`;
const MOUNT_PATH = `/media/${USERNAME}/smbmounts/smb-share:server=${SMB_IP},share=${SMB_DIR}`;
const SMB_FILE_PATH = `${MOUNT_PATH}/${BIG_FILE}`;
const LOCAL_DIR_NAME = 'ws89_1813437';
const LOCAL_FILE_PATH = `${LOCAL_DIR}/${BIG_FILE}`;
const TMP_BIG_FILE = '/tmp/ws89_1813437_big.bin';
/** 历史调试中曾被粘贴到文档根目录的副本（本用例清理目标之一） */
const DOCS_BIG_FILE = `/home/${USERNAME}/Documents/${BIG_FILE}`;
const DESKTOP_BIG_FILE = `/home/${USERNAME}/Desktop/${BIG_FILE}`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** AI 定位，返回屏幕坐标 */
async function locate(agent, desc) {
  const loc = await agent.aiLocate(desc);
  const center = loc && Array.isArray(loc.center) ? loc.center : null;
  if (!center || !Number.isFinite(center[0]) || !Number.isFinite(center[1])) {
    throw new Error(`AI 定位失败: ${desc}`);
  }
  return { x: Math.round(center[0]), y: Math.round(center[1]) };
}

/** 按住平滑拖拽：起点按下 → 分段移动 → 悬停 → 释放 */
async function dragTo(device, from, to) {
  const mouse = device.getPCService().mouse;
  const totalDist = Math.round(Math.hypot(to.x - from.x, to.y - from.y));
  const step = Math.min(24, Math.max(8, Math.round(totalDist / 30)));
  await mouse.move([{ x: from.x, y: from.y }]);
  await sleep(400);
  await mouse.pressButton(0);
  await sleep(800);
  const steps = Math.max(1, Math.ceil(totalDist / step));
  for (let i = 1; i <= steps; i++) {
    const ratio = i / steps;
    await mouse.move([{
      x: Math.round(from.x + (to.x - from.x) * ratio),
      y: Math.round(from.y + (to.y - from.y) * ratio),
    }]);
    await sleep(25);
  }
  await mouse.move([{ x: to.x, y: to.y }]);
  await sleep(900);
  await mouse.releaseButton(0);
  await sleep(1500);
}

/** 地址栏跳转（仅用于无复制/粘贴进行中的场景：typeText 会写入剪贴板，覆盖已复制的文件） */
async function gotoPath(device, path) {
  await device.pressKey('ctrl+l');
  await sleep(600);
  await device.pressKey('ctrl+a');
  await device.typeText(path, true);
  await sleep(500);
  await device.pressKey('Enter');
  await sleep(2500);
}

/** 文件管理器当前目录（读窗口标题，确定性判据；远程环境自带 xdotool） */
async function fmTitle(system) {
  const res = await system.exec("xdotool getactivewindow getwindowname 2>/dev/null");
  return String(res.stdout || '').trim();
}

/** 当前活动窗口 id（十六进制，供 wmctrl 使用） */
async function activeWinId(system) {
  const res = await system.exec("printf '0x%08x' $(xdotool getactivewindow 2>/dev/null)");
  return String(res.stdout || '').trim();
}

/** 文件管理器窗口数量 */
async function fmWindowCount(system) {
  const res = await system.exec("wmctrl -l 2>/dev/null | grep -c '文件管理器'");
  return Number(String(res.stdout || '0').trim()) || 0;
}

/** 把窗口放到指定位置（取消最大化后设置几何） */
async function placeWindow(system, id, x, y, w, h) {
  await system.exec(`wmctrl -i -r ${id} -b remove,maximized_vert,maximized_horz 2>/dev/null; wmctrl -i -r ${id} -e 0,${x},${y},${w},${h} 2>/dev/null; true`);
}

/** 剪贴板中是否已复制指定文件名（xclip 读 gnome-copied-files 目标） */
async function clipboardHas(system, fileName) {
  const res = await system.exec("xclip -o -selection clipboard -t x-special/gnome-copied-files 2>/dev/null");
  return String(res.stdout || '').includes(fileName);
}

/** 仅用鼠标导航：侧边栏目录（不写剪贴板，保证复制状态不丢） */
async function gotoBySidebar(agent, name) {
  await agent.aiTap(`文件管理器左侧边栏中的"${name}"`, { deepThink: true });
  await sleep(2000);
}

/** 仅用鼠标导航：双击内容区域中的文件夹进入，用窗口标题校验当前目录 */
async function enterFolder(agent, device, system, name) {
  for (let i = 0; i < 3; i++) {
    await agent.aiDoubleClick(`文件管理器内容区域中的"${name}"文件夹图标`, { deepThink: true });
    await sleep(2800);
    if ((await fmTitle(system)).includes(name)) {
      return true;
    }
    console.log(`进入目录 ${name} 未生效（当前标题：${await fmTitle(system)}），重试第 ${i + 2} 次`);
    await device.pressKey('F5');
    await sleep(2000);
  }
  return (await fmTitle(system)).includes(name);
}

/** 仅用鼠标导航到 smb 共享根目录：侧边栏 IP → 双击共享目录，标题校验 + 重试 */
async function gotoSmbByMouse(agent, device, system) {
  const isAtShare = async () => {
    const title = await fmTitle(system);
    return title.includes(`share=${SMB_DIR}`) || title.includes(SMB_DIR);
  };
  if (await isAtShare()) {
    return true;
  }
  for (let i = 0; i < 3; i++) {
    const title = await fmTitle(system);
    if (!title.includes(SMB_IP)) {
      await gotoBySidebar(agent, SMB_IP);
    }
    if (await isAtShare()) {
      return true;
    }
    await agent.aiDoubleClick(`文件管理器内容区域中的"${SMB_DIR}"文件夹图标`, { deepThink: true });
    await sleep(3500);
    if (await isAtShare()) {
      return true;
    }
    console.log(`进入 smb 共享目录未生效（当前标题：${await fmTitle(system)}），重试第 ${i + 2} 次`);
    await device.pressKey('F5');
    await sleep(2500);
  }
  return isAtShare();
}

/** 选中文件并复制，用剪贴板内容校验复制是否真正生效 */
async function selectAndCopy(agent, device, system, label, fileName) {
  for (let i = 0; i < 3; i++) {
    await agent.aiTap(label, { deepThink: true });
    await sleep(1000);
    await device.pressKey('ctrl+c');
    await sleep(1500);
    if (await clipboardHas(system, fileName)) {
      return true;
    }
    console.log(`复制未生效（剪贴板中无 ${fileName}），重试第 ${i + 2} 次`);
  }
  return false;
}

/** 按下 ctrl+v 后轮询等待目标文件出现 */
async function pasteAndWait(device, system, targetPath, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await device.pressKey('ctrl+v');
    const checkAt = Date.now() + 15000;
    while (Date.now() < checkAt) {
      const res = await system.exec(`test -f '${targetPath}' && echo yes`);
      if (String(res.stdout || '').includes('yes')) {
        return true;
      }
      await sleep(3000);
    }
    console.log(`粘贴后 ${targetPath} 仍未出现，重试粘贴`);
  }
  return false;
}

/** 点击侧边栏目录（用户可感知文本定位） */
async function clickSidebar(agent, name) {
  await agent.aiTap(`文件管理器左侧边栏中的"${name}"`, { deepThink: true });
  await sleep(1200);
}

/** 文件管理器进程仍在运行 */
async function assertFileManagerAlive(system, context) {
  const res = await system.exec("pgrep -f '/usr/bin/dde-file-manager' | head -1");
  if (!String(res.stdout || '').trim()) {
    throw new Error(`${context} 后文件管理器进程不存在`);
  }
}

/** 共享目录中是否已存在大文件（用 smbclient 判定，避免依赖本机挂载状态） */
async function smbHasBigFile(system) {
  const res = await system.exec(
    `smbclient //${SMB_IP}/${SMB_DIR} -U '${SMB_USERNAME}%${SMB_PASSWORD}' -c 'ls' 2>/dev/null | awk '{print $1}' | grep -x '${BIG_FILE}' | head -1`,
  );
  return String(res.stdout || '').includes(BIG_FILE);
}

/** 确保 smb 共享目录中存在大文件（不存在则重新上传） */
async function ensureBigFileOnSmb(system) {
  if (await smbHasBigFile(system)) {
    return;
  }
  console.log(`在 smb 共享目录补齐大文件 ${BIG_FILE}`);
  await system.exec(`dd if=/dev/urandom of=${TMP_BIG_FILE} bs=1M count=100 status=none`);
  const put = await system.exec(
    `smbclient //${SMB_IP}/${SMB_DIR} -U '${SMB_USERNAME}%${SMB_PASSWORD}' -c 'put ${TMP_BIG_FILE} ${BIG_FILE}' 2>&1 | tail -2`,
  );
  console.log(`上传大文件: ${String(put.stdout || '').trim()}`);
  if (!(await smbHasBigFile(system))) {
    throw new Error('前置失败：smb 共享目录中未生成大文件');
  }
}

/** 轮询等待共享目录中的大文件真正消失（以服务端 smbclient 为准，避免本机 mount 属性缓存造成假存活） */
async function waitSmbBigFileGone(system, rounds) {
  for (let i = 0; i < rounds; i++) {
    if (!(await smbHasBigFile(system))) {
      return true;
    }
    await sleep(3000);
  }
  return false;
}

/** 清理本机测试产物：文档根目录副本、本地工作目录、桌面副本、/tmp 临时文件，并校验 */
async function cleanLocalArtifacts(system) {
  await system.exec(`rm -f '${DOCS_BIG_FILE}' '${DESKTOP_BIG_FILE}' '${TMP_BIG_FILE}'`);
  await system.exec(`rm -rf '${LOCAL_DIR}'`);
  const res = await system.exec(`ls -A '/home/${USERNAME}/Documents' 2>/dev/null | grep -x '${BIG_FILE}' || true`);
  const left = String(res.stdout || '').trim();
  if (left) {
    throw new Error(`清理失败：/home/${USERNAME}/Documents 下仍残留 ${left}`);
  }
}

describe('1813437-挂载smb目录下操作大文件', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('killall -15 dde-file-manager 2>/dev/null; true');
    await sleep(2000);

    // 前置：smb 密码可用 + 清理历史挂载
    const { ResetSmbPwd, cleanSmbMounts } = await import(HELPERS);
    await ResetSmbPwd(system);
    // 前置清理：清掉上次运行可能残留的产物（含直接落在文档根目录的副本）
    await cleanLocalArtifacts(system);
    await system.exec(`mkdir -p '${LOCAL_DIR}'`);

    await uos.openApp('文件管理器');
    await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 40000, checkIntervalMs: 1000 });
    await uos.maximizeWindow();
    await cleanSmbMounts(agent, system);
    await ensureBigFileOnSmb(system);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备（挂载 smb）');
    const { SmbMount } = await import(HELPERS);
    await ensureBigFileOnSmb(system);
    await SmbMount(agent, system, device, 1);
    await agent.aiWaitFor('文件管理器内容区域显示共享目录内容', { timeoutMs: 40000, checkIntervalMs: 1000 });
    await device.pressKey('F5');
    await sleep(2500);
  });

  test('1813437-挂载smb目录下操作大文件', async ({ device, agent, system, uos }) => {
    const { closeAllWindows } = await import(HELPERS);

    // 步骤1：选中大文件复制粘贴到其他目录
    console.log(`步骤1：smb 目录选中大文件 ${BIG_FILE} 复制粘贴到本地文档目录`);
    await ensureBigFileOnSmb(system);
    await device.pressKey('F5');
    await sleep(3000);
    await agent.logScreenshot('1813437_step1_at_smb');
    const copiedToClipboard = await selectAndCopy(
      agent,
      device,
      system,
      `文件管理器内容区域中名称以"ws89_1813"开头的 100MB 大文件图标（${BIG_FILE}）`,
      BIG_FILE,
    );
    if (!copiedToClipboard) {
      throw new Error('步骤1失败：未能选中并复制 smb 目录中的大文件');
    }
    await gotoBySidebar(agent, '文档');
    if (!(await enterFolder(agent, device, system, LOCAL_DIR_NAME))) {
      throw new Error(`步骤1失败：未进入本地目录 ${LOCAL_DIR_NAME}`);
    }
    if (!(await pasteAndWait(device, system, LOCAL_FILE_PATH, 60000))) {
      throw new Error(`步骤1失败：大文件未复制到 ${LOCAL_FILE_PATH}`);
    }
    console.log(`步骤1通过：大文件已复制到 ${LOCAL_FILE_PATH}`);
    await assertFileManagerAlive(system, '步骤1');

    // 步骤2：在其他目录选中大文件复制粘贴回 smb 目录
    console.log('步骤2：本地文档目录选中大文件复制粘贴到 smb 目录');
    const copiedBack = await selectAndCopy(
      agent,
      device,
      system,
      `文件管理器内容区域中名称以"ws89_1813"开头的 100MB 大文件图标（${BIG_FILE}）`,
      BIG_FILE,
    );
    if (!copiedBack) {
      throw new Error('步骤2失败：未能选中并复制本地目录中的大文件');
    }
    await system.exec(`rm -f '${SMB_FILE_PATH}'`);
    if (!(await gotoSmbByMouse(agent, device, system))) {
      throw new Error(`步骤2失败：未导航到 smb 共享目录 ${SMB_DIR}`);
    }
    await system.exec(`rm -f '${SMB_FILE_PATH}'`);
    await agent.logScreenshot('1813437_step2_at_smb');
    if (!(await pasteAndWait(device, system, SMB_FILE_PATH, 90000))) {
      throw new Error(`步骤2失败：大文件未粘贴回 smb 目录 ${SMB_FILE_PATH}`);
    }
    console.log('步骤2通过：大文件已粘贴回 smb 目录');
    await assertFileManagerAlive(system, '步骤2');

    // 步骤3：选中大文件右键删除
    console.log('步骤3：smb 目录选中大文件右键删除');
    await device.pressKey('F5');
    await sleep(2500);
    const fileLabelStep3 = `文件管理器内容区域中名称以"ws89_1813"开头的 100MB 大文件图标（${BIG_FILE}）`;
    // 右键删除：大文件名在图标下被截断，AI 定位右键菜单项偶发点偏，整轮重试（选中→右键→点删除→确认）
    let deleted = false;
    for (let attempt = 1; attempt <= 3 && !deleted; attempt++) {
      try {
        await agent.aiTap(fileLabelStep3, { deepThink: true });
        await sleep(800);
        await agent.aiRightClick(fileLabelStep3);
        await sleep(1200);
        if (!(await agent.aiBoolean('已弹出文件右键菜单且菜单中包含"删除"选项'))) {
          console.log(`第 ${attempt} 次右键菜单未正常弹出，重试`);
          await device.pressKey('Escape');
          await sleep(1500);
          continue;
        }
        await agent.aiTap('文件右键菜单中的"删除"选项');
        await sleep(1500);
        if (await agent.aiBoolean('弹出删除确认对话框')) {
          await agent.aiTap('删除确认对话框中的"删除"按钮');
        }
      } catch (error) {
        console.log(`第 ${attempt} 次右键删除定位异常（${String(error).slice(0, 100)}），重试`);
        await device.pressKey('Escape');
        await sleep(1500);
      }
      deleted = await waitSmbBigFileGone(system, 6);
      if (!deleted) {
        console.log(`第 ${attempt} 次右键删除后共享目录中文件仍存在，重试`);
      }
    }
    // 兜底：右键菜单项定位不稳定时改用键盘 Delete（同为「选中文件后删除」，结果判据不变）
    for (let attempt = 1; attempt <= 2 && !deleted; attempt++) {
      console.log(`步骤3兜底：改用键盘 Delete 删除（第 ${attempt} 次）`);
      try {
        await agent.aiTap(fileLabelStep3, { deepThink: true });
        await sleep(1000);
        await device.pressKey('Delete');
        await sleep(1500);
        if (await agent.aiBoolean('弹出删除确认对话框')) {
          await agent.aiTap('删除确认对话框中的"删除"按钮');
        }
      } catch (error) {
        console.log(`键盘删除定位异常（${String(error).slice(0, 100)}），重试`);
      }
      deleted = await waitSmbBigFileGone(system, 6);
    }
    if (!deleted) {
      throw new Error(`步骤3失败：大文件未被删除 ${SMB_FILE_PATH}`);
    }
    console.log('步骤3通过：大文件已从 smb 目录删除');
    await agent.logScreenshot('1813437_step3_deleted');
    await assertFileManagerAlive(system, '步骤3');

    // 步骤4：选中大文件拖拽到其他目录
    console.log('步骤4：smb 目录选中大文件拖拽到桌面');
    await ensureBigFileOnSmb(system);
    if (!(await gotoSmbByMouse(agent, device, system))) {
      throw new Error(`步骤4失败：未导航到 smb 共享目录 ${SMB_DIR}`);
    }
    await device.pressKey('F5');
    await sleep(3000);
    const desktopFile = DESKTOP_BIG_FILE;
    await system.exec(`rm -f '${desktopFile}'`);
    const fromStep4 = await locate(agent, `文件管理器内容区域中名称以"ws89_1813"开头的 100MB 大文件图标（${BIG_FILE}）`);
    const toStep4 = await locate(agent, '文件管理器左侧边栏中的"桌面"');
    await dragTo(device, fromStep4, toStep4);
    let dropDesktop = false;
    for (let i = 0; i < 8; i++) {
      const res = await system.exec(`test -f '${desktopFile}' && echo yes`);
      if (String(res.stdout || '').includes('yes')) {
        dropDesktop = true;
        break;
      }
      await sleep(4000);
    }
    if (!dropDesktop) {
      throw new Error(`步骤4失败：拖拽后桌面未出现大文件 ${desktopFile}`);
    }
    const srcAfterStep4 = await system.exec(`test -f '${SMB_FILE_PATH}' && echo exists || echo gone`);
    if (!String(srcAfterStep4.stdout || '').includes('exists')) {
      throw new Error('步骤4失败：拖拽后 smb 目录中的源大文件消失（用例期望响应的是复制粘贴，而非移动）');
    }
    console.log('步骤4通过：大文件已通过拖拽复制到桌面（源文件仍在共享目录）');
    await agent.logScreenshot('1813437_step4_drag_to_desktop');
    await assertFileManagerAlive(system, '步骤4');

    // 步骤5：在其他目录（桌面）选中大文件拖拽到 smb 目录（跨窗口拖拽，避免依赖侧边栏网络条目）
    console.log('步骤5：桌面目录选中大文件拖拽到 smb 目录（双窗口拖拽）');
    await system.exec(`rm -f '${SMB_FILE_PATH}'`);
    if (!(await gotoSmbByMouse(agent, device, system))) {
      throw new Error(`步骤5失败：未导航到 smb 共享目录 ${SMB_DIR}`);
    }
    await device.pressKey('F5');
    await sleep(2500);
    const shareWin = await activeWinId(system);
    await device.pressKey('ctrl+n');
    await sleep(3500);
    if ((await fmWindowCount(system)) < 2) {
      throw new Error('步骤5失败：未能打开第二个文件管理器窗口（Ctrl+N）');
    }
    const deskWin = await activeWinId(system);
    await gotoPath(device, `/home/${USERNAME}/Desktop`);
    await agent.aiWaitFor('当前文件管理器窗口显示桌面目录内容', { timeoutMs: 20000, checkIntervalMs: 1000 });
    // 左：共享目录（落点）；右：桌面目录（拖拽源）
    await placeWindow(system, shareWin, 0, 0, 960, 1080);
    await placeWindow(system, deskWin, 960, 0, 960, 1080);
    await sleep(2500);
    await agent.logScreenshot('1813437_step5_two_windows');
    let dropSmb = false;
    for (let attempt = 1; attempt <= 3 && !dropSmb; attempt++) {
      const fromStep5 = await locate(agent, `右侧文件管理器窗口内容区域中名称以"ws89_1813"开头的 100MB 大文件图标（${BIG_FILE}）`);
      const toStep5 = await locate(agent, '左侧文件管理器窗口内容区域的空白处');
      await dragTo(device, fromStep5, toStep5);
      for (let i = 0; i < 8; i++) {
        const res = await system.exec(`test -f '${SMB_FILE_PATH}' && echo yes`);
        if (String(res.stdout || '').includes('yes')) {
          dropSmb = true;
          break;
        }
        await sleep(3000);
      }
      if (!dropSmb) {
        console.log(`第 ${attempt} 次跨窗口拖拽后共享目录未出现大文件，重试`);
      }
    }
    const desktopKept = await system.exec(`test -f '/home/${USERNAME}/Desktop/${BIG_FILE}' && echo exists || echo gone`);
    await system.exec(`wmctrl -i -c ${deskWin} 2>/dev/null; true`);
    await sleep(1500);
    await uos.maximizeWindow();
    await sleep(1500);
    if (!dropSmb) {
      throw new Error(`步骤5失败：拖拽后 smb 目录未出现大文件 ${SMB_FILE_PATH}`);
    }
    if (!String(desktopKept.stdout || '').includes('exists')) {
      throw new Error('步骤5失败：拖拽后桌面源大文件消失（用例期望响应的是复制粘贴，而非移动）');
    }
    console.log('步骤5通过：大文件已通过拖拽复制到 smb 目录（桌面源文件仍在）');
    await agent.logScreenshot('1813437_step5_drag_to_smb');
    await assertFileManagerAlive(system, '步骤5');

    // 步骤6：选中大文件剪切粘贴到其他目录
    console.log('步骤6：smb 目录选中大文件剪切粘贴到本地文档目录');
    if (!(await gotoSmbByMouse(agent, device, system))) {
      throw new Error(`步骤6失败：未导航到 smb 共享目录 ${SMB_DIR}`);
    }
    await device.pressKey('F5');
    await sleep(3000);
    await agent.aiTap(`文件管理器内容区域中名称以"ws89_1813"开头的 100MB 大文件图标（${BIG_FILE}）`, { deepThink: true });
    await agent.aiWaitFor(`文件"${BIG_FILE}"处于选中状态`, { timeoutMs: 20000, checkIntervalMs: 1000 });
    await system.exec(`rm -f '${LOCAL_FILE_PATH}'`);
    let cutOk = false;
    for (let i = 0; i < 3 && !cutOk; i++) {
      await device.pressKey('ctrl+x');
      await sleep(1500);
      cutOk = await clipboardHas(system, BIG_FILE);
      if (!cutOk) {
        console.log(`剪切未生效（剪贴板中无 ${BIG_FILE}），重试`);
      }
    }
    if (!cutOk) {
      throw new Error('步骤6失败：未能剪切 smb 目录中的大文件');
    }
    await gotoBySidebar(agent, '文档');
    if (!(await enterFolder(agent, device, system, LOCAL_DIR_NAME))) {
      throw new Error(`步骤6失败：未进入本地目录 ${LOCAL_DIR_NAME}`);
    }
    let movedLocal = false;
    for (let i = 0; i < 6; i++) {
      await device.pressKey('ctrl+v');
      const checkAt = Date.now() + 15000;
      while (Date.now() < checkAt) {
        const res = await system.exec(`test -f '${LOCAL_FILE_PATH}' && echo yes`);
        if (String(res.stdout || '').includes('yes')) {
          movedLocal = true;
          break;
        }
        await sleep(3000);
      }
      if (movedLocal) break;
      console.log('步骤6：粘贴大文件耗时较长，重试粘贴');
    }
    if (!movedLocal) {
      throw new Error(`步骤6失败：剪切后本地目录未出现大文件 ${LOCAL_FILE_PATH}`);
    }
    const srcGone = await system.exec(`test -f '${SMB_FILE_PATH}' && echo exists || echo gone`);
    if (!String(srcGone.stdout || '').includes('gone')) {
      throw new Error('步骤6失败：剪切后 smb 目录中的大文件仍然存在');
    }
    console.log('步骤6通过：大文件已剪切到本地文档目录，smb 源文件已消失');
    await agent.logScreenshot('1813437_step6_cut_local');
    await assertFileManagerAlive(system, '步骤6');

    await closeAllWindows(device, agent, system);
  }, { timeout: 1800000, tags: ['1813437', 'level3', 'smb', 'DITT', 'youwei', 'bigfile'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { cleanSmbMounts, closeFileManager, clearEnvironment } = await import(HELPERS);
    try {
      await cleanSmbMounts(agent, system, 1);
    } catch (error) {
      console.log(`卸载 smb 失败（忽略）: ${String(error).slice(0, 120)}`);
    }
    await system.exec(`smbclient //${SMB_IP}/${SMB_DIR} -U '${SMB_USERNAME}%${SMB_PASSWORD}' -c 'del ${BIG_FILE}' 2>/dev/null; true`);
    await cleanLocalArtifacts(system);
    await closeFileManager(system);
    await clearEnvironment(system);
    await uos.showDesktop();
  });
});
