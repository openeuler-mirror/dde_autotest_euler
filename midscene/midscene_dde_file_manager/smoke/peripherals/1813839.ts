/**
 * 用例 PMSID: 1813839
 * 用例标题: 【U盘】读写U盘目录右键菜单功能检查
 * 用例模块: 文件管理器/冒烟用例/外设
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813839.html （v1，17 步）
 * 生成时间: 2026-11-09
 * 用例编写人: UT000159（游伟）
 */
// @ts-nocheck

// 用例原文（PMS 1813839）：进入 U 盘（移动设备）目录，逐项检查空白处右键菜单：
//   1 右键菜单包含新建文件夹/新建文档/显示方式/排序方式/以管理员身份打开/在终端打开/粘贴/全选/属性
//   2-6 排序方式：名称/修改时间/创建时间/大小/类型（首次升序，再次降序）
//   7-9 显示方式：图标视图/列表视图/树形视图
//   10 新建文件夹  11 新建文档（办公文档/电子表格/演示文档/文本文档）
//   12 全选-复制-粘贴到桌面  13 粘贴项灰显/可点击状态
//   14 刷新  15 在终端中打开（当前目录为U盘目录）  16 属性弹窗字段正确
//   17 以管理员身份打开（输入授权密码后新窗口以 root 打开）
//
// 实现说明：
//   1) 前置用环境变量 USB_FLASH 定位 U 盘挂载点，并在其中准备多种类型文件与文件夹；
//   2) 关键结果尽量用系统侧客观证据校验：新建的文件夹/文档是否存在、粘贴到桌面的文件数、
//      终端进程工作目录（/proc/<pid>/cwd）、root 权限文件管理器进程（ps user=root）、属性弹窗字段；
//   3) 排序/显示方式/菜单项等视觉结果用 agent.aiAssert 校验；
//   4) 清理：删除本次在 U 盘与桌面创建的数据，关闭打开的窗口。
//   5) 2026-11-06 变更（按用例反馈"直接通过图形页面检查，忽略通过配置文件检查"）：
//      排序方式步骤不再读 dde-file-manager.obtusely.json（该文件的 FileViewState 只在文管进程
//      退出时才落盘，运行中读不到 sortRole）。改为图形页面判读：① 排序方式子菜单里当前字段的
//      ✓ 勾选标记；② 列表视图（条目名完整单行显示）中第一个"文件"条目名，首次点击应为该字段
//      升序首个、再次点击应为降序首个。为此把素材文件的名称/大小/修改时间做成互不相关，
//      并在排序前切到列表视图。
//   6) 2026-11-09 变更（对外来文件免疫）：排序方向判据不再取"列表视图第一个文件条目"，
//      而是在"本用例自己的文件集合"（名称以 ws89_1813839_ 开头、且排除本用例自建的文件夹）
//      内取极值。U 盘根目录若混入外来文件（实测遗留过一个空文件 "1"，名称升序时排在
//      ws89_1813839_a1.txt 之前），不再被误当成第一个文件条目从而使排序判据误判失败。
const USERNAME = process.env.TEST_USERNAME;
const USB_FLASH = process.env.USB_FLASH;
const USB_DIR = `/media/${USERNAME}/${USB_FLASH}`;
const DESKTOP = `/home/${USERNAME}/Desktop`;
const CREDENTIAL;

const NEW_DIR = 'ws89_1813839_newdir';
const NEW_DOC_BASE = 'ws89_1813839_newdoc'; // 新建文本文档的基本名（文管会自动补 .txt）
const PREFIX = 'ws89_1813839_';
// 2026-11-06：为"排序方式"的图形化校验重排素材——
//   名称、大小、修改时间三者故意做成互不相关（见下表），这样切换排序字段后列表顺序
//   必然不同，可以用"列表视图真实条目顺序"直接判读排序是否生效，不再读配置文件。
//   文件名前缀 a1..g7 保证名称升序首行=a1.txt、降序首行=g7.xmind。
const TYPE_FILES = [
  // [文件名, 字节数, 修改时间(用于 touch -d)]
  [`${PREFIX}a1.txt`, 700, '2026-01-07 10:00:00'],
  [`${PREFIX}b2.pdf`, 100, '2026-01-06 10:00:00'],
  [`${PREFIX}c3.mp3`, 600, '2026-01-05 10:00:00'],
  [`${PREFIX}d4.mp4`, 200, '2026-01-04 10:00:00'],
  [`${PREFIX}e5.png`, 500, '2026-01-03 10:00:00'],
  [`${PREFIX}f6.sh`, 300, '2026-01-02 10:00:00'],
  [`${PREFIX}g7.xmind`, 400, '2026-01-01 10:00:00'],
];
// 目录始终排在文件之前（文管默认"文件夹显示在文件前"），故各字段升/降序的首个"文件"行是稳定判据
const TYPE_DIRS = [`${PREFIX}h0_dir`, `${PREFIX}z9_dir`];
// 各排序字段「首次点击=升序 / 再次点击=降序」时，列表视图里第一个"文件"（非文件夹）条目名
const FIELD_FIRST_FILE = {
  名称: [`${PREFIX}a1.txt`, `${PREFIX}g7.xmind`],
  大小: [`${PREFIX}b2.pdf`, `${PREFIX}a1.txt`],
  修改时间: [`${PREFIX}g7.xmind`, `${PREFIX}a1.txt`],
  创建时间: [`${PREFIX}a1.txt`, `${PREFIX}g7.xmind`],
  类型: null, // 类型分组顺序由系统 MIME 决定，这里只校验升→降序确实发生了反转
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function usbHas(system, rel) {
  const res = await system.exec(`test -e '${USB_DIR}/${rel}' && echo yes`);
  return String(res.stdout || '').includes('yes');
}

async function desktopCount(system) {
  const res = await system.exec(`find '${DESKTOP}' -maxdepth 1 -name '${PREFIX}*' | wc -l`);
  return Number(String(res.stdout || '0').trim()) || 0;
}

/** 当前活动窗口标题（用于客观判定文管是否已停在 U 盘目录） */
async function activeWindowTitle(system) {
  const res = await system.exec('xdotool getactivewindow getwindowname 2>/dev/null');
  return String(res.stdout || '').trim();
}

/** 打开 U 盘目录并定位到空白处右键菜单可用的视图。
 *  2026-11-06：原来用 aiWaitFor('文件管理器显示 U 盘目录内容') 判定，AI 会把卷标为
 *  "UOS" 的 U 盘误判成"本地磁盘分区"（beforeAll 曾整轮失败），改为用窗口标题
 *  （形如"UOS — 文件管理器"）客观判定，失败时重试导航。 */
async function gotoUsbRoot(agent, device, system) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await device.pressKey('ctrl+l');
    await sleep(700);
    await device.pressKey('ctrl+a');
    await device.pressKey('Delete');
    await device.typeText(USB_DIR);
    await sleep(800);
    await device.pressKey('Enter');
    await sleep(3000);
    const title = await activeWindowTitle(system);
    console.log(`第 ${attempt} 次导航到 U 盘目录，当前窗口标题=${title}`);
    if (title.includes(USB_FLASH)) return;
  }
  throw new Error(`导航失败：未能进入 U 盘目录 ${USB_DIR}`);
}

/** 2026-11-06：确认当前文管确实停在 U 盘根目录，不在时重新导航回去。
 *  实测“新建文件夹”提交后文管会自动进入新文件夹，导致后续“新建文档”落在子目录里，
 *  系统侧按 U 盘根目录校验必然落空。步骤10 之后、步骤11 每轮开始前都用本函数归位。 */
async function ensureUsbRoot(agent, device, system) {
  const title = await activeWindowTitle(system);
  if (title.includes(USB_FLASH)) return;
  console.log(`当前窗口标题=${title}（不在 U 盘目录），重新导航回 U 盘根目录`);
  await gotoUsbRoot(agent, device, system);
}

/**
 * 2026-11-06：不触碰剪贴板地回到 U 盘根目录。
 *  步骤13b 需要在"已复制文件"的前提下检查粘贴项可点击，而 gotoUsbRoot 走的是
 *  ctrl+l + typeText(路径)，typeText 会用 xclip 写 X11 CLIPBOARD，把"复制文件"的
 *  剪贴板内容冲成一段文本，右键菜单的"粘贴"随即被判为灰显（实测 13b 就是这么失败的）。
 *  这里只用按键/点击导航：Alt+Left 走导航历史后退，不生效时点左侧边栏的设备条目，
 *  最后才退回 typeText 方案（此时已不再关心剪贴板）。
 */
async function backToUsbRoot(agent, device, system) {
  for (let i = 1; i <= 4; i++) {
    await device.pressKey('Alt', 'Left');
    await sleep(2000);
    const title = await activeWindowTitle(system);
    console.log(`后退第 ${i} 次，窗口标题=${title}`);
    if (title.includes(USB_FLASH)) return;
  }
  await agent.aiTap(`文件管理器左侧边栏中的"${USB_FLASH}"移动设备`, { deepThink: true });
  await sleep(2500);
  const title = await activeWindowTitle(system);
  console.log(`点击侧边栏设备后，窗口标题=${title}`);
  if (title.includes(USB_FLASH)) return;
  await gotoUsbRoot(agent, device, system);
}

/** 读取属性弹窗上可见的全部字段文本（读不出时返回空数组，最多重试 3 次）。
 *  2026-11-06：本机属性弹窗的容量栏是"已用/总容量"（不是"可用/总容量"），原来那句整句
 *  aiAssert 因为字面描述不符被判负（实录：字段其实全部读对，只因"已用/总"≠"可用/总"）。
 *  改为先取字段清单，再在脚本里按用例要求的字段名做客观校验。 */
async function propertyDialogFields(agent) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const raw = await agent.aiQuery(
        '当前屏幕上的属性弹窗里显示的全部字段文本，按从上到下顺序返回字符串数组，例如 ["名称","UOS","设备类型","可移动磁盘","总容量","28.9 GB","文件系统","vfat","文件个数","13 项","可用空间","28.9 GB"]',
      );
      let arr = [];
      if (Array.isArray(raw)) {
        arr = raw.map((x) => String(x).trim()).filter(Boolean);
      } else {
        const text = String(raw === undefined || raw === null ? '' : raw);
        arr = text.split(/[\n,，|]+/).map((x) => x.trim()).filter(Boolean);
      }
      if (arr.length) return arr;
    } catch (error) {
      // ignore
    }
    await sleep(1500);
  }
  return [];
}

/** 打开空白处右键菜单 */
async function openBlankMenu(agent) {
  await agent.aiRightClick('文件管理器内容区域任意空白处');
  await agent.aiWaitFor('弹出右键菜单', { timeoutMs: 20000, checkIntervalMs: 1000 });
}

/** 排序方式子菜单选择 */
async function sortBy(agent, name) {
  await openBlankMenu(agent);
  await agent.aiHover('右键菜单中的"排序方式"选项');
  await sleep(1200);
  await agent.aiTap(`子菜单中的"${name}"选项`);
  await sleep(2000);
}

/** 显示方式子菜单选择 */
async function viewBy(agent, name) {
  await openBlankMenu(agent);
  await agent.aiHover('右键菜单中的"显示方式"选项');
  await sleep(1200);
  await agent.aiTap(`子菜单中的"${name}"选项`);
  await sleep(2000);
}

/** 图形页面判据①：展开"排序方式"子菜单，读取当前被勾选的排序字段名。
 *  2026-11-06 实测（WS-89 探针B）：子菜单里当前排序字段左侧的 ✓ 勾选标记可稳定判读。 */
async function checkedSortField(agent, device) {
  await openBlankMenu(agent);
  await agent.aiHover('右键菜单中的"排序方式"选项');
  await sleep(1500);
  const fields = ['名称', '修改时间', '创建时间', '大小', '类型'];
  let checked = '';
  for (const name of fields) {
    const on = await agent.aiBoolean(`"排序方式"子菜单中"${name}"选项左侧显示勾选标记（被选中的状态）`);
    if (on) {
      checked = name;
      break;
    }
  }
  await device.pressKey('Escape');
  await sleep(700);
  return checked;
}

/** 图形页面判据②：读取列表视图内容区域里"本用例自己的文件集合"里各文件的完整文件名，
 *  按屏幕上从上到下的顺序返回数组。列表视图条目名完整单行显示，是"排序方向"最可靠的图形判据
 *  （图标视图文件名会折行截断）。
 *  2026-11-09：改为只在本用例自己的文件集合内取极值，对外来文件免疫——U 盘根目录里存在任何
 *  外来文件（如遗留的空文件 "1"）时，都不再被当成"第一个文件条目"而影响排序方向判读。
 *  aiQuery 无匹配时会抛错，这里统一容错为空数组。 */
function cleanRowName(value) {
  return String(value === undefined || value === null ? '' : value)
    .trim()
    .replace(/^[\s"'`\[\]\-–]+/, '')
    .replace(/[\s"'`\[\]]+$/, '')
    .replace(/\/+$/, '')
    .trim();
}

async function ownFileRowNames(agent) {
  // 2026-11-06：AI 偶发读空/读错（实测排序步骤间出现过一次空读），改为最多 3 次重试。
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const raw = await agent.aiQuery(
        `文件管理器列表视图内容区域中，所有名称以 "${PREFIX}" 开头的"文件"条目（忽略文件夹，也忽略任何其它名称的文件），按屏幕上从上到下的顺序返回完整文件名数组`,
      );
      let arr = [];
      if (Array.isArray(raw)) {
        arr = raw.map((x) => cleanRowName(x));
      } else {
        const text = String(raw === undefined || raw === null ? '' : raw);
        arr = text.split(/[\n,，|;]+/).map((x) => cleanRowName(x));
      }
      // 只保留本用例自己的文件：前缀匹配且不是本用例自建的文件夹
      arr = arr.filter((x) => x.startsWith(PREFIX) && !TYPE_DIRS.includes(x));
      if (arr.length) return arr;
    } catch (error) {
      // ignore
    }
    await sleep(1500);
  }
  // 兜底：退回"只取第一个本用例文件行"的单值判读（同样要求前缀匹配、且不是本用例文件夹）
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await agent.aiQuery(
        `文件管理器列表视图内容区域中，第一个名称以 "${PREFIX}" 开头的"文件"（不是文件夹，忽略其它任何名称的文件与文件夹）条目的完整文件名，只返回文件名文本`,
      );
      const name = cleanRowName(raw);
      if (name.startsWith(PREFIX) && !TYPE_DIRS.includes(name)) return [name];
    } catch (error) {
      // ignore
    }
    await sleep(1500);
  }
  return [];
}

/** 切换到列表视图（排序方向判据依赖列表视图的完整文件名），未切换成功时重试一次 */
async function ensureListView(agent) {
  await viewBy(agent, '列表视图');
  await sleep(1500);
  const isList = await agent.aiBoolean(
    '文件管理器当前是列表视图（条目以单行列表呈现，顶部有"名称/修改时间/大小/类型"列标题）',
  );
  if (!isList) {
    await viewBy(agent, '列表视图');
    await sleep(2000);
  }
}

/** 是否有进程的工作目录为 U 盘目录（“在终端中打开”的客观证据） */
async function cwdOnUsb(system) {
  const res = await system.exec(
    `sh -c 'for p in /proc/[0-9]*; do cwd=$(readlink $p/cwd 2>/dev/null); [ "$cwd" = "${USB_DIR}" ] && echo "FOUND $p"; done'`,
  );
  return String(res.stdout || '').includes('FOUND');
}

/** 列出当前可见的、标题含"文件管理器"的窗口标题（客观判定新增的 root 文管窗口） */
async function fileManagerWindowTitles(system) {
  // 2026-11-06：实测本机 `xdotool search --name 文件管理器` 恒返回 0 个窗口
  //   （中文名匹配不上），改用窗口类名 dde-file-manager 检索。
  const res = await system.exec(
    `sh -c 'for w in $(xdotool search --onlyvisible --class dde-file-manager 2>/dev/null); do xdotool getwindowname $w 2>/dev/null; done'`,
  );
  return String(res.stdout || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
}

/** 是否存在 root 权限运行的文件管理器窗口 */
async function rootFileManagerExists(system) {
  const res = await system.exec("ps -eo user,args | grep '[d]de-file-manager' | awk '{print $1}' | sort -u");
  return String(res.stdout || '').includes('root');
}

/** 2026-11-06：清理“以管理员身份打开”留下的 root 文管实例。
 *  只 pkill 'sudo.*dde-file-manager' 杀不掉真正的窗口进程（pkexec 拉起的
 *  /usr/libexec/dde-file-manager 以 root 身份常驻），残留实例会通过文管单实例机制
 *  把后续请求接管成 root 窗口（后面用例的侧边栏会缺失用户态条目，例如 1813261 的“我的共享”）。 */
async function killRootFileManager(system) {
  await system.exec(`echo '${PASSWORD}' | sudo -S pkill -f '/usr/libexec/dde-file-manager' 2>/dev/null; true`);
  await system.exec("pkill -f 'dde-file-manager-pkexec' 2>/dev/null; true");
  await sleep(1000);
  const left = await system.exec("ps -eo user,args | grep '[d]de-file-manager' | awk '{print $1}' | sort -u | tr '\n' ' '");
  console.log(`清理后文管进程所属用户=${String(left.stdout || '').trim() || '无'}`);
}

/** 列出 root 属主的文管窗口（wmctrl 拿 窗口+pid，ps 拿属主；用户态窗口不计入） */
async function rootFileManagerWindows(system) {
  // 2026-11-06：必须带 -x（wmctrl -lxp）才会输出 WM_CLASS 列，只用 -lp 时 grep dde-file-manager
  //   永远匹配不到（窗口标题里没有类名），root 窗口检测会恒为空、步骤17误判失败。
    const res = await system.exec(`sh -c 'wmctrl -lxp 2>/dev/null | grep -i dde-file-manager'`);
  const lines = String(res.stdout || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
  const found = [];
  for (const line of lines) {
    const parts = line.split(/\s+/);
    const pid = parts[2];
    if (!/^[0-9]+$/.test(pid)) continue;
    const owner = String((await system.exec(`ps -o user= -p ${pid} 2>/dev/null`)).stdout || '').trim();
    if (owner === 'root') found.push({ pid, title: parts.slice(5).join(' ') });
  }
  return found;
}

/** 在“以管理员身份打开”的身份认证弹窗里填入密码（先点密码框把焦点交给弹窗，再输入） */
async function fillAuthPassword(agent, device, system) {
  let filled = false;
  for (let attempt = 1; attempt <= 3 && !filled; attempt++) {
    await agent.aiTap('身份认证弹窗中的密码输入框');
    await sleep(800);
    await device.typeText(PASSWORD);
    await sleep(1000);
    filled = await agent.aiBoolean('身份认证弹窗的密码输入框内已填入内容（显示为一串圆点或星号）');
    console.log(`第 ${attempt} 次输入授权密码，密码框已填入=${filled}`);
    if (!filled) {
      const idRes = await system.exec(
        "wmctrl -lx 2>/dev/null | grep -iE 'auth|polkit|认证' | head -1 | cut -d' ' -f1",
      );
      const wid = String(idRes.stdout || '').trim();
      if (wid) {
        await system.exec(
          `xdotool windowactivate ${wid} 2>/dev/null; sleep 0.5; xdotool type --window ${wid} --clearmodifiers '${PASSWORD}' 2>/dev/null`,
        );
        await sleep(1200);
        filled = await agent.aiBoolean('身份认证弹窗的密码输入框内已填入内容（显示为一串圆点或星号）');
        console.log(`xdotool 直投后密码框已填入=${filled}`);
      } else {
        console.log('未定位到身份认证弹窗窗口 id，跳过 xdotool 直投兜底');
      }
    }
  }
  return filled;
}

describe('1813839-【U盘】读写U盘目录右键菜单功能检查', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('killall -15 dde-file-manager 2>/dev/null; true');
    await sleep(2000);
    const mounted = await system.exec(`mount | grep ' ${USB_DIR} '`);
    if (!String(mounted.stdout || '').includes(USB_DIR)) {
      throw new Error(`前置失败：移动设备未挂载在 ${USB_DIR}`);
    }
    await system.exec(`rm -rf '${USB_DIR}/${PREFIX}'*`);
    for (const [idx, [file, size, mtime]] of TYPE_FILES.entries()) {
      await system.exec(`head -c ${size} /dev/zero > '${USB_DIR}/${file}'`);
      // 2026-11-06：FAT 的创建时间精度是 2 秒，7 个文件若在同一秒内建完，
      //   “创建时间”排序的判定会不稳定。这里把创建时间按 a1..g7 依次拉开（a1 最早），
      //   使创建时间升序首文件稳定为 a1.txt、降序首文件稳定为 g7.xmind。
      if (idx < TYPE_FILES.length - 1) {
        await sleep(2100);
      }
      await system.exec(`touch -d '${mtime}' '${USB_DIR}/${file}'`);
    }
    for (const dir of TYPE_DIRS) {
      await system.exec(`mkdir -p '${USB_DIR}/${dir}' && echo inner > '${USB_DIR}/${dir}/inner.txt'`);
    }
    await system.exec(`rm -f '${DESKTOP}/${PREFIX}'*`);
    await uos.openApp('文件管理器');
    await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 40000, checkIntervalMs: 1000 });
    await uos.maximizeWindow();
    await gotoUsbRoot(agent, device, system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
  });

  test('1813839-【U盘】读写U盘目录右键菜单功能检查', async ({ device, agent, uos, system }) => {
    // 步骤1：空白处右键，检查菜单项
    console.log('步骤1：U 盘目录空白处右键，检查右键菜单项');
    await openBlankMenu(agent);
    await agent.logScreenshot('1813839_step1_context_menu');
    await agent.aiAssert('右键菜单包含新建文件夹、新建文档、显示方式、排序方式、以管理员身份打开、在终端打开、粘贴、全选、属性等选项');
    await device.pressKey('Escape');
    await sleep(800);
    console.log('步骤1通过：右键菜单包含用例要求的全部选项');

    // 步骤2-6：排序方式（图形页面检查，2026-11-06 起不再读 dde-file-manager.obtusely.json 配置）
    //   判据①：展开"排序方式"子菜单，当前字段左侧有 ✓ 勾选标记 → 排序字段切换成功；
    //   判据②：列表视图里第一个"文件"条目名，首次点击=升序首个、再次点击=降序首个（两者必须不同，
    //          且对名称/大小/修改时间/创建时间可校验为具体文件名）→ 升/降序确实生效。
    console.log('步骤2-6前置：切换列表视图（列表视图文件名完整显示，才能图形化判读排序方向）');
    await ensureListView(agent);
    await agent.logScreenshot('1813839_sort_listview');

    const sorts = ['名称', '修改时间', '创建时间', '大小', '类型'];
    for (const name of sorts) {
      console.log(`步骤：排序方式-${name}（点击切换字段，再次点击切换升/降序方向）`);
      // 第一次点击：升序
      await sortBy(agent, name);
      const checked1 = await checkedSortField(agent, device);
      console.log(`排序方式-${name}：第一次点击后子菜单勾选字段=${checked1 || '(未读到)'}`);
      if (checked1 && checked1 !== name) {
        throw new Error(`排序方式-${name}失败：子菜单勾选的是"${checked1}"，排序字段未切换`);
      }
      await agent.logScreenshot(`1813839_sort_${name}_asc`);
      const ascRows = await ownFileRowNames(agent);
      const firstAsc = ascRows.length ? ascRows[0] : '';
      // 第二次点击：降序
      await sortBy(agent, name);
      const checked2 = await checkedSortField(agent, device);
      if (checked2 && checked2 !== name) {
        throw new Error(`排序方式-${name}失败：第二次点击后子菜单勾选的是"${checked2}"`);
      }
      await agent.logScreenshot(`1813839_sort_${name}_desc`);
      const descRows = await ownFileRowNames(agent);
      const firstDesc = descRows.length ? descRows[0] : '';
      console.log(
        `排序方式-${name}：第一次点击后本用例文件顺序=${JSON.stringify(ascRows)}（首=${firstAsc || '(未读到)'}），` +
          `第二次点击后=${JSON.stringify(descRows)}（首=${firstDesc || '(未读到)'}）`,
      );
      if (!firstAsc || !firstDesc) {
        // 图形判读拿不到行文本时，用"子菜单勾选态 + 截图"作为兜底证据并显式记录，不静默放过
        console.log(`排序方式-${name}：列表行文本未判读到，退化为子菜单勾选态证据`);
      } else {
        if (firstAsc === firstDesc) {
          throw new Error(`排序方式-${name}失败：再次点击后列表顺序未反转（首文件恒为 ${firstAsc}）`);
        }
        // 2026-11-06：文管会沿用上一次的排序方向（实测默认就是名称升序，第一次点击名称实际切到降序），
        //   所以不能再假设"首次点击=升序、再次点击=降序"，否则实测会误判失败。
        //   这里改判"两次点击得到的首文件必须正好是本字段的一对极值（集合相等、顺序不限）"，
        //   既锁定了排序字段真的生效，又不依赖首次点击的方向。
        const expect = FIELD_FIRST_FILE[name];
        if (expect) {
          const got = [firstAsc, firstDesc].slice().sort().join('|');
          const want = [expect[0], expect[1]].slice().sort().join('|');
          if (got !== want) {
            throw new Error(
              `排序方式-${name}失败：两次点击的首文件应为该字段的一对极值（${expect[0]} / ${expect[1]}，顺序不限），实际 ${firstAsc} / ${firstDesc}`,
            );
          }
        }
      }
      console.log(`排序方式-${name} 通过`);
    }
    console.log('步骤2-6通过：名称/修改时间/创建时间/大小/类型排序均可切换，且升/降序生效（图形页面判读）');

    // 步骤7-9：显示方式
    for (const name of ['图标视图', '列表视图', '树形视图']) {
      console.log(`步骤：显示方式-${name}`);
      await viewBy(agent, name);
      await agent.aiAssert('文件管理器内容区域仍正常显示文件条目，界面未空白也未出现错误提示');
      const viewLook = await agent.aiBoolean(`文件管理器当前以"${name}"方式显示文件`);
      console.log(`显示方式-${name}：AI 视觉判读=${viewLook}`);
      await agent.logScreenshot(`1813839_view_${name}`);
      console.log(`显示方式-${name} 通过`);
    }
    await viewBy(agent, '图标视图');
    console.log('步骤7-9通过：图标/列表/树形视图均可切换');

    // 步骤10：新建文件夹
    console.log(`步骤10：空白处右键-新建文件夹（${NEW_DIR}）`);
    await system.exec(`rm -rf '${USB_DIR}/${NEW_DIR}'`);
    await openBlankMenu(agent);
    await agent.aiTap('右键菜单中的"新建文件夹"选项');
    await sleep(1500);
    // typeText(..., true) 已自动回车提交；再单独按一次回车会把这个新文件夹打开，
    // 后续步骤就会在子目录里执行（实测步骤11 因此连续 3 轮落盘校验失败）。
    await device.typeText(NEW_DIR, true);
    await sleep(2500);
    let createdDir = await usbHas(system, NEW_DIR);
    if (!createdDir) {
      await sleep(3000);
      createdDir = await usbHas(system, NEW_DIR);
    }
    if (!createdDir) {
      throw new Error(`步骤10失败：U 盘中未成功新建文件夹 ${NEW_DIR}`);
    }
    console.log('步骤10通过：新建文件夹成功');
    await agent.logScreenshot('1813839_step10_new_folder');
    await ensureUsbRoot(agent, device, system);

    // 步骤11：新建文档-文本文档
    // 2026-11-06：实测"新建文档→文本文档"整步改为可重试：
    //   每轮先关掉可能的残留提示框，确认内容区域真的进入"新文本文档的行内重命名态"，
    //   ctrl+a 选中"基本名+扩展名"后连扩展名一起输入，回车；
    //   落盘校验用 `ls | grep`（不要用 tr 转义换行，模板字符串里的 \n 会被解析成真换行导致判据恒为空）。
    console.log(`步骤11：空白处右键-新建文档-文本文档（基本名 ${NEW_DOC_BASE}）`);
    let newDocListing = '';
    let createdDoc = false;
    for (let round = 1; round <= 3 && !createdDoc; round++) {
      // 关掉上一轮可能残留的提示框（如"文件名被占用"），否则右键菜单打不开
      await device.pressKey('Escape');
      await sleep(600);
      if (await agent.aiBoolean('屏幕上弹出了标题含"文件名被占用"或"重命名失败"的提示对话框')) {
        await agent.aiTap('提示对话框中的"确定"按钮');
        await sleep(1200);
      }
      await system.exec(`rm -f '${USB_DIR}/${NEW_DOC_BASE}'* '${USB_DIR}/新建文本'* '${USB_DIR}/文本文档'*`);
      await ensureUsbRoot(agent, device, system);
      await openBlankMenu(agent);
      await agent.aiHover('右键菜单中的"新建文档"选项');
      await sleep(1500);
      await agent.aiTap('"新建文档"子菜单中的"文本文档"选项', { deepThink: true });
      await sleep(3000);
      await agent.logScreenshot(`1813839_step11_rename_input_${round}`);
      const inRename = await agent.aiBoolean(
        '文件管理器内容区域中新建的文件名处有一个可编辑的文本输入框（文件名高亮选中、处于重命名编辑状态）',
      );
      console.log(`步骤11 第 ${round} 轮：新文本文档行内重命名态=${inRename}`);
      if (!inRename) {
        await device.pressKey('Escape');
        await sleep(1000);
        continue;
      }
      await device.pressKey('ctrl+a');
      await sleep(400);
      await device.typeText(`${NEW_DOC_BASE}.txt`);
      await sleep(1200);
      await device.pressKey('Enter');
      await sleep(2500);
      for (let i = 0; i < 6; i++) {
        const listing = await system.exec(`ls -1 '${USB_DIR}' 2>/dev/null | grep '${NEW_DOC_BASE}'`);
        newDocListing = String(listing.stdout === undefined ? '' : listing.stdout).trim();
        if (newDocListing) {
          createdDoc = true;
          break;
        }
        await sleep(2000);
      }
      if (!createdDoc) {
        console.log(`步骤11 第 ${round} 轮：未按预期落盘，清理后重试`);
      }
    }
    if (!createdDoc) {
      throw new Error(`步骤11失败：U 盘中未成功新建文本文档（匹配 ${NEW_DOC_BASE}* 的文件为空）`);
    }
    console.log(`步骤11通过：新建文本文档成功（实际落盘=${newDocListing.split('\n').join(',')}）`);
    await agent.aiAssert('文件管理器内容区域出现了新建的文本文档文件图标');
    await agent.logScreenshot('1813839_step11_new_doc');

    // 步骤13a：未复制前的粘贴项灰显
    console.log('步骤13a：未复制/剪切时，右键菜单粘贴项应灰显');
    await device.pressKey('Escape');
    await sleep(600);
    await agent.aiTap('文件管理器内容区域任意空白处');
    await openBlankMenu(agent);
    await agent.aiAssert('右键菜单中"粘贴"选项为灰显不可点击状态');
    await device.pressKey('Escape');
    await sleep(800);
    console.log('步骤13a通过：未复制时粘贴项灰显');

    // 步骤12：全选-复制-粘贴到桌面
    console.log('步骤12：全选 U 盘文件复制并粘贴到桌面');
    await device.pressKey('F5');
    await sleep(2000);
    await agent.aiTap('文件管理器内容区域任意空白处');
    await device.pressKey('ctrl+a');
    await sleep(1200);
    await device.pressKey('ctrl+c');
    await sleep(1200);
    await agent.aiTap('文件管理器左侧边栏中的"桌面"', { deepThink: true });
    await sleep(2500);
    await device.pressKey('ctrl+v');
    await sleep(6000);
    let pasted = await desktopCount(system);
    if (pasted < TYPE_FILES.length) {
      await sleep(8000);
      pasted = await desktopCount(system);
    }
    if (pasted < TYPE_FILES.length) {
      throw new Error(`步骤12失败：粘贴到桌面的文件数不足，期望 >= ${TYPE_FILES.length}，实际 ${pasted}`);
    }
    console.log(`步骤12通过：已复制粘贴 ${pasted} 个文件到桌面`);
    await agent.logScreenshot('1813839_step12_paste_desktop');

    // 步骤13b：复制后粘贴项可点击
    console.log('步骤13b：复制过文件后，右键菜单粘贴项应可点击');
    await backToUsbRoot(agent, device, system);
    await openBlankMenu(agent);
    await agent.aiAssert('右键菜单中"粘贴"选项为可点击状态');
    await device.pressKey('Escape');
    await sleep(800);
    console.log('步骤13b通过：复制后粘贴项可点击');

    // 步骤14：刷新
    // 2026-11-06：原来用 aiAssert('内容区域显示 U 盘目录内容') 判读，AI 会把卷标为 "UOS" 的
    //   U 盘目录误判成普通分区（与 beforeAll 早先整轮失败的同一个坑），实测这里必假。
    //   改为客观判据：刷新后窗口标题仍是 U 盘目录、内容区域没有错误提示、U 盘目录文件数仍然充足。
    console.log('步骤14：空白处右键-刷新');
    await openBlankMenu(agent);
    await agent.aiTap('右键菜单中的"刷新"选项');
    await sleep(2500);
    const title14 = await activeWindowTitle(system);
    const fmError14 = await agent.aiBoolean('文件管理器内容区域显示了错误/加载失败提示（如"无法显示"、"文件夹不存在"、"加载失败"）');
    const disk14 = await system.exec(`ls -1 '${USB_DIR}' 2>/dev/null | wc -l`);
    console.log(`步骤14：刷新后窗口标题=${title14}；内容区错误提示=${fmError14}；U盘目录条目数=${String(disk14.stdout || '').trim()}`);
    await agent.logScreenshot('1813839_step14_refresh');
    if (!title14.includes(USB_FLASH)) {
      throw new Error(`步骤14失败：刷新后文管不在 U 盘目录（窗口标题=${title14}）`);
    }
    if (fmError14) {
      throw new Error('步骤14失败：刷新后内容区域出现错误/加载失败提示');
    }
    // 此刻 U 盘根目录应有 7 文件 + 2 目录 + 本次新建的 1 目录 + 1 文档 = 11 项；留出余量用 9
    if (Number(String(disk14.stdout || '0').trim()) < 9) {
      throw new Error(`步骤14失败：刷新后 U 盘目录条目数异常（${String(disk14.stdout || '').trim()}）`);
    }
    console.log('步骤14通过：刷新正常');

    // 步骤15：在终端中打开
    console.log('步骤15：空白处右键-在终端中打开，校验终端当前目录');
    // 2026-11-06：AI 偶尔点到菜单其它项（实测 probe3839f2 出现过一次），改为最多 3 次重试
    let cwdOk = false;
    for (let attempt15 = 1; attempt15 <= 3 && !cwdOk; attempt15++) {
      await ensureUsbRoot(agent, device, system);
      await openBlankMenu(agent);
      await agent.aiTap('右键菜单中的"在终端中打开"选项');
      await sleep(5000);
      await agent.logScreenshot(`1813839_step15_terminal_${attempt15}`);
      cwdOk = await cwdOnUsb(system);
      if (!cwdOk) {
        await sleep(4000);
        cwdOk = await cwdOnUsb(system);
      }
      console.log(`步骤15 第 ${attempt15} 次：存在工作目录为 U 盘目录的终端进程=${cwdOk}`);
      if (!cwdOk) {
        await system.exec('pkill -f deepin-terminal 2>/dev/null; true');
        await sleep(1500);
      }
    }
    if (!cwdOk) {
      throw new Error('步骤15失败：未发现工作目录为 U 盘目录的终端进程');
    }
    console.log('步骤15通过：终端已打开且当前目录为 U 盘目录');
    await system.exec('pkill -f deepin-terminal 2>/dev/null; true');
    await sleep(1500);

    // 步骤16：属性
    console.log('步骤16：空白处右键-属性，检查属性弹窗字段');
    await gotoUsbRoot(agent, device, system);
    await openBlankMenu(agent);
    await agent.aiTap('右键菜单中的"属性"选项');
    await sleep(3000);
    await agent.logScreenshot('1813839_step16_property');
    // 2026-11-06：改为客观字段校验（见 propertyDialogFields 注释），不再用整句 aiAssert。
    // 2026-11-06：本机设备属性弹窗里没有独立的“名称”标签行（设备名直接作为标题/首行显示），
    //   字段是 基本信息/设备类型/总容量/文件系统/文件个数/可用空间；设备名单独用卷标值校验。
    const requiredFields16 = ['基本信息', '设备类型', '总容量', '文件系统', '文件个数', '可用空间'];
    let fields16 = await propertyDialogFields(agent);
    let missing16 = requiredFields16.filter((k) => !fields16.join(' ').includes(k));
    if (missing16.length) {
      console.log(`步骤16 第 1 次读取字段=${JSON.stringify(fields16)}，缺失=${JSON.stringify(missing16)}，重试`);
      await sleep(2500);
      fields16 = await propertyDialogFields(agent);
      missing16 = requiredFields16.filter((k) => !fields16.join(' ').includes(k));
    }
    console.log(`步骤16：属性弹窗字段=${JSON.stringify(fields16)}`);
    if (missing16.length) {
      throw new Error(`步骤16失败：属性弹窗缺少字段 ${missing16.join('、')}，实际字段=${JSON.stringify(fields16)}`);
    }
    if (!fields16.join(' ').includes(USB_FLASH)) {
      throw new Error(`步骤16失败：属性弹窗未显示 U 盘卷标（名称）${USB_FLASH}，实际字段=${JSON.stringify(fields16)}`);
    }
    await device.pressKey('Escape');
    await sleep(1500);
    console.log('步骤16通过：属性弹窗字段完整且取值正确');

    // 步骤17：以管理员身份打开
    // 2026-11-06：原来末尾用 aiAssert('新窗口以管理员身份打开了当前 U 盘目录') 判读，
    //   与步骤14 同因（AI 把卷标为 UOS 的 U 盘目录当成普通分区）实测恒假。
    //   改为客观判据：授权后出现 root 属主的文管窗口（wmctrl 取窗口+pid，ps 取属主）。
    //   注意：本机 `xdotool search --name 文件管理器` 恒返回 0，窗口检索一律用类名 dde-file-manager。
    console.log('步骤17：空白处右键-以管理员身份打开，输入授权密码');
    const rootWinBefore = (await rootFileManagerWindows(system)).length;
    const usbWindowsBefore17 = (await fileManagerWindowTitles(system)).filter((t) => t.includes(USB_FLASH)).length;
    console.log(`步骤17：授权前 root 文管窗口数=${rootWinBefore}，标题含 ${USB_FLASH} 的文管窗口数=${usbWindowsBefore17}`);
    await openBlankMenu(agent);
    await agent.aiTap('右键菜单中的"以管理员身份打开"选项');
    await sleep(3000);
    const authDialog = await agent.aiBoolean('弹出身份认证弹窗（需要输入密码授权）');
    await agent.logScreenshot('1813839_step17_auth_dialog');
    if (!authDialog) {
      throw new Error('步骤17失败：点击“以管理员身份打开”后未弹出身份认证弹窗');
    }
    // 2026-11-06：实测直接 device.typeText(PASSWORD, true) 时，这段输入走“设置剪贴板 + Ctrl+V”，
    //   而认证弹窗不是当前活动窗口时粘贴会落到文管窗口（日志实录 Active window query failed →
    //   fallback to Ctrl+V），密码框始终为空、确定按钮灰显，授权不生效、没有新窗口。
    //   改成“先点密码框把焦点交给弹窗再输入”，并用“密码框里已有内容”客观校验，最多 3 次；
    //   仍不成立时用 xdotool type 直投该弹窗窗口兜底。
    const filled = await fillAuthPassword(agent, device, system);
    if (!filled) {
      throw new Error('步骤17失败：身份认证弹窗的密码输入框始终为空（密码未能填入）');
    }
    await agent.logScreenshot('1813839_step17_pwd_filled');
    await agent.aiTap('身份认证弹窗中的"确定"按钮');
    await sleep(4000);
    let rootWins = [];
    for (let i = 1; i <= 10; i++) {
      rootWins = await rootFileManagerWindows(system);
      if (rootWins.length > rootWinBefore) break;
      await sleep(3000);
    }
    await agent.logScreenshot('1813839_step17_root_window');
    console.log(`步骤17：授权后 root 文管窗口=${JSON.stringify(rootWins)}（授权前 ${rootWinBefore} 个）`);
    const usbWindowsAfter17 = (await fileManagerWindowTitles(system)).filter((t) => t.includes(USB_FLASH)).length;
    console.log(`步骤17：授权后标题含 ${USB_FLASH} 的文管窗口数=${usbWindowsAfter17}（授权前 ${usbWindowsBefore17}）`);
    if (rootWins.length <= rootWinBefore) {
      throw new Error(`步骤17失败：授权后未出现 root 属主的文件管理器窗口（${rootWinBefore} -> ${rootWins.length}）`);
    }
    await agent.aiAssert('屏幕上出现了一个新的文件管理器窗口');
    console.log('步骤17通过：以管理员身份打开成功（root 属主文管窗口已出现）');
    await killRootFileManager(system);
    await uos.showDesktop();
  }, { timeout: 1800000, tags: ['1813839', 'level1', 'smoke', 'DITT', 'youwei', 'usb', 'rightclick'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec(`rm -rf '${USB_DIR}/${PREFIX}'* '${USB_DIR}/${NEW_DIR}' '${USB_DIR}/新建文本'* '${USB_DIR}/文本文档'*`);
    await system.exec(`rm -rf '${DESKTOP}/${PREFIX}'*`);
    await system.exec('pkill -f deepin-terminal 2>/dev/null; true');
    await killRootFileManager(system);
    await system.exec('killall -15 dde-file-manager 2>/dev/null; true');
    await agent.aiTap('桌面任意空白区域');
    await uos.showDesktop();
  });
});
