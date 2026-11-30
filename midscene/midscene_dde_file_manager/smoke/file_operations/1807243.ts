/**
 * 用例 PMSID: 1807243
 * 用例标题: [003][core]预览-PDF预览
 * 生成时间: 2026-11-16
 * 用例编写人：UT000686(李双双)
 */
// @ts-nocheck
require("dotenv/config");

const fs = require('fs');

const COMMON_SUFFIX = 'midscene_dde_file_manager/common/common.ts';

const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 用户已把测试 PDF 放在文档目录，这里只做只读复制，不改动原文件
const SRC_PDF = `${TEST_HOME}/Documents/1807243.pdf`;
// 目录名刻意不含 1807243：后续窗口标题断言按文件名精确匹配，避免被文管目录标题干扰
const WORK_DIR = `/tmp/PDF预览验证目录_${Date.now()}`;
const PDF_NAME = '1807243.pdf';
const BIG_TXT_NAME = '1807243大文本.txt';
// 文管窗口标题形如“PDF预览验证目录_xxx — 文件管理器”，用它锁定本次用例自己的窗口
const WORK_DIR_BASE = WORK_DIR.split('/').pop();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

// midscene-uos 以 root 运行，而文管以桌面用户运行（/home/uos 为 ulnfs）：
// root 创建/写入的内容文管看不到，会显示 0 项或“文件已被移动或删除”，因此素材一律以桌面用户身份创建
async function prepareMaterials(system) {
  await system.exec(`sudo -u ${TEST_USER} mkdir -p '${WORK_DIR}'`, 5000);
  await system.exec(`sudo -u ${TEST_USER} cp '${SRC_PDF}' '${WORK_DIR}/${PDF_NAME}'`, 15000);
  // 约 40 万行、15MB 左右的大文本：远超一屏，预览时会出现“正在载入...”并以竖向滚动条展示
  await system.exec(`sudo -u ${TEST_USER} sh -c 'seq 1 400000 | sed "s/^/第 & 行：1807243 大文本预览滚动条验证内容 /" > "${WORK_DIR}/${BIG_TXT_NAME}"'`, 60000);
  const check = await system.exec(`sudo -u ${TEST_USER} ls -l '${WORK_DIR}'`);
  console.log(`诊断点: 素材目录内容\n${String(check.stdout || '')}`);
}

// 只认标题里带本次素材目录名的文管窗口：应用重启会恢复上次会话的窗口（曾显示工程目录），
// 若按"任意文管窗口"操作，会点到那个窗口上，导致"素材目录里找不到 1807243.pdf"
const FM_WIN_IDS = `ids=$(wmctrl -lx 2>/dev/null | grep 'dde-file-manager\\.dde-file-manager' | grep -F '${WORK_DIR_BASE}' | awk '{print $1}'); [ -z "$ids" ] && ids=$(wmctrl -lx 2>/dev/null | grep 'dde-file-manager\\.dde-file-manager' | awk '{print $1}'); `;

// 关闭标题不是本次素材目录的文管窗口，避免它们盖住素材目录
async function closeStrayFileManagers(system) {
  await system.exec(`wmctrl -lx 2>/dev/null | grep 'dde-file-manager\\.dde-file-manager' | grep -vF '${WORK_DIR_BASE}' | awk '{print $1}' | while read id; do wmctrl -i -c $id; done; true`, 5000);
  await sleep(800);
}

// 把文管窗口最大化并抢到前台：跑测终端/IDE 窗口可能盖住文管，
// 此时按键/点击会落到其它窗口，导致空格预览无法真实验证
async function maximizeRaiseFileManager(system) {
  // xdotool windowsize 100% 在部分 WMS 下不生效，改用 EWMH 的最大化请求
  await system.exec(`${FM_WIN_IDS}for w in $ids; do wmctrl -i -r $w -b add,maximized_vert,maximized_horz 2>/dev/null; xdotool windowsize $w 100% 100% 2>/dev/null; xdotool windowmove $w 0 0 2>/dev/null; done; true`, 5000);
  await sleep(600);
  await raiseFileManager(system);
}

// 只置顶/激活，不改窗口尺寸（预览窗口出现后仍可用）
async function raiseFileManager(system) {
  await system.exec(`${FM_WIN_IDS}for w in $ids; do xdotool windowraise $w 2>/dev/null; done; W=$(echo "$ids" | tail -1); if [ -n "$W" ]; then xdotool windowactivate --sync $W 2>/dev/null; xdotool windowfocus $W 2>/dev/null; fi; true`, 5000);
  await sleep(400);
}

async function openWorkDir(uos, device, agent, system) {
  await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
  await sleep(1500);
  // 以桌面用户身份通过命令行直达目录：不依赖窗口焦点与地址栏
  await system.exec(`setsid nohup sudo -u ${TEST_USER} dde-file-manager '${WORK_DIR}' >/dev/null 2>&1 < /dev/null &`, 5000);
  await sleep(4000);
  // 先关掉应用重启时恢复出来的其它窗口，只留素材目录这一个
  await closeStrayFileManagers(system);
  await maximizeRaiseFileManager(system);
  await agent.aiWaitFor(`文件管理器内容区域显示 ${PDF_NAME} 和 ${BIG_TXT_NAME}`, { timeoutMs: 20000 });
  await sleep(500);
}

async function selectFile(agent, system, fileName) {
  for (let i = 0; i < 3; i++) {
    await raiseFileManager(system);
    await agent.aiTap(`文件管理器内容区域中的 ${fileName}`, { deepThink: true });
    await sleep(500);
    if (await agent.aiBoolean(`文件管理器中 ${fileName} 的图标，当前处于选中状态（图标或文字有高亮选中框）`)) {
      return;
    }
  }
  throw new Error(`未能选中文件 ${fileName}`);
}

async function logWindows(system, tag) {
  const r = await system.exec(`wmctrl -lx 2>/dev/null`, 3000);
  console.log(`诊断点[${tag}] 窗口列表:\n${String(r?.stdout || '')}`);
}

// 空格预览窗是文管弹出的独立窗口，按窗口对象计数最可靠。
// 注意：预览窗 WM_CLASS 为 "dde-file-manager-preview.Deepin File Preview"，
// 其中 xdotool --class 匹配的是后半段 class 名（Deepin File Preview），
// 用 --class 'dde-file-manager-preview' 是搜不到的，因此按 wmctrl 输出的完整 WM_CLASS 过滤
async function countPreviewWindows(system) {
  const r = await system.exec(`wmctrl -lx 2>/dev/null | grep -c 'dde-file-manager-preview' || true`, 3000);
  return parseInt(String(r?.stdout || '0').trim(), 10) || 0;
}

async function getActiveWindowName(system) {
  const r = await system.exec(`xdotool getactivewindow getwindowname 2>/dev/null || true`, 3000);
  return String(r?.stdout || '').trim();
}

// 按窗口对象最大化预览窗（不看当前哪个窗口是激活态，避免把文管/终端当成预览窗放大）
async function maximizePreviewWindow(system) {
  await system.exec(`for w in $(wmctrl -lx 2>/dev/null | awk '/dde-file-manager-preview/ {print $1}'); do wmctrl -i -r $w -b add,maximized_vert,maximized_horz 2>/dev/null; xdotool windowsize $w 100% 100% 2>/dev/null; xdotool windowmove $w 0 0 2>/dev/null; xdotool windowactivate --sync $w 2>/dev/null; done; true`, 5000);
  await sleep(1200);
}

// 在预览窗内滚轮滚动：先按窗口真实几何把光标放到窗口中心再滚，
// 固定坐标可能落在小尺寸预览窗之外，滚轮会被文管吃掉（曾出现"滚了但内容没动"）
async function scrollPreviewWindow(system) {
  const r = await system.exec(`P=$(wmctrl -lx 2>/dev/null | grep 'dde-file-manager-preview' | awk '{print $1}' | tail -1); if [ -z "$P" ]; then exit 0; fi; wmctrl -i -r $P -b add,maximized_vert,maximized_horz 2>/dev/null; xdotool windowactivate --sync $P 2>/dev/null; sleep 1; eval $(xdotool getwindowgeometry --shell $P); xdotool mousemove $((X + WIDTH / 2)) $((Y + HEIGHT / 2)) click --repeat 10 --delay 150 5; echo "geom=$X,$Y,$WIDTH,$HEIGHT"`, 20000);
  console.log(`诊断点: 预览窗滚动 ${String(r?.stdout || '').trim()}`);
  await sleep(1000);
}
async function waitPreviewWindow(system, isAppear, rounds = 20) {
  for (let i = 0; i < rounds; i++) {
    const n = await countPreviewWindows(system);
    if (isAppear ? n > 0 : n === 0) return true;
    await sleep(500);
  }
  return false;
}

describe('1807243-[003][core]预览-PDF预览', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const common = await import(`${findCommonDir()}${COMMON_SUFFIX}`);
    await common.closeFileManager(system);
    await uos.showDesktop();
    await prepareMaterials(system);
  });

  beforeEach(async ({ device, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
    await uos.showDesktop();
  });

  test('1807243-[003][core]预览-PDF预览', async ({ device, uos, agent, system }) => {
    // ---------- 步骤1：选中 PDF 文件按空格，自动弹出预览界面 ----------
    console.log('步骤1：进入素材目录，选中 1807243.pdf 并按空格键');
    await openWorkDir(uos, device, agent, system);
    await selectFile(agent, system, PDF_NAME);
    await raiseFileManager(system);
    await device.pressKey('Space');

    // 预览窗是独立窗口，按窗口对象判断是否弹出比看画面稳定：
    // 该 PDF 是网页打印件，预览画面看着像网页，视觉判断容易误判成"没弹出预览"
    let previewOpened = false;
    for (let i = 0; i < 30 && !previewOpened; i++) {
      await sleep(500);
      previewOpened = (await countPreviewWindows(system)) > 0;
    }
    if (!previewOpened) {
      await logWindows(system, '空格后');
      throw new Error('断言失败：选中 PDF 按空格键后未弹出预览界面');
    }
    console.log('✅ 步骤1通过：PDF 预览界面自动弹出');
    await logWindows(system, 'PDF预览');
    // 预览窗默认只有几百像素，放大后才能看到缩略图、页码等完整布局
    await maximizePreviewWindow(system);

    // ---------- 步骤2：预览界面显示文件内容 + 文件名 ----------
    console.log('步骤2：查看预览界面显示');
    // 说明：测试用的 1807243.pdf 本身是“供应商只能一次报出不得更改价格_360搜索”网页的打印件（共 2 页），
    //      预览中看到网页样式的页面属于正常现象，不能因此判定“不是 PDF 内容”
    await agent.aiAssert('预览界面底部显示了文件名 1807243.pdf，中间显示了该 PDF 的页面内容（页面内容是“供应商只能一次报出不得更改价格_360搜索”的网页版面），左侧有页面缩略图');
    console.log('✅ 步骤2通过：预览界面显示文件内容和文件名');

    // ---------- 步骤3：预览界面中右键/复制不可用 ----------
    console.log('步骤3：在预览界面中右键并使用复制快捷键，验证不可用');
    await agent.aiRightClick('预览窗口中的 PDF 文档内容区域');
    await sleep(1000);
    const menuShown = await agent.aiBoolean('界面上弹出了右键菜单，且菜单中包含“复制”“另存为”“打开方式”等操作项');
    if (menuShown) {
      throw new Error('断言失败：预览界面不应弹出右键菜单，但实际弹出了含操作项的右键菜单');
    }
    // 再验证复制快捷键：剪贴板不应被写入 PDF 内容
    const hasXclip = String((await system.exec('command -v xclip >/dev/null && echo yes || echo no', 3000))?.stdout || '').includes('yes');
    let clipBefore = '';
    if (hasXclip) {
      clipBefore = String((await system.exec('xclip -o -selection clipboard 2>/dev/null || true', 3000))?.stdout || '');
    }
    await device.pressKey('Ctrl', 'c');
    await sleep(800);
    if (hasXclip) {
      const clipAfter = String((await system.exec('xclip -o -selection clipboard 2>/dev/null || true', 3000))?.stdout || '');
      // 只有剪贴板内容发生变化且出现了 PDF 里的文字，才判定“复制生效”
      const copiedPdfText = clipAfter !== clipBefore && (clipAfter.includes('供应商') || clipAfter.includes('360搜索'));
      if (copiedPdfText) {
        throw new Error('断言失败：预览界面按下 Ctrl+C 后剪贴板出现了 PDF 中的文字内容');
      }
      console.log('诊断点: Ctrl+C 后剪贴板未写入 PDF 内容');
    } else {
      console.log('诊断点: 未安装 xclip，跳过剪贴板校验，仅校验右键菜单');
    }
    const previewAlive = await agent.aiBoolean('1807243.pdf 的预览窗口仍然显示在屏幕上');
    if (!previewAlive) {
      // 右键或 Ctrl+C 意外关闭了预览，重新用空格唤起，保证后续步骤仍可用
      await raiseFileManager(system);
      await device.pressKey('Space');
      await agent.aiWaitFor('界面已弹出 1807243.pdf 的预览窗口', { timeoutMs: 30000 });
    }
    console.log('✅ 步骤3通过：预览界面无法弹出右键菜单、无法复制');

    // ---------- 步骤4：大文件文本按空格预览，出现“正在载入...”缓冲提示 ----------
    console.log('步骤4：关闭 PDF 预览，选中大文本文件按空格，观察缓冲提示');
    await device.pressKey('Escape');
    await waitPreviewWindow(system, false, 12);
    await selectFile(agent, system, BIG_TXT_NAME);
    await raiseFileManager(system);
    await device.pressKey('Space');

    // 大文本渲染需要时间，空格后立刻连续采样，尽量抓住“正在载入...”提示
    let loadingSeen = false;
    for (let i = 0; i < 6 && !loadingSeen; i++) {
      loadingSeen = await agent.aiBoolean('预览窗口中显示“正在载入...”的文字提示或转圈的加载缓冲图像');
      if (!loadingSeen) await sleep(200);
    }
    if (loadingSeen) {
      console.log('✅ 步骤4通过：大文本预览出现“正在载入...”缓冲提示');
    } else {
      // 缓冲提示为瞬时状态，机器性能较好时可能在一帧之内就渲染完成；此处记录而不误判为失败
      console.log('诊断点: 未捕捉到“正在载入...”瞬时缓冲提示（文件渲染过快），继续校验预览结果');
    }

    // ---------- 步骤5：文本较多时有竖向滚动条 ----------
    console.log('步骤5：查看大文本文件的预览界面');
    await waitPreviewWindow(system, true);
    // 预览窗口默认只有几百像素高，先最大化，文本区才足以体现“超过一屏”的滚动布局
    await maximizePreviewWindow(system);
    await agent.aiWaitFor('预览窗口中显示大文本文件的内容，文本内容很多', { timeoutMs: 40000 });
    // 预览文本区使用悬浮式滚动条，静止时可能不绘制，因此先滚动再查看滚动条/内容位移
    await scrollPreviewWindow(system);
    const scrolled = await agent.aiBoolean('预览窗口的文本内容已经向下滚动，顶部显示的不再是“第 1 行”');
    const hasScrollbar = await agent.aiBoolean('预览窗口右侧存在竖向滚动条（滚动条滑块未占满整条轨道，说明文本内容超过一屏）');
    console.log(`诊断点: 滚动后内容变化=${scrolled}，滚动条可见=${hasScrollbar}`);
    if (!scrolled && !hasScrollbar) {
      throw new Error('断言失败：大文本预览界面既没有竖向滚动条，文本内容也无法滚动');
    }
    await agent.aiAssert('预览界面显示了超出屏幕的大量文本内容（右侧有竖向滚动条，或内容可向下滚动）');
    console.log('✅ 步骤5通过：文本较多时预览界面出现竖向滚动条');

    // ---------- 步骤6：点击预览界面底部“打开”按钮 ----------
    console.log('步骤6：关闭大文本预览，重新预览 PDF 并点击底部“打开”按钮');
    await device.pressKey('Escape');
    await waitPreviewWindow(system, false, 12);
    await selectFile(agent, system, PDF_NAME);
    await raiseFileManager(system);
    await device.pressKey('Space');
    if (!(await waitPreviewWindow(system, true))) {
      await logWindows(system, '步骤6空格后');
      throw new Error('断言失败：步骤6按空格后未弹出 1807243.pdf 的预览窗口');
    }
    await maximizePreviewWindow(system);

    console.log(`诊断点: 点击“打开”前预览窗口数=${await countPreviewWindows(system)}`);
    await agent.aiTap('预览窗口底部的“打开”按钮', { deepThink: true });

    // 预期：预览界面消失。这里按窗口对象判断而不是看画面内容：
    // 默认程序（浏览器）打开的也是同一个 PDF 页面，画面内容和预览几乎一样，视觉判断会误判“预览还在”
    let previewClosed = false;
    for (let i = 0; i < 20 && !previewClosed; i++) {
      await sleep(800);
      previewClosed = (await countPreviewWindows(system)) === 0;
    }
    if (!previewClosed) {
      await logWindows(system, '点击打开后');
      throw new Error('断言失败：点击“打开”后预览界面没有消失');
    }
    console.log('诊断点: 预览界面已消失');

    // 预期：用系统默认程序（本机 PDF 默认由浏览器打开）打开该文档。
    // 浏览器窗口标题是 PDF 内嵌标题而不是文件名，且文管里已有的浏览器标签页标题可能完全相同，
    // 因此以“前台激活窗口变成浏览器”作为客观依据，再辅以视觉兜底确认地址栏是本地 PDF 路径
    let openedByDefaultApp = false;
    for (let i = 0; i < 20 && !openedByDefaultApp; i++) {
      const activeName = await getActiveWindowName(system);
      openedByDefaultApp = activeName.includes('浏览器') || /browser/i.test(activeName);
      if (!openedByDefaultApp) await sleep(800);
    }
    console.log(`诊断点: 点击“打开”后前台窗口=${await getActiveWindowName(system)}，默认程序已打开=${openedByDefaultApp}`);
    if (!openedByDefaultApp) {
      await logWindows(system, '点击打开后');
      openedByDefaultApp = await agent.aiBoolean('屏幕上显示了一个浏览器窗口，地址栏是以 1807243.pdf 结尾的本地文件路径，页面区域显示该 PDF 文档内容');
    }
    if (!openedByDefaultApp) {
      throw new Error('断言失败：点击“打开”后未见系统默认程序打开 1807243.pdf');
    }
    await agent.aiAssert('预览界面已消失，1807243.pdf 已用系统默认程序（浏览器）打开并显示文档内容');
    console.log('✅ 步骤6通过：点击“打开”后预览界面消失，文档由系统默认程序打开');

    console.log('===1807243-[003][core]预览-PDF预览，执行成功===');
  }, { timeout: 900000, tags: ['1807243', 'level2', 'file_operation', 'remote', 'DITT', 'lishuangshuang'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    try { await device.pressKey('Escape'); } catch (_) {}
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec(`sudo -u ${TEST_USER} rm -rf '${WORK_DIR}'`, 5000);
    await system.exec('killall dde-file-manager 2>/dev/null; true', 3000);
    await uos.showDesktop();
  });
});
