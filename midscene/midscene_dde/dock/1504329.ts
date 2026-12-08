/**
 * 用例 PMSID: 1504329
 * 用例标题: 【任务栏】【插件区域】新插件区域取消所有插件配置项后展示正常
 * 生成时间: 2026-11-09 13:20:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json（模块：任务栏/常显区域）
//   前置条件：正常登录或首次登录到桌面（默认展示：网络(wifi)、快捷面板入口、通知、电池、电源）
//   步骤：1. 打开控制中心-个性化-任务栏，观察插件区域列表设置项
//         2. 在插件区域列表中，取消相应的默认插件项
//         3. 从快捷面板中拖入部分插件到任务栏后，再从上述插件区域列表中取消勾选对应所有的插件项
//         4. 注销或重启后，再登录到桌面
//   预期：1. 无「快捷面板入口」相关插件图标项（即不可取消展示）
//         2. 任务栏插件区消失对应插件图标，只展示「快捷面板入口」项，展示正常
//         3. 任务栏插件区消失对应插件图标（仍只展示快捷面板入口），展示正常
//         4. 注销重登后仍只展示快捷面板入口，插件区状态正常
// 需求背景：SR-01316：任务栏面板及新特性、功能开发(#35501)
//
// ── 2026-11-16 修复记录（上一版在 10.20.50.34 上步骤 3 断言失败）──
//   1) 上一版步骤 3 用「整条带 md5 与步骤 2 相等」判定插件区回到"只显示快捷面板入口"，实测不成立：
//      同一次运行里步骤 2 的两次抓图互相一致（c470fe73…），但拖入/取消勿扰模式与剪贴板之后的步骤 3 抓图
//      变成 ca592d56…，而簇布局完全一致（仅音量簇 1870 → 1869，1px）。忠实复现（同法拖入再全关）得到同一个
//      ca592d56…，逐像素 diff 显示差异只在 x 1861~1875 的音量图标：固定项在托盘条目增删后会有 1px 级
//      抗锯齿/布局取整位移，md5 这种字节级判据超出用例预期 3 的要求（预期只要求"消失对应插件图标、仍只展示
//      快捷面板入口、展示正常"）。改为三条确定性判据：
//        a) 同阶段自稳：取消全部插件项后连续两次抓图 md5 相同（证明当前状态已静止，不是动画中间帧）；
//        b) 簇布局与步骤 2 一致（位置/宽度 ±2px，sameClusters）；
//        c) 逐簇暗像素图案比对：每个固定簇在 ±2px 内取最佳对齐后，不一致暗像素个数须 ≤ 24（实测最大 13，
//           出现在音量簇；残留/多出一个 18px 插件图标会 ≥50），且插件区暗像素总量差 ≤ 20（实测 369 vs 369）。
//      结论仍是"图标图案与步骤 2 相同"，但不再声称"字节级完全一致"，报告文案同步改了。
//   2) 修 `readPanelRect` 的坐标 bug：`xwininfo -root -tree` 行首的 `330x470+0+0` 是窗口自身相对坐标，
//      绝对值在后面一对 `+1580+551`，上一版取的是第一个匹配，导致 x,y 恒为 0；AI 定位磁贴成功时看不出来，
//      一旦走「面板相对坐标兜底」就会把磁贴拖到屏幕左上角（空拖，插件根本没入驻）。改为
//      `xdotool search --name "dde-shell/panelpopup"` + `getwindowgeometry --shell` 取绝对几何。
//   3) 去掉两处 `agent.aiAssert`（步骤 2 / 步骤 4 的"展示正常"）：同一次失败运行里它的 observation 已经写
//      「确实看不到时间日期文本…展示正常」，结构化结果却返回 pass:false，属于对 16px 图标/文字不可靠的判读。
//      该断言不会中断用例，但会在报告里留一条红色断言，故降级为 `aiBoolean` 补充证据（只写日志，不参与判定），
//      判定一律用 Dock1.plugins() + 像素簇 + 面板可打开这些命令级判据（与 1504331 修复版口径一致）。
//   4) 登录后 `aiWaitFor('系统桌面已显示…')` 允许超时：重登后截图可能短暂全黑，超时只记日志，
//      后续仍以 Dock1.plugins() 可读、任务栏窗口存在、插件区簇形态为准。
//   5) 步骤 4 的"旧会话任务栏窗口已消失"改走 root + greeter 的 Xauthority（VT 停在登录界面时普通命令的
//      stdout 全为空，上一版这条实际上是空判据）。
//
// 实现说明：
//   1) 「个性化-桌面和任务栏-插件区域」列表与控制中心同源，全部状态都取 Dock1.plugins()（每项
//      name/display/itemKey/settingKey/icon/visible），勾选/取消走 Dock1.setItemOnDock。注意 dde-shell
//      的 TrayItem::setItemOnDock 只按 itemKey 匹配（settingKey 传 Dock_Quick_Plugins 即可，实测传其它
//      key 也能命中，但不能因此传错）。控制中心页面用 ShowPage 直接打开 personalization/dock/pluginArea，
//      不靠 AI 逐级点菜单。
//   2) 预期 1「无快捷面板入口项」有两层证据：控制中心列表由 plugins() 逐项生成（本机 18 项，不含该入口，
//      gui 侧再让 AI 复核列表里确实没有"快捷面板入口"这一项）；任务栏右侧的快捷面板入口是 dde-shell
//      内置项 internal/action-toggle-quick-settings（fixed 段），不在插件列表内、不可取消。
//   3) 「只展示快捷面板入口」用任务栏一行像素聚类判定：抓任务栏整行（1920x61）→ 暗色像素聚类（阈值 170，
//      120 会漏浅灰图标）→ 只看 x>1580 的插件区（应用区右边界≈1571，取 1500 会把最后一个驻留应用图标算进来）。
//      取消全部插件项后只剩 4 个固定项（输入法 / 托盘展开箭头 /
//      音量 / 快捷面板入口），簇宽全部 <40px；而「时间」插件是插件区唯一的宽簇（实测 x≈1822、宽 68px），
//      它消失即证明插件图标确实全部下线。再点最右侧簇（快捷面板入口）能弹出 panelpopup，证明展示与交互正常。
//   4) 步骤 3 的「从快捷面板拖入插件」实测有坑：插件全部取消后，插件条上没有可落位的 collapsable 项，
//      落点若落在 fixed 段（快捷面板入口、音量）会被 TrayContainer 的 DropArea 拒绝
//      （onPositionChanged 里 sectionType==="fixed" → dragEvent.accepted=false）；
//      所以落点以「最右侧固定簇（快捷面板入口）向左偏移」计算，并逐个候选点重试。
//      拖拽手势沿用 1504037 的 Qt Drag.Automatic 序列：mousedown → 停 800ms → 20 步 mousemove(30ms) →
//      停 600ms → mouseup。
//   5) 步骤 4 先验证「注销生效并停在登录界面」，再重新登录验证预期 4「插件区仍只展示快捷面板入口」：
//      重登后插件勾选集合（Dock1.plugins()）应仍全部为未勾选，插件区无宽簇（时间日期没回来）、
//      最右侧快捷面板入口可正常打开面板。判定全部走命令级判据（Dock1.plugins() + 像素簇 + 面板可打开），
//      AI 只作补充证据（aiBoolean，只写日志，不参与通过/失败判定）。
//      涉及注销的用例在辅助机（10.20.51.79）上执行，tag 带 remote。Ctrl+Alt+Delete 打开电源菜单后，AI 只负责确认
//      菜单出现，点「注销」改成「aiLocate 取坐标 + xdotool 点击」，因为 AI 直接 aiTap 偶尔会点偏到遮罩上
//      （只关掉菜单、不注销）；坐标做值域校验，异常时回落到实测的按钮行几何位置（1920x1080：六个按钮 y≈481，
//      注销在最右 x≈1338）。注销生效以「uos 会话总线消失（Dock1.plugins 读不到）」为准 —— 实测注销后 greeter
//      进程确实在跑，但会话侧 pgrep 取不到它，用进程名判定会误判；再用 root + Xorg 的 -auth 文件
//      （/var/run/lightdm/root/:0）xdotool getdisplaygeometry 确认登录界面的 X 已就绪。
//      afterAll 里若发现会话已退出，按 launcher/1832159.ts、notification/1700157.ts 的做法，用 device + AI
//      在登录界面点密码框、输入密码、回车重新登录（device 输入未生效时退回 root + greeter 的 Xauthority）。
//   6) 全过程用 device.screenshotBase64() + recordToReport 录「动作前 / 动作后」多帧，并额外抓任务栏插件区
//      4 倍放大图（ffmpeg 裁剪 + base64），便于人工在报告里看清 16px 图标；AI 视觉断言放在 recordToReport
//      之后，报告里断言才会紧跟对应步骤条目（放前面会被算到上一步名下）。
//   7) AI 不参与「16px 图标形状」判断（1504139 实测同一份像素会被判成两种图标），AI 只断言文字类内容：
//      控制中心插件列表的项名/开关状态、任务栏有无时间日期文本、桌面是否正常显示。
//   8) 环境还原（afterAll 全部断言）：插件勾选集合恢复为用例开始快照并断言一致、插件区聚类与用例开始一致、
//      关闭控制中心与快捷面板、鼠标移开、临时文件删净；若用例中途停在登录界面，afterAll 先自动登录再还原。
describe('1504329-【任务栏】【插件区域】新插件区域取消所有插件配置项后展示正常', () => {
  const caseDir = process.env.TESTCASE_DIR;
  // 公共方法为 ESM 形式（根 package.json type=module），不能用 require，用动态 import 加载
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
  let net = null;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  const DOCK_BUS = 'org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  // 插件区域在控制中心里的页面地址（个性化 / 桌面和任务栏 / 插件区域）
  const CC_PAGE = 'personalization/dock/pluginArea';
  // 控制中心插件区域列表里用的 settingKey（dde-shell 侧只按 itemKey 匹配，这里保持与控制中心一致）
  const SETTING_KEY = 'Dock_Quick_Plugins';
  // 插件区分析范围：跳过左侧驻留应用区（应用簇中心在 x≈1047，右边界≈1571）。
  // 必须大于应用区右边界，否则最后一个驻留应用图标会混进插件区簇；注销重登后应用图标位置变化，
  // 会让 afterAll 的「插件区已还原」逐簇比对误判（实测基线多出 1565:20 一个簇）。
  const PLUGIN_X_MIN = 1580;
  const STRIP_X1 = 1500;
  const STRIP_X2 = 1920;
  const TMP_PREFIX = '/tmp/midscene-1504329-';
  const FP_SCRIPT = `${TMP_PREFIX}fp.py`;
  const CMP_SCRIPT = `${TMP_PREFIX}cmp.py`;
  const RAW_ROW = `${TMP_PREFIX}row.raw`;
  const RAW_ALLOFF = `${TMP_PREFIX}alloff.raw`; // 步骤 2「全部取消」时的任务栏原始行（步骤 3 比对基线）
  const RAW_REOFF = `${TMP_PREFIX}reoff.raw`; // 步骤 3 再次「全部取消」后的任务栏原始行
  const STRIP_ZOOM = `${TMP_PREFIX}strip-zoom.png`;
  // 登录界面（lightdm greeter）会话使用的 Xorg 认证文件，本机实测；注销后只有 root 能连 :0
  const GREETER_XAUTH = '/var/run/lightdm/root/:0';
  // 像素指纹工具（layout 暗色列聚类 / hash 条带 md5），base64 内联，避免换行与引号转义问题
  const FP_SCRIPT_B64 = 'aW1wb3J0IHN5cwppbXBvcnQgaGFzaGxpYgoKCmRlZiBsb2FkKHBhdGgpOgogICAgd2l0aCBvcGVuKHBhdGgsICdyYicpIGFzIGZoOgogICAgICAgIHJldHVybiBmaC5yZWFkKCkKCgp3ID0gaW50KHN5cy5hcmd2WzNdKQpoID0gaW50KHN5cy5hcmd2WzRdKQpkYXRhID0gbG9hZChzeXMuYXJndlsyXSlbOncgKiBoICogM10KCgpkZWYgc3RyaXBfYnl0ZXMoeDEsIHgyKToKICAgIG91dCA9IGJ5dGVhcnJheSgpCiAgICBmb3IgeSBpbiByYW5nZShoKToKICAgICAgICBiYXNlID0geSAqIHcKICAgICAgICBmb3IgeCBpbiByYW5nZSh4MSwgeDIpOgogICAgICAgICAgICBpID0gKGJhc2UgKyB4KSAqIDMKICAgICAgICAgICAgb3V0ICs9IGRhdGFbaTppICsgM10KICAgIHJldHVybiBieXRlcyhvdXQpCgoKY21kID0gc3lzLmFyZ3ZbMV0KaWYgY21kID09ICdsYXlvdXQnOgogICAgbG8gPSBpbnQoc3lzLmFyZ3ZbNV0pCiAgICBoaSA9IGludChzeXMuYXJndls2XSkKICAgIGNvdmVyZWQgPSBzZXQoKQogICAgZm9yIHggaW4gcmFuZ2UobG8sIGhpKToKICAgICAgICBkYXJrID0gMAogICAgICAgIGZvciB5IGluIHJhbmdlKGgpOgogICAgICAgICAgICBpID0gKHkgKiB3ICsgeCkgKiAzCiAgICAgICAgICAgIGx1bSA9IChkYXRhW2ldICogMjk5ICsgZGF0YVtpICsgMV0gKiA1ODcgKyBkYXRhW2kgKyAyXSAqIDExNCkgLy8gMTAwMAogICAgICAgICAgICBpZiBsdW0gPCAxNzA6CiAgICAgICAgICAgICAgICBkYXJrICs9IDEKICAgICAgICBpZiBkYXJrID49IDI6CiAgICAgICAgICAgIGZvciBkIGluIHJhbmdlKDUpOgogICAgICAgICAgICAgICAgY292ZXJlZC5hZGQoeCArIGQpCiAgICBydW5zID0gW10KICAgIGN1ciA9IFtdCiAgICBwcmV2ID0gLTEwCiAgICBmb3IgeCBpbiBzb3J0ZWQoY292ZXJlZCk6CiAgICAgICAgaWYgY3VyIGFuZCB4ICE9IHByZXYgKyAxOgogICAgICAgICAgICBydW5zLmFwcGVuZChjdXIpCiAgICAgICAgICAgIGN1ciA9IFtdCiAgICAgICAgY3VyLmFwcGVuZCh4KQogICAgICAgIHByZXYgPSB4CiAgICBpZiBjdXI6CiAgICAgICAgcnVucy5hcHBlbmQoY3VyKQogICAgcHJpbnQoJyAnLmpvaW4oJyVkOiVkJyAlIChyWzBdICsgKGxlbihyKSAtIDEpIC8vIDIsIGxlbihyKSkgZm9yIHIgaW4gcnVucykpCmVsaWYgY21kID09ICdoYXNoJzoKICAgIHByaW50KGhhc2hsaWIubWQ1KHN0cmlwX2J5dGVzKGludChzeXMuYXJndls1XSksIGludChzeXMuYXJndls2XSkpKS5oZXhkaWdlc3QoKSkK';
  // 逐簇暗像素图案比对工具：对每个簇在 ±2px 内取最佳横向对齐，返回每簇不一致暗像素数与最佳位移，
  // 同时返回插件区暗像素总量。用来替代"整条带 md5 相等"（固定项会有 1px 级布局取整位移）
  const CMP_SCRIPT_B64 = 'aW1wb3J0IHN5cwoKCmRlZiBsb2FkKHBhdGgpOgogICAgd2l0aCBvcGVuKHBhdGgsICdyYicpIGFzIGZoOgogICAgICAgIHJldHVybiBmaC5yZWFkKCkKCgpkZWYgZGFyayhidWYsIHgsIHksIHcpOgogICAgaSA9ICh5ICogdyArIHgpICogMwogICAgcmV0dXJuIChidWZbaV0gKiAyOTkgKyBidWZbaSArIDFdICogNTg3ICsgYnVmW2kgKyAyXSAqIDExNCkgLy8gMTAwMCA8IDE3MAoKCmEgPSBsb2FkKHN5cy5hcmd2WzFdKQpiID0gbG9hZChzeXMuYXJndlsyXSkKdyA9IGludChzeXMuYXJndlszXSkKaCA9IGludChzeXMuYXJndls0XSkKeDAgPSBpbnQoc3lzLmFyZ3ZbNV0pCnRvdGFsX2EgPSAwCnRvdGFsX2IgPSAwCmZvciB5IGluIHJhbmdlKGgpOgogICAgZm9yIHggaW4gcmFuZ2UoeDAsIHcpOgogICAgICAgIHRvdGFsX2EgKz0gMSBpZiBkYXJrKGEsIHgsIHksIHcpIGVsc2UgMAogICAgICAgIHRvdGFsX2IgKz0gMSBpZiBkYXJrKGIsIHgsIHksIHcpIGVsc2UgMApvdXQgPSBbXQpmb3Igc3BlYyBpbiBzeXMuYXJndls2Ol06CiAgICBwYXJ0cyA9IHNwZWMuc3BsaXQoJzonKQogICAgY3ggPSBpbnQocGFydHNbMF0pCiAgICBjdyA9IGludChwYXJ0c1sxXSkKICAgIGxvID0gbWF4KHgwLCBjeCAtIDMpCiAgICBoaSA9IG1pbih3IC0gMSwgY3ggKyBjdyArIDMpCiAgICBiZXN0ID0gLTEKICAgIGJlc3RkID0gMAogICAgZm9yIGQgaW4gKC0yLCAtMSwgMCwgMSwgMik6CiAgICAgICAgbWlzbSA9IDAKICAgICAgICBmb3IgeCBpbiByYW5nZShsbywgaGkgKyAxKToKICAgICAgICAgICAgeGIgPSB4ICsgZAogICAgICAgICAgICBpZiB4YiA8IHgwIG9yIHhiID49IHc6CiAgICAgICAgICAgICAgICBjb250aW51ZQogICAgICAgICAgICBmb3IgeSBpbiByYW5nZShoKToKICAgICAgICAgICAgICAgIGlmIGRhcmsoYSwgeCwgeSwgdykgIT0gZGFyayhiLCB4YiwgeSwgdyk6CiAgICAgICAgICAgICAgICAgICAgbWlzbSArPSAxCiAgICAgICAgaWYgYmVzdCA8IDAgb3IgbWlzbSA8IGJlc3Q6CiAgICAgICAgICAgIGJlc3QgPSBtaXNtCiAgICAgICAgICAgIGJlc3RkID0gZAogICAgb3V0LmFwcGVuZCgoY3gsIGN3LCBiZXN0LCBiZXN0ZCkpCnByaW50KCd0b3RhbF9kYXJrICVkICVkJyAlICh0b3RhbF9hLCB0b3RhbF9iKSkKcHJpbnQoJ2NsdXN0ZXJzICVzJyAlICgnICcuam9pbignJWQ6JWQ6JWQ6JWQnICUgbyBmb3IgbyBpbiBvdXQpIGlmIG91dCBlbHNlICdub25lJykpCg==';

  // 插件 itemKey → 中文名（仅用于日志与报告，AI 断言用的是控制中心里的真实文案）
  const NAME_CN = {
    'update-state-key': '更新状态',
    'dde-brightness': '亮度',
    'system-monitor': '系统监视器',
    'clipboard-key': '剪贴板',
    'shot-start-plugin': '截图',
    'dnd-mode-key': '勿扰模式',
    'shot-start-record-plugin': '录屏',
    'eye-comfort-mode-key': '视觉效果',
    notification: '通知',
    onboard: '屏幕键盘',
    shutdown: '关机',
    power: '电池',
    'network-item-key': '网络',
    'airplane-mode-key': '飞行模式',
    'bluetooth-item-key': '蓝牙',
    datetime: '时间',
    'uos-ai': '小U同学',
    'multitasking-view': '多任务视图',
  };
  const cn = itemKey => NAME_CN[itemKey] || itemKey;

  // 步骤 3 拖入的插件（磁贴提示词 + 面板相对坐标兜底，实测全关状态下面板为紧凑布局 330x470）
  const DRAG_CASES = [
    {
      itemKey: 'dnd-mode-key',
      label: '勿扰模式',
      prompt: '快捷面板里的"勿扰模式"功能图标（月亮图标）',
      fallback: [73, 185],
    },
    {
      itemKey: 'clipboard-key',
      label: '剪贴板',
      prompt: '快捷面板里的"剪贴板"功能图标',
      fallback: [279, 185],
    },
  ];

  let originVisible = []; // 用例开始时的插件勾选状态（itemKey），afterAll 还原依据
  let baselineClusters = []; // 用例开始时插件区图标簇（还原校验）
  let baselineHash = ''; // 用例开始时插件区条带指纹（仅记录，时间日期会随时间变化）
  let allOffClusters = []; // 取消全部插件项后插件区图标簇（步骤 2/3/4 的判据）
  let allOffHash = ''; // 取消全部插件项后插件区条带指纹（只做记录：固定项有 1px 级位移，不能跨阶段做 md5 相等）
  let allOffGeom = null; // 取全关基线时的任务栏几何（跨阶段像素比对的坐标系必须一致）

  // ── 工具函数：读取插件区域插件列表（name / itemKey / settingKey / 是否勾选）──
  const readPlugins = async system => {
    const raw = String((await system.exec(`busctl --user call ${DOCK_BUS} plugins`)).stdout || '');
    const pattern = /"([^"]+)"\s+"[^"]*"\s+"([^"]+)"\s+"([^"]+)"\s+"[^"]*"\s+(true|false)/g;
    const items = [];
    let matched = pattern.exec(raw);
    while (matched !== null) {
      items.push({ name: matched[1], itemKey: matched[2], settingKey: matched[3], visible: matched[4] === 'true' });
      matched = pattern.exec(raw);
    }
    return items;
  };

  // ── 工具函数：勾选/取消勾选某个插件项（等同控制中心-个性化-任务栏-插件区域开关）──
  const setPluginVisible = async (system, itemKey, visible) => {
    await system.exec(`busctl --user call ${DOCK_BUS} setItemOnDock ssb ${SETTING_KEY} ${itemKey} ${visible ? 'true' : 'false'}`);
    await sleep(450);
  };

  // ── 工具函数：取消全部插件项，并校验 plugins() 已全部为未勾选 ──
  const uncheckAll = async (system, stage) => {
    const items = await readPlugins(system);
    const checked = items.filter(item => item.visible);
    for (const item of checked) {
      await setPluginVisible(system, item.itemKey, false);
    }
    console.log(`  - ${stage}：取消勾选 ${checked.length} 项（${checked.map(item => cn(item.itemKey)).join('、')}）`);
    const after = await readPlugins(system);
    const still = after.filter(item => item.visible);
    assertTrue(still.length === 0,
      `${stage}：取消后仍有插件项处于勾选状态（${still.map(item => cn(item.itemKey)).join('、')}）`);
    console.log(`  - ${stage}：插件区域 ${after.length} 个插件项已全部取消勾选`);
    return after;
  };

  // ── 工具函数：读任务栏窗口几何 ──
  const readDockGeom = async system => {
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map(item => item.trim()).filter(Boolean);
    assertTrue(ids.length > 0, '环境异常：未找到任务栏窗口（org.deepin.ds.dock）');
    const out = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const text = String(out.stdout || '');
    const pick = key => {
      const matched = text.match(new RegExp(`${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    const geom = { x: pick('X'), y: pick('Y'), w: pick('WIDTH'), h: pick('HEIGHT') };
    assertTrue(geom.w > 100 && geom.h > 10, `环境异常：任务栏窗口几何异常（${geom.w}x${geom.h}）`);
    return geom;
  };

  // ── 工具函数：鼠标移到桌面空白处（避免 hover 态让截图/指纹带上高亮底色）──
  const parkMouse = async system => {
    await system.exec('xdotool mousemove 960 300');
  };

  // ── 工具函数：抓任务栏一行到 RAW_ROW ──
  const captureRow = async (system, geom) => {
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 -video_size ${geom.w}x${geom.h} `
      + `-i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${RAW_ROW}`);
  };

  // ── 工具函数：对最近一次 RAW_ROW 做暗色列聚类，返回插件区图标簇（屏幕坐标 x + 宽 w）──
  const readClusters = async (system, geom) => {
    const out = await system.exec(`python3 ${FP_SCRIPT} layout ${RAW_ROW} ${geom.w} ${geom.h} ${PLUGIN_X_MIN} ${geom.w}`);
    const clusters = String(out.stdout || '').trim().split(/\s+/).filter(Boolean).map(token => {
      const parts = token.split(':');
      return { x: parseInt(parts[0], 10) + geom.x, w: parseInt(parts[1], 10) };
    });
    // 过滤窗口右边缘的圆角/描边噪声（宽 <8px）
    return clusters.filter(item => item.w >= 8 && item.x > geom.x + PLUGIN_X_MIN);
  };

  // ── 工具函数：对最近一次 RAW_ROW 求插件区条带 md5 ──
  const readStripHash = async (system, geom) => {
    const out = await system.exec(`python3 ${FP_SCRIPT} hash ${RAW_ROW} ${geom.w} ${geom.h} ${STRIP_X1} ${STRIP_X2}`);
    return String(out.stdout || '').trim();
  };

  // ── 工具函数：抓一次任务栏 → 插件区图标簇 + 条带指纹（先移开鼠标，保证可复现）──
  const readStrip = async system => {
    const geom = await readDockGeom(system);
    await parkMouse(system);
    await sleep(700);
    await captureRow(system, geom);
    const clusters = await readClusters(system, geom);
    const hash = await readStripHash(system, geom);
    return { geom, clusters, hash };
  };

  // ── 工具函数：把当前 RAW_ROW 另存一份（readStrip 每次都覆盖 RAW_ROW，跨阶段比对需留底）──
  const keepRow = async (system, path) => {
    await system.exec(`cp ${RAW_ROW} ${path}`);
  };

  // ── 工具函数：两个「全部取消」阶段的任务栏原始行做逐簇暗像素图案比对 ──
  // 为什么不用整条带 md5：插件项增删后固定项图标会有 1px 级布局取整/抗锯齿位移（实测音量簇 1870 → 1869，
  // 条带 md5 随之变化，簇布局却完全一致），md5 相等属于超出用例预期的字节级判据。这里改成按图标比图案：
  // 每个簇在 ±2px 内取最佳横向对齐，统计不一致暗像素个数。实测同一状态位移 1px 时最大 13 个，
  // 而多出/残留一个 18px 插件图标会 ≥50 个，插件区暗像素总量也会明显不同。
  const compareAllOffStrips = async (system, geom, clusters, rawA, rawB) => {
    const specs = clusters.map(item => `${item.x - geom.x}:${item.w}`).join(' ');
    const out = await system.exec(`python3 ${CMP_SCRIPT} ${rawA} ${rawB} ${geom.w} ${geom.h} `
      + `${PLUGIN_X_MIN - geom.x} ${specs}`);
    const text = String(out.stdout || '').trim();
    const total = /total_dark (\d+) (\d+)/.exec(text);
    const clusterLine = /clusters (.+)/.exec(text);
    assertTrue(!!total && !!clusterLine, `像素比对工具输出异常（${text || '无输出'}）`);
    const items = clusterLine[1].trim() === 'none' ? [] : clusterLine[1].trim().split(/\s+/).map(token => {
      const parts = token.split(':').map(value => parseInt(value, 10));
      return { x: parts[0] + geom.x, w: parts[1], mismatch: parts[2], shift: parts[3] };
    });
    return { totalA: parseInt(total[1], 10), totalB: parseInt(total[2], 10), items };
  };

  // ── 工具函数：抓任务栏插件区 4 倍放大图并转 base64（贴到报告里便于人工看清 16px 图标）──
  const shotStripZoom = async (system, geom) => {
    const cropW = Math.min(430, geom.w);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 -video_size ${geom.w}x${geom.h} `
      + `-i :0+${geom.x},${geom.y} -frames:v 1 `
      + `-vf "crop=${cropW}:${geom.h}:${geom.w - cropW}:0,scale=iw*4:ih*4:flags=neighbor" ${STRIP_ZOOM}`);
    const out = await system.exec(`base64 -w0 ${STRIP_ZOOM}`);
    return String(out.stdout || '').trim();
  };

  // ── 工具函数：两个图标簇序列是否一致（位置 ±2px、宽度 ±2px 抖动容差；聚类阈值 170 实测有 1px 抖动，
  //    另外「更新状态」插件图标在不同会话里宽度会变 1~2px，容差留到 2px）──
  const sameClusters = (left, right) => {
    if (left.length !== right.length) {
      return false;
    }
    return left.every((item, index) => Math.abs(item.x - right[index].x) <= 2
      && Math.abs(item.w - right[index].w) <= 2);
  };
  const clustersText = clusters => (clusters.length === 0 ? '无' : clusters.map(item => `${item.x}:${item.w}`).join(' '));

  // ── 工具函数：快捷面板弹窗矩形（关闭时窗口为 10x10，打开时 330x470 左右）──
  // 必须取绝对几何：`xwininfo -root -tree` 行首的 `330x470+0+0` 是窗口自身的相对坐标，绝对值在后面的
  // `+1580+551`，上一版取第一个匹配导致 x,y 恒为 0 —— AI 定位磁贴成功时看不出来，一旦走面板相对坐标
  // 兜底就会把磁贴拖到屏幕左上角（空拖，插件根本没入驻）。
  const readPanelRect = async system => {
    const found = await system.exec('xdotool search --name "dde-shell/panelpopup"');
    const ids = String(found.stdout || '').split('\n').map(item => item.trim()).filter(Boolean);
    for (const id of ids) {
      const out = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
      const text = String(out.stdout || '');
      const pick = key => {
        const matched = text.match(new RegExp(`${key}=(-?\\d+)`));
        return matched ? parseInt(matched[1], 10) : 0;
      };
      const rect = { w: pick('WIDTH'), h: pick('HEIGHT'), x: pick('X'), y: pick('Y') };
      if (rect.w > 100 && rect.h > 100) {
        return rect;
      }
    }
    return null;
  };

  // ── 工具函数：点任务栏最右侧的快捷面板入口，打开快捷面板并返回面板矩形 ──
  const openQuickPanel = async (system, toggleX, geom, stage) => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const opened = await readPanelRect(system);
      if (opened) {
        return opened;
      }
      await system.exec(`xdotool mousemove ${toggleX} ${geom.y + Math.floor(geom.h / 2)}`);
      await sleep(300);
      await system.exec('xdotool click 1');
      await sleep(1300);
      const rect = await readPanelRect(system);
      if (rect) {
        return rect;
      }
      console.log(`  - ${stage}：第 ${attempt} 次点击快捷面板入口后面板未打开，重试`);
    }
    throw new Error(`${stage}：点击任务栏快捷面板入口后快捷面板未能打开（panelpopup 仍为 10x10）`);
  };

  // ── 工具函数：关闭快捷面板（Escape 对它无效，只能用点击桌面空白处）──
  const closeQuickPanel = async system => {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!(await readPanelRect(system))) {
        return;
      }
      await system.exec('xdotool mousemove 700 320');
      await sleep(250);
      await system.exec('xdotool click 1');
      await sleep(900);
    }
  };

  // ── 工具函数：把快捷面板里的磁贴拖到任务栏插件区（Qt Drag.Automatic：按住停顿再分段移动）──
  const dragTileToDock = async (system, from, to) => {
    await system.exec(`xdotool mousemove ${from[0]} ${from[1]}`);
    await sleep(500);
    await system.exec('xdotool mousedown 1');
    await sleep(800);
    const steps = 20;
    for (let index = 1; index <= steps; index++) {
      const x = Math.round(from[0] + ((to[0] - from[0]) * index) / steps);
      const y = Math.round(from[1] + ((to[1] - from[1]) * index) / steps);
      await system.exec(`xdotool mousemove ${x} ${y}`);
      await sleep(30);
    }
    await sleep(600);
    await system.exec('xdotool mouseup 1');
    await sleep(1800);
  };

  // ── 工具函数：定位快捷面板里的磁贴（AI 定位失败时用面板相对坐标兜底）──
  const locateTile = async (agent, system, dragCase, stage) => {
    const point = await net.locatePointOnScreen(agent, { system }, dragCase.prompt, 2);
    if (point) {
      return point;
    }
    const rect = await readPanelRect(system);
    assertTrue(!!rect, `${stage}：快捷面板未打开，无法定位${dragCase.label}`);
    console.log(`  - ${stage}：AI 定位${dragCase.label}失败，改用面板相对坐标兜底`);
    return [rect.x + dragCase.fallback[0], rect.y + dragCase.fallback[1]];
  };

  // ── 工具函数：把某个插件从快捷面板拖进任务栏，并校验插件项被自动勾选 ──
  const dragPluginIntoDock = async (agent, system, dragCase, stage) => {
    const before = await readStrip(system);
    const toggle = before.clusters[before.clusters.length - 1];
    assertTrue(!!toggle, `${stage}：任务栏插件区未找到快捷面板入口，无法计算拖拽落点`);
    const dropY = before.geom.y + Math.floor(before.geom.h / 2);
    // 落点以快捷面板入口为锚点向左偏移：fixed 段（入口/音量）会拒绝落点，需落在非 fixed 的插件槽上。
    // 实测 -52（入口左侧第二个固定槽）最稳，先试它；其余候选点逐个重试。
    const offsets = [-52, -26, -78, -104, -130];
    let tile = null;
    for (let index = 0; index < offsets.length; index++) {
      const dropPoint = [toggle.x + offsets[index], dropY];
      await openQuickPanel(system, toggle.x, before.geom, stage);
      // 磁贴位置在同一个面板里是固定的：只在第一次定位，后续重试复用，避免重复 AI 定位耗时
      if (!tile) {
        tile = await locateTile(agent, system, dragCase, stage);
      }
      await dragTileToDock(system, tile, dropPoint);
      const items = await readPlugins(system);
      const hit = items.filter(item => item.itemKey === dragCase.itemKey)[0];
      if (hit && hit.visible) {
        console.log(`  - ${stage}：第 ${index + 1} 次拖拽落点 x=${dropPoint[0]} → ${dragCase.label}已入驻任务栏（插件项自动勾选）`);
        await closeQuickPanel(system);
        return dropPoint;
      }
      console.log(`  - ${stage}：第 ${index + 1} 次拖拽落点 x=${dropPoint[0]} → 落点被拒，${dragCase.label}未入驻`);
      await closeQuickPanel(system);
    }
    throw new Error(`${stage}：偏移 ${offsets.join('/')} 的候选落点全部被拒绝，${dragCase.label}未能拖入任务栏`);
  };

  // ── 工具函数：打开控制中心到「个性化/桌面和任务栏/插件区域」页面 ──
  const openPluginAreaPage = async (system, stage) => {
    await system.exec(`busctl --user call org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 `
      + `org.deepin.dde.ControlCenter1 ShowPage s "${CC_PAGE}"`);
    await sleep(3000);
    const found = await system.exec('xdotool search --name "控制中心" | wc -l');
    const count = parseInt(String(found.stdout || '0').trim(), 10);
    assertTrue(count > 0, `${stage}：控制中心窗口未打开`);
    console.log(`  - ${stage}：控制中心已打开插件区域页面（${CC_PAGE}）`);
  };

  // ── 工具函数：关闭控制中心 ──
  const closeControlCenter = async system => {
    const found = await system.exec('xdotool search --name "控制中心"');
    const ids = String(found.stdout || '').split('\n').map(item => item.trim()).filter(Boolean);
    if (ids.length === 0) {
      return;
    }
    await system.exec(`xdotool windowactivate ${ids[0]}`);
    await sleep(400);
    await system.exec('xdotool key --clearmodifiers alt+F4');
    await sleep(1200);
  };

  // ── 工具函数：uos 会话是否已就绪（能查到 Dock1 插件列表即视为登录完成）──
  const isSessionReady = async system => {
    try {
      const out = await system.exec(`busctl --user call ${DOCK_BUS} plugins`);
      return String(out.stdout || '').indexOf('a(sssssb)') !== -1;
    } catch (error) {
      return false;
    }
  };

  // ── 工具函数：登录界面（greeter）的 X 显示是否已就绪 ──
  // 注销后 uos 的 Xauthority 失效，按 greeter 自己的 Xauthority 以 root 身份探测 :0 是否能正常应答
  const isGreeterDisplayReady = async (system, passWord) => {
    try {
      const out = await system.exec(`echo '${passWord}' | sudo -S env DISPLAY=:0 XAUTHORITY=${GREETER_XAUTH} `
        + 'xdotool getdisplaygeometry');
      return /^\d+\s+\d+$/m.test(String(out.stdout || '').trim());
    } catch (error) {
      return false;
    }
  };

  // ── 工具函数：任务栏窗口是否已出现（登录后等待任务栏就绪）──
  const isDockShown = async system => {
    try {
      const out = await system.exec('xdotool search --name "org.deepin.ds.dock"');
      return String(out.stdout || '').split('\n').map(item => item.trim()).filter(Boolean).length > 0;
    } catch (error) {
      return false;
    }
  };

  // ── 工具函数：轮询直到条件成立 ──
  const waitUntil = async (check, timeoutMs, intervalMs) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await check()) {
        return true;
      }
      await sleep(intervalMs);
    }
    return false;
  };

  // ── 工具函数：定位电源菜单里的「注销」按钮中心点 ──
  // 电源菜单（Ctrl+Alt+Delete）会稳定常驻，但 AI 直接 aiTap 偶尔会点偏到遮罩上（只把菜单关掉、不注销），
  // 所以改成「aiLocate 取坐标 + xdotool 点击」；坐标做值域校验，异常时回落到实测的按钮行几何位置
  // （1920x1080 实测：六个按钮 y≈481，注销在最右，x≈1338）。
  const locateLogoutButton = async (agent, system) => {
    const screen = await net.getScreenSize({ system });
    const fallback = [Math.round(screen.width * 0.697), Math.round(screen.height * 0.445)];
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const located = await agent.aiLocate('系统电源操作界面中文字为"注销"的圆形按钮（六个按钮中最右侧的那一个）', { deepThink: true });
        if (!located || !located.center) {
          continue;
        }
        let x = located.center[0];
        let y = located.center[1];
        if (x > screen.width || y > screen.height) {
          const scale = Math.max(x / screen.width, y / screen.height);
          x = Math.round(x / scale);
          y = Math.round(y / scale);
        }
        if (x > screen.width * 0.55 && x < screen.width * 0.85 && y > screen.height * 0.30 && y < screen.height * 0.60) {
          return [Math.round(x), Math.round(y)];
        }
        console.log(`  - 注销按钮定位值域异常（${Math.round(x)}, ${Math.round(y)}），改用按钮行几何位置`);
      } catch (error) {
        console.log(`  - 注销按钮定位失败（第${attempt}次）：${String(error.message || error).split('\n')[0]}`);
      }
    }
    return fallback;
  };

  // ── 工具函数：注销（Ctrl+Alt+Delete → 电源菜单 → 注销），并等到登录界面就绪 ──
  const logoutAndWaitGreeter = async (agent, device, system, passWord, stage) => {
    await closeQuickPanel(system);
    await closeControlCenter(system);
    await parkMouse(system);
    await sleep(800);
    let sessionGone = false;
    for (let attempt = 1; attempt <= 3 && !sessionGone; attempt++) {
      await parkMouse(system);
      await sleep(600);
      await device.pressKey('LeftCtrl', 'LeftAlt', 'Delete');
      await agent.aiWaitFor('系统电源操作界面已显示（界面中央有"关机""重启""待机""休眠""锁屏""注销"等按钮）', { timeoutMs: 60000 });
      const point = await locateLogoutButton(agent, system);
      await system.exec(`xdotool mousemove ${point[0]} ${point[1]}`);
      await sleep(400);
      await system.exec('xdotool click 1');
      console.log(`  - ${stage}：第 ${attempt} 次点击电源菜单的"注销"（${point[0]}, ${point[1]}）`);
      // 注销是否生效用「uos 会话总线消失」判定（Dock1.plugins 读不到 = 会话已退出）：
      // 实测注销后 greeter 进程确实在跑，但会话侧的 pgrep 取不到它，用进程名判定会误判超时。
      sessionGone = await waitUntil(async () => !(await isSessionReady(system)), 30000, 2000);
      if (sessionGone) {
        break;
      }
      // 可能是"以下程序阻止注销"（会话还在，AI 仍可用）
      let blocked = false;
      try {
        blocked = await agent.aiBoolean('屏幕出现"以下程序阻止注销"的提示对话框', { deepThink: true });
      } catch (error) {
        blocked = false;
      }
      if (blocked) {
        await agent.aiTap('"以下程序阻止注销"对话框右侧的"注销"按钮', { deepThink: true });
        console.log(`  - ${stage}：检测到"以下程序阻止注销"，已再次点击注销`);
        sessionGone = await waitUntil(async () => !(await isSessionReady(system)), 60000, 2000);
        break;
      }
      console.log(`  - ${stage}：点击后 uos 会话仍可读，重新打开电源菜单重试注销`);
    }
    assertTrue(sessionGone, `${stage}：点击注销后 uos 会话仍未退出（Dock1.plugins 仍可读），注销失败`);
    console.log(`  - ${stage}：uos 会话已退出（Dock1.plugins 不可读），注销生效`);
    // 会话退出后 Xorg 会重启为 greeter 的显示，等它可应答即为登录界面就绪
    const displayReady = await waitUntil(async () => isGreeterDisplayReady(system, passWord), 60000, 2000);
    assertTrue(displayReady, `${stage}：注销后 60 秒内登录界面的 X 显示未就绪`);
    await sleep(8000);
    console.log(`  - ${stage}：登录界面已显示并就绪`);
  };

  // ── 工具函数：在登录界面输入密码登录，并等到 uos 会话可用 ──
  // 参照 launcher/1832159.ts、notification/1700157.ts 的注销登录做法：注销后用 device + AI 在登录界面直接
  // 点密码框、打字、回车（服务的 device 操作的就是 :0，登录界面同样可点可输入），比 sudo/xdotool 少一层依赖；
  // device 输入没生效时再退回 root + greeter 的 Xauthority 用 xdotool 输入。
  const loginOnGreeter = async (agent, device, system, passWord, stage) => {
    assertTrue(passWord.length > 0, `${stage}：未取到测试账号密码（env.testPassword / env.TEST_PASSWORD）`);
    let loggedIn = false;
    for (let attempt = 1; attempt <= 2 && !loggedIn; attempt++) {
      try {
        await agent.aiTap('登录界面的密码输入框', { deepThink: true });
      } catch (error) {
        console.log(`  - ${stage}：AI 定位密码输入框失败（第${attempt}次）：${String(error.message || error).split('\n')[0]}`);
      }
      await sleep(600);
      await device.typeAscii(passWord);
      await sleep(500);
      await device.pressKey('Enter');
      loggedIn = await waitUntil(async () => isSessionReady(system), 45000, 3000);
      if (loggedIn) {
        console.log(`  - ${stage}：第 ${attempt} 次输入密码登录成功`);
      } else {
        console.log(`  - ${stage}：第 ${attempt} 次输入密码后 45 秒内未登录成功`);
      }
    }
    if (!loggedIn) {
      const authCheck = await system.exec(`echo '${passWord}' | sudo -S test -f ${GREETER_XAUTH} && echo AUTH_OK`);
      assertTrue(String(authCheck.stdout || '').indexOf('AUTH_OK') !== -1,
        `${stage}：登录界面认证文件 ${GREETER_XAUTH} 不存在，无法兜底输入密码`);
      await system.exec(`echo '${passWord}' | sudo -S env DISPLAY=:0 XAUTHORITY=${GREETER_XAUTH} xdotool mousemove 960 560 click 1`);
      await sleep(600);
      await system.exec(`echo '${passWord}' | sudo -S env DISPLAY=:0 XAUTHORITY=${GREETER_XAUTH} `
        + `xdotool type --delay 120 '${passWord}'`);
      await sleep(800);
      await system.exec(`echo '${passWord}' | sudo -S env DISPLAY=:0 XAUTHORITY=${GREETER_XAUTH} xdotool key Return`);
      console.log(`  - ${stage}：改用 root + greeter 的 Xauthority 输入密码并回车`);
      loggedIn = await waitUntil(async () => isSessionReady(system), 120000, 3000);
    }
    assertTrue(loggedIn, `${stage}：登录后 uos 会话仍未就绪（Dock1.plugins 不可读）`);
    console.log(`  - ${stage}：uos 会话已就绪（Dock1.plugins 可读）`);
    const dockUp = await waitUntil(async () => isDockShown(system), 60000, 2000);
    assertTrue(dockUp, `${stage}：登录后 60 秒内未出现任务栏窗口`);
    await sleep(6000);
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    // 基线快照前先收掉可能残留的快捷面板（面板会盖住任务栏插件区，污染像素判据）
    await closeQuickPanel(system);
    await parkMouse(system);
    await system.exec(`python3 -c "import base64;open('${FP_SCRIPT}','wb').write(base64.b64decode('${FP_SCRIPT_B64}'))"`);
    await system.exec(`python3 -c "import base64;open('${CMP_SCRIPT}','wb').write(base64.b64decode('${CMP_SCRIPT_B64}'))"`);
    const items = await readPlugins(system);
    assertTrue(items.length >= 10, `环境异常：插件区域插件项过少（${items.length} 项），不像正常桌面`);
    originVisible = items.filter(item => item.visible).map(item => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个（${originVisible.map(cn).join('、')}）`);
    const panelNames = items.filter(item => /panel|toggle|quick/i.test(item.itemKey));
    assertTrue(panelNames.length === 0,
      `环境异常：插件区域列表里出现了面板入口类插件项（${panelNames.map(item => item.itemKey).join('、')}）`);
    await parkMouse(system);
    let strip = await readStrip(system);
    // 基线必须是"干净"的任务栏：若有窗口/动画压到插件区，会出现异常宽簇（实测出现过 170px 的簇），重抓几次
    for (let retry = 1; retry <= 5 && strip.clusters.some(item => item.w > 120); retry++) {
      console.log(`  - 任务栏插件区抓图异常（${clustersText(strip.clusters)}），第 ${retry} 次重抓`);
      await sleep(1500);
      await parkMouse(system);
      strip = await readStrip(system);
    }
    assertTrue(!strip.clusters.some(item => item.w > 120),
      `环境异常：任务栏插件区被其它窗口或动画遮挡（${clustersText(strip.clusters)}），无法作为基线`);
    baselineClusters = strip.clusters;
    baselineHash = strip.hash;
    console.log(`  - 任务栏插件区 ${strip.clusters.length} 个图标簇（${clustersText(strip.clusters)}），条带指纹 ${strip.hash}`);
    const wide = strip.clusters.filter(item => item.w >= 40);
    assertTrue(wide.length > 0, '环境异常：任务栏插件区未找到时间日期宽簇，插件区未正常显示');
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1504329-【任务栏】【插件区域】新插件区域取消所有插件配置项后展示正常', async ({ device, agent, system, env }) => {
    const passWord = env.testPassword || env.TEST_PASSWORD || process.env.TEST_PASSWORD || '';
    console.log('========== 用例执行开始 ==========');
    // ── 步骤 1/4：打开控制中心-个性化-任务栏，观察插件区域列表设置项 ──
    console.log('[步骤 1/4] 打开控制中心-个性化-桌面和任务栏-插件区域，观察插件区域列表设置项');
    await openPluginAreaPage(system, '步骤 1');
    const items1 = await readPlugins(system);
    const shot1 = await device.screenshotBase64();
    await agent.recordToReport('步骤 1：控制中心-个性化-桌面和任务栏-插件区域列表（默认状态）', {
      content: `控制中心已通过 ShowPage 打开 personalization/dock/pluginArea 页面。插件区域列表由 Dock1.plugins() 逐项生成，`
        + `本机共 ${items1.length} 项（${items1.map(item => cn(item.itemKey)).join('、')}），`
        + `其中已勾选 ${items1.filter(item => item.visible).length} 项。列表里没有"快捷面板入口"这一项——`
        + '任务栏右侧的快捷面板入口是 dde-shell 内置项（internal/action-toggle-quick-settings），不在插件列表内，'
        + '因此无法被取消，符合预期 1。',
      screenshots: [
        { base64: shot1, description: '控制中心-个性化-桌面和任务栏-插件区域：插件列表与各插件开关，列表中没有"快捷面板入口"项' },
      ],
    });
    // 控制中心是否停在插件区域页、列表内容与各项状态全部按接口判定（Dock1.plugins() + 窗口标题）：
    // 界面逐项开关/项名的视觉判读实测不可靠（已关闭的开关被判成开启、只看到部分行就断言"缺少某项"、窗口已关还说没开）
    const ccTitle = await system.exec('xdotool search --name "控制中心" getwindowname %@ 2>/dev/null | head -1');
    assertTrue(String(ccTitle.stdout || '').indexOf('控制中心') !== -1,
      `步骤 1：控制中心窗口未打开或标题异常（${String(ccTitle.stdout || '').trim() || '无输出'}）`);
    const panelEntries = items1.filter(item => /panel|toggle|quick|快捷面板/.test(`${item.itemKey} ${item.label}`));
    assertEqual(panelEntries.length, 0,
      `步骤 1：插件区域列表里出现了「快捷面板入口」类插件项（${panelEntries.map(item => item.label).join('、')}），与预期 1 不符`);
    assertTrue(items1.length >= 10, `步骤 1：插件区域列表项过少（${items1.length} 项），列表未正常展示`);
    console.log(`  - 步骤 1：控制中心插件区域页已打开（标题「${String(ccTitle.stdout || '').trim()}」），列表 ${items1.length} 项，无「快捷面板入口」项（该入口固定展示、不可取消）`);

    // ── 步骤 2/4：取消所有默认插件项，任务栏插件区只保留快捷面板入口 ──
    console.log('[步骤 2/4] 在插件区域列表中取消所有默认插件项');
    await uncheckAll(system, '步骤 2');
    await sleep(1500);
    const shot2Cc = await device.screenshotBase64();
    // 先关掉控制中心再抓任务栏插件区：控制中心窗口贴着任务栏，阴影可能压到插件区，影响像素判据
    await closeControlCenter(system);
    const strip2a = await readStrip(system);
    const strip2b = await readStrip(system);
    assertEqual(strip2a.hash, strip2b.hash, '步骤 2：取消全部插件项后插件区在静置状态下仍在变化，渲染不稳定');
    // 留底原始行 + 几何，步骤 3 要做逐簇图案比对（readStrip 每次覆盖 RAW_ROW）
    await keepRow(system, RAW_ALLOFF);
    allOffGeom = strip2a.geom;
    const wide2 = strip2a.clusters.filter(item => item.w >= 40);
    assertTrue(wide2.length === 0,
      `步骤 2：插件区仍存在宽图标簇（${clustersText(wide2)}），时间日期等插件图标未全部消失`);
    assertTrue(strip2a.clusters.length >= 2 && strip2a.clusters.length <= 6,
      `步骤 2：插件区剩余图标簇数量异常（${strip2a.clusters.length} 个：${clustersText(strip2a.clusters)}），与"只展示快捷面板入口"不符`);
    const toggle2 = strip2a.clusters[strip2a.clusters.length - 1];
    const panel2 = await openQuickPanel(system, toggle2.x, strip2a.geom, '步骤 2');
    assertTrue(panel2.w > 100 && panel2.h > 100,
      `步骤 2：点击任务栏最右侧的快捷面板入口后面板未打开（${panel2.w}x${panel2.h}）`);
    await closeQuickPanel(system);
    allOffClusters = strip2a.clusters;
    allOffHash = strip2a.hash;
    console.log(`  - 步骤 2：插件区仅剩 ${strip2a.clusters.length} 个固定项（${clustersText(strip2a.clusters)}），无宽簇（时间日期已下线），条带指纹 ${strip2a.hash}`);
    console.log(`  - 步骤 2：点击最右侧快捷面板入口可正常打开快捷面板（${panel2.w}x${panel2.h}）`);
    const zoom2 = await shotStripZoom(system, strip2a.geom);
    const shot2Dock = await device.screenshotBase64();
    await agent.recordToReport('步骤 2：取消所有默认插件项后，任务栏插件区只显示快捷面板入口，展示正常', {
      content: `在插件区域列表里取消全部 ${items1.length} 个插件项后，Dock1.plugins() 全部为未勾选；任务栏插件区由 ${baselineClusters.length} 个`
        + `图标簇减少为 ${strip2a.clusters.length} 个固定簇（${clustersText(strip2a.clusters)}，屏幕x:宽度），`
        + '插件区唯一的宽簇（时间日期，宽≥40px）已消失，说明时间/网络/蓝牙/电池/通知/关机/小U同学等插件图标全部下线；'
        + `剩下的输入法、托盘展开箭头、音量、快捷面板入口都属固定项。静置两次抓图条带指纹一致（${strip2a.hash}），`
        + '渲染稳定；点击最右侧的快捷面板入口仍能正常弹出快捷面板，即"只展示快捷面板入口项，展示正常"，符合预期 2。',
      screenshots: [
        { base64: shot2Cc, description: '取消全部插件项后：控制中心插件区域列表所有开关均为关闭状态' },
        { base64: shot2Dock, description: '取消全部插件项后：任务栏插件区只剩输入法/托盘箭头/音量/快捷面板入口等固定项，时间日期已消失' },
        { base64: zoom2, description: '任务栏插件区 4 倍放大：时间日期与各插件图标已消失，最右侧为快捷面板入口' },
      ],
    });
    // 时间日期是否下线由上面的"插件区无宽簇（宽≥40px）"像素判定，图标形状/残缺不交给 AI（实测会被判成"空白方块"）
    console.log('  - 步骤 2：任务栏插件区只展示快捷面板入口等固定项，时间日期等插件图标已消失（接口：全部插件项未勾选；像素：无宽簇）');
    // AI 只作补充证据：同一份截图 AI 的 observation 写"展示正常"、结构化结果却返回 pass:false（pass:false 也不中断），
    // 所以不参与判定（判定见上面的 plugins() 全未勾选 + 无宽簇 + 固定簇数 + 面板可打开）
    try {
      const lookNormal2 = await agent.aiBoolean('任务栏最右侧的插件区域是否已经看不到时间日期文本，原来的插件图标是否都已消失，'
        + '只剩最右侧少量固定图标且没有图标重叠或异常空位', { deepThink: true });
      console.log(`  - 步骤 2：AI 补充判读「插件区只剩固定图标、无时间日期」（仅供参考，不作判据）：${lookNormal2}`);
    } catch (error) {
      console.log(`  - 步骤 2：AI 补充判读失败（忽略）：${String(error.message || error).split('\n')[0]}`);
    }

    // ── 步骤 3/4：从快捷面板拖入插件到任务栏，再从插件区域列表取消勾选全部 ──
    console.log('[步骤 3/4] 从快捷面板拖入部分插件到任务栏，再从插件区域列表取消勾选对应所有插件项');
    const stripBefore3 = await readStrip(system);
    const newPoints = [];
    for (let index = 0; index < DRAG_CASES.length; index++) {
      const dragCase = DRAG_CASES[index];
      const stage = `步骤 3-${index + 1}`;
      console.log(`[${stage}] 把${dragCase.label}从快捷面板拖入任务栏插件区`);
      newPoints.push(await dragPluginIntoDock(agent, system, dragCase, stage));
      await sleep(800);
      const itemsNow = await readPlugins(system);
      const hit = itemsNow.filter(item => item.itemKey === dragCase.itemKey)[0];
      assertTrue(!!hit && hit.visible, `${stage}：拖入后插件区域列表中${dragCase.label}对应项未自动勾选`);
      const stripNow = await readStrip(system);
      assertEqual(stripNow.clusters.length, stripBefore3.clusters.length + index + 1,
        `${stage}：拖入${dragCase.label}后任务栏插件区图标数量异常（${stripBefore3.clusters.length} → ${stripNow.clusters.length}）`);
      console.log(`  - ${stage}：插件区域列表中${dragCase.label}对应项已自动勾选，任务栏插件区图标 ${stripBefore3.clusters.length + index} → ${stripNow.clusters.length}`);
    }
    await openPluginAreaPage(system, '步骤 3');
    const items3 = await readPlugins(system);
    const checked3 = items3.filter(item => item.visible).map(item => item.itemKey);
    assertEqual(checked3.length, DRAG_CASES.length,
      `步骤 3：拖入后插件区域列表中勾选项数量异常（${checked3.map(cn).join('、')}）`);
    const shot3Cc = await device.screenshotBase64();
    await agent.recordToReport('步骤 3-1：从快捷面板拖入勿扰模式、剪贴板后，插件区域列表对应项自动勾选', {
      content: `插件项全部取消（插件区 ${allOffClusters.length} 个固定簇）后，从快捷面板把${DRAG_CASES.map(item => item.label).join('、')}`
        + `拖到任务栏插件区（落点 ${newPoints.map(point => point[0]).join('/')}，以快捷面板入口为锚点向左偏移，`
        + '避开 fixed 段拒绝落点的行为），两者在插件区域列表中自动变为勾选（勾选状态由 Dock1.plugins() 逐项定值校验，'
        + '不交给 AI 判读），任务栏插件区图标数随之增加，即"插件区域取消到空之后仍能把插件重新拖回任务栏"。',
      screenshots: [
        { base64: shot3Cc, description: '拖入勿扰模式、剪贴板后：控制中心插件区域列表中这两项开关已自动开启' },
      ],
    });
    console.log(`  - 步骤 3：拖入后插件区域列表勾选项为 ${checked3.map(cn).join('、')}`);

    console.log('[步骤 3/4] 再从插件区域列表中取消勾选对应所有插件项');
    await uncheckAll(system, '步骤 3');
    await sleep(2500);
    // 控制中心此时仍打开在插件区域页面，先做「列表侧」可视断言；再关窗抓任务栏（窗口阴影会压到插件区像素判据）
    const shot3CcOff = await device.screenshotBase64();
    await agent.recordToReport('步骤 3-2：在插件区域列表中再次取消勾选全部插件项（含刚拖入的勿扰模式、剪贴板）', {
      content: `把刚拖入的${DRAG_CASES.map(item => item.label).join('、')}连同其它插件项一起取消勾选，`
        + `Dock1.plugins() 中 ${items3.length} 个插件项重新全部为未勾选（开关状态由 plugins() 逐项定值校验，不交给 AI 判读），`
        + '控制中心插件区域列表所有开关回到关闭状态，列表仍完整显示 18 项。',
      screenshots: [
        { base64: shot3CcOff, description: '再次取消全部插件项后：控制中心插件区域列表所有开关恢复为关闭' },
      ],
    });
    await closeControlCenter(system);
    const strip3a = await readStrip(system);
    // 先做同阶段自稳：证明当前画面已静止（不是拖拽/消失动画的中间帧），再与步骤 2 比图案
    const strip3b = await readStrip(system);
    assertEqual(strip3a.hash, strip3b.hash, '步骤 3：再次取消全部插件项后插件区在静置状态下仍在变化，渲染不稳定');
    await keepRow(system, RAW_REOFF);
    assertEqual(JSON.stringify(strip3a.geom), JSON.stringify(allOffGeom),
      `步骤 3：任务栏几何与步骤 2 不同（${JSON.stringify(allOffGeom)} → ${JSON.stringify(strip3a.geom)}），无法做像素比对`);
    assertTrue(sameClusters(strip3a.clusters, allOffClusters),
      `步骤 3：再次取消全部插件项后插件区图标与"仅剩快捷面板入口"状态不一致（${clustersText(allOffClusters)} → ${clustersText(strip3a.clusters)}）`);
    // 逐簇暗像素图案比对（允许 ±2px 对齐、每簇容差 24px）：替代上一版的整条带 md5 相等判据
    const darkCmp = await compareAllOffStrips(system, strip3a.geom, allOffClusters, RAW_ALLOFF, RAW_REOFF);
    const changedClusters = darkCmp.items.filter(item => item.mismatch > 24);
    assertTrue(changedClusters.length === 0,
      `步骤 3：再次取消全部插件项后插件区固定项图标图案与步骤 2 不一致（${changedClusters.map(item => `x${item.x} 不一致 ${item.mismatch} 个暗像素 / 最佳位移 ${item.shift}px`).join('；')}），疑似插件图标未全部消失`);
    assertTrue(Math.abs(darkCmp.totalA - darkCmp.totalB) <= 20,
      `步骤 3：再次取消全部插件项后插件区暗像素总量与步骤 2 差异过大（${darkCmp.totalA} → ${darkCmp.totalB}），疑似多出或缺少图标`);
    const toggle3 = strip3a.clusters[strip3a.clusters.length - 1];
    const panel3 = await openQuickPanel(system, toggle3.x, strip3a.geom, '步骤 3');
    assertTrue(panel3.w > 100 && panel3.h > 100, `步骤 3：再次取消全部插件项后快捷面板入口无法打开快捷面板（${panel3.w}x${panel3.h}）`);
    await closeQuickPanel(system);
    const zoom3 = await shotStripZoom(system, strip3a.geom);
    const shot3Dock = await device.screenshotBase64();
    await agent.recordToReport('步骤 3-3：再次取消全部插件项后，任务栏插件区回到"只显示快捷面板入口"且状态正常', {
      content: `再次取消全部插件项后，插件区图标簇（${clustersText(strip3a.clusters)}）与步骤 2 的"仅剩快捷面板入口"状态逐簇一致`
        + `（位置与宽度都在 1~2px 容差内）；进一步按图标比图案：把两个阶段的插件区原始像素按簇在 ±2px 内最佳对齐后，`
        + `各固定簇不一致的暗像素为 ${darkCmp.items.map(item => `x${item.x}:${item.mismatch}px`).join('、')}`
        + `（容差 24px，多出或残留一个插件图标会 ≥50px），插件区暗像素总量 ${darkCmp.totalA} → ${darkCmp.totalB}，`
        + '即插件区还是那 4 个固定图标、没有残留的勿扰模式/剪贴板图标（固定项图标在拖拽增删后会有 1px 级布局取整位移，'
        + `故不比对整条带 md5；同阶段静置两次抓图指纹一致：${strip3a.hash}）；最右侧快捷面板入口仍能正常打开快捷面板，`
        + '符合预期 3「任务栏插件区消失对应插件图标，展示正常」。',
      screenshots: [
        { base64: shot3Dock, description: '再次取消全部插件项后：任务栏插件区只剩快捷面板入口等固定项' },
        { base64: zoom3, description: '任务栏插件区 4 倍放大：与步骤 2 一致，没有残留的勿扰模式/剪贴板图标' },
      ],
    });
    console.log(`  - 步骤 3：再次取消后插件区与步骤 2 逐簇一致（${clustersText(strip3a.clusters)}；`
      + `形状对比 ${darkCmp.items.map(item => `x${item.x}→${item.mismatch}px/位移${item.shift}px`).join(' ')}，`
      + `暗像素总量 ${darkCmp.totalA}→${darkCmp.totalB}），只展示快捷面板入口`);

    // ── 步骤 4/4：注销 → 重新登录，确认插件区仍只展示快捷面板入口（预期 4）──
    console.log('[步骤 4/4] 注销系统并重新登录，确认注销重登后插件区仍只展示快捷面板入口');
    const offClustersText = clustersText(allOffClusters);
    const offStripHash = allOffHash;
    await logoutAndWaitGreeter(agent, device, system, passWord, '步骤 4');
    // 注销后旧会话的任务栏窗口必须消失；该判定要在重新登录之前做（登录后任务栏会重新出现）。
    // VT 停在登录界面时普通命令的 stdout 全为空，所以走 root + greeter 的 Xauthority，
    // 否则这条实际是空判据（上一版就是这样）。
    const dockWins = await system.exec(`echo '${passWord}' | sudo -S env DISPLAY=:0 XAUTHORITY=${GREETER_XAUTH} `
      + 'xdotool search --name "org.deepin.ds.dock" 2>/dev/null | wc -l');
    const dockWinCount = parseInt(String(dockWins.stdout || '0').trim(), 10);
    assertEqual(dockWinCount, 0, `步骤 4：注销后旧会话的任务栏窗口仍存在（${dockWinCount} 个），未真正注销`);
    const shot4Logout = await device.screenshotBase64();
    await agent.recordToReport('步骤 4-1：在插件项全部取消的状态下注销系统，停在登录界面', {
      content: '在插件区域列表全部插件项（含从快捷面板拖入的勿扰模式、剪贴板）都已取消勾选、任务栏插件区只剩'
        + `快捷面板入口等固定项（${offClustersText}，条带指纹 ${offStripHash}）的状态下，`
        + '通过 Ctrl+Alt+Delete 电源菜单点击"注销"：uos 会话总线随之消失（Dock1.plugins 不可读），'
        + '旧会话的任务栏窗口已消失，登录界面的 X 显示就绪（以 root 身份 + greeter 的 Xauthority 探测 :0 可应答），'
        + '当前屏幕停在 UOS 登录界面。',
      screenshots: [
        { base64: shot4Logout, description: '注销后屏幕已停在 UOS 登录界面（旧会话的任务栏与桌面已退出）' },
      ],
    });
    console.log('  - 步骤 4：注销生效，屏幕已停在登录界面（会话总线消失、greeter X 就绪、旧会话任务栏窗口已消失）');

    // 重新登录验证预期 4：注销重登后插件区仍只展示快捷面板入口
    await loginOnGreeter(agent, device, system, passWord, '步骤 4');
    // 登录后截图会短暂全黑，先等桌面/任务栏可见再抓图与断言；AI 等待超时只记日志，
    // 后续仍以 Dock1.plugins() 可读、任务栏窗口存在、插件区簇形态为准
    await sleep(20000);
    try {
      await agent.aiWaitFor('系统桌面已显示，屏幕底部任务栏正常显示', { timeoutMs: 60000 });
    } catch (error) {
      console.log(`  - 步骤 4：AI 等待桌面显示超时（忽略，改用命令级判据）：${String(error.message || error).split('\n')[0]}`);
    }
    // 插件勾选状态可能比任务栏晚一点恢复，最多等 15 秒确认它保持在"全部未勾选"
    const settled4 = await waitUntil(async () => {
      const its = await readPlugins(system);
      return its.filter(item => item.visible).length === 0;
    }, 15000, 1000);
    const items4 = await readPlugins(system);
    const visible4 = items4.filter(item => item.visible).map(item => item.itemKey);
    assertTrue(settled4 && visible4.length === 0,
      `步骤 4：重新登录后插件区域列表勾选项未保持全部取消（${visible4.map(cn).join('、') || '读取异常'}）`);
    const strip4 = await readStrip(system);
    const wide4 = strip4.clusters.filter(item => item.w >= 40);
    assertTrue(wide4.length === 0,
      `步骤 4：重新登录后插件区仍存在宽图标簇（${clustersText(wide4)}），时间日期等插件图标未保持下线`);
    assertTrue(strip4.clusters.length >= 2 && strip4.clusters.length <= 6,
      `步骤 4：重新登录后插件区剩余图标簇数量异常（${strip4.clusters.length} 个：${clustersText(strip4.clusters)}），与"只展示快捷面板入口"不符`);
    const toggle4 = strip4.clusters[strip4.clusters.length - 1];
    const panel4 = await openQuickPanel(system, toggle4.x, strip4.geom, '步骤 4');
    assertTrue(panel4.w > 100 && panel4.h > 100,
      `步骤 4：重新登录后点击最右侧快捷面板入口无法打开快捷面板（${panel4.w}x${panel4.h}）`);
    await closeQuickPanel(system);
    const zoom4 = await shotStripZoom(system, strip4.geom);
    const shot4Desktop = await device.screenshotBase64();
    await agent.recordToReport('步骤 4-2：重新登录后，任务栏插件区仍只显示快捷面板入口，状态正常', {
      content: `重新登录回到桌面后，Dock1.plugins() 中 ${items4.length} 个插件项仍全部为未勾选，`
        + `任务栏插件区仍只有 ${strip4.clusters.length} 个固定簇（${clustersText(strip4.clusters)}），`
        + '插件区唯一的宽簇（时间日期，宽≥40px）没有回来，说明注销重登没有把已取消的插件图标恢复；'
        + `最右侧的快捷面板入口仍能正常打开快捷面板（${panel4.w}x${panel4.h}），`
        + '即"任务栏插件区保持只展示快捷面板入口项，状态正常"，符合预期 4。',
      screenshots: [
        { base64: shot4Desktop, description: '重新登录后的桌面：任务栏插件区仍只剩快捷面板入口等固定项，时间日期未回来' },
        { base64: zoom4, description: '重新登录后任务栏插件区 4 倍放大：与注销前一致，没有恢复任何插件图标' },
      ],
    });
    // AI 只作补充证据（同步骤 2：aiAssert 对 16px 图标/文字判读不可靠，pass:false 也不中断，不参与判定）
    try {
      const lookNormal4 = await agent.aiBoolean('重新登录到桌面后，任务栏最右侧的插件区域中是否仍然看不到时间日期文本，'
        + '原来的插件图标是否没有恢复，只剩最右侧少量固定图标', { deepThink: true });
      console.log(`  - 步骤 4：AI 补充判读「重登后插件区仍只剩固定图标」（仅供参考，不作判据）：${lookNormal4}`);
    } catch (error) {
      console.log(`  - 步骤 4：AI 补充判读失败（忽略）：${String(error.message || error).split('\n')[0]}`);
    }
    console.log(`  - 步骤 4：重新登录后插件区仍只展示快捷面板入口（${clustersText(strip4.clusters)}），快捷面板入口可正常打开`);
    console.log('========== 用例执行结束 ==========');
  }, {
    tags: ['1504329', 'level3', 'remote'],
    timeout: 600000,
  });

  afterAll(async ({ system, agent, device, env }) => {
    console.log('========== afterAll ==========');
    const passWord = env.testPassword || env.TEST_PASSWORD || process.env.TEST_PASSWORD || '';
    // 用例中途可能停在登录界面（例如步骤 4 断言失败），先确保回到桌面再还原
    if (!(await isSessionReady(system))) {
      console.log('  - afterAll：当前不在 uos 会话中，先登录');
      await loginOnGreeter(agent, device, system, passWord, 'afterAll');
    }
    await closeQuickPanel(system);
    try {
      await closeControlCenter(system);
    } catch (error) {
      console.log(`  - afterAll：关闭控制中心失败（${String(error.message || error).split('\n')[0]}），忽略`);
    }
    // 还原插件勾选集合
    const items = await readPlugins(system);
    for (const item of items) {
      const shouldVisible = originVisible.indexOf(item.itemKey) !== -1;
      if (item.visible !== shouldVisible) {
        await setPluginVisible(system, item.itemKey, shouldVisible);
      }
    }
    await sleep(1500);
    const restored = await readPlugins(system);
    const restoredVisible = restored.filter(item => item.visible).map(item => item.itemKey);
    const missing = originVisible.filter(itemKey => restoredVisible.indexOf(itemKey) === -1);
    const extra = restoredVisible.filter(itemKey => originVisible.indexOf(itemKey) === -1);
    // 插件区展示与用例开始时一致（位置 + 宽度；时间日期文本随时间变化，条带指纹只记录不比对）
    await parkMouse(system);
    let strip = await readStrip(system);
    let stripRestored = sameClusters(strip.clusters, baselineClusters);
    // 注销重登后「更新状态」等插件图标可能晚于任务栏出现，放宽到 8×2 秒复查
    for (let retry = 1; retry <= 8 && !stripRestored; retry++) {
      await sleep(2000);
      await parkMouse(system);
      strip = await readStrip(system);
      stripRestored = sameClusters(strip.clusters, baselineClusters);
      if (!stripRestored) {
        console.log(`  - afterAll：任务栏插件区尚未还原（第 ${retry} 次复查：${clustersText(strip.clusters)}）`);
      }
    }
    // 先做完整清理（残留窗口、临时文件），再集中断言，避免前面的断言失败导致清理被跳过
    const leftovers = await system.exec('xwininfo -root -tree 2>/dev/null | grep -E "dde-shell/(panelpopup|panelmenu)" | grep -v " 10x10" | wc -l');
    const leftoverCount = parseInt(String(leftovers.stdout || '0').trim(), 10);
    await system.exec(`rm -f ${TMP_PREFIX}*`);
    const leftFiles = await system.exec(`ls ${TMP_PREFIX}* 2>/dev/null | wc -l`);
    const leftFileCount = parseInt(String(leftFiles.stdout || '0').trim(), 10);
    await parkMouse(system);
    console.log('  - afterAll：残留窗口/临时文件已清理');
    assertTrue(missing.length === 0 && extra.length === 0,
      `afterAll：插件勾选集合未还原（缺失: ${missing.map(cn).join('、') || '无'}；多余: ${extra.map(cn).join('、') || '无'}）`);
    console.log(`  - afterAll：插件勾选集合已还原（${restoredVisible.map(cn).join('、')}）`);
    assertTrue(stripRestored,
      `afterAll：任务栏插件区未还原（${clustersText(baselineClusters)} → ${clustersText(strip.clusters)}）`);
    console.log(`  - afterAll：任务栏插件区已还原（${clustersText(strip.clusters)}，条带指纹 ${strip.hash}，用例开始时 ${baselineHash}）`);
    assertEqual(leftoverCount, 0, 'afterAll：仍有快捷面板/托盘菜单窗口处于打开状态');
    assertEqual(leftFileCount, 0, 'afterAll：临时文件未清理干净');
    console.log('========== afterAll 完成 ==========');
  });
});
