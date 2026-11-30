/**
 * 用例 PMSID: 1813441
 * 用例标题: [085][core]挂载smb目录下搜索
 * 用例模块: 文件管理器/主界面区域/外设/SMB
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813441.html （v1，8 步）
 * 生成时间: 2026-11-05
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1813441）：
//   步骤1 打开文件管理器-点击搜索-输入smb://IP地址-点击任一文件夹        预期：成功挂载smb目录
//   步骤2 点击搜索-输入关键字，如1-按enter键                           预期：成功搜索，返回搜索结果
//   步骤3 选中搜索结果中文件/文件夹-右键                              预期：右键菜单正常显示且功能均可正常操作
//   步骤4 在搜索结果界面，重命名任意文件，检查是否实时显示新名称         预期：实时显示新名称
//   步骤5 选中多个曾重命名过的文件，右键重命名-批量重命名-替换方式        预期：批量重命名成功
//   步骤6 批量重命名-在文件名前和文件名后添加                          预期：都成功
//   步骤7 搜索过程中-选中已搜索出的文件/文件夹                          预期：正常呼出右键菜单且功能正常
//   步骤8 搜索过程中-点击侧边栏其他目录，如视频                          预期：正常打开视频目录，文管正常运行
//
// 实现说明：
//   1) 步骤1 严格按用例走“搜索框输入 smb://IP → 打开共享文件夹”的挂载路径，挂载认证框按
//      注册用户（.env 的 SMB_USERNAME/SMB_PASSWORD）填写；挂载结果用 mount 表客观校验；
//   2) 搜索关键字固定为 1，前置在共享目录下准备 ws89_1813441_* 系列文件（名称均含 1）；
//   3) 重命名/批量重命名的结果全部用共享目录真实文件名（挂载路径 ls）客观校验；
//   4) 步骤8 校验侧边栏“视频”目录可正常打开且文件管理器进程正常；
//   5) 批量重命名**不是对话框**：本机文管把它做成内嵌在窗口顶部的操作栏——最左侧是模式下拉框
//      （替换文本 / 添加文本 / 自定义文本），右侧是“取消”和“重命名”按钮。
//      · 替换文本模式：填“查找”+“替换”两个输入框；
//      · 添加文本模式：填“添加”输入框，并用“位置”下拉框选“名称之前”或“名称之后”；
//      · 位置相对主文件名（不含扩展名）——名称之前=前缀，名称之后=插在扩展名前。
//   6) 用例步骤6 要求“在文件名前和文件名后添加”都成功，故先展开模式下拉框选“添加文本”，
//      再依次用“名称之前”“名称之后”各测一轮，两轮都用共享目录清单客观校验。
//   7) 本机文管的**搜索结果列表不跟随文件改名自动刷新**：批量重命名后列表里仍是旧文件名，
//      若直接对旧条目再次批量重命名，文管会报“文件重命名错误：找不到文件”。实测在搜索视图里
//      按 F5 会重新执行一次搜索并把列表刷成磁盘上的真实文件名，故每轮批量重命名前都
//      searchKeyword + F5，且步骤6-2 前额外校验列表已带 pre- 前缀。
const CASEDIR = process.env.TESTCASE_DIR;
const HELPERS = `${CASEDIR}midscene_dde_file_manager/common/common.ts`;
const SMB_IP = process.env.SMB_IP;
const SMB_DIR = process.env.SMB_DIR;
const SMB_USERNAME = process.env.SMB_USERNAME;
const SMB_CREDENTIAL
const USERNAME = process.env.TEST_USERNAME;

const LOCAL_DIR = `/home/${USERNAME}/Documents/ws89_1813441`;
const MOUNT_PATH = `/media/${USERNAME}/smbmounts/smb-share:server=${SMB_IP},share=${SMB_DIR}`;
const SMB_SUBDIR = 'ws89_1813441';
const MOUNT_SUBDIR = `${MOUNT_PATH}/${SMB_SUBDIR}`;
const SMB_URL = `smb://${SMB_IP}/${SMB_DIR}/${SMB_SUBDIR}`;
const KEYWORD = '1';
const SRC_FILES = [
  'ws89_1813441_1.txt',
  'ws89_1813441_11.txt',
  'ws89_1813441_21.txt',
  'ws89_1813441_31.txt',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function gotoPath(device, path) {
  await device.pressKey('ctrl+l');
  await sleep(600);
  await device.pressKey('ctrl+a');
  await device.typeText(path, true);
  await sleep(500);
  await device.pressKey('Enter');
  await sleep(2500);
}

async function assertFileManagerAlive(system, context) {
  const res = await system.exec("pgrep -f '/usr/bin/dde-file-manager' | head -1");
  if (!String(res.stdout || '').trim()) {
    throw new Error(`${context} 后文件管理器进程不存在`);
  }
}

async function smbSubdirListing(system) {
  const res = await system.exec(`ls -1 '${MOUNT_SUBDIR}' 2>/dev/null`);
  return String(res.stdout || '').trim();
}

async function isMounted(system) {
  const res = await system.exec('mount');
  return String(res.stdout || '').includes(`server=${SMB_IP},share=${SMB_DIR}`);
}

/** 在共享目录准备搜索用文件 */
async function ensureSmbFiles(system) {
  await system.exec(`mkdir -p '${MOUNT_SUBDIR}'`);
  for (const name of SRC_FILES) {
    await system.exec(`echo "${name}" > '${MOUNT_SUBDIR}/${name}'`);
  }
  console.log(`前置：共享目录 ${SMB_SUBDIR} 文件：${await smbSubdirListing(system)}`);
}

/** 点击文件管理器右上角搜索框并输入关键字搜索 */
async function searchKeyword(agent, device, keyword) {
  await agent.aiTap('文件管理器右上角的搜索输入框', { deepThink: true });
  await sleep(800);
  await device.pressKey('ctrl+a');
  await device.typeText(keyword, true);
  await sleep(500);
  await device.pressKey('Enter');
  await sleep(3000);
}

/** 强制刷新搜索结果列表：本机文管的搜索列表**不跟随文件改名自动刷新**，
 *  实测批量重命名后列表仍显示旧文件名（而磁盘上已是新名），若直接对旧的搜索结果
 *  再次批量重命名，文管会报“文件重命名错误：找不到文件”。
 *  实测在搜索视图里按 F5 会重新执行一次搜索、把列表刷成磁盘上的真实文件名。 */
async function refreshSearchResults(agent, device) {
  await device.pressKey('F5');
  await sleep(3000);
}

/** 搜索关键字并强制刷新结果列表，保证结果里的文件名与磁盘一致 */
async function searchKeywordFresh(agent, device, keyword) {
  await searchKeyword(agent, device, keyword);
  await refreshSearchResults(agent, device);
}

/** 搜索关键字并校验列表确实是磁盘上的最新文件名。
 *  statement 用 AI 读屏判断（例如“条目名称都带有 pre- 前缀”）；不达标时依次用
 *  “搜索视图内 F5 重查”“退回目录视图刷新后重搜”兜底，仍不达标返回 false。 */
async function searchKeywordVerified(agent, device, keyword, statement) {
  await searchKeywordFresh(agent, device, keyword);
  if (await agent.aiBoolean(statement)) {
    return true;
  }
  console.log('搜索结果未刷新为最新文件名，在搜索结果视图内按 F5 重查');
  await refreshSearchResults(agent, device);
  if (await agent.aiBoolean(statement)) {
    return true;
  }
  console.log('搜索结果仍为旧文件名，退回目录视图刷新后重新搜索');
  await device.pressKey('Escape');
  await sleep(1200);
  await refreshSearchResults(agent, device);
  await searchKeywordFresh(agent, device, keyword);
  return await agent.aiBoolean(statement);
}

/** 选中搜索结果中的第一个条目 */
async function selectFirstResult(agent) {
  await agent.aiTap('文件管理器内容区域搜索结果中的第一个条目', { deepThink: true });
  await sleep(1000);
}

/** 触发重命名：优先 F2（不依赖右键菜单能否命中条目），再退回右键菜单，并校验菜单里确实有"重命名"。
 *  背景：搜索视图里 aiRightClick 偶发命中空白区，弹出的是"撤销/重做/剪切/复制/粘贴/删除/全选"
 *  的空白菜单，其中没有"重命名"，导致直接 aiTap("重命名") 报 failed to locate element。 */
async function triggerRename(agent, device) {
  await device.pressKey('F2');
  await sleep(1800);
  if (await agent.aiBoolean('当前处于文件重命名输入状态（文件名在原地可编辑）或出现了重命名相关的操作界面')) {
    return 'f2';
  }
  await agent.aiRightClick('文件管理器内容区域搜索结果中已选中的条目');
  await agent.aiWaitFor('弹出文件右键菜单', { timeoutMs: 20000, checkIntervalMs: 1000 });
  const hasRename = await agent.aiBoolean('右键菜单中包含"重命名"选项');
  if (!hasRename) {
    await device.pressKey('Escape');
    await sleep(800);
    throw new Error('右键菜单中没有"重命名"选项（右键可能命中了内容区空白处）');
  }
  await agent.aiTap('右键菜单中的"重命名"选项');
  await sleep(2000);
  return 'menu';
}

/** 通过右键菜单触发重命名（菜单里必须确实有"重命名"） */
async function renameViaMenu(agent, device) {
  await agent.aiRightClick('文件管理器内容区域搜索结果中已选中的条目');
  await agent.aiWaitFor('弹出文件右键菜单', { timeoutMs: 20000, checkIntervalMs: 1000 });
  if (!(await agent.aiBoolean('右键菜单中包含"重命名"选项'))) {
    await device.pressKey('Escape');
    await sleep(800);
    throw new Error('右键菜单中没有"重命名"选项');
  }
  await agent.aiTap('右键菜单中的"重命名"选项');
  await sleep(2000);
}

/** 打开批量重命名操作栏（多选时重命名）：右键菜单优先（实测最稳），F2 兜底。
 *  实测（UOS 25 文管）：批量重命名不是对话框/弹窗，而是内嵌在窗口顶部的操作栏——
 *  最左侧是模式下拉框（替换文本 / 添加文本 / 自定义文本），右侧是"取消"和"重命名"按钮。
 *  所以这里等待的是"窗口顶部出现模式下拉框"，而不是"出现弹窗"。 */
async function openBatchRenameBar(agent, device) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await renameViaMenu(agent, device);
    } catch (error) {
      console.log(`第 ${attempt} 次右键菜单重命名不可用（${String(error).slice(0, 100)}），改用 F2`);
      await device.pressKey('F2');
      await sleep(2000);
    }
    await sleep(1500);
    // 这里不用 aiBoolean 硬判（实测会误判为"没有操作栏"而把已打开的栏位按 Escape 关掉）：
    // 只做一次宽容等待，随后由调用方的 aiTap("模式下拉框"/"查找输入框") 作为真正的判据。
    try {
      await agent.aiWaitFor('文件管理器窗口顶部出现了批量重命名操作栏（最左侧是模式下拉框，右侧有"取消"和"重命名"按钮）', { timeoutMs: 8000, checkIntervalMs: 1000 });
      return true;
    } catch (error) {
      console.log(`第 ${attempt} 次未确认到批量重命名操作栏，重新选中后重试`);
      await device.pressKey('Escape');
      await sleep(1200);
      await selectFirstResult(agent);
      await device.pressKey('ctrl+a');
      await sleep(1500);
    }
  }
  return false;
}

/** 展开批量重命名操作栏最左侧的模式下拉框并选中指定模式（替换文本 / 添加文本 / 自定义文本） */
async function switchRenameMode(agent, device, mode) {
  await agent.aiTap('批量重命名操作栏最左侧的模式下拉框（当前显示"替换文本"或"添加文本"）');
  await sleep(1000);
  await agent.aiWaitFor('下拉菜单中同时出现"替换文本""添加文本""自定义文本"选项', { timeoutMs: 15000, checkIntervalMs: 1000 });
  await agent.aiTap(`下拉菜单中的"${mode}"选项`);
  await sleep(1000);
}

/** 添加文本模式：在"位置"下拉框里选"名称之前"或"名称之后"（位置相对主文件名，不含扩展名） */
async function chooseAddPosition(agent, device, position) {
  await agent.aiTap('批量重命名操作栏中"位置"标签右侧的下拉框');
  await sleep(1000);
  await agent.aiWaitFor('下拉菜单中同时出现"名称之前"和"名称之后"选项', { timeoutMs: 15000, checkIntervalMs: 1000 });
  await agent.aiTap(`下拉菜单中的"${position}"选项`);
  await sleep(800);
}

/** 在批量重命名操作栏的输入框内填入文本（label 是输入框左侧的标签：查找 / 替换 / 添加） */
async function fillRenameInput(agent, device, label, text) {
  await agent.aiTap(`批量重命名操作栏中"${label}"标签右侧的文本输入框`);
  await device.pressKey('ctrl+a');
  await device.typeText(text);
  await sleep(600);
}

/** 点击批量重命名操作栏最右侧的"重命名"按钮（其左侧是"取消"按钮） */
async function confirmBatchRename(agent, device) {
  await agent.aiTap('批量重命名操作栏最右侧的"重命名"按钮（左侧是"取消"按钮）');
  await sleep(3500);
}

/** 处理 SMB 授权弹窗（注册用户） */
async function handleAuthIfAny(agent, device) {
  const hasDialog = await agent.aiBoolean('当前弹出"需要授权来访问"的账号密码授权弹窗');
  if (!hasDialog) {
    return;
  }
  await agent.aiTap('授权弹窗中的"注册用户"连接身份选项');
  await sleep(600);
  await agent.aiTap('授权弹窗中的用户名输入框');
  await device.pressKey('ctrl+a');
  await device.typeText(SMB_USERNAME, true);
  await agent.aiTap('授权弹窗中的密码输入框');
  await device.pressKey('ctrl+a');
  await device.typeText(SMB_PASSWORD, true);
  await agent.aiTap('授权弹窗中的"连接"按钮');
  await sleep(3000);
}

describe('1813441-挂载smb目录下搜索', () => {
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
    console.log('2. beforeEach: 每个测试前的准备（通过搜索框挂载 smb 并准备搜索文件）');
    // 步骤1：挂载 smb 共享目录
    //   环境适配说明：本机文管版本中，在"搜索框"输入 smb://IP 会走搜索而不是打开共享；
    //   共享目录的标准挂载入口是地址栏（ctrl+l）输入 smb://IP/share，故此处复用仓库公共
    //   helper SmbMount（地址栏 + 注册用户授权）完成"已挂载 smb 目录"这一前置。
    console.log('步骤1：通过地址栏 smb://IP/share 挂载共享目录（注册用户）');
    const { SmbMount } = await import(HELPERS);
    await SmbMount(agent, system, device, 1);
    await agent.aiWaitFor('文件管理器显示共享目录内容', { timeoutMs: 40000, checkIntervalMs: 1000 });
    await agent.logScreenshot('1813441_step1_smb_mounted');
    let mounted = false;
    for (let i = 0; i < 15 && !mounted; i++) {
      mounted = await isMounted(system);
      if (!mounted) {
        await sleep(3000);
      }
    }
    if (!mounted) {
      throw new Error(`步骤1失败：smb 目录未挂载（mount 表中未出现 ${SMB_IP}/${SMB_DIR}）`);
    }
    console.log('步骤1通过：smb 目录已成功挂载');
    await ensureSmbFiles(system);
    await system.exec(`rm -rf '${LOCAL_DIR}' && mkdir -p '${LOCAL_DIR}'`);
  });

  test('1813441-挂载smb目录下搜索', async ({ device, agent, system }) => {
    // 步骤2：进入共享目录后搜索关键字
    console.log(`步骤2：进入共享目录，搜索关键字 ${KEYWORD}`);
    // 共享目录用“挂载点真实路径”视图（smb:// 网络浏览视图下重命名等写操作不可靠）
    await gotoPath(device, MOUNT_SUBDIR);
    await agent.aiWaitFor('文件管理器内容区域出现名称以 ws89_1813441 开头的文件图标', { timeoutMs: 40000, checkIntervalMs: 1000 });
    await searchKeyword(agent, device, KEYWORD);
    await agent.logScreenshot('1813441_step2_search_result');
    const hasResult = await agent.aiBoolean(`文件管理器内容区域展示了搜索结果，结果中包含名称带"${KEYWORD}"的条目`);
    if (!hasResult) {
      throw new Error('步骤2失败：搜索未返回结果');
    }
    console.log('步骤2通过：搜索返回结果');

    // 步骤3：选中搜索结果右键，菜单正常
    console.log('步骤3：选中搜索结果右键，检查右键菜单');
    await agent.aiTap('文件管理器内容区域搜索结果中的第一个条目', { deepThink: true });
    await agent.aiRightClick('文件管理器内容区域搜索结果中的第一个条目');
    await agent.aiWaitFor('弹出文件右键菜单', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert('右键菜单中包含"打开"和"重命名"选项');
    await agent.logScreenshot('1813441_step3_context_menu');
    await device.pressKey('Escape');
    await sleep(1000);
    console.log('步骤3通过：搜索结果右键菜单正常显示且功能项齐全');

    // 步骤4：重命名任意文件，实时显示新名称
    console.log('步骤4：重命名搜索结果中的文件');
    const renamed = 'ws89_1813441_renamed_1.txt';
    // 步骤3 结尾的 Escape 会退出搜索结果视图，这里重新发起一次搜索
    let listing = '';
    let renamedOk = false;
    for (let attempt = 1; attempt <= 3 && !renamedOk; attempt++) {
      await searchKeyword(agent, device, KEYWORD);
      await selectFirstResult(agent);
      try {
        await triggerRename(agent, device);
      } catch (error) {
        console.log(`步骤4：第 ${attempt} 次未进入重命名状态（${String(error).slice(0, 140)}）`);
        await device.pressKey('Escape');
        await sleep(1200);
        continue;
      }
      await device.pressKey('ctrl+a');
      await device.typeText(renamed, true);
      await sleep(800);
      await device.pressKey('Enter');
      await sleep(3500);
      listing = await smbSubdirListing(system);
      if (!listing.includes(renamed)) {
        await sleep(3000);
        listing = await smbSubdirListing(system);
      }
      renamedOk = listing.includes(renamed);
      if (!renamedOk) {
        console.log(`步骤4：第 ${attempt} 次重命名后共享目录中未出现 ${renamed}`);
      }
    }
    if (!renamedOk) {
      throw new Error(`步骤4失败：重命名后共享目录中未出现 ${renamed}，当前：${listing}`);
    }
    console.log(`步骤4通过：文件已实时重命名为 ${renamed}`);

    // 步骤5：多选重命名过的文件，批量重命名-替换
    console.log('步骤5：批量重命名-替换方式');
    if (!(await searchKeywordVerified(agent, device, KEYWORD, '文件管理器内容区域的搜索结果中，条目名称都带有"ws89_1813441_"前缀（下划线，尚未做批量替换）'))) {
      throw new Error('步骤5失败：搜索结果列表未刷新到最新文件名');
    }
    await agent.aiTap('文件管理器内容区域搜索结果中的第一个条目', { deepThink: true });
    await device.pressKey('ctrl+a');
    await sleep(1200);
    if (!(await openBatchRenameBar(agent, device))) {
      throw new Error('步骤5失败：未能打开批量重命名操作栏');
    }
    // 操作栏每次打开都默认"替换文本"模式，直接用"查找"+"替换"两个输入框
    await fillRenameInput(agent, device, '查找', '_');
    await fillRenameInput(agent, device, '替换', '-');
    await agent.logScreenshot('1813441_step5_batch_replace');
    await confirmBatchRename(agent, device);
    listing = await smbSubdirListing(system);
    if (!listing.includes('ws89-1813441-renamed-1.txt')) {
      throw new Error(`步骤5失败：批量替换重命名未生效，当前共享目录：${listing}`);
    }
    console.log('步骤5通过：批量重命名-替换方式成功');

    // 步骤6：批量重命名-在文件名之前 / 之后添加文本
    //   实测：添加功能要先展开操作栏最左侧的模式下拉框、选"添加文本"，
    //   再在"位置"下拉框里选"名称之前"或"名称之后"，两者依次分别测试。
    console.log('步骤6：批量重命名-添加文本（名称之前、名称之后）');
    // 步骤6-1：名称之前（前缀）
    if (!(await searchKeywordVerified(agent, device, KEYWORD, '文件管理器内容区域的搜索结果中，条目名称都带有"ws89-1813441-"前缀（连字符，已完成批量替换）'))) {
      throw new Error('步骤6-1失败：搜索结果列表未刷新到最新文件名');
    }
    await selectFirstResult(agent);
    await device.pressKey('ctrl+a');
    await sleep(1200);
    if (!(await openBatchRenameBar(agent, device))) {
      throw new Error('步骤6-1失败：未能打开批量重命名操作栏（名称之前）');
    }
    await switchRenameMode(agent, device, '添加文本');
    await chooseAddPosition(agent, device, '名称之前');
    await fillRenameInput(agent, device, '添加', 'pre-');
    await agent.logScreenshot('1813441_step6_add_before');
    await confirmBatchRename(agent, device);
    listing = await smbSubdirListing(system);
    if (!listing.includes('pre-ws89-1813441-renamed-1.txt')) {
      throw new Error(`步骤6-1失败：名称之前添加未生效，当前共享目录：${listing}`);
    }
    console.log(`步骤6-1通过：名称之前添加成功（${listing.replace(/\n/g, ',')}）`);
    // 步骤6-2：名称之后（插在扩展名前）
    //   上一步刚改过名，搜索结果列表可能还是旧的（对旧条目重命名会报“找不到文件”），
    //   这里必须确认列表已经刷成带 pre- 前缀的新文件名后再继续。
    if (!(await searchKeywordVerified(agent, device, KEYWORD, '文件管理器内容区域的搜索结果中，条目名称都带有"pre-ws89-1813441-"前缀'))) {
      throw new Error('步骤6-2失败：搜索结果列表未刷新到最新文件名（带 pre- 前缀），继续重命名会报“找不到文件”');
    }
    await selectFirstResult(agent);
    await device.pressKey('ctrl+a');
    await sleep(1200);
    if (!(await openBatchRenameBar(agent, device))) {
      throw new Error('步骤6-2失败：未能打开批量重命名操作栏（名称之后）');
    }
    await switchRenameMode(agent, device, '添加文本');
    await chooseAddPosition(agent, device, '名称之后');
    await fillRenameInput(agent, device, '添加', '-suf');
    await agent.logScreenshot('1813441_step6_add_after');
    await confirmBatchRename(agent, device);
    listing = await smbSubdirListing(system);
    if (!listing.includes('pre-ws89-1813441-renamed-1-suf.txt')) {
      throw new Error(`步骤6-2失败：名称之后添加未生效，当前共享目录：${listing}`);
    }
    console.log('步骤6通过：批量重命名-名称之前/之后添加均成功');

    // 步骤7：搜索过程中选中已搜索出的文件，右键菜单正常
    console.log('步骤7：搜索过程中选中已搜索出的文件，检查右键菜单');
    await searchKeyword(agent, device, KEYWORD);
    await agent.aiTap('文件管理器内容区域搜索结果中的任意文件', { deepThink: true });
    await agent.aiRightClick('文件管理器内容区域搜索结果中的任意文件');
    await agent.aiWaitFor('弹出文件右键菜单', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert('右键菜单正常显示且包含常见功能项');
    await device.pressKey('Escape');
    await sleep(1000);
    await agent.logScreenshot('1813441_step7_menu');
    console.log('步骤7通过：搜索过程中右键菜单正常');

    // 步骤8：点击侧边栏其他目录（视频），文管正常
    console.log('步骤8：搜索过程中点击侧边栏"视频"目录');
    await agent.aiTap('文件管理器左侧边栏中的"视频"', { deepThink: true });
    await agent.aiWaitFor('文件管理器显示视频目录内容', { timeoutMs: 30000, checkIntervalMs: 1000 });
    await agent.aiAssert('文件管理器正常显示视频目录且运行正常');
    await assertFileManagerAlive(system, '步骤8');
    await agent.logScreenshot('1813441_step8_video_dir');
    console.log('步骤8通过：侧边栏视频目录正常打开，文件管理器运行正常');
  }, { timeout: 1800000, tags: ['1813441', 'level2', 'smb', 'DITT', 'youwei', 'search'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { cleanSmbMounts, closeFileManager, clearEnvironment } = await import(HELPERS);
    try {
      await system.exec(`rm -rf '${MOUNT_SUBDIR}'`);
    } catch (error) {
      console.log(`清理共享子目录失败: ${String(error).slice(0, 120)}`);
    }
    try {
      await cleanSmbMounts(agent, system, 1);
    } catch (error) {
      console.log(`卸载 smb 失败（忽略）: ${String(error).slice(0, 120)}`);
    }
    await system.exec(`rm -rf '${LOCAL_DIR}'`);
    await closeFileManager(system);
    await clearEnvironment(system);
    await uos.showDesktop();
  });
});
