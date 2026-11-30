/**
 * 用例 PMSID: 1813439
 * 用例标题: 挂载smb目录下操作大量文件
 * 用例模块: 文件管理器/主界面区域/外设/SMB
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813439.html （v1，4 步）
 * 生成时间: 2026-11-05
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1813439）：
//   前置条件：已挂载 smb 且 smb 目录下有大量文件
//   步骤1 打开文件管理器-点击侧边栏已挂载smb目录-选中大量文件复制/剪切/拖拽到其他目录  预期：正常添加到其他目录下
//   步骤2 在其他目录下选中大量文件-复制/剪切/拖拽到smb目录下                       预期：正常粘贴到smb目录下，文件管理器正常运行
//   步骤3 选中大量文件-右键删除                                                    预期：正常删除，文件管理器正常运行
//   步骤4 选中大量文件且文件中包含快捷方式-复制/剪切/拖拽到smb目录下                预期：除了链接文件其余所有文件正常添加到smb目录下
//
// 实现说明：
//   1) 前置复用 common.ts 的 SmbMount 完成“已挂载smb”；所有批量文件操作都收敛到共享目录下的
//      用例专属子目录 ws89_1813439 内，避免误删共享服务器上的其它测试数据（本用例“选中大量文件”
//      通过 Ctrl+A 实现，子目录隔离保证选择范围只有本用例文件）；
//   2) 全程只用「一个文件管理器窗口 + 鼠标导航（侧边栏 / 双击）+ 内侧标题校验」：
//      a. 地址栏导航（Ctrl+L + 输入）会把焦点留在地址栏，之后 Ctrl+V 会打到地址栏而不是文件视图；
//      b. 地址栏输入还会触发行内路径补全，回车可能被带进子目录/文件；
//      c. 多窗口 + xdotool 在固定坐标点击会点到当时压在坐标上的那个窗口，Ctrl+V 因此会落到别的
//         用例窗口里（实测 50 个文件一个都没落在本地目录），所以不再用多窗口和定点点击；
//      鼠标导航不写剪贴板，复制状态不会丢，且双击/单击条目会把键盘焦点交给文件视图。
//   3) 复制/粘贴/删除的结果一律用真实文件数（find | wc -l）客观校验；剪贴板内容只作旁证，
//      按"以实际复制情况为准"处理——条数不达预期也继续粘贴，由落地文件数判定成败；
//   4) 本机文管对 CIFS 挂载点内容区不响应裸 Ctrl+V（probe17/18/20 复现，且前后无任何提示），
//      可用路径只有"先点选一个已有条目再 Ctrl+V"与"右键菜单粘贴"，smb 目录的粘贴按这两条重试；
//   5) 条目名字在图标下被截断（形如 ws89_181…b_01.txt），AI 按完整文件名定位会失手，
//      因此条目定位统一用"内容区域第一个（左上角）文件图标"这类位置描述；
//   6) 步骤4 校验普通文件全部到达共享目录，链接文件按用例预期不要求出现在共享目录。
const CASEDIR = process.env.TESTCASE_DIR;
const HELPERS = `${CASEDIR}midscene_dde_file_manager/common/common.ts`;
const SMB_IP = process.env.SMB_IP;
const SMB_DIR = process.env.SMB_DIR;
const USERNAME = process.env.TEST_USERNAME;

const SRC_NAME = 'ws89_1813439_src';
const DST_NAME = 'ws89_1813439_dst';
const SRC_DIR = `/home/${USERNAME}/Documents/${SRC_NAME}`;
const DST_DIR = `/home/${USERNAME}/Documents/${DST_NAME}`;
const MOUNT_PATH = `/media/${USERNAME}/smbmounts/smb-share:server=${SMB_IP},share=${SMB_DIR}`;
const SMB_SUBDIR = 'ws89_1813439';
const MOUNT_SUBDIR = `${MOUNT_PATH}/${SMB_SUBDIR}`;
const SMB_COUNT = 50;
const LOCAL_COUNT = 30;
/** 条目图标下的文件名被省略号截断，定位用位置描述而不是完整文件名 */
const FIRST_ITEM = '文件管理器内容区域中第一个（左上角的）文件图标';

let winMain = ''; // 全程复用的唯一文件管理器窗口

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 文件管理器当前活动窗口标题 */
async function fmTitle(system) {
  const res = await system.exec('xdotool getactivewindow getwindowname 2>/dev/null');
  return String(res.stdout || '').trim();
}

/** 当前目录名（标题形如 "ws89_1813439 — 文件管理器"），用于精确判断"人在哪个目录" */
async function currentDir(system) {
  return (await fmTitle(system)).split('—')[0].trim();
}

/** 当前活动窗口 id（十六进制，供 wmctrl 使用） */
async function activeWinId(system) {
  const res = await system.exec("printf '0x%08x' $(xdotool getactivewindow 2>/dev/null)");
  return String(res.stdout || '').trim();
}

/** 激活指定窗口（wmctrl 激活不影响剪贴板） */
async function activateWin(system, id) {
  await system.exec(`wmctrl -i -a ${id} 2>/dev/null; true`);
  await sleep(1800);
}

/** 剪贴板中待复制文件的 URI 条数（客观旁证） */
async function clipUriCount(system) {
  const res = await system.exec("xclip -o -selection clipboard -t x-special/gnome-copied-files 2>/dev/null | grep -c '^file:'");
  return Number(String(res.stdout || '0').trim()) || 0;
}

/** 鼠标导航到本地文档目录下的用例目录（侧边栏"文档" → 双击目录），标题校验 + 重试 */
async function gotoLocalDirByMouse(agent, device, system, name) {
  const at = async () => (await currentDir(system)) === name;
  if (await at()) return true;
  for (let i = 0; i < 3; i++) {
    if ((await currentDir(system)) !== '文档') {
      await agent.aiTap('文件管理器左侧边栏中的"文档"', { deepThink: true });
      await sleep(2500);
    }
    if (!(await at())) {
      await agent.aiDoubleClick(`文件管理器内容区域中的"${name}"文件夹图标`, { deepThink: true });
      await sleep(3000);
    }
    if (await at()) return true;
    console.log(`鼠标导航到 ${name} 未生效（当前目录：${await currentDir(system)}），重试第 ${i + 2} 次`);
    await device.pressKey('F5');
    await sleep(1800);
  }
  return await at();
}

/** 鼠标导航到 smb 共享用例子目录：侧边栏 IP → 双击共享名 → 双击用例子目录，标题校验 + 重试 */
async function gotoSmbSubdirByMouse(agent, device, system) {
  const atSub = async () => (await currentDir(system)) === SMB_SUBDIR;
  if (await atSub()) return true;
  for (let i = 0; i < 3; i++) {
    if (!(await currentDir(system)).includes(SMB_DIR)) {
      await agent.aiTap(`文件管理器左侧边栏中的"${SMB_IP}"`, { deepThink: true });
      await sleep(2500);
    }
    if (!(await currentDir(system)).includes(SMB_DIR)) {
      await agent.aiDoubleClick(`文件管理器内容区域中的"${SMB_DIR}"文件夹图标`, { deepThink: true });
      await sleep(3000);
    }
    if (!(await atSub())) {
      await agent.aiDoubleClick(`文件管理器内容区域中的"${SMB_SUBDIR}"文件夹图标`, { deepThink: true });
      await sleep(3000);
    }
    if (await atSub()) return true;
    console.log(`鼠标导航到 ${SMB_SUBDIR} 未生效（当前目录：${await currentDir(system)}），重试第 ${i + 2} 次`);
    await device.pressKey('F5');
    await sleep(1800);
  }
  return await atSub();
}

/** 全选并复制：先 Ctrl+A、再右键菜单"全选"，并校验剪贴板里确实有 >= minCount 个文件。
 *  说明：只校验"剪贴板包含某个文件名"会出现假阳性——Ctrl+A 未生效时只选中了 1 个文件，
 *  剪贴板里同样有该文件名，但实际只复制了 1 个文件（正是本用例步骤1曾经的失败原因）。
 *  剪贴板条数只是旁证：按"以实际复制情况为准"，条数不达预期也继续粘贴，由落地文件数判定。 */
async function selectAllAndCopy(agent, device, system, anchorLabel, minCount) {
  let lastCount = 0;
  for (let i = 0; i < 3; i++) {
    await agent.aiTap(anchorLabel, { deepThink: true });
    await sleep(900);
    await device.pressKey('ctrl+a');
    await sleep(1500);
    await device.pressKey('ctrl+c');
    await sleep(1800);
    lastCount = await clipUriCount(system);
    if (lastCount >= minCount) return true;
    console.log(`全选复制剪贴板 ${lastCount} 项（期望 >= ${minCount}），改用右键菜单"全选"重试`);
    await device.pressKey('Escape');
    await sleep(800);
    await agent.aiRightClick('文件管理器内容区域的空白处');
    await sleep(1200);
    await agent.aiTap('右键菜单中的"全选"选项');
    await sleep(1500);
    await device.pressKey('ctrl+c');
    await sleep(1800);
    lastCount = await clipUriCount(system);
    if (lastCount >= minCount) return true;
    console.log(`右键菜单全选复制后剪贴板 ${lastCount} 项（期望 >= ${minCount}），第 ${i + 2} 轮`);
  }
  if (lastCount > 0) {
    console.log(`剪贴板 ${lastCount} 项未达预期 ${minCount}，仍进入粘贴，由落地文件数客观判定`);
    return true;
  }
  return false;
}

/** 等待目标项数达标：网络盘粘贴可能较慢，只在"长时间没有任何新增"时才判定本次粘贴未生效 */
async function waitCount(system, countFn, minCount, hardMs, stallMs) {
  const start = Date.now();
  let last = await countFn(system);
  let lastChange = Date.now();
  if (last >= minCount) return true;
  while (Date.now() - start < hardMs) {
    await sleep(3000);
    const cur = await countFn(system);
    if (cur >= minCount) return true;
    if (cur > last) {
      last = cur;
      lastChange = Date.now();
    } else if (Date.now() - lastChange > stallMs) {
      return false;
    }
  }
  return (await countFn(system)) >= minCount;
}

/** 等待目标项数清零（删除判据，同样带停滞判据） */
async function waitGone(system, countFn, hardMs, stallMs) {
  const start = Date.now();
  let last = await countFn(system);
  let lastChange = Date.now();
  if (last === 0) return true;
  while (Date.now() - start < hardMs) {
    await sleep(3000);
    const cur = await countFn(system);
    if (cur === 0) return true;
    if (cur < last) {
      last = cur;
      lastChange = Date.now();
    } else if (Date.now() - lastChange > stallMs) {
      return false;
    }
  }
  return (await countFn(system)) === 0;
}

/** 等待目标项数达标，并处理"文件任务报错框"。
 *  CIFS 挂载点不支持创建符号链接：粘贴一批含快捷方式的文件时，本机文管会弹出
 *  "有 N 个任务正在进行 / 创建链接失败…输入/输出错误"的任务框并停在原地等用户处置，
 *  此时整批文件都不会落地（probe22 实录：跳过前 0 项，跳过其余文件才继续复制）。
 *  用例步骤4 的预期正是"除了链接文件其余所有文件正常添加到 smb 目录下"，
 *  因此这里对失败任务点"跳过"放行剩余文件，链接文件按预期不要求出现。 */
async function waitCountAndSkipDialog(agent, device, system, countFn, minCount, hardMs, stallMs, label) {
  const start = Date.now();
  let last = await countFn(system);
  let lastChange = Date.now();
  let skipped = 0;
  if (last >= minCount) return true;
  while (Date.now() - start < hardMs) {
    await sleep(3000);
    const cur = await countFn(system);
    if (cur >= minCount) return true;
    if (cur > last) {
      last = cur;
      lastChange = Date.now();
      continue;
    }
    if (Date.now() - lastChange > 15000) {
      if (skipped < 6 && (await agent.aiBoolean('界面上出现文件复制任务对话框，提示创建链接失败或输入/输出错误，并有"跳过"按钮'))) {
        await agent.aiTap('文件任务对话框中的"跳过"按钮');
        skipped += 1;
        lastChange = Date.now();
        console.log(`${label}：跳过第 ${skipped} 个失败任务（共享盘不支持创建符号链接），其余文件继续复制`);
        await sleep(4000);
        continue;
      }
      if (Date.now() - lastChange > stallMs) return false;
    }
  }
  return (await countFn(system)) >= minCount;
}

/** 在当前窗口里粘贴，直到目标项数达标。
 *  可用路径（远程 UOS 25 本机文管实测）：
 *   - 'ctrlv'：激活窗口后直接 Ctrl+V（本地目录可用；CIFS 挂载点内容区不响应）；
 *   - 'item' ：先点选一个已有条目把键盘焦点交给文件视图，再 Ctrl+V；
 *   - 'menu' ：右键内容区空白处 → 菜单"粘贴"（CIFS 挂载点唯一稳定可用的路径）。
 *  任何一条路径的成败都以落地文件数判定，不看剪贴板计数。 */
async function pasteIntoView(agent, device, system, targetWin, countFn, minCount, label, anchorLabel, preferCtrlV) {
  if (targetWin) await activateWin(system, targetWin);
  console.log(`${label}：粘贴前剪贴板待复制文件数=${await clipUriCount(system)}（仅作参考），当前目录=${await currentDir(system)}`);
  const strategies = [];
  if (preferCtrlV) strategies.push('ctrlv');
  if (anchorLabel) strategies.push('item');
  strategies.push('menu', 'ctrlv', 'menu');
  for (let i = 0; i < strategies.length; i++) {
    const how = strategies[i];
    if (how === 'ctrlv') {
      await device.pressKey('ctrl+v');
    } else if (how === 'item') {
      try {
        await agent.aiTap(anchorLabel, { deepThink: true });
        await sleep(1200);
      } catch (error) {
        console.log(`${label}：点选已有条目失败（${String(error).slice(0, 100)}），继续用 Ctrl+V`);
      }
      await device.pressKey('ctrl+v');
    } else {
      await agent.aiRightClick('文件管理器内容区域的空白处');
      await sleep(1600);
      if (await agent.aiBoolean('右键菜单中包含"粘贴"选项')) {
        await agent.aiTap('右键菜单中的"粘贴"选项');
      } else {
        console.log(`${label}：右键菜单未出现"粘贴"，退回 Ctrl+V`);
        await device.pressKey('Escape');
        await sleep(800);
        await device.pressKey('ctrl+v');
      }
    }
    if (await waitCountAndSkipDialog(agent, device, system, countFn, minCount, 240000, 60000, label)) return true;
    console.log(`${label}：第 ${i + 1} 种粘贴方式（${how}）后项数仍不足（当前 ${await countFn(system)}，期望 >= ${minCount}）`);
    if (targetWin) await activateWin(system, targetWin);
  }
  return (await countFn(system)) >= minCount;
}

/** 文件管理器进程仍在运行 */
async function assertFileManagerAlive(system, context) {
  const res = await system.exec("pgrep -f '/usr/bin/dde-file-manager' | head -1");
  if (!String(res.stdout || '').trim()) {
    throw new Error(`${context} 后文件管理器进程不存在`);
  }
}

/** 等待 smb 共享挂载就绪 */
async function awaitSmbMount(system, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await system.exec(`mount | grep 'server=${SMB_IP},share=${SMB_DIR}' | head -1`);
    if (String(res.stdout || '').includes(SMB_DIR)) return true;
    await sleep(2000);
  }
  return false;
}

async function dirItemCount(system, dir) {
  const res = await system.exec(`find '${dir}' -maxdepth 1 | tail -n +2 | wc -l`);
  return Number(String(res.stdout || '0').trim()) || 0;
}

async function dirMatchCount(system, dir, pattern) {
  const res = await system.exec(`find '${dir}' -maxdepth 1 -name '${pattern}' | wc -l`);
  return Number(String(res.stdout || '0').trim()) || 0;
}

const smbFileCount = (system) => dirMatchCount(system, MOUNT_SUBDIR, 'ws89_1813439_*');

async function ensureSmbFiles(system) {
  await system.exec(`mkdir -p '${MOUNT_SUBDIR}'`);
  // 只清理本用例前缀的文件，保留目录本身（避免窗口视图失效）
  await system.exec(`sh -c "rm -f '${MOUNT_SUBDIR}'/ws89_1813439_* 2>/dev/null; true"`);
  await system.exec(
    `sh -c 'for i in $(seq -w 1 ${SMB_COUNT}); do echo "smb $i" > "${MOUNT_SUBDIR}/ws89_1813439_smb_$i.txt"; done'`,
  );
  let count = 0;
  for (let i = 0; i < 10; i++) {
    count = await smbFileCount(system);
    if (count >= SMB_COUNT) break;
    await sleep(2000);
  }
  console.log(`前置：共享目录 ${SMB_SUBDIR} 已有 ${count} 个用例文件`);
  if (count < SMB_COUNT) {
    throw new Error(`前置失败：共享目录文件数不足（${count} < ${SMB_COUNT}）`);
  }
}

async function ensureLocalFiles(system) {
  await system.exec(`rm -rf '${SRC_DIR}' '${DST_DIR}' && mkdir -p '${SRC_DIR}' '${DST_DIR}'`);
  await system.exec(
    `sh -c 'for i in $(seq -w 1 ${LOCAL_COUNT}); do echo "local $i" > "${SRC_DIR}/ws89_1813439_loc_$i.txt"; done'`,
  );
  await system.exec(`echo link-target > '${SRC_DIR}/ws89_1813439_target.txt'`);
  // 快捷方式不在这里创建：步骤2 只要求"大量文件"，含链接的批量粘贴在 CIFS 上必然会弹出
  // "创建链接失败"任务框，步骤2 提前带上它会把两段场景混在一起。步骤4 前再单独放进去。
  console.log(`前置：本地源目录 ${SRC_DIR} 已有 ${await dirItemCount(system, SRC_DIR)} 项（普通文件，快捷方式在步骤4 前加入）`);
}

describe('1813439-挂载smb目录下操作大量文件', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('killall -15 dde-file-manager 2>/dev/null; true');
    await sleep(2000);
    const { ResetSmbPwd, cleanSmbMounts } = await import(HELPERS);
    await ResetSmbPwd(system);
    await uos.openApp('文件管理器');
    await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 40000, checkIntervalMs: 1000 });
    await uos.maximizeWindow();
    await cleanSmbMounts(agent, system);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备（挂载 smb、准备大量文件、单窗口就位于共享子目录）');
    const { SmbMount } = await import(HELPERS);
    await SmbMount(agent, system, device, 1);
    await agent.aiWaitFor('文件管理器显示共享目录内容', { timeoutMs: 40000, checkIntervalMs: 1000 });
    if (!(await awaitSmbMount(system, 60000))) {
      throw new Error(`前置失败：smb 共享目录未挂载成功（server=${SMB_IP},share=${SMB_DIR}）`);
    }
    await ensureSmbFiles(system);
    await ensureLocalFiles(system);
    // 单窗口全程复用：先在打开共享目录的窗口上就位，后续都用鼠标导航换目录
    winMain = await activeWinId(system);
    if (!(await gotoSmbSubdirByMouse(agent, device, system))) {
      throw new Error(`前置失败：未用鼠标导航到共享子目录 ${MOUNT_SUBDIR}`);
    }
    console.log(`窗口就位：winMain=${winMain} 当前目录=${await currentDir(system)}`);
  });

  test('1813439-挂载smb目录下操作大量文件', async ({ device, agent, system }) => {
    const { closeAllWindows } = await import(HELPERS);

    // 步骤1：smb 目录选中大量文件复制/粘贴到其他目录
    console.log('步骤1：smb 目录全选大量文件复制粘贴到本地落地目录');
    await activateWin(system, winMain);
    await device.pressKey('F5');
    await sleep(2500);
    if (!(await selectAllAndCopy(agent, device, system, FIRST_ITEM, SMB_COUNT))) {
      throw new Error('步骤1失败：未能全选并复制共享目录中的大量文件');
    }
    await agent.logScreenshot('1813439_step1_select_all_smb');
    if (!(await gotoLocalDirByMouse(agent, device, system, DST_NAME))) {
      throw new Error(`步骤1失败：未用鼠标导航到本地落地目录 ${DST_DIR}（当前目录：${await currentDir(system)}）`);
    }
    await device.pressKey('F5');
    await sleep(2000);
    if (!(await pasteIntoView(agent, device, system, winMain, (s) => dirItemCount(s, DST_DIR), SMB_COUNT, '步骤1', '', true))) {
      throw new Error(`步骤1失败：本地落地目录项数不足，期望 >= ${SMB_COUNT}，实际 ${await dirItemCount(system, DST_DIR)}`);
    }
    console.log(`步骤1通过：本地落地目录项数 ${await dirItemCount(system, DST_DIR)}`);
    await agent.logScreenshot('1813439_step1_local_pasted');
    await assertFileManagerAlive(system, '步骤1');

    // 步骤2：其他目录选中大量文件复制/粘贴到 smb 目录
    console.log('步骤2：本地源目录全选大量文件复制粘贴回 smb 目录');
    if (!(await gotoLocalDirByMouse(agent, device, system, SRC_NAME))) {
      throw new Error(`步骤2失败：未用鼠标导航到本地源目录 ${SRC_DIR}（当前目录：${await currentDir(system)}）`);
    }
    await device.pressKey('F5');
    await sleep(2000);
    if (!(await selectAllAndCopy(agent, device, system, FIRST_ITEM, LOCAL_COUNT + 1))) {
      throw new Error('步骤2失败：未能全选并复制本地源目录中的大量文件');
    }
    // 步骤2 的源目录只有 30 个普通文件 + 1 个目标文件（快捷方式在步骤4 前才加入），
    // 共享子目录原有 50 个用例文件，全部落地后应为 81。
    const expectStep2 = SMB_COUNT + LOCAL_COUNT + 1;
    if (!(await gotoSmbSubdirByMouse(agent, device, system))) {
      throw new Error(`步骤2失败：未用鼠标导航到共享子目录 ${MOUNT_SUBDIR}（当前目录：${await currentDir(system)}）`);
    }
    await device.pressKey('F5');
    await sleep(2000);
    if (!(await pasteIntoView(agent, device, system, winMain, smbFileCount, expectStep2, '步骤2', FIRST_ITEM, false))) {
      console.log(`步骤2诊断：smb=${await smbFileCount(system)} 本地落地目录=${await dirItemCount(system, DST_DIR)} 本地源目录=${await dirItemCount(system, SRC_DIR)}`);
      const ls2 = await system.exec(`ls -1 '${MOUNT_SUBDIR}' 2>/dev/null | tr '\n' '|' | head -c 500`);
      console.log(`步骤2诊断：共享子目录清单=${String(ls2.stdout || '')}`);
      throw new Error(`步骤2失败：共享目录文件数不足，期望 >= ${expectStep2}，实际 ${await smbFileCount(system)}`);
    }
    console.log(`步骤2通过：共享目录文件数 ${await smbFileCount(system)}`);
    await agent.logScreenshot('1813439_step2_smb_pasted');
    await assertFileManagerAlive(system, '步骤2');

    // 步骤3：选中大量文件右键删除
    console.log('步骤3：smb 目录全选大量文件右键删除');
    await device.pressKey('F5');
    await sleep(2500);
    // CIFS 上逐一删除 80 多个文件耗时较长，用"项数持续下降"的判据等待；
    // 本机文管条目上的右键菜单偶发点偏（曾命中标签栏），右键路径失败时用键盘 Delete 兜底。
    let deletedAll = false;
    for (let attempt = 1; attempt <= 3 && !deletedAll; attempt++) {
      try {
        await agent.aiTap(FIRST_ITEM, { deepThink: true });
        await sleep(900);
        await device.pressKey('ctrl+a');
        await sleep(1800);
        await agent.aiRightClick(FIRST_ITEM);
        await sleep(1500);
        if (await agent.aiBoolean('已弹出文件右键菜单且菜单中包含"删除"选项')) {
          await agent.aiTap('文件右键菜单中的"删除"选项');
        } else {
          console.log(`第 ${attempt} 次右键菜单未出现"删除"，改用键盘 Delete`);
          await device.pressKey('Escape');
          await sleep(800);
          await device.pressKey('Delete');
        }
      } catch (error) {
        console.log(`第 ${attempt} 次右键删除定位异常（${String(error).slice(0, 120)}），改用键盘 Delete`);
        await device.pressKey('Escape');
        await sleep(800);
        await device.pressKey('Delete');
      }
      await sleep(1500);
      for (let i = 0; i < 5; i++) {
        if (await agent.aiBoolean('弹出删除确认对话框')) {
          await agent.aiTap('删除确认对话框中的"删除"按钮');
          break;
        }
        await sleep(1200);
      }
      deletedAll = await waitGone(system, smbFileCount, 180000, 30000);
      if (!deletedAll) {
        console.log(`第 ${attempt} 次删除后仍残留 ${await smbFileCount(system)} 个用例文件，重试`);
      }
    }
    if (!deletedAll) {
      throw new Error(`步骤3失败：共享目录仍残留 ${await smbFileCount(system)} 个用例文件`);
    }
    console.log('步骤3通过：大量文件已从共享目录删除');
    await agent.logScreenshot('1813439_step3_deleted');
    await assertFileManagerAlive(system, '步骤3');

    // 步骤4：包含快捷方式的大量文件复制/粘贴到 smb 目录
    console.log('步骤4：本地源目录含快捷方式的大量文件复制粘贴到 smb 目录');
    if (!(await gotoLocalDirByMouse(agent, device, system, SRC_NAME))) {
      throw new Error(`步骤4失败：未用鼠标导航到本地源目录 ${SRC_DIR}（当前目录：${await currentDir(system)}）`);
    }
    // 用例步骤4 要求"选中大量文件且文件中包含快捷方式"：把快捷方式加进源目录后再全选
    await system.exec(`ln -sf '${SRC_DIR}/ws89_1813439_target.txt' '${SRC_DIR}/ws89_1813439_link'`);
    await device.pressKey('F5');
    await sleep(2500);
    if (!(await selectAllAndCopy(agent, device, system, FIRST_ITEM, LOCAL_COUNT + 2))) {
      throw new Error('步骤4失败：未能全选并复制含快捷方式的大量文件');
    }
    const expectNormal = LOCAL_COUNT + 1; // 30 个普通文件 + 1 个目标文件，快捷方式按预期不粘贴
    if (!(await gotoSmbSubdirByMouse(agent, device, system))) {
      throw new Error(`步骤4失败：未用鼠标导航到共享子目录 ${MOUNT_SUBDIR}（当前目录：${await currentDir(system)}）`);
    }
    await device.pressKey('F5');
    await sleep(2000);
    // 步骤3 已把子目录清空，没有可点选的条目，走右键菜单"粘贴"（CIFS 挂载点唯一稳定可用的路径）
    if (!(await pasteIntoView(agent, device, system, winMain, smbFileCount, expectNormal, '步骤4', '', false))) {
      throw new Error(`步骤4失败：共享目录普通文件数不足，期望 >= ${expectNormal}，实际 ${await smbFileCount(system)}`);
    }
    const normalCount = await dirMatchCount(system, MOUNT_SUBDIR, 'ws89_1813439_loc_*');
    const hasTarget = (await dirMatchCount(system, MOUNT_SUBDIR, 'ws89_1813439_target.txt')) > 0;
    const linkCount = await dirMatchCount(system, MOUNT_SUBDIR, 'ws89_1813439_link*');
    console.log(`步骤4通过：普通文件 ${normalCount} 个、目标文件 ${hasTarget ? '已到达' : '缺失'}、快捷方式文件数 ${linkCount}（预期为 0）`);
    if (normalCount < LOCAL_COUNT || !hasTarget) {
      throw new Error(`步骤4失败：普通文件未正常到达共享目录（loc=${normalCount}, target=${hasTarget}）`);
    }
    await agent.logScreenshot('1813439_step4_with_link');
    await assertFileManagerAlive(system, '步骤4');

    await closeAllWindows(device, agent, system);
  }, { timeout: 1800000, tags: ['1813439', 'level3', 'smb', 'DITT', 'youwei', 'bulkfiles'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { cleanSmbMounts, closeFileManager, clearEnvironment } = await import(HELPERS);
    try {
      await system.exec(`sh -c "rm -rf '${MOUNT_SUBDIR}'; true"`);
    } catch (error) {
      console.log(`清理共享子目录失败: ${String(error).slice(0, 120)}`);
    }
    try {
      await cleanSmbMounts(agent, system, 1);
    } catch (error) {
      console.log(`卸载 smb 失败（忽略）: ${String(error).slice(0, 120)}`);
    }
    await system.exec(`rm -rf '${SRC_DIR}' '${DST_DIR}'`);
    await closeFileManager(system);
    await clearEnvironment(system);
    await uos.showDesktop();
  });
});
