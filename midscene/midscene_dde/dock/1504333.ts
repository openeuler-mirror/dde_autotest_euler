/**
 * 用例 PMSID: 1504333
 * 用例标题: 【任务栏】【插件区域】快捷面板插件图标移入到任务栏后，切换其它帐户保持原有的插件图标展示（不影响）
 * 生成时间: 2026-11-12 10:30:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json（模块：任务栏/常显区域）
//   前置条件：存在多个已登录帐户A，B，新建帐户X
//   步骤：1. 帐户A下，从快捷面板中拖动1个或多个插件图标移入到任务栏
//         2. 直接切换到帐户B下，观察任务栏插件区域展示
//         3. 再切换到新帐户X下
//   预期：1. 任务栏插件区新展示出1个或多个对应插件图标
//         2. 帐户B的任务栏插件区图标保持不变，不受其它帐户相应操作设置的影响
//         3. 帐户X的任务栏插件区图标展示默认的插件图标，不受其它帐户相应操作设置的影响
//
// 参考脚本：1504331.ts（同一批"切换帐户互不影响"用例，已在 10.20.51.21 实测两段全部通过）。
//   帐户编排沿用它的口径：原帐户 uos = 用例里的 A；新建并先登录一次的 testA = 用例里的 B（已登录过的帐户）；
//   再新建的 testB = 用例里的 X（新帐户）。建/删帐户、切会话、读配置一律命令级，
//   只有"某个帐户的首次登录"必须走登录界面 UI。
//
// 与 1504331 的差异（用例步骤 1 由"取消勾选"换成"从快捷面板拖拽移入"，判定口径随之变化）：
//   1) 步骤 1 的动作用快捷面板磁贴拖拽落进任务栏插件区（Qt Drag.Automatic：按下 → 停 800ms → 20 段插值移动
//      → 停 600ms → 松开），逐一拖入「勿扰模式」「剪贴板」两个插件，再分别独立校验。
//   2) "新展示出插件图标"用三重确定性证据：Dock1.plugins() 里该插件 visible=true + hiddenSurfaceIds
//      已移除该 surfaceId + 插件区图标簇数量恰好 +1（像素）。
//      【注意】不要用 collapsableSurfaceIds 判驻留：它是"全部可折叠插件"的顺序表，未驻留的
//      dnd-mode / clipboard / dde-brightness / airplane-mode 等本来就在里面（实测新帐户同样如此），
//      驻留与否的唯一开关是 hiddenSurfaceIds（驻留 = 从该列表移除）。
//   3) 插件区像素范围不能写死左边界（1504331 用 x≥1580）：插件区是从右往左增长的，拖入的图标会落在
//      1531 / 1505 / 1479 这些位置，固定窗口会把它裁掉（1504091 就因此把"已驻留"误判成"没拖进来"）。
//      这里以任务栏上唯一宽度 ≥55px 的「时间」簇为锚点，按"边缘间距 ≤24px"向两侧连续扩展切出插件区。
//   4) "保持不变 / 默认展示"不用整行像素指纹（时间日期文本每分钟都在变）：
//      B 的 pinned、hiddenSurfaceIds、可见插件集合与它自己登录时的基线比对；
//      X 的这三项与"同为全新帐户的 B 的默认基线"比对；像素只比"图标簇数量"与"非时间簇坐标"。
//      collapsableSurfaceIds 只比**集合**与"已驻留部分的相对顺序"：它在两个全新帐户之间连未驻留插件的
//      先后都可能不同（实测 private-lastore / system-monitor 互换），逐项比顺序会误判。
//
// 断言口径：
//   1) 权威数据：DConfig org.deepin.dde.shell / org.deepin.ds.dock.tray 的 collapsable / pinned /
//      hiddenSurfaceIds **按 uid 隔离**（/var/lib/dde-dconfig-daemon/.config/<uid>/org.deepin.dde.shell/
//      org.deepin.ds.dock.tray.json），配合 Dock1.plugins()（第 6 个字段为可见性）判断"是否驻留在任务栏"。
//      取消/勾选走 Dock1.setItemOnDock，与控制中心-个性化-任务栏-插件区域开关同源（1504329/1504043/1504091 已实测一致）。
//   2) 视觉证据：抓任务栏插件区整行像素（暗像素阈值 170 聚类）。「时间」是唯一宽度 ≥55px 的宽簇，
//      其余插件图标簇 ≤20px；拖入的新图标插在插件区最左侧，原有图标坐标不变（实测），因此
//      "基线里每个图标仍在原坐标" + "簇数恰好 +N" 就等价于"只多了这 N 个图标、其它没动"。
//   3) AI 只做正向视觉确认（时间日期两行文本）：16px 托盘图标的形状判定会抖动，
//      历史上同一像素被同时判成"有线图标"和"扇形 WiFi"；「间距均匀 / 没有空白空位」这类细粒度
//      空间判断同样不可靠（实测 9 个 26px 等距图标被判成"间距不均匀、有空白空位"），改由
//      assertPluginSpacing 用插件区相邻图标的边缘间距（实测 6~10px，缺失一个图标会跳到 ≥26px）确定性校验。
//   4) 多帐户命令归属：框架的 system.exec 固定落在当前活动会话的帐户（正常是 uos）。查询其它帐户一律用
//      sudo -u <user> env XDG_RUNTIME_DIR=/run/user/<uid> DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/<uid>/bus；
//      抓图用 loginctl 查到的该会话 DISPLAY + 该用户 XAUTHORITY。
//   5) 收尾顺序不可颠倒：先激活并解锁 uos、再还原插件区、再 terminate 测试会话并 userdel；
//      先杀活动会话会让 seat 重置、lightdm 接管，把 uos 会话一起带走。
//
// 超时预算（timeout: 900000，不是默认的 600000）：
//   平台报告机（10.20.50.34）上每次 system.exec 除了命令本身，还要额外生成一次报告截图（实测 1.2~1.7s），
//   而本地 --remote 跑同一脚本时单次 exec 只需 178ms。2026-11-13 平台那次就是被这项开销拖到 600s 超时
//   （当时 281 次 exec，才跑到步骤 3/5）。因此这里把 exec 次数压到 174 次左右（-34%）：
//     · uid 只查一次（原来 62 次 id -u），会话三个属性合并成一条 loginctl 命令（原来每个属性一条）；
//     · 面板磁贴拖拽（按下→停 800ms→20 段插值→停→松开）用一条 xdotool 命令串完成，不再是 22 次 exec；
//       "抓图 + 像素解析"也合成一条命令（&& 串联）；
//     · 首次登录浮层、当前是否在桌面这类"验证型"判定先走命令级（wmctrl -lG / loginctl），只有真异常才用 AI。
//   实测本地 2 条子用例共 10m39s（用例 1 约 6m08s），900000 给平台截图开销和两次首次登录留足余量
//   （框架硬上限 1800000）。
//
// 运行命令（hook 已压在 30s 内，平台默认 180s 也能跑完；本用例必须用 --remote，因为它会切换/注销会话）：
//   cd midscene-uos-latest-x86_64
//   ./midscene-uos test --case apps/midscene_dde/dock_temp/1504333.ts --remote http://10.20.51.21:3333

describe('1504333-【任务栏】【插件区域】快捷面板插件图标移入到任务栏后，切换其它帐户保持原有的插件图标展示（不影响）', () => {
  const caseDir = process.env.TESTCASE_DIR;
  // 复用 common/network-common.js 的通用定位工具（aiLocate + 坐标还原 + 重试，ESM 需 await import）
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const DOCK_SVC = 'org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  // 从快捷面板拖到任务栏插件区的两个插件（避开飞行模式：它会切断网络；避开亮度：其磁贴定位不稳）
  const DRAG_CASES = [
    {
      plugin: 'dnd-mode',
      itemKey: 'dnd-mode-key',
      display: '勿扰模式',
      tilePrompt: '快捷面板里的"勿扰模式"功能图标（月亮图标）',
    },
    {
      plugin: 'clipboard',
      itemKey: 'clipboard-key',
      display: '剪贴板',
      tilePrompt: '快捷面板里的"剪贴板"功能图标',
    },
  ];
  const VOLUME_ICON_PROMPT = '任务栏托盘区域里的音量图标（喇叭形状，位于时间日期左侧）';
  const TEST_A = 'testA';  // 用例里的帐户 B（已登录过的帐户）
  const TEST_B = 'testB';  // 用例里的新帐户 X
  const TEST_PWD = 'test1234';
  const WIDE_CLUSTER = 55; // 「时间」宽簇判定阈值（实测 59~76px），其余图标簇 ≤20px
  const CAPTURE_X_MIN = 1200; // 像素采集左边界：插件区往左增长时最多到 ~1470，1200 留足余量
  const CLUSTER_TOL = 2;   // 同一图标在不同帧里的坐标抖动（实测 0）
  // hover 底色取样区（AI 定位自校验）
  const PATCH_W = 22;
  const PATCH_H = 8;
  const PATCH_DX = -11;
  const PATCH_DY = 8;
  const HOVER_DROP = 20;
  // 并发保护：同一时刻只允许一个 1504333 实例操作桌面（框架偶发重复投递同一任务）
  const LOCK_DIR = '/tmp/midscene-1504333.lock';

  // 任务栏插件区像素解析脚本（layout: 暗像素聚类，输出 "中心:宽度"；hash: 条带指纹），base64 内联避免 shell 转义
  const FP_PATH = '/tmp/midscene-1504333-fp.py';
  const FP_B64 = 'aW1wb3J0IHN5cwppbXBvcnQgaGFzaGxpYgoKCmRlZiBsb2FkKHBhdGgpOgogICAgd2l0aCBvcGVuKHBhdGgsICdyYicpIGFzIGZoOgogICAgICAgIHJldHVybiBmaC5yZWFkKCkKCgp3ID0gaW50KHN5cy5hcmd2WzNdKQpoID0gaW50KHN5cy5hcmd2WzRdKQpkYXRhID0gbG9hZChzeXMuYXJndlsyXSlbOncgKiBoICogM10KCgpkZWYgc3RyaXBfYnl0ZXMoeDEsIHgyKToKICAgIG91dCA9IGJ5dGVhcnJheSgpCiAgICBmb3IgeSBpbiByYW5nZShoKToKICAgICAgICBiYXNlID0geSAqIHcKICAgICAgICBmb3IgeCBpbiByYW5nZSh4MSwgeDIpOgogICAgICAgICAgICBpID0gKGJhc2UgKyB4KSAqIDMKICAgICAgICAgICAgb3V0ICs9IGRhdGFbaTppICsgM10KICAgIHJldHVybiBieXRlcyhvdXQpCgoKY21kID0gc3lzLmFyZ3ZbMV0KaWYgY21kID09ICdsYXlvdXQnOgogICAgbG8gPSBpbnQoc3lzLmFyZ3ZbNV0pCiAgICBoaSA9IGludChzeXMuYXJndls2XSkKICAgIGNvdmVyZWQgPSBzZXQoKQogICAgZm9yIHggaW4gcmFuZ2UobG8sIGhpKToKICAgICAgICBkYXJrID0gMAogICAgICAgIGZvciB5IGluIHJhbmdlKGgpOgogICAgICAgICAgICBpID0gKHkgKiB3ICsgeCkgKiAzCiAgICAgICAgICAgIGx1bSA9IChkYXRhW2ldICogMjk5ICsgZGF0YVtpICsgMV0gKiA1ODcgKyBkYXRhW2kgKyAyXSAqIDExNCkgLy8gMTAwMAogICAgICAgICAgICBpZiBsdW0gPCAxNzA6CiAgICAgICAgICAgICAgICBkYXJrICs9IDEKICAgICAgICBpZiBkYXJrID49IDI6CiAgICAgICAgICAgIGZvciBkIGluIHJhbmdlKDUpOgogICAgICAgICAgICAgICAgY292ZXJlZC5hZGQoeCArIGQpCiAgICBydW5zID0gW10KICAgIGN1ciA9IFtdCiAgICBwcmV2ID0gLTEwCiAgICBmb3IgeCBpbiBzb3J0ZWQoY292ZXJlZCk6CiAgICAgICAgaWYgY3VyIGFuZCB4ICE9IHByZXYgKyAxOgogICAgICAgICAgICBydW5zLmFwcGVuZChjdXIpCiAgICAgICAgICAgIGN1ciA9IFtdCiAgICAgICAgY3VyLmFwcGVuZCh4KQogICAgICAgIHByZXYgPSB4CiAgICBpZiBjdXI6CiAgICAgICAgcnVucy5hcHBlbmQoY3VyKQogICAgcHJpbnQoJyAnLmpvaW4oJyVkOiVkJyAlIChyWzBdICsgKGxlbihyKSAtIDEpIC8vIDIsIGxlbihyKSkgZm9yIHIgaW4gcnVucykpCmVsaWYgY21kID09ICdoYXNoJzoKICAgIHByaW50KGhhc2hsaWIubWQ1KHN0cmlwX2J5dGVzKGludChzeXMuYXJndls1XSksIGludChzeXMuYXJndls2XSkpKS5oZXhkaWdlc3QoKSkK';

  let net = null;
  let passWord = '';
  let aUser = 'uos';
  let initialVisibleKeys = []; // 进入用例前（未做任何改动）uos 的可见插件 surfaceId
  let originOrder = { collapsable: [], pinned: [], hidden: [] }; // 进入用例前的排序/驻留配置
  let caseVisibleKeys = [];    // 取消拖拽目标驻留之后（= 用例步骤 1 的起点）uos 的可见插件
  let baselineClusters = [];   // 用例步骤 1 起点时 uos 插件区图标簇
  let baselineLayout = '';
  let testABaseline = { keys: [], iconCenters: [], clusters: [], order: { collapsable: [], pinned: [], hidden: [] } };
  let volumePoint = null;      // 音量图标（快捷面板入口）坐标缓存
  let fatal = '';
  let lockOwned = false;

  const listEqual = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);
  const setEqual = (a, b) => listEqual(a.slice().sort(), b.slice().sort());
  const surfaceOf = (item) => `${item.name}::${item.itemKey}`;
  const surfaceIdOf = (dragCase) => `${dragCase.plugin}::${dragCase.itemKey}`;
  const keptCount = (a, b) => a.filter((center) => b.some((value) => Math.abs(value - center) <= CLUSTER_TOL)).length;
  const sameCenters = (a, b) => a.length === b.length && a.every((value, index) => Math.abs(value - b[index]) <= CLUSTER_TOL);
  const layoutOf = (clusters) => clusters.map((item) => `${item.x}:${item.w}`).join(' ');
  const wideCount = (clusters) => clusters.filter((item) => item.w >= WIDE_CLUSTER).length;
  // 「时间」宽簇的宽度随日期时间文字变化（59~76px）、中心也会跟着挪，因此"图标是否还在原位"只在
  // 非宽簇上比对
  const iconCenters = (clusters) => clusters.filter((item) => item.w < WIDE_CLUSTER).map((item) => item.x);
  // collapsableSurfaceIds 是"全部可折叠插件"的顺序表（未驻留的插件也在里面），两个全新帐户之间连顺序都
  // 可能不同（实测 private-lastore / system-monitor 会互换），因此跨帐户比对时只取其中"已驻留"那一段
  // （Dock1 判定可见）来比顺序，集合本身另外严格比。
  const visibleSubsequence = (list, plugins) => list.filter((value) => {
    const matched = plugins.filter((item) => surfaceOf(item) === value)[0];
    return Boolean(matched) && matched.visible;
  });

  // ────────────────────────── 基础工具 ──────────────────────────

  // uid 只查一次：本用例一次执行里 system.exec 有 281 次，其中 62 次是 id -u；
  // CI 机器上每次 system.exec 还带一次报告截图（实测 1.2~1.7s），少一次就省 1.5s 左右。
  const uidCache = {};
  const uidOf = async (system, user) => {
    if (uidCache[user] > 0) return uidCache[user];
    const out = await system.exec(`id -u ${user} 2>/dev/null || true`);
    const uid = parseInt(String(out.stdout || '').trim(), 10);
    if (Number.isNaN(uid) || uid <= 0) return 0;
    uidCache[user] = uid;
    return uid;
  };
  const forgetUid = (user) => { delete uidCache[user]; };

  // 以目标帐户身份执行命令（走该用户自己的 session bus），用于 Dock1 / dde-dconfig 查询与写入
  const asUserBus = async (system, user, cmd) => {
    const uid = await uidOf(system, user);
    assertTrue(uid > 0, `读取帐户 ${user} 的 uid 失败`);
    return `echo '${passWord}' | sudo -S -u ${user} env XDG_RUNTIME_DIR=/run/user/${uid} `
      + `DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/${uid}/bus ${cmd}`;
  };

  // 以目标帐户身份在其会话显示上执行命令（抓图 / wmctrl / xdotool）
  const asSessionUser = async (system, user, display, cmd) => {
    const uid = await uidOf(system, user);
    assertTrue(uid > 0, `读取帐户 ${user} 的 uid 失败`);
    return `echo '${passWord}' | sudo -S -u ${user} env XDG_RUNTIME_DIR=/run/user/${uid} `
      + `DISPLAY=${display} XAUTHORITY=/home/${user}/.Xauthority ${cmd}`;
  };

  // busctl 输出是 a(sssssb) 的文本形式，按"字符串 / 布尔"两个 token 交替解析
  const parsePluginList = (raw) => {
    const tokens = [];
    const re = /"((?:[^"\\]|\\.)*)"|(true|false)/g;
    let matched = re.exec(raw);
    while (matched !== null) {
      tokens.push(matched[2] !== undefined ? matched[2] : matched[1]);
      matched = re.exec(raw);
    }
    const items = [];
    for (let i = 0; i + 5 < tokens.length; i += 6) {
      items.push({
        name: tokens[i],
        display: tokens[i + 1],
        itemKey: tokens[i + 2],
        settingKey: tokens[i + 3],
        visible: tokens[i + 5] === 'true',
      });
    }
    return items;
  };

  const readPlugins = async (system, user) => {
    const cmd = await asUserBus(system, user, `busctl --user --timeout=10 call ${DOCK_SVC} plugins`);
    const out = String((await system.exec(cmd)).stdout || '');
    const items = parsePluginList(out);
    assertTrue(items.length > 0, `读取帐户 ${user} 的任务栏插件列表失败：${out.trim().slice(0, 200)}`);
    return items;
  };

  // dde-dconfig 的列表值可能被输出成 ["a","b"] 或 ['a', 'b']，两种都认
  const parseDconfList = (text) => {
    const start = text.indexOf('[');
    const end = text.lastIndexOf(']');
    if (start === -1 || end === -1) return [];
    const body = text.slice(start, end + 1).replace(/\\n/g, '\n').replace(/\\"/g, '"');
    try {
      const parsed = JSON.parse(body);
      if (Array.isArray(parsed)) return parsed.map(String);
    } catch (error) {
      // 落到下面的 token 解析
    }
    const hits = body.match(/'[^']*'|"[^"]*"|\S+/g) || [];
    return hits.map((item) => item.replace(/^['"]|['"]$/g, '')).filter((item) => item.length > 0);
  };

  const readOrderKey = async (system, user, key) => {
    const cmd = await asUserBus(system, user,
      `dde-dconfig get -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k ${key}`);
    const out = String((await system.exec(cmd)).stdout || '');
    // 历史拖拽/其它脚本可能把同一个 surfaceId 重复写进配置（实测 clipboard/brightness/dnd-mode 各有 2 项）。
    // TraySortOrderModel 渲染时按"首次出现的 VisualIndex"生效，后出现的重复项会被跳过，这里统一按首次去重。
    return parseDconfList(out).filter((value, index, list) => list.indexOf(value) === index);
  };

  const readOrder = async (system, user) => ({
    collapsable: await readOrderKey(system, user, 'collapsableSurfaceIds'),
    pinned: await readOrderKey(system, user, 'pinnedSurfaceIds'),
    hidden: await readOrderKey(system, user, 'hiddenSurfaceIds'),
  });

  // 非活动（切到后台）会话的 Dock1 / dde-dconfig 调用会挂起，跨会话核对改用 dde-dconfig 守护进程的落盘存储：
  // /var/lib/dde-dconfig-daemon/.config/<uid>/<app>/<resource>.json → contents.<key>.value（root 可读，无需会话总线）
  const readOrderFromStore = async (system, user) => {
    const empty = { collapsable: [], pinned: [], hidden: [] };
    const uid = await uidOf(system, user);
    assertTrue(uid > 0, `读取帐户 ${user} 的 uid 失败`);
    const path = `/var/lib/dde-dconfig-daemon/.config/${uid}/org.deepin.dde.shell/org.deepin.ds.dock.tray.json`;
    const out = String((await system.exec(`echo '${passWord}' | sudo -S cat ${path} 2>/dev/null`)).stdout || '').trim();
    if (out.length === 0) return empty;
    try {
      const contents = (JSON.parse(out).contents) || {};
      const readKey = (key) => {
        const entry = contents[key] || {};
        const list = Array.isArray(entry.value) ? entry.value : [];
        return list.map(String);
      };
      return { collapsable: readKey('collapsableSurfaceIds'), pinned: readKey('pinnedSurfaceIds'), hidden: readKey('hiddenSurfaceIds') };
    } catch (error) {
      console.log(`  - 解析 ${user} 的 dde-dconfig 存储失败：${(error && error.message) || error}`);
      return empty;
    }
  };

  const writeOrderKey = async (system, key, value) => {
    await system.exec(`dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k ${key} -v '${JSON.stringify(value)}'`);
  };

  const setItemVisible = async (system, user, itemKey, visible) => {
    const items = await readPlugins(system, user);
    const item = items.filter((entry) => entry.itemKey === itemKey)[0];
    assertTrue(item !== undefined, `插件列表中找不到插件项 ${itemKey}（帐户 ${user}）`);
    const cmd = await asUserBus(system, user,
      `busctl --user --timeout=10 call ${DOCK_SVC} setItemOnDock ssb ${item.settingKey} ${item.itemKey} ${visible ? 'true' : 'false'}`);
    await system.exec(cmd);
    await sleep(1500);
  };

  // 全新帐户登录后，输入法等第三方托盘项（surfaceId 形如 application-tray::SNI:Fcitx-0）要晚几秒才注册到
  // 任务栏；此时立刻比"插件集合 / 配置集合"会把这类还没出现的项算成差异。所以先等它出现再比对。
  const waitPluginsSettled = async (system, user, timeoutMs = 20000) => {
    const deadline = Date.now() + timeoutMs;
    let items = [];
    while (Date.now() < deadline) {
      items = await readPlugins(system, user);
      if (items.filter((item) => item.name === 'application-tray').length > 0) {
        return items;
      }
      await sleep(1500);
    }
    console.log(`  - 注意：${user} 的 application-tray（输入法等第三方托盘项）${timeoutMs / 1000}s 内未出现，按当前插件列表继续`);
    return items;
  };

  const waitPluginState = async (system, user, itemKey, visible, stage, timeoutMs = 8000) => {
    const start = Date.now();
    let items = [];
    while (Date.now() - start <= timeoutMs) {
      items = await readPlugins(system, user);
      const item = items.filter((entry) => entry.itemKey === itemKey)[0];
      if (item !== undefined && item.visible === visible) {
        return items;
      }
      await sleep(700);
    }
    return items;
  };

  // 活动会话查询带 1.2s 缓存：ensureDesktop 之类的循环里会在 1 秒内连着问两次（判用户 + 判桌面），
  // 而"切换会话"的路径上必然先 sleep 3s 以上，不会读到切换前的旧值。
  // 平台机上每次 system.exec 还多一次报告截图（1.2~1.7s），省一次就省 1.5s 左右。
  const SESSION_TTL = 1200;
  let sessionCacheAt = 0;
  let sessionCacheValue = null;
  const activeSession = async (system) => {
    if (sessionCacheValue && Date.now() - sessionCacheAt < SESSION_TTL) return sessionCacheValue;
    const sid = String((await system.exec('loginctl show-seat seat0 -p ActiveSession --value')).stdout || '').trim();
    if (sid.length === 0) {
      return { sid: '', user: '', display: '', locked: '' };
    }
    // 一次 exec 取三个属性（原来分 3 次，CI 上就是 3 次报告截图的开销）
    const out = String((await system.exec(`loginctl show-session ${sid} -p Name -p Display -p LockedHint`)).stdout || '');
    const prop = (key) => {
      const line = out.split('\n').map((item) => item.trim()).filter((item) => item.indexOf(`${key}=`) === 0)[0];
      return line === undefined ? '' : line.slice(key.length + 1).trim();
    };
    sessionCacheValue = { sid, user: prop('Name'), display: prop('Display'), locked: prop('LockedHint') };
    sessionCacheAt = Date.now();
    return sessionCacheValue;
  };

  const sessionOf = async (system, user) => {
    const out = String((await system.exec('loginctl list-sessions --no-legend')).stdout || '');
    const lines = out.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].trim().split(/\s+/);
      if (cols.length < 4) continue;
      if (cols[2] !== user || cols[3] !== 'seat0') continue;
      return cols[0];
    }
    return '';
  };

  const dockGeometry = async (system, user) => {
    const cmd = await asUserBus(system, user,
      'busctl --user --timeout=10 get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
    const out = String((await system.exec(cmd)).stdout || '');
    const nums = (out.match(/-?\d+/g) || []).map(Number);
    assertTrue(nums.length >= 4, `读取帐户 ${user} 的任务栏几何失败：${out.trim()}`);
    return { x: nums[0], y: nums[1], w: nums[2], h: nums[3] };
  };

  const ensureFpScript = async (system) => {
    await system.exec(`python3 -c "import base64;open('${FP_PATH}','wb').write(base64.b64decode('${FP_B64}'))"`);
  };

  // 同一个用例被重复投递时，两个实例会同时操作同一台机器的桌面，导致互相打断。
  // 用目录锁保证只有第一个实例执行，后来的实例快速中止（不参与环境还原，避免破坏正在跑的实例）。
  const acquireLock = async (system) => {
    const attempt = String((await system.exec(`mkdir ${LOCK_DIR} 2>/dev/null && echo acquired || echo busy`)).stdout || '').trim();
    if (attempt === 'acquired') return true;
    const ageOut = await system.exec(`python3 -c "import os,time;print(int(time.time()-os.path.getmtime('${LOCK_DIR}')))" 2>/dev/null || echo 0`);
    const age = parseInt(String(ageOut.stdout || '0').trim(), 10);
    if (!Number.isNaN(age) && age > 1800) {
      console.log(`  - 检测到陈旧锁（${age}s），强制接管`);
      await system.exec(`rmdir ${LOCK_DIR} 2>/dev/null; mkdir ${LOCK_DIR} 2>/dev/null; true`);
      return true;
    }
    return false;
  };

  const releaseLock = async (system) => {
    await system.exec(`rmdir ${LOCK_DIR} 2>/dev/null; true`);
  };

  // ────────────────────────── 任务栏插件区像素 ──────────────────────────

  // 插件区左边界不能写死（插件区从右往左增长）：以「时间」宽簇为锚点，按"边缘间距"向两侧连续扩展。
  // 相邻插件槽位间距 26px、图标宽 16~20px，边缘间距实测 ≤12px；插件区与运行中应用图标之间 >100px。
  const pluginAreaClusters = (clusters, geom) => {
    const GAP_MAX = 24;
    const edgeGap = (prev, cur) => (cur.x - cur.w / 2) - (prev.x + prev.w / 2);
    const rightHalf = clusters.filter((item) => item.x > geom.w / 2);
    if (rightHalf.length === 0) {
      return [];
    }
    const timeClusters = rightHalf.filter((item) => item.w >= WIDE_CLUSTER);
    const anchor = timeClusters.length > 0 ? timeClusters[timeClusters.length - 1] : rightHalf[rightHalf.length - 1];
    const anchorIndex = clusters.indexOf(anchor);
    let left = anchorIndex;
    while (left - 1 >= 0 && edgeGap(clusters[left - 1], clusters[left]) <= GAP_MAX) {
      left -= 1;
    }
    let right = anchorIndex;
    while (right + 1 < clusters.length && edgeGap(clusters[right], clusters[right + 1]) <= GAP_MAX) {
      right += 1;
    }
    // 任务栏最右边缘偶尔被圆角/高亮带出一个 5px 的假簇，按"离右边缘 <8px"排除
    const picked = clusters.slice(left, right + 1).filter((item) => item.x < geom.w - 8);
    return picked.length >= 3 ? picked : clusters.filter((item) => item.x >= geom.w - 420);
  };

  // 「图标间距均匀、没有空白空位」用像素间距做确定性校验。
  // 不能用 aiAssert 表述这句话：实测同一屏「9 个 26px 等距图标 + 时间日期文本」被 AI 描述成
  // "图标排列存在间距不均匀，且有空白空位"，把本该通过的用例判失败（AI 对细粒度空间关系不可靠）。
  // 插件区相邻图标的边缘间距实测 6~10px（槽位 26px、图标宽 16~20px），任一图标缺失会立刻跳到 ≥26px。
  const pluginEdgeGaps = (clusters) => {
    const gaps = [];
    for (let i = 1; i < clusters.length; i += 1) {
      gaps.push((clusters[i].x - clusters[i].w / 2) - (clusters[i - 1].x + clusters[i - 1].w / 2));
    }
    return gaps;
  };

  const assertPluginSpacing = (clusters, label) => {
    const gaps = pluginEdgeGaps(clusters);
    assertTrue(gaps.length > 0, `${label}：只识别到 ${clusters.length} 个图标簇，无法校验图标间距（${layoutOf(clusters)}）`);
    const abnormal = gaps.filter((gap) => gap < 2 || gap > 16);
    assertEqual(abnormal.length, 0,
      `${label}：插件图标间距不均匀或有空白空位（相邻边缘间距 ${gaps.join('/')} px，布局 ${layoutOf(clusters)}）`);
    console.log(`  - ${label}：相邻插件图标边缘间距 ${gaps.join('/')} px（全部在 2~16px 内），无图标缺失/空白空位`);
  };

  const captureStrip = async (system, user, display) => {
    const geom = await dockGeometry(system, user);
    const raw = `/tmp/midscene-1504333-row-${user}.raw`;
    const ffmpeg = `ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 -video_size ${geom.w}x${geom.h} `
      + `-i ${display}+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${raw}`;
    const lo = Math.max(0, CAPTURE_X_MIN - geom.x);
    // 抓图 + 解析合成一条命令（&& 串联）：平台机上每次 system.exec 还多一次报告截图（1.2~1.7s），
    // 这里原来是两次 exec，一次采集就白花 1.5s 左右，而本用例要采集十几次
    const cmd = `${ffmpeg} && python3 ${FP_PATH} layout ${raw} ${geom.w} ${geom.h} ${lo} ${geom.w}`;
    const layoutOut = await system.exec(await asSessionUser(system, user, display, cmd));
    const all = [];
    const text = String(layoutOut.stdout || '').trim();
    if (text.length > 0) {
      text.split(/\s+/).forEach((pair) => {
        const parts = pair.split(':');
        all.push({ x: parseInt(parts[0], 10), w: parseInt(parts[1], 10) });
      });
    }
    const clusters = pluginAreaClusters(all, geom);
    return { geom, clusters, all };
  };

  // 任务栏右侧 4 倍放大图：报告里人能一眼看清插件图标。
  // 实测 AI 对 16px 托盘图标的识别不稳定，所以图标形状交给人看 + 像素/Dock1 判定，
  // aiAssert 只陈述它稳定能识别的内容（时间日期两行文本 + 图标成排无缺失）。
  const captureDockZoom = async (system, user, display, geom, label) => {
    const png = `/tmp/midscene-1504333-zoom-${label}.png`;
    const cropW = Math.min(420, geom.w);
    const x0 = Math.max(0, geom.w - cropW);
    const cmd = `ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 -video_size ${geom.w}x${geom.h} `
      + `-i ${display}+${geom.x},${geom.y} -frames:v 1 `
      + `-vf "crop=${cropW}:${geom.h}:${x0}:0,scale=iw*4:ih*4:flags=neighbor" ${png}`;
    try {
      await system.exec(await asSessionUser(system, user, display, cmd));
      return String((await system.exec(`base64 -w0 ${png} 2>/dev/null`)).stdout || '').trim();
    } catch (error) {
      console.log(`  - 采集任务栏放大图失败（忽略）：${(error && error.message) || error}`);
      return '';
    }
  };

  const recordShot = async (agent, device, title, content, extraShots) => {
    try {
      const base64 = await device.screenshotBase64();
      const screenshots = [{ base64, description: title }];
      (extraShots || []).forEach((item) => {
        if (item && item.base64 && item.base64.length > 0) screenshots.push(item);
      });
      await agent.recordToReport(title, { content, screenshots });
    } catch (error) {
      console.log(`  - 记录截图失败（忽略）：${(error && error.message) || error}`);
    }
  };

  // 采集任务栏插件区像素，并校验基线形态（「时间」宽簇 1 个 + 至少 6 个图标簇），异常时清窗重采
  const captureValidStrip = async (agent, device, system, user, pass, display, label) => {
    let last = null;
    for (let i = 0; i < 4; i++) {
      last = await captureStrip(system, user, display);
      if (last.clusters.length >= 6 && wideCount(last.clusters) === 1) return last;
      console.log(`  - ${label} 任务栏插件区像素异常（${layoutOf(last.clusters)}），关闭遮挡窗口并确认桌面后重试`);
      await closeWindows(system, user, display, ['控制中心', '系统设置', '设置']);
      await ensureDesktop(agent, device, system, user, pass, 90000);
      await sleep(2000);
    }
    assertTrue(false, `${label} 任务栏插件区像素采集异常（${layoutOf((last || { clusters: [] }).clusters)}）：`
      + '应包含 1 个「时间」宽簇且至少 6 个图标簇');
    return last;
  };

  // ────────────────────────── 桌面/登录状态 ──────────────────────────

  // logind 的 LockedHint 在 dde-lock 下不可靠（切走再切回时仍为 no），所以「是不是桌面」一律以画面判定
  const isDesktopVisible = async (agent) => {
    try {
      return await agent.aiBoolean('当前屏幕是否为桌面：能看到底部任务栏和桌面图标/壁纸，不是登录界面、也不是锁屏界面', { deepThink: true });
    } catch (error) {
      return false;
    }
  };

  // 在登录界面/锁屏界面完成登录：多用户登录界面先点目标用户头像，锁屏界面直接在密码框输入
  const loginOnScreen = async (agent, device, system, user, pass) => {
    let greeter = false;
    try {
      greeter = await agent.aiBoolean('当前屏幕是否显示多个用户头像的登录界面（可选择不同用户），而不是只有单个用户密码框的锁屏界面', { deepThink: true });
    } catch (error) {
      console.log(`  - 判定登录界面类型失败（继续尝试）：${(error && error.message) || error}`);
    }
    if (greeter) {
      try {
        await agent.aiTap(`登录界面用户列表中名称为${user}的用户头像`, { deepThink: true });
        await sleep(2500);
      } catch (error) {
        console.log(`  - 点击用户 ${user} 头像失败：${(error && error.message) || error}`);
      }
    }
    try {
      await agent.aiTap('屏幕中间的密码输入框', { deepThink: true });
    } catch (error) {
      console.log(`  - 定位密码输入框失败（继续尝试直接输入）：${(error && error.message) || error}`);
    }
    // 重试时先全选再输入，避免密码框里残留上一次的部分密码
    try {
      await device.pressKey('LeftCtrl', 'a');
    } catch (error) {
      // 忽略：焦点不在输入框时全选无副作用
    }
    await device.typeAscii(pass);
    await sleep(600);
    await device.pressKey('Enter');
    // 首次登录还要建 home 配置 + 起 dde-session，桌面往往 10~25s 才出来
    for (let i = 0; i < 12; i += 1) {
      await sleep(2500);
      const state = await activeSession(system);
      if (state.user === user && (await desktopReady(system, user, state.display))) {
        console.log(`  - ${user} 桌面已显示（登录后约 ${Math.round((i + 1) * 2.5)}s，命令级判定）`);
        return;
      }
    }
    await sleep(2000);
  };

  // 确保目标帐户桌面可见且可查询：必要时激活其会话、在登录/锁屏界面完成登录
  const ensureDesktop = async (agent, device, system, user, pass, timeoutMs) => {
    const deadline = Date.now() + timeoutMs;
    let attempt = 0;
    while (Date.now() < deadline) {
      attempt += 1;
      const state = await activeSession(system);
      let now = state;
      if (state.user !== user) {
        const sid = await sessionOf(system, user);
        if (sid.length > 0) {
          console.log(`  - 激活 ${user} 的会话 ${sid}`);
          await system.exec(`echo '${passWord}' | sudo -S loginctl activate ${sid}`);
          await sleep(3500);
          now = await activeSession(system);
        }
      }
      // 快路径：像素形态正常就是正常桌面（正常桌面才有这条插件区），直接返回，省掉一次 AI 判定
      if (now.user === user && (await desktopReady(system, user, now.display))) {
        return true;
      }
      if (!(await isDesktopVisible(agent))) {
        console.log(`  - 当前不是 ${user} 的桌面（登录/锁屏界面），尝试登录（第 ${attempt} 次）`);
        await loginOnScreen(agent, device, system, user, pass);
        continue;
      }
      try {
        const plugins = await readPlugins(system, user);
        const after = await activeSession(system);
        if (plugins.length > 0 && after.user === user) return true;
        console.log(`  - ${user} 桌面已显示但会话未就绪（活动会话 ${after.user}），稍后重试`);
      } catch (error) {
        console.log(`  - ${user} 会话总线暂不可用（${(error && error.message) || error}），稍后重试`);
      }
      await sleep(3000);
    }
    return false;
  };

  const openPowerMenu = async (agent, device, system) => {
    await device.pressKey('LeftCtrl', 'LeftAlt', 'Delete');
    try {
      await agent.aiWaitFor('屏幕出现电源管理对话框（含关机、重启、切换用户等选项）', { timeoutMs: 25000 });
      return true;
    } catch (error) {
      console.log('  - 键盘组合键未唤出电源菜单，改用 xdotool 发送 ctrl+alt+Delete');
    }
    const state = await activeSession(system);
    if (state.user.length === 0 || state.display.length === 0) return false;
    await system.exec(await asSessionUser(system, state.user, state.display, 'xdotool key --clearmodifiers ctrl+alt+Delete'));
    try {
      await agent.aiWaitFor('屏幕出现电源管理对话框（含关机、重启、切换用户等选项）', { timeoutMs: 25000 });
      return true;
    } catch (error) {
      return false;
    }
  };

  const openSwitchUserGreeter = async (agent, device, system) => {
    for (let attempt = 1; attempt <= 2; attempt++) {
      console.log(`  - [切换帐户] 第 ${attempt} 次：Ctrl+Alt+Delete → 电源菜单 → 切换用户`);
      if (!(await openPowerMenu(agent, device, system))) continue;
      try {
        await agent.aiTap('电源管理对话框中的「切换用户」按钮', { deepThink: true });
        await agent.aiWaitFor('登录界面已显示（可见用户头像列表或密码输入框）', { timeoutMs: 60000 });
        return true;
      } catch (error) {
        console.log(`  - 进入登录界面失败：${(error && error.message) || error}`);
      }
    }
    return false;
  };

  const switchToUser = async (agent, device, system, target, pass) => {
    // 已经在登录/锁屏界面时电源菜单唤不出来，直接在画面上登录目标帐户。
    // 这里用命令级判定（活动会话能读到任务栏插件区 = 正常桌面），省掉一次 AI 判定（≈8s）
    const current = await activeSession(system);
    const onDesktop = current.user.length > 0 && current.display.length > 0
      && (await desktopReady(system, current.user, current.display));
    if (!onDesktop) {
      console.log(`  - 当前屏幕已是登录/锁屏界面（命令级判定），直接登录 ${target}`);
      return ensureDesktop(agent, device, system, target, pass, 180000);
    }
    if (await openSwitchUserGreeter(agent, device, system)) {
      if (await ensureDesktop(agent, device, system, target, pass, 180000)) {
        console.log(`  - 已进入 ${target} 桌面`);
        return true;
      }
    }
    const sid = await sessionOf(system, target);
    if (sid.length === 0) {
      console.log(`  - ${target} 没有 seat0 会话，无法继续切换`);
      return false;
    }
    console.log(`  - [兜底] loginctl activate ${sid}（${target} 已有会话）`);
    await system.exec(`echo '${passWord}' | sudo -S loginctl activate ${sid}`);
    await sleep(4000);
    return ensureDesktop(agent, device, system, target, pass, 120000);
  };

  // 已经存在会话的帐户之间切换：loginctl activate（切 VT，3~4s）+ 必要时锁屏解锁，
  // 比走 Ctrl+Alt+Delete → 电源菜单 → 切换用户 → 登录界面输密码省 25s 以上。
  // 只用于「回到原帐户 uos」「切回已登录过的 testA」这类非用例核心动作；
  // 用例要求的「登录新帐户 testB」仍走 switchToUser 的 UI 流程。
  const activateExistingUser = async (agent, device, system, user, pass, timeoutMs) => {
    const sid = await sessionOf(system, user);
    if (sid.length === 0) {
      console.log(`  - ${user} 没有 seat0 会话，改走登录界面 UI 切换`);
      return switchToUser(agent, device, system, user, pass);
    }
    console.log(`  - ${user} 已有会话 ${sid}，用 loginctl activate 快速切换（省一次电源菜单 + 登录界面）`);
    await system.exec(`echo '${passWord}' | sudo -S loginctl activate ${sid}`);
    await sleep(3000);
    // 切走再切回会落在锁屏界面，ensureDesktop 负责在密码框输入密码解锁
    return ensureDesktop(agent, device, system, user, pass, timeoutMs || 120000);
  };

  // 首次登录会弹出「全域控制台」引导浮层（实测必须先关掉，否则整屏被盖住、采不到任务栏）
  // 先命令级处理：按标题关窗 + 用 wmctrl 核对"除桌面外没有大窗口"。
  // 只有确实还压着大窗口时才调 AI（每次 AI 判定 ≈ 8s，两次登录各查一遍就白花 16s）。
  const dismissWelcome = async (agent, system, user, display) => {
    const closed = await closeWindows(system, user, display, ['全域控制台', '欢迎', 'Welcome']);
    if (closed > 0) {
      await sleep(1500);
      console.log(`  - ${user} 首次登录的引导浮层已按标题关闭（${closed} 个窗口）`);
      return;
    }
    if (!(await hasOverlayWindow(system, user, display))) return;
    try {
      const welcome = await agent.aiBoolean(
        '当前屏幕上是否还有首次登录的欢迎/引导浮层（例如标题含「全域控制台」的介绍窗口），而不是正常桌面', { deepThink: true });
      if (!welcome) return;
      console.log(`  - ${user} 首次登录仍有引导浮层，AI 关闭`);
      await agent.aiTap('欢迎/引导浮层上的关闭按钮（×）', { deepThink: true });
      await sleep(2000);
      if (await agent.aiBoolean('当前屏幕上是否还有首次登录的欢迎/引导浮层', { deepThink: true })) {
        console.log('  - 引导浮层仍未关闭，按 Esc 兜底');
        await system.exec(await asSessionUser(system, user, display, 'xdotool key --clearmodifiers Escape'));
        await sleep(1500);
      }
    } catch (error) {
      console.log(`  - 检查欢迎浮层失败（忽略）：${(error && error.message) || error}`);
    }
  };

  // 原帐户 = seat0 上除 testA/testB 之外的会话帐户（正常就是 uos）。
  // 上一次跑挂了可能把桌面留在 testA 上，直接取"当前活动会话"会误判成 aUser=testA，所以按名字排除测试帐户。
  const pickOriginalUser = async (system) => {
    const out = String((await system.exec('loginctl list-sessions --no-legend')).stdout || '');
    const active = await activeSession(system);
    const users = [];
    out.split('\n').forEach((line) => {
      const cols = line.trim().split(/\s+/);
      if (cols.length < 4 || cols[3] !== 'seat0') return;
      if (cols[2] === TEST_A || cols[2] === TEST_B) return;
      if (users.indexOf(cols[2]) === -1) users.push(cols[2]);
    });
    if (active.user.length > 0 && users.indexOf(active.user) !== -1) return active.user;
    return users.length > 0 ? users[0] : active.user;
  };

  // ────────────────────────── 窗口与桌面判定 ──────────────────────────

  const windowList = async (system, user, display) =>
    String((await system.exec(await asSessionUser(system, user, display, 'wmctrl -l'))).stdout || '');

  const closeWindows = async (system, user, display, keywords) => {
    if (!display || display.length === 0) return 0;
    const lines = (await windowList(system, user, display)).split('\n')
      .filter((line) => keywords.filter((keyword) => line.indexOf(keyword) !== -1).length > 0);
    for (let i = 0; i < lines.length; i++) {
      const id = lines[i].trim().split(/\s+/)[0];
      await system.exec(await asSessionUser(system, user, display, `wmctrl -i -c ${id}`));
      await sleep(1200);
      console.log(`  - 已关闭遮挡窗口 ${id}`);
    }
    return lines.length;
  };

  // 命令级判定：除桌面本身外，屏幕上是否还压着一个大窗口（首次登录的「全域控制台」引导浮层就是这种形态）。
  // 桌面窗口本身是 1920x1080（标题「桌面」），任务栏 1920x49，都要排除。
  const hasOverlayWindow = async (system, user, display) => {
    try {
      const out = String((await system.exec(await asSessionUser(system, user, display, 'wmctrl -lG'))).stdout || '');
      return out.split('\n').some((line) => {
        const cols = line.trim().split(/\s+/);
        if (cols.length < 7) return false;
        const w = parseInt(cols[4], 10);
        const h = parseInt(cols[5], 10);
        const title = cols.slice(7).join(' ');
        if (title === '桌面' || title === 'desktop' || title === 'Desktop') return false;
        if (line.indexOf('org.deepin.ds.dock') !== -1) return false;
        return w >= 1000 && h >= 600;
      });
    } catch (error) {
      return true; // 查不到窗口列表时按"可能有浮层"处理，走 AI 兜底，不做激进优化
    }
  };

  // 命令级「桌面是否已就绪」判定：锁屏/登录界面没有这条任务栏，能读到 Dock1 几何且插件区有 4 个以上图标簇
  // 就认为落在正常桌面。比 AI 判定快 6~8s。
  const desktopReady = async (system, user, display) => {
    if (!display || display.length === 0) return false;
    try {
      const strip = await captureStrip(system, user, display);
      return strip.clusters.length >= 4;
    } catch (error) {
      return false;
    }
  };

  // 确保 user 桌面可操作：先命令级判定，异常（锁屏/登录界面/浮层）才回落到 AI 解锁/登录
  const ensureDesktopFast = async (agent, device, system, user, pass, timeoutMs) => {
    const state = await activeSession(system);
    if (state.user === user && (await desktopReady(system, user, state.display))) {
      console.log(`  - ${user} 桌面已就绪（命令级判定，跳过 AI）`);
      return true;
    }
    return ensureDesktop(agent, device, system, user, pass, timeoutMs);
  };

  // ────────────────────────── 快捷面板拖拽（只在当前活动会话上操作） ──────────────────────────

  const moveMouse = async (system, x, y, waitMs = 600) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    await moveMouse(system, 960, 360, 500);
  };

  // 弹层会盖住任务栏右侧插件区，导致聚类把面板内容当成图标（实测出现过假簇）。
  // Escape + 点空白合成一条 xdotool 命令（平台机上每次 exec 多一次报告截图，约 1.2~1.7s）
  const dismissPopups = async (system) => {
    await system.exec('xdotool key Escape sleep 0.3 mousemove 700 300 click 1');
    await sleep(500);
  };

  const readLuma = async (system, x, y) => {
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${PATCH_W}x${PATCH_H} -i :0+${x},${y} `
      + '-frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "import sys;d=sys.stdin.buffer.read();print(round(sum(d)/len(d)) if d else -1)"');
    return parseFloat(String(result.stdout || '-1').trim());
  };

  // 定位元素（hover 底色自校验；preferredPoint 可复用上次坐标）
  const locatePoint = async (agent, system, prompt, label, preferredPoint, { allowNoHover = false } = {}) => {
    if (preferredPoint) {
      await moveMouse(system, 900, 300, 700);
      const baseLuma = await readLuma(system, preferredPoint[0] + PATCH_DX, preferredPoint[1] + PATCH_DY);
      await moveMouse(system, preferredPoint[0], preferredPoint[1], 700);
      const hoverLuma = await readLuma(system, preferredPoint[0] + PATCH_DX, preferredPoint[1] + PATCH_DY);
      if (baseLuma - hoverLuma >= HOVER_DROP) {
        console.log(`  - ${label}复用上次坐标（${preferredPoint[0]}, ${preferredPoint[1]}）：基线亮度 ${Math.round(baseLuma)}，悬停亮度 ${Math.round(hoverLuma)}`);
        return preferredPoint;
      }
      console.log(`  - 复用坐标未通过悬停自校验（基线 ${Math.round(baseLuma)}，悬停 ${Math.round(hoverLuma)}），改为 AI 定位`);
    }
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const point = await net.locatePointOnScreen(agent, { system }, prompt, 1);
      if (!point) {
        console.log(`  - 第 ${attempt} 次定位${label}失败，重试`);
        continue;
      }
      await moveMouse(system, 900, 300, 700);
      const baseline = await readLuma(system, point[0] + PATCH_DX, point[1] + PATCH_DY);
      await moveMouse(system, point[0], point[1], 800);
      const hovered = await readLuma(system, point[0] + PATCH_DX, point[1] + PATCH_DY);
      // 面板内磁贴没有 hover 底色变化，允许「亮度接近」通过
      const noHoverBg = Math.abs(baseline - hovered) <= 6;
      if (baseline - hovered >= HOVER_DROP || (allowNoHover && noHoverBg)) {
        console.log(`  - ${label}定位成功（${point[0]}, ${point[1]}）：基线亮度 ${Math.round(baseline)}，悬停亮度 ${Math.round(hovered)}`);
        return point;
      }
      console.log(`  - 第 ${attempt} 次定位${label}未通过悬停自校验（基线 ${Math.round(baseline)}，悬停 ${Math.round(hovered)}），重试`);
    }
    throw new Error(`无法定位${label}`);
  };

  // 打开快捷面板（音量图标是入口；先点空白关掉可能残留的面板）
  const openQuickPanel = async (agent, system, stage) => {
    // 点空白关掉可能残留的面板（mousemove + click 合成一条命令）
    await system.exec('xdotool mousemove 700 300 click 1');
    await sleep(900);
    const volume = await locatePoint(agent, system, VOLUME_ICON_PROMPT, '音量图标（快捷面板入口）', volumePoint);
    await moveMouse(system, volume[0], volume[1], 500);
    await system.exec('xdotool click 1');
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      if (await net.isPanelPopupOpen({ system })) {
        volumePoint = volume;
        console.log(`  - ${stage}：快捷面板已打开（入口 ${volume[0]},${volume[1]}）`);
        return volume;
      }
      await sleep(400);
    }
    throw new Error(`${stage}：点击音量图标后快捷面板未打开`);
  };

  // 面板磁贴拖到任务栏插件区：Qt Drag.Automatic 需要"按下 → 停 → 分段移动 → 停 → 松开"，
  // 少了开头的停顿面板会直接关掉、拖拽根本不开始（1504037 实测）。
  // 整条动作序列用一条 xdotool 命令串完成（xdotool 原生支持 mousemove/mousedown/sleep/mouseup 串联）：
  // 原来 20 段插值各是一次 system.exec，平台报告机上每次 exec 还多一次报告截图（实测 1.2~1.7s），
  // 20 段就要 30s 左右；合成一条后动作序列与各段时长完全不变，只是不再逐段往返一次。
  const dragTileToDock = async (system, from, to, stage, label) => {
    const actions = [`mousemove ${from[0]} ${from[1]}`, 'sleep 0.5', 'mousedown 1', 'sleep 0.8'];
    const steps = 20;
    for (let i = 1; i <= steps; i += 1) {
      const x = Math.round(from[0] + ((to[0] - from[0]) * i) / steps);
      const y = Math.round(from[1] + ((to[1] - from[1]) * i) / steps);
      actions.push(`mousemove ${x} ${y}`, 'sleep 0.03');
    }
    actions.push('sleep 0.6', 'mouseup 1');
    await system.exec(`xdotool ${actions.join(' ')}`);
    await sleep(1200);
    console.log(`  - ${stage}：${label}已拖拽到任务栏插件区（落点 ${to[0]},${to[1]}）`);
  };

  const waitClusters = async (system, user, display, check, stage, timeoutMs = 12000) => {
    const start = Date.now();
    let last = await captureStrip(system, user, display);
    while (!check(last.clusters.length) && Date.now() - start < timeoutMs) {
      await sleep(800);
      last = await captureStrip(system, user, display);
    }
    console.log(`  - ${stage}：任务栏插件区 ${last.clusters.length} 个图标簇（${layoutOf(last.clusters)}）`);
    return last;
  };

  // 从快捷面板把一个插件图标拖进任务栏插件区，并用「Dock1 可见 + 配置落盘 + 图标簇 +1」三重证据判定成功
  const dockPluginFromPanel = async (agent, system, dragCase, stage, display) => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      // 先关掉可能残留的弹层，再采「拖动前」布局（面板本身可能压到任务栏右端）
      await dismissPopups(system);
      await parkMouse(system);
      await sleep(600);
      const before = await captureStrip(system, aUser, display);
      if (!(await net.isPanelPopupOpen({ system }))) {
        await openQuickPanel(agent, system, stage);
      }
      const tilePoint = await locatePoint(agent, system, dragCase.tilePrompt, `${stage} ${dragCase.display}`, null, { allowNoHover: true });
      if (!(await net.isPanelPopupOpen({ system }))) {
        console.log(`  - ${stage}：定位${dragCase.display}后快捷面板被关闭，重新打开重试`);
        continue;
      }
      // 落点：插件区最左侧（新图标插到插件区首位，原有图标坐标不变）
      const target = [before.clusters[0].x + 13, before.geom.y + Math.floor(before.geom.h / 2)];
      await dragTileToDock(system, tilePoint, target, stage, dragCase.display);
      await dismissPopups(system);
      const items = await waitPluginState(system, aUser, dragCase.itemKey, true, stage);
      const item = items.filter((entry) => entry.itemKey === dragCase.itemKey)[0];
      const checked = item !== undefined && item.visible === true;
      const after = await waitClusters(system, aUser, display, (count) => count > before.clusters.length, `${stage} 拖入后`);
      const order = await readOrder(system, aUser);
      const hiddenGone = order.hidden.indexOf(surfaceIdOf(dragCase)) === -1;
      if (checked && hiddenGone && after.clusters.length > before.clusters.length) {
        console.log(`  - ${stage}：${dragCase.display}已驻留到任务栏插件区（Dock1 visible=true、已移出 hiddenSurfaceIds、`
          + `图标簇 ${before.clusters.length} → ${after.clusters.length}）`);
        return { before, after };
      }
      console.log(`  - ${stage}：第 ${attempt} 次拖拽未生效（插件勾选=${checked}，移出 hiddenSurfaceIds=${hiddenGone}，`
        + `图标簇 ${before.clusters.length} → ${after.clusters.length}）`);
    }
    throw new Error(`${stage}：无法把${dragCase.display}插件拖到任务栏插件区`);
  };

  // ────────────────────────── 前置条件 ──────────────────────────

  beforeAll(async ({ system, env }) => {
    console.log('========== beforeAll ==========');
    passWord = env.testPassword || process.env.TEST_PASSWORD || '';
    try {
      net = await import(NET_COMMON_PATH);
      assertTrue(passWord.length > 0, '未取到测试机密码（env.testPassword）');
      lockOwned = await acquireLock(system);
      assertTrue(lockOwned, '检测到另一个 1504333 实例正在操作桌面（锁文件存在），本次执行中止');
      await ensureFpScript(system);

      // 1) 清理上一次跑挂残留的 testA / testB（命令级）
      for (const user of [TEST_A, TEST_B]) {
        const existing = String((await system.exec(`id -u ${user} 2>/dev/null || true`)).stdout || '').trim();
        if (existing.length === 0) continue;
        console.log(`  - 检测到残留帐户 ${user}（uid=${existing}），先注销并删除`);
        const sid = await sessionOf(system, user);
        if (sid.length > 0) {
          await system.exec(`echo '${passWord}' | sudo -S loginctl terminate-session ${sid}`);
          await sleep(1500);
        }
        await system.exec(`echo '${passWord}' | sudo -S sh -c 'pkill -9 -u ${user}; true'`);
        await sleep(1000);
        await system.exec(`echo '${passWord}' | sudo -S userdel -r ${user} 2>/dev/null; true`);
        forgetUid(user);
        assertTrue(String((await system.exec(`id -u ${user} 2>/dev/null || true`)).stdout || '').trim().length === 0,
          `清理残留帐户 ${user} 失败`);
      }

      // 2) 原帐户（uos）：按名字排除测试帐户，避免上一轮残留把桌面留在 testA 上导致误判
      aUser = await pickOriginalUser(system);
      assertTrue(aUser.length > 0, '当前 seat0 没有会话，请先把测试机登录到 uos 桌面');
      let state = await activeSession(system);
      console.log(`  - 原帐户：${aUser}（当前活动会话：${state.user || '无'}，display=${state.display || '无'}）`);
      if (state.user !== aUser) {
        const uosSid = await sessionOf(system, aUser);
        assertTrue(uosSid.length > 0, `${aUser} 的 seat0 会话不存在`);
        for (let attempt = 1; attempt <= 3; attempt++) {
          console.log(`  - 激活 ${aUser} 的会话 ${uosSid}（第 ${attempt} 次，命令级）`);
          await system.exec(`echo '${passWord}' | sudo -S loginctl activate ${uosSid} 2>/dev/null; true`);
          await sleep(3000);
          state = await activeSession(system);
          if (state.user === aUser) break;
        }
        assertTrue(state.user === aUser, `激活 ${aUser} 会话失败（当前活动会话 ${state.user}）`);
      }

      // 3) 新建 testA（用例帐户 B）/ testB（新帐户 X）（命令级 useradd + chpasswd）
      for (const user of [TEST_A, TEST_B]) {
        await system.exec(`echo '${passWord}' | sudo -S useradd -m -s /usr/bin/bash ${user}`);
        await system.exec(`echo '${passWord}' | sudo -S su -c 'echo "${user}:${TEST_PWD}" | chpasswd'`);
        const uid = await uidOf(system, user);
        assertTrue(uid > 0, `帐户 ${user} 创建失败`);
        console.log(`  - 已创建帐户 ${user}（uid=${uid}，初始密码 ${TEST_PWD}）`);
      }

      // 4) 记录 uos 真实初始状态（未做任何改动）：可见插件 + 三份排序/驻留配置（环境还原以此刻为准）
      let plugins = await readPlugins(system, aUser);
      initialVisibleKeys = plugins.filter((item) => item.visible).map(surfaceOf);
      originOrder = await readOrder(system, aUser);
      console.log(`  - ${aUser} 初始状态：可见插件 ${initialVisibleKeys.length} 项，`
        + `collapsable ${originOrder.collapsable.length} 项、pinned ${originOrder.pinned.length} 项、已隐藏 ${originOrder.hidden.length} 项`);
      assertTrue(originOrder.collapsable.length > 0,
        `读取 ${aUser} 的任务栏插件排序配置失败（collapsableSurfaceIds 为空）`);

      // 5) 用例步骤 1 的前提是"这两个插件还没驻留在任务栏上"：已驻留的先取消（用例结束后按初始状态还原）
      const unchecked = [];
      for (const dragCase of DRAG_CASES) {
        const item = plugins.filter((entry) => entry.itemKey === dragCase.itemKey)[0];
        assertTrue(item !== undefined, `前置条件不满足：插件列表中找不到${dragCase.display}插件项`);
        if (item.visible) {
          await setItemVisible(system, aUser, dragCase.itemKey, false);
          unchecked.push(dragCase.display);
        }
      }
      if (unchecked.length > 0) {
        await sleep(1200);
        plugins = await readPlugins(system, aUser);
        console.log(`  - 前置条件：已取消驻留 ${unchecked.join('、')}（用例结束后按初始状态还原）`);
      }
      caseVisibleKeys = plugins.filter((item) => item.visible).map(surfaceOf);

      // 关掉可能残留的控制中心/设置窗口（命令级），避免遮挡任务栏插件区像素
      const now = await activeSession(system);
      if (now.display.length > 0) {
        await closeWindows(system, aUser, now.display, ['控制中心', '系统设置', '设置']);
      }
      console.log('  - beforeAll 仅完成秒级准备（清理残留 / 建帐户 / 读配置 / 激活 uos）');
    } catch (error) {
      fatal = (error && error.message) || String(error);
      console.log(`  - beforeAll 失败：${fatal}`);
    }
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  // ────────────────────────── 用例主体 ──────────────────────────

  // 场景一：帐户 A（uos）拖入插件 → 帐户 B（已登录过的 testA）不受影响
  test('1504333-【任务栏】【插件区域】快捷面板插件图标移入到任务栏后，切换其它帐户保持原有的插件图标展示（不影响）-已登录帐户testA', async ({ agent, device, system }) => {
    console.log('========== 用例执行开始（已登录帐户 testA 场景） ==========');
    assertTrue(fatal.length === 0, `前置条件未就绪：${fatal}`);

    // ---------- 步骤 1/5：先登录 testA（成为"已登录过的帐户 B"），记录其默认插件区 ----------
    console.log(`[步骤 1/5] 登录 ${TEST_A}（首次登录，建立该帐户会话与默认插件配置，作为用例里的帐户 B）`);
    assertTrue(await ensureDesktopFast(agent, device, system, aUser, passWord, 120000),
      `步骤 1：${aUser} 桌面未就绪（当前活动会话：${(await activeSession(system)).user}），无法切换到 ${TEST_A}`);
    assertTrue(await switchToUser(agent, device, system, TEST_A, TEST_PWD), `步骤 1：登录 ${TEST_A} 失败`);
    const stateA1 = await activeSession(system);
    assertTrue(stateA1.user === TEST_A, `步骤 1：活动会话不是 ${TEST_A}（实际 ${stateA1.user}）`);
    await dismissWelcome(agent, system, TEST_A, stateA1.display);
    const stripA1 = await captureValidStrip(agent, device, system, TEST_A, TEST_PWD, stateA1.display, `${TEST_A} 首次登录基线`);
    // 首次登录后等第三方托盘项（application-tray）注册完，基线才稳定
    const a1Plugins = await waitPluginsSettled(system, TEST_A);
    testABaseline = {
      keys: a1Plugins.filter((item) => item.visible).map(surfaceOf),
      iconCenters: iconCenters(stripA1.clusters),
      clusters: stripA1.clusters,
      order: await readOrder(system, TEST_A),
    };
    console.log(`  - ${TEST_A} 已登录（session=${stateA1.sid}, display=${stateA1.display}）：可见插件 ${testABaseline.keys.length} 项，`
      + `插件区 ${layoutOf(stripA1.clusters)}（${stripA1.clusters.length} 簇），collapsable ${testABaseline.order.collapsable.length} 项`);
    for (const dragCase of DRAG_CASES) {
      const item = a1Plugins.filter((entry) => entry.itemKey === dragCase.itemKey)[0];
      assertTrue(item !== undefined && item.visible === false,
        `步骤 1 基线异常：${TEST_A} 默认就驻留了${dragCase.display}，无法验证"不受其它帐户影响"`);
    }

    // ---------- 步骤 2/5：切回 uos（用例帐户 A），采集插件区基线 ----------
    console.log(`[步骤 2/5] 切回 ${aUser}（已有会话，loginctl activate 切 VT），采集任务栏插件区基线`);
    assertTrue(await activateExistingUser(agent, device, system, aUser, passWord, 120000), `步骤 2：切回 ${aUser} 失败`);
    const state1 = await activeSession(system);
    assertTrue(state1.user === aUser, `步骤 2：活动会话不是 ${aUser}（实际 ${state1.user}）`);
    const stripBase = await captureValidStrip(agent, device, system, aUser, passWord, state1.display, `${aUser} 基线`);
    baselineClusters = stripBase.clusters;
    baselineLayout = layoutOf(stripBase.clusters);
    console.log(`  - ${aUser} 任务栏插件区基线：${baselineLayout}`);
    assertTrue(wideCount(baselineClusters) === 1,
      `基线异常：基线中「时间」宽簇数量为 ${wideCount(baselineClusters)}，预期 1`);
    for (const dragCase of DRAG_CASES) {
      assertTrue(baselineClusters.every((item) => item.w < 55) === false, '基线异常：插件区没有识别到「时间」宽簇');
      const item = (await readPlugins(system, aUser)).filter((entry) => entry.itemKey === dragCase.itemKey)[0];
      assertTrue(item !== undefined && item.visible === false, `步骤 2 基线异常：${aUser} 的${dragCase.display}仍驻留在任务栏`);
    }

    // ---------- 步骤 3/5：帐户 A 下从快捷面板把 2 个插件图标拖入任务栏 ----------
    console.log(`[步骤 3/5] ${aUser}：从快捷面板把 ${DRAG_CASES.map((item) => item.display).join('、')} 拖入任务栏插件区`);
    for (let index = 0; index < DRAG_CASES.length; index += 1) {
      const dragCase = DRAG_CASES[index];
      await dockPluginFromPanel(agent, system, dragCase, `步骤 3/5-${index + 1}`, state1.display);
    }

    // ---------- 步骤 4/5：断言帐户 A 的插件区确实多了这两个图标 ----------
    console.log('[步骤 4/5] 断言 uos 任务栏插件区新展示出这两个插件图标（用例预期 1）');
    await dismissPopups(system);
    await parkMouse(system);
    await sleep(900);
    const state2 = await activeSession(system);
    const strip2 = await waitClusters(system, aUser, state2.display,
      (count) => count === baselineClusters.length + DRAG_CASES.length, '步骤 4/5 拖入完成后');
    const baseIcons = iconCenters(baselineClusters);
    const afterIcons = iconCenters(strip2.clusters);
    assertEqual(strip2.clusters.length, baselineClusters.length + DRAG_CASES.length,
      `步骤 4/5：插件区图标簇数量不符（当前 ${strip2.clusters.length}，基线 ${baselineClusters.length}，应新增 ${DRAG_CASES.length} 个）`);
    assertEqual(keptCount(baseIcons, afterIcons), baseIcons.length,
      `步骤 4/5：拖入后原有插件图标位置发生变化（基线 ${baseIcons.join('/')}，当前 ${afterIcons.join('/')}）`);
    assertEqual(afterIcons.length, baseIcons.length + DRAG_CASES.length,
      `步骤 4/5：插件区非时间图标簇数量不符（当前 ${afterIcons.length}，基线 ${baseIcons.length}）`);
    assertTrue(wideCount(strip2.clusters) === 1, `步骤 4/5：「时间」宽簇数量异常（${layoutOf(strip2.clusters)}）`);
    const orderAfterDrag = await readOrder(system, aUser);
    const pluginsAfterDrag = await readPlugins(system, aUser);
    for (const dragCase of DRAG_CASES) {
      const item = pluginsAfterDrag.filter((entry) => entry.itemKey === dragCase.itemKey)[0];
      assertTrue(item !== undefined && item.visible === true, `步骤 4/5：${dragCase.display}未驻留到任务栏（Dock1 仍为不可见）`);
      // 「是否驻留」的权威开关是 hiddenSurfaceIds：驻留时该插件会被移出这个集合。
      // collapsableSurfaceIds 里本来就包含全部可折叠插件（未驻留的 dnd-mode/clipboard 等也在），不能作为驻留证据。
      assertTrue(orderAfterDrag.hidden.indexOf(surfaceIdOf(dragCase)) === -1,
        `步骤 4/5：${dragCase.display}仍留在 hiddenSurfaceIds 中（未真正驻留到任务栏）`);
      console.log(`  - ${dragCase.display}：Dock1 可见=${item.visible}，已从 hiddenSurfaceIds 移除=`
        + `${orderAfterDrag.hidden.indexOf(surfaceIdOf(dragCase)) === -1}，`
        + `collapsable 顺序表中仍在=${orderAfterDrag.collapsable.indexOf(surfaceIdOf(dragCase)) !== -1}`);
    }
    console.log(`  - 结果：插件区图标簇 ${baselineClusters.length} → ${strip2.clusters.length}，原有图标坐标全部未变，`
      + `hiddenSurfaceIds 已移除 ${DRAG_CASES.map((item) => item.display).join('、')}`);
    const zoom2 = await captureDockZoom(system, aUser, state2.display, strip2.geom, `${aUser}-step4`);
    await recordShot(agent, device, '步骤4：帐户 uos 任务栏插件区（已新展示拖入的插件图标）',
      `从快捷面板拖入 ${DRAG_CASES.map((item) => item.display).join('、')} 后：Dock1 中两项 visible=true、`
      + `hiddenSurfaceIds 已移除；插件区图标簇 ${baselineClusters.length} → ${strip2.clusters.length}，`
      + `新图标插在插件区最左侧、原有图标坐标不变。布局：${layoutOf(strip2.clusters)}`,
      [{ base64: zoom2, description: '任务栏插件区 4 倍放大：左侧新增两个插件图标，时间日期文本及其它图标保持原位' }]);

    // ---------- 步骤 5/5：切到帐户 B（testA），断言其插件区保持不变 ----------
    console.log(`[步骤 5/5] 切到已登录过的帐户 ${TEST_A}（用例帐户 B），断言其插件区不受 ${aUser} 设置影响（用例预期 2）`);
    assertTrue(await activateExistingUser(agent, device, system, TEST_A, TEST_PWD, 120000), `步骤 5：切换到 ${TEST_A} 失败`);
    const stateA = await activeSession(system);
    assertTrue(stateA.user === TEST_A, `步骤 5：活动会话不是 ${TEST_A}（实际 ${stateA.user}）`);
    const aPlugins = await readPlugins(system, TEST_A);
    const aKeys = aPlugins.filter((item) => item.visible).map(surfaceOf);
    assertEqual(aKeys.slice().sort().join('、'), testABaseline.keys.slice().sort().join('、'),
      `步骤 5：${TEST_A} 可见插件集合发生变化（当前 [${aKeys.sort().join('、')}] / 登录时 [${testABaseline.keys.slice().sort().join('、')}]）`);
    const aOrder = await readOrder(system, TEST_A);
    // collapsableSurfaceIds 是全部可折叠插件的顺序表，两个全新帐户之间连顺序都可能不同，所以：
    //   1) 集合必须完全一致（没多出/漏掉插件项）
    //   2) 其中"已驻留"那一段的相对顺序必须一致（用户能看到的差异只在这里）
    assertTrue(setEqual(aOrder.collapsable, testABaseline.order.collapsable),
      `步骤 5：${TEST_A} 的 collapsableSurfaceIds 集合被改写（当前 ${aOrder.collapsable.join(',')} / 登录时 ${testABaseline.order.collapsable.join(',')}）`);
    assertTrue(listEqual(visibleSubsequence(aOrder.collapsable, aPlugins), visibleSubsequence(testABaseline.order.collapsable, aPlugins)),
      `步骤 5：${TEST_A} 已驻留插件在 collapsable 中的顺序被改写`
      + `（当前 ${visibleSubsequence(aOrder.collapsable, aPlugins).join(',')} / `
      + `登录时 ${visibleSubsequence(testABaseline.order.collapsable, aPlugins).join(',')}）`);
    assertTrue(listEqual(aOrder.pinned, testABaseline.order.pinned),
      `步骤 5：${TEST_A} 的 pinnedSurfaceIds 被改写`);
    assertTrue(setEqual(aOrder.hidden, testABaseline.order.hidden),
      `步骤 5：${TEST_A} 的 hiddenSurfaceIds 被改写（当前 ${aOrder.hidden.join(',')}）`);
    const storeA = await readOrderFromStore(system, TEST_A);
    for (const dragCase of DRAG_CASES) {
      const item = aPlugins.filter((entry) => entry.itemKey === dragCase.itemKey)[0];
      assertTrue(item !== undefined && item.visible === false,
        `步骤 5：${TEST_A} 任务栏出现了${dragCase.display}，受 ${aUser} 的拖拽设置影响`);
      // 驻留开关是 hiddenSurfaceIds：testA 仍把这两项留在"未驻留"集合里 = 没被 uos 的拖拽污染
      // （collapsableSurfaceIds 里本来就有这两项，不能用来判定）
      assertTrue(storeA.hidden.indexOf(surfaceIdOf(dragCase)) !== -1,
        `步骤 5：${TEST_A} 的 hiddenSurfaceIds 被写入了${dragCase.display}（该插件在 testA 下被错误地置为已驻留）`);
    }
    const stripA = await captureValidStrip(agent, device, system, TEST_A, TEST_PWD, stateA.display, TEST_A);
    assertEqual(stripA.clusters.length, testABaseline.clusters.length,
      `步骤 5：${TEST_A} 插件区图标簇数量变化（当前 ${stripA.clusters.length}，登录时 ${testABaseline.clusters.length}）`);
    assertEqual(wideCount(stripA.clusters), 1, `步骤 5：${TEST_A} 任务栏「时间」宽簇数量异常（${layoutOf(stripA.clusters)}）`);
    assertTrue(sameCenters(iconCenters(stripA.clusters), testABaseline.iconCenters),
      `步骤 5：${TEST_A} 插件图标位置发生变化（当前 ${iconCenters(stripA.clusters).join('/')}，`
      + `登录时 ${testABaseline.iconCenters.join('/')}）`);
    console.log(`  - 结果：${TEST_A} 可见插件 ${aKeys.length} 项与登录时一致，排序/驻留配置逐项一致，`
      + `插件区 ${layoutOf(stripA.clusters)} 与登录时逐簇一致`);
    // 用例预期 2 的可视化断言：AI 只断言它稳定能判的「时间日期两行文本」；
    // 「间距均匀 / 没有空白空位」改由 assertPluginSpacing 用像素间距确定性校验
    assertPluginSpacing(stripA.clusters, `${TEST_A} 任务栏插件区`);
    await agent.aiAssert('屏幕底部任务栏最右侧显示两行完整文本：上一行是时间（形如 12:17），'
      + '下一行是日期（形如 2026/11/12）', { deepThink: true });
    const zoomA = await captureDockZoom(system, TEST_A, stateA.display, stripA.geom, `${TEST_A}-step5`);
    await recordShot(agent, device, `步骤5：帐户 ${TEST_A} 任务栏插件区（与登录时保持一致）`,
      `Dock1 可见插件集合与登录时完全一致，pinned/hiddenSurfaceIds 与登录时一致、collapsable 集合与已驻留部分顺序一致；插件区布局 ${layoutOf(stripA.clusters)} 与登录时逐簇一致，`
      + `可见插件 ${aKeys.length} 项`,
      [{ base64: zoomA, description: '任务栏插件区 4 倍放大：图标排列与登录时一致，没有出现 uos 新拖入的插件图标' }]);

    console.log('  - 结果：uos 从快捷面板拖入插件后，已登录帐户 testA 的任务栏插件区不受影响');
    console.log('========== 用例执行结束（已登录帐户 testA 场景） ==========');
  }, { timeout: 900000, tags: ['1504333', 'level3', 'remote'] });

  // 场景二：新帐户 testB（用例帐户 X）—— 断言其插件区为默认展示、不受 uos 拖拽设置影响
  test('1504333-【任务栏】【插件区域】快捷面板插件图标移入到任务栏后，切换其它帐户保持原有的插件图标展示（不影响）-新帐户testB', async ({ agent, device, system }) => {
    console.log('========== 用例执行开始（新帐户 testB 场景） ==========');
    assertTrue(fatal.length === 0, `前置条件未就绪：${fatal}`);

    // ---------- 步骤 1/2：确认 uos 的拖入结果仍然生效（跨 test 状态保持） ----------
    console.log('[步骤 1/2] 确认 uos 下拖入的两个插件仍处于驻留状态（此时 uos 在后台，从 dde-config 落盘存储核对）');
    const uosStore = await readOrderFromStore(system, aUser);
    for (const dragCase of DRAG_CASES) {
      // 驻留 = 已从 hiddenSurfaceIds 移除（collapsableSurfaceIds 里本来就有全部插件项，不能作为证据）
      assertTrue(uosStore.hidden.indexOf(surfaceIdOf(dragCase)) === -1,
        `步骤 1：uos 的${dragCase.display}驻留结果丢失（存储的 hiddenSurfaceIds 中又出现了该插件）`);
    }
    const before = await activeSession(system);
    console.log(`  - 当前活动帐户：${before.user}；uos 的 dde-config 存储中仍记录 ${DRAG_CASES.map((item) => item.display).join('、')}`);

    // ---------- 步骤 2/2：登录新帐户 testB，断言默认展示 ----------
    console.log(`[步骤 2/2] 登录新帐户 ${TEST_B}（用例帐户 X），断言插件区为默认展示（用例预期 3）`);
    assertTrue(await switchToUser(agent, device, system, TEST_B, TEST_PWD), `步骤 2：登录 ${TEST_B} 失败`);
    const stateB = await activeSession(system);
    assertTrue(stateB.user === TEST_B, `步骤 2：活动会话不是 ${TEST_B}（实际 ${stateB.user}）`);
    await dismissWelcome(agent, system, TEST_B, stateB.display);
    assertTrue(await ensureDesktop(agent, device, system, TEST_B, TEST_PWD, 120000), `${TEST_B} 桌面未就绪`);
    // 新帐户登录后同样等第三方托盘项注册完，再与默认基线比对
    const bPlugins = await waitPluginsSettled(system, TEST_B);
    const bKeys = bPlugins.filter((item) => item.visible).map(surfaceOf);
    // "默认"的基准取本次新建、且从未被拖拽过的 testA 首次登录状态（两者同为全新帐户，默认插件集合一致）
    assertTrue(testABaseline.keys.length > 0, '步骤 2：没有可用的默认插件集合基线（testA 未采集成功）');
    assertEqual(bKeys.slice().sort().join('、'), testABaseline.keys.slice().sort().join('、'),
      `步骤 2：${TEST_B} 可见插件集合不是默认值（当前 [${bKeys.slice().sort().join('、')}] / 默认 [${testABaseline.keys.slice().sort().join('、')}]）`);
    for (const dragCase of DRAG_CASES) {
      const item = bPlugins.filter((entry) => entry.itemKey === dragCase.itemKey)[0];
      assertTrue(item !== undefined && item.visible === false,
        `步骤 2：新帐户 ${TEST_B} 任务栏出现了${dragCase.display}，受 ${aUser} 的拖拽设置影响`);
    }
    const bOrder = await readOrder(system, TEST_B);
    // 与"同为全新帐户、从未被拖拽过"的 testA 首次登录基线比对：集合必须一致，已驻留部分的顺序必须一致
    //（collapsable 里未驻留插件之间的先后在全新帐户之间本来就可能不同，不参与比较）
    assertTrue(setEqual(bOrder.collapsable, testABaseline.order.collapsable),
      `步骤 2：${TEST_B} 的 collapsableSurfaceIds 集合不是默认值（当前 ${bOrder.collapsable.join(',')} / 默认 ${testABaseline.order.collapsable.join(',')}）`);
    assertTrue(listEqual(visibleSubsequence(bOrder.collapsable, bPlugins), visibleSubsequence(testABaseline.order.collapsable, bPlugins)),
      `步骤 2：${TEST_B} 已驻留插件在 collapsable 中的顺序不是默认值`
      + `（当前 ${visibleSubsequence(bOrder.collapsable, bPlugins).join(',')} / `
      + `默认 ${visibleSubsequence(testABaseline.order.collapsable, bPlugins).join(',')}）`);
    assertTrue(setEqual(bOrder.hidden, testABaseline.order.hidden),
      `步骤 2：${TEST_B} 的 hiddenSurfaceIds 不是默认值（当前 ${bOrder.hidden.join(',')} / 默认 ${testABaseline.order.hidden.join(',')}）`);
    const storeB = await readOrderFromStore(system, TEST_B);
    for (const dragCase of DRAG_CASES) {
      // 新帐户的 hiddenSurfaceIds 里应当仍有这两项（= 未驻留）。若被 uos 的拖拽影响，这两项会被移除。
      assertTrue(storeB.hidden.indexOf(surfaceIdOf(dragCase)) !== -1,
        `步骤 2：${TEST_B} 的 hiddenSurfaceIds 被写入了${dragCase.display}（该插件在新帐户下被错误地置为已驻留）`);
    }
    const stripB = await captureValidStrip(agent, device, system, TEST_B, TEST_PWD, stateB.display, TEST_B);
    assertEqual(stripB.clusters.length, testABaseline.clusters.length,
      `步骤 2：${TEST_B} 插件区图标簇数量与默认不一致（当前 ${stripB.clusters.length}，默认 ${testABaseline.clusters.length}）`);
    assertEqual(wideCount(stripB.clusters), 1, `步骤 2：${TEST_B} 任务栏「时间」宽簇数量异常（${layoutOf(stripB.clusters)}）`);
    assertEqual(iconCenters(stripB.clusters).length, testABaseline.iconCenters.length,
      `步骤 2：${TEST_B} 插件区非时间图标簇数量与默认不一致（当前 ${iconCenters(stripB.clusters).length}，默认 ${testABaseline.iconCenters.length}）`);
    console.log(`  - 结果：${TEST_B} 可见插件 ${bKeys.length} 项、插件区 ${layoutOf(stripB.clusters)}（${stripB.clusters.length} 簇）`
      + `与默认（${testABaseline.clusters.length} 簇）一致，拖入的两个插件均未出现`);
    // 用例预期 3 的可视化断言：同场景一，间距交给像素校验，AI 只看时间日期两行文本
    assertPluginSpacing(stripB.clusters, `${TEST_B} 任务栏插件区`);
    await agent.aiAssert('屏幕底部任务栏最右侧显示两行完整文本：上一行是时间（形如 12:17），'
      + '下一行是日期（形如 2026/11/12）', { deepThink: true });
    const zoomB = await captureDockZoom(system, TEST_B, stateB.display, stripB.geom, `${TEST_B}-step2`);
    await recordShot(agent, device, `步骤2：新帐户 ${TEST_B} 任务栏插件区（默认展示）`,
      `Dock1 可见插件集合与默认一致，hiddenSurfaceIds 与默认一致、collapsable 集合与已驻留部分顺序一致；插件区布局 ${layoutOf(stripB.clusters)} `
      + `（${stripB.clusters.length} 簇，默认 ${testABaseline.clusters.length} 簇），没有出现 uos 拖入的两个插件图标`,
      [{ base64: zoomB, description: '任务栏插件区 4 倍放大：默认插件图标排列，无 uos 新拖入的插件' }]);

    console.log('  - 结果：新帐户 testB 的任务栏插件区为默认展示，不受 uos 拖拽设置影响');
    console.log('========== 用例执行结束（新帐户 testB 场景） ==========');
  }, { timeout: 900000, tags: ['1504333', 'level3', 'remote'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    try {
      await device.releaseAllKeys();
    } catch (error) {
      console.log(`  - 释放按键失败（忽略）：${(error && error.message) || error}`);
    }
  });

  // ────────────────────────── 环境还原 ──────────────────────────

  afterAll(async ({ agent, device, system }) => {
    console.log('========== afterAll ==========');
    if (!lockOwned) {
      console.log('  - 本次实例未持有桌面锁（并发重复投递），跳过环境还原，避免打断正在执行的实例');
      return;
    }
    const issues = [];
    const step = async (name, fn) => {
      try {
        await fn();
        console.log(`  - afterAll：${name} 完成`);
      } catch (error) {
        const message = (error && error.message) || String(error);
        issues.push(`${name}：${message}`);
        console.log(`  - afterAll：${name} 失败 - ${message}`);
      }
    };

    // 1. 先激活并解锁 uos 会话（顺序关键：先切回原会话，再终止测试会话）
    await step('激活并解锁原帐户桌面', async () => {
      const uosSid = await sessionOf(system, aUser);
      assertTrue(uosSid.length > 0, `${aUser} 的 seat0 会话不存在`);
      await system.exec(`echo '${passWord}' | sudo -S loginctl activate ${uosSid}`);
      await sleep(4000);
      // 预算 100s：afterAll 整体必须压在框架默认 180s 的 hook 超时内（平台无法传 --hook-timeout）
      assertTrue(await ensureDesktopFast(agent, device, system, aUser, passWord, 100000), `${aUser} 桌面未就绪`);
    });

    // 2. 还原插件区：按初始可见性还原两个插件，并写回进入用例前的三份排序/驻留配置
    await step('还原任务栏插件区', async () => {
      for (const dragCase of DRAG_CASES) {
        const shouldBeVisible = initialVisibleKeys.indexOf(surfaceIdOf(dragCase)) !== -1;
        await setItemVisible(system, aUser, dragCase.itemKey, shouldBeVisible);
      }
      const orderNow = await readOrder(system, aUser);
      const dirty = !listEqual(orderNow.collapsable, originOrder.collapsable)
        || !listEqual(orderNow.pinned, originOrder.pinned)
        || !setEqual(orderNow.hidden, originOrder.hidden);
      if (dirty) {
        await writeOrderKey(system, 'collapsableSurfaceIds', originOrder.collapsable);
        await writeOrderKey(system, 'pinnedSurfaceIds', originOrder.pinned);
        await writeOrderKey(system, 'hiddenSurfaceIds', originOrder.hidden);
        console.log('  - 已写回进入用例前的插件排序/驻留配置，重启 dde-shell 使其生效');
        await system.exec('systemctl --user restart dde-shell@DDE');
        await sleep(12000);
        for (let attempt = 1; attempt <= 10; attempt += 1) {
          try {
            if ((await readPlugins(system, aUser)).length > 0) break;
          } catch (error) {
            console.log(`  - dde-shell 重启后第 ${attempt} 次读取插件列表失败，继续等待`);
          }
          await sleep(1500);
        }
        // dde-shell 起来后会用自己的内存模型把 collapsableSurfaceIds 再落盘一次，未驻留插件之间的先后
        // 可能被重排（1504091 实测 dnd-mode 被移回 battery 之后），因此在重启稳定后再补写一次
        const afterRestart = await readOrder(system, aUser);
        if (!listEqual(afterRestart.collapsable, originOrder.collapsable)) {
          await writeOrderKey(system, 'collapsableSurfaceIds', originOrder.collapsable);
          await sleep(2000);
          console.log('  - dde-shell 重启后重排了 collapsable，已再次写回进入用例前的顺序');
        }
      } else {
        console.log('  - 插件排序/驻留配置未变化，无需写回');
      }
      const plugins = await readPlugins(system, aUser);
      const visible = plugins.filter((item) => item.visible).map(surfaceOf);
      assertEqual(visible.slice().sort().join('、'), initialVisibleKeys.slice().sort().join('、'),
        `还原失败：插件可见集合未回到初始值（当前 [${visible.sort().join('、')}] / 初始 [${initialVisibleKeys.slice().sort().join('、')}]）`);
      const hidden = (await readOrder(system, aUser)).hidden;
      assertTrue(setEqual(hidden, originOrder.hidden),
        `还原失败：hiddenSurfaceIds 未回到初始值（当前 [${hidden.join(',')}] / 初始 [${originOrder.hidden.join(',')}]）`);
    });

    // 3. 注销并删除 testA / testB
    await step('注销并删除测试帐户', async () => {
      for (const user of [TEST_A, TEST_B]) {
        const sid = await sessionOf(system, user);
        if (sid.length > 0) {
          await system.exec(`echo '${passWord}' | sudo -S loginctl terminate-session ${sid}`);
          await sleep(2500);
        }
        for (let i = 0; i < 5; i++) {
          await system.exec(`echo '${passWord}' | sudo -S sh -c 'pkill -9 -u ${user}; true'`);
          await sleep(1500);
          await system.exec(`echo '${passWord}' | sudo -S userdel -r ${user} 2>/dev/null; true`);
          forgetUid(user);
          const left = String((await system.exec(`id -u ${user} 2>/dev/null || true`)).stdout || '').trim();
          if (left.length === 0) break;
        }
        const left = String((await system.exec(`id -u ${user} 2>/dev/null || true`)).stdout || '').trim();
        assertTrue(left.length === 0, `帐户 ${user} 删除失败（uid=${left}）`);
      }
    });

    // 4. 复核环境已回到初始状态
    await step('复核初始环境', async () => {
      const state = await activeSession(system);
      assertTrue(state.user === aUser, `活动会话不是 ${aUser}（实际 ${state.user}）`);
      const plugins = await readPlugins(system, aUser);
      const visible = plugins.filter((item) => item.visible).map(surfaceOf).sort();
      const expected = initialVisibleKeys.slice().sort();
      assertTrue(visible.join('、') === expected.join('、'),
        `插件可见集合未恢复：当前 [${visible.join('、')}] / 初始 [${expected.join('、')}]`);
      const order = await readOrder(system, aUser);
      // collapsable 里既有已驻留插件也有未驻留插件，未驻留插件之间的先后会 dde-shell 被重排，
      // 因此严格比对"已驻留插件的相对顺序"，pinned/hidden 仍按集合严格比对
      const visibleOrder = (list) => list.filter((value) => {
        const matched = plugins.filter((item) => surfaceOf(item) === value)[0];
        return Boolean(matched) && matched.visible;
      });
      assertTrue(listEqual(visibleOrder(order.collapsable), visibleOrder(originOrder.collapsable)),
        `已驻留插件在 collapsable 中的先后未恢复（当前 ${visibleOrder(order.collapsable).join(',')} / `
        + `初始 ${visibleOrder(originOrder.collapsable).join(',')}）`);
      assertTrue(listEqual(order.pinned, originOrder.pinned), 'pinnedSurfaceIds 未恢复到初始值');
      assertTrue(setEqual(order.hidden, originOrder.hidden),
        `hiddenSurfaceIds 未恢复到初始值（当前 [${order.hidden.join(',')}]）`);
      // 像素复核只在"用例起点 = 初始可见集合"时才有意义（初始就有测试插件驻留时，拖拽前的基线并不等于初始状态）
      if (baselineClusters.length > 0 && setEqual(caseVisibleKeys, initialVisibleKeys)) {
        const strip = await captureStrip(system, aUser, state.display);
        assertEqual(strip.clusters.length, baselineClusters.length,
          `任务栏插件区与基线不一致（当前 ${layoutOf(strip.clusters)} / 基线 ${baselineLayout}）`);
        assertTrue(wideCount(strip.clusters) === 1, `任务栏插件区缺少「时间」宽簇（${layoutOf(strip.clusters)}）`);
      } else {
        console.log('  - 跳过像素复核（未采集到基线，或初始状态本身就驻留了测试插件），以插件列表与配置为准');
      }
    });

    // 5. 清理临时文件并释放并发锁
    await step('清理临时文件', async () => {
      await system.exec(`rm -f /tmp/midscene-1504333-* 2>/dev/null; true`);
      await system.exec(`echo '${passWord}' | sudo -S rm -f /tmp/midscene-1504333-* 2>/dev/null; true`);
      await releaseLock(system);
    });

    assertTrue(issues.length === 0, `afterAll 环境还原失败：${issues.join('；')}`);
    console.log('========== afterAll 结束 ==========');
  });
});
