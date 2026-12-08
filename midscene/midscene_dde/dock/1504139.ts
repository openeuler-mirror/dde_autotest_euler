/**
 * 用例 PMSID: 1504139
 * 用例标题: 【任务栏】【插件区域】新接入/开启无线WIFI后，插件区域网络图标保持不变
 * 生成时间: 2026-11-09 11:40:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json
//   前置条件：只有有线网线，正常登录系统桌面，插件区域存在网络插件图标
//   步骤：1. 任务栏新插件区网络图标展示
//         2. 新接入无线网卡，再手动连接WIFI网络
//         3. 先关闭无线网络开关
//         4. 再开启无线网络开关
//   预期：1. 默认展示有线网线图标
//         2. 接入无线网卡时保持有线网络图标不变；连接WIFI时，图标更新为WIFI连接中的状态过程效果，
//            WIFI连接结束后，恢复成有线网络图标
//         3. 保持有线网络图标显示不变，WIFI断开过程正常
//         4. 自动回连接WIFI，图标更新为WIFI连接中的状态过程效果，WIFI连接结束后，恢复成有线网络图标
// 需求背景：SR-01316：任务栏面板及新特性、功能开发(#35501)
//
// 实现说明：
//   1) 前置「只有有线网线」用 PCIe 驱动 unbind 模拟拔掉无线网卡（本机是内置 RTL8822CE，物理拔不了）：
//      unbind 后 wlp2s0 从 nmcli/NetworkManager 设备列表消失，与物理拔掉在 UI 层等价；afterAll 必须 bind 回来。
//   2) 「网络图标」用「插件区条带像素指纹」做像素级判据（与 1504137 / 1503837 同一套算法）：抓任务栏一行
//      → 暗色像素聚类（阈值 170）→ 取「最左插件簇 -14」到「时间日期插件左边缘 -14」的整条插件区求 md5。
//      network 是固定插件，setItemOnDock 对它无效、无法单独框出网络图标，故用整条插件区（本用例不改其它插件）。
//   3) 快捷面板全程只打开一次（步骤 1），步骤 2/3/4 不关不重开，每步断言「面板窗口 id 与步骤 1 相同且仍打开」，
//      以证明图标是动态更新而非重开刷新。注意：面板打开时开关图标呈打开态，条带指纹会整体变一次，
//      因此步骤基线用「面板打开后」的指纹（实测关闭态 c2bd…/打开态 4e50…，各自稳定），在步骤 1 采集。
//   4) 「WIFI 连接中的状态过程效果」是瞬态（手动连接实测约 1.3s；开启开关后的自动回连更短，实测只有 0.2s 量级，
//      故步骤 4 改用 20fps 录制）：用系统 ffmpeg 以 10/20fps 录任务栏一行（动作前 1.6s 开始录），
//      录完逐帧算条带 md5：动作前后的帧必须等于基线指纹（有线图标不变 / 已恢复），过程中必须出现若干帧不同，
//      且变化列只能落在同一个图标槽（实测 1714~1725 = 网络图标，宽 12px，≤32px 即一个图标宽）
//      → 证明「只有网络图标短暂变成连接中动画」，而不是别的图标在动。
//   5) 步骤 2 手动连接用临时无线配置 MIDSCENE-1504139-WIFI：add 时 autoconnect no（防止 NM 在 add 的同时自动激活），
//      连接成功后再改成 autoconnect yes 供步骤 4「开启开关后自动回连」使用；never-default 保证默认路由仍走有线（控制链路）。
//   6) 无线开关用 `sudo nmcli radio wifi off/on`（普通用户直接执行会被 polkit 拒绝，状态不会变化）。
//   7) 全过程用 device.screenshotBase64() + recordToReport 录「动作前 / 动作后」多帧，并额外抓一张任务栏插件区
//      4 倍放大图（ffmpeg 裁剪 + base64），便于人工在报告里看清 16px 的网络图标；AI 视觉断言统一放在
//      recordToReport 之后，HTML 报告里断言才会紧跟对应步骤条目（放在之前会被算到上一步名下）。
//   8) AI 不参与「任务栏 16px 网络图标形状」判断：实测同一张画面（条带像素指纹字节级相同）步骤 1 被判成
//      「有线图标」、步骤 2 被判成「扇形 WiFi 带红色叉号」，会被面板上的"无线网络"文案带偏；因此 AI 视觉断言
//      只覆盖面板网络卡片的大字状态文案（"无线网络/未连接"等），图标不变性由条带像素指纹 + 报告里的 4 倍放大图作证。
//   9) 环境还原（afterAll 全部断言）：关闭面板、无线开关恢复 enabled、删除临时配置与 NM 自动生成的「有线连接 1」、
//      恢复被临时关掉 autoconnect 的无线配置、网卡 bind 回来、插件勾选/连接配置名单/插件区指纹与用例开始一致、临时文件删净。
describe('1504139-【任务栏】【插件区域】新接入/开启无线WIFI后，插件区域网络图标保持不变', () => {
  const caseDir = process.env.TESTCASE_DIR;
  // 公共方法为 ESM 形式（根 package.json type=module），不能用 require，用动态 import 加载
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
  let net = null;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  const DOCK_BUS = 'org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const FP_SCRIPT = '/tmp/midscene-1504139-fp.py';
  const REC_SCRIPT = '/tmp/midscene-1504139-rec.sh';
  const RAW_ROW = '/tmp/midscene-1504139-row.raw';
  const RAW_VIDEO = '/tmp/midscene-1504139-frames.raw';
  const ZOOM_PNG = '/tmp/midscene-1504139-zoom.png';
  // 录屏脚本里"动作"（nmcli connection up / radio wifi on）的输出，用于失败时定位
  const ACT_LOG = '/tmp/midscene-1504139-act.log';
  // 步骤 2 用来"手动连接 WIFI"的临时无线配置名
  const TEMP_WIFI = 'MIDSCENE-1504139-WIFI';
  // 像素指纹工具（layout 聚类 / strip 条带 md5 / frames 逐帧条带 md5 + 变化列），base64 内联，避免换行与引号转义问题
  const FP_SCRIPT_B64 = 'aW1wb3J0IHN5cwppbXBvcnQgaGFzaGxpYgoKCmRlZiBsb2FkKHBhdGgpOgogICAgd2l0aCBvcGVuKHBhdGgsICdyYicpIGFzIGZoOgogICAgICAgIHJldHVybiBmaC5yZWFkKCkKCgpkZWYgc3RyaXBfaGFzaChidWYsIHcsIGgsIHhvZmYsIHgxLCB4Mik6CiAgICBsbyA9IG1heCgwLCB4MSAtIHhvZmYpCiAgICBoaSA9IG1pbih3LCB4MiAtIHhvZmYpCiAgICBvdXQgPSBieXRlYXJyYXkoKQogICAgZm9yIHkgaW4gcmFuZ2UoaCk6CiAgICAgICAgYmFzZSA9IHkgKiB3CiAgICAgICAgZm9yIHggaW4gcmFuZ2UobG8sIGhpKToKICAgICAgICAgICAgaSA9IChiYXNlICsgeCkgKiAzCiAgICAgICAgICAgIG91dCArPSBidWZbaTppICsgM10KICAgIHJldHVybiBoYXNobGliLm1kNShieXRlcyhvdXQpKS5oZXhkaWdlc3QoKQoKCmRlZiBkaWZmX2NvbHMoYnVmLCBiYXNlLCB3LCBoLCB4MSwgeDIsIHhvZmYpOgogICAgbG8gPSBtYXgoMCwgeDEgLSB4b2ZmKQogICAgaGkgPSBtaW4odywgeDIgLSB4b2ZmKQogICAgaGl0ID0gW10KICAgIGZvciB4IGluIHJhbmdlKGxvLCBoaSk6CiAgICAgICAgZGlmZiA9IDAKICAgICAgICBmb3IgeSBpbiByYW5nZSgwLCBoLCAyKToKICAgICAgICAgICAgaSA9ICh5ICogdyArIHgpICogMwogICAgICAgICAgICBmb3IgYyBpbiByYW5nZSgzKToKICAgICAgICAgICAgICAgIGlmIGFicyhidWZbaSArIGNdIC0gYmFzZVtpICsgY10pID4gNjA6CiAgICAgICAgICAgICAgICAgICAgZGlmZiArPSAxCiAgICAgICAgaWYgZGlmZiA+PSAyOgogICAgICAgICAgICBoaXQuYXBwZW5kKHggKyB4b2ZmKQogICAgaWYgbm90IGhpdDoKICAgICAgICByZXR1cm4gTm9uZQogICAgcmV0dXJuIChoaXRbMF0sIGhpdFstMV0pCgoKZGVmIGRvX2xheW91dChkYXRhLCB3LCBoLCB4b2ZmKToKICAgIGNvbHMgPSBbXQogICAgZm9yIHggaW4gcmFuZ2Uodyk6CiAgICAgICAgZGFyayA9IDAKICAgICAgICBmb3IgeSBpbiByYW5nZShoKToKICAgICAgICAgICAgaSA9ICh5ICogdyArIHgpICogMwogICAgICAgICAgICBsdW0gPSAoZGF0YVtpXSAqIDI5OSArIGRhdGFbaSArIDFdICogNTg3ICsgZGF0YVtpICsgMl0gKiAxMTQpIC8vIDEwMDAKICAgICAgICAgICAgaWYgbHVtIDwgMTcwOgogICAgICAgICAgICAgICAgZGFyayArPSAxCiAgICAgICAgY29scy5hcHBlbmQoZGFyaykKICAgIGNvdmVyZWQgPSBzZXQoKQogICAgZm9yIHggaW4gcmFuZ2Uodyk6CiAgICAgICAgaWYgY29sc1t4XSA+PSAyOgogICAgICAgICAgICBmb3IgZCBpbiByYW5nZSg1KToKICAgICAgICAgICAgICAgIGlmIHggKyBkIDwgdzoKICAgICAgICAgICAgICAgICAgICBjb3ZlcmVkLmFkZCh4ICsgZCkKICAgIHJ1bnMgPSBbXQogICAgY3VyID0gW10KICAgIHByZXYgPSAtMTAKICAgIGZvciB4IGluIHNvcnRlZChjb3ZlcmVkKToKICAgICAgICBpZiBjdXIgYW5kIHggIT0gcHJldiArIDE6CiAgICAgICAgICAgIHJ1bnMuYXBwZW5kKGN1cikKICAgICAgICAgICAgY3VyID0gW10KICAgICAgICBjdXIuYXBwZW5kKHgpCiAgICAgICAgcHJldiA9IHgKICAgIGlmIGN1cjoKICAgICAgICBydW5zLmFwcGVuZChjdXIpCiAgICBwcmludCgnICcuam9pbignJWQ6JWQnICUgKHJbMF0gKyAobGVuKHIpIC0gMSkgLy8gMiArIHhvZmYsIGxlbihyKSkgZm9yIHIgaW4gcnVucykpCgoKZGVmIGRvX2ZyYW1lcyhkYXRhLCB3LCBoLCB4MSwgeDIsIHhvZmYpOgogICAgZnNpemUgPSB3ICogaCAqIDMKICAgIHRvdGFsID0gbGVuKGRhdGEpIC8vIGZzaXplCiAgICBwcmludCgndG90YWwgJWQnICUgdG90YWwpCiAgICBpZiB0b3RhbCA8PSAwOgogICAgICAgIHJldHVybgogICAgYmFzZSA9IGRhdGFbMDpmc2l6ZV0KICAgIGJhc2VfaGFzaCA9IHN0cmlwX2hhc2goYmFzZSwgdywgaCwgeG9mZiwgeDEsIHgyKQogICAgcHJpbnQoJ2Jhc2UgJXMnICUgYmFzZV9oYXNoKQogICAgcnVucyA9IFtdCiAgICBmb3IgayBpbiByYW5nZSh0b3RhbCk6CiAgICAgICAgYnVmID0gZGF0YVtrICogZnNpemU6KGsgKyAxKSAqIGZzaXplXQogICAgICAgIGhzaCA9IHN0cmlwX2hhc2goYnVmLCB3LCBoLCB4b2ZmLCB4MSwgeDIpCiAgICAgICAgY29scyA9ICctJwogICAgICAgIGlmIGhzaCAhPSBiYXNlX2hhc2g6CiAgICAgICAgICAgIHJuZyA9IGRpZmZfY29scyhidWYsIGJhc2UsIHcsIGgsIHgxLCB4MiwgeG9mZikKICAgICAgICAgICAgaWYgcm5nOgogICAgICAgICAgICAgICAgY29scyA9ICclZC0lZCcgJSBybmcKICAgICAgICBpZiBydW5zIGFuZCBydW5zWy0xXVsyXSA9PSBoc2ggYW5kIHJ1bnNbLTFdWzNdID09IGNvbHM6CiAgICAgICAgICAgIHJ1bnNbLTFdWzFdID0gawogICAgICAgIGVsc2U6CiAgICAgICAgICAgIHJ1bnMuYXBwZW5kKFtrLCBrLCBoc2gsIGNvbHNdKQogICAgZm9yIHIgaW4gcnVuczoKICAgICAgICBwcmludCgnJWQgJWQgJXMgJXMnICUgKHJbMF0sIHJbMV0sIHJbMl0sIHJbM10pKQoKCmNtZCA9IHN5cy5hcmd2WzFdCmRhdGEgPSBsb2FkKHN5cy5hcmd2WzJdKQp3ID0gaW50KHN5cy5hcmd2WzNdKQpoID0gaW50KHN5cy5hcmd2WzRdKQppZiBjbWQgPT0gJ2xheW91dCc6CiAgICBkb19sYXlvdXQoZGF0YVs6dyAqIGggKiAzXSwgdywgaCwgaW50KHN5cy5hcmd2WzVdKSkKZWxpZiBjbWQgPT0gJ3N0cmlwJzoKICAgIHByaW50KHN0cmlwX2hhc2goZGF0YVs6dyAqIGggKiAzXSwgdywgaCwgaW50KHN5cy5hcmd2WzVdKSwgaW50KHN5cy5hcmd2WzZdKSwgaW50KHN5cy5hcmd2WzddKSkpCmVsaWYgY21kID09ICdmcmFtZXMnOgogICAgZG9fZnJhbWVzKGRhdGEsIHcsIGgsIGludChzeXMuYXJndls1XSksIGludChzeXMuYXJndls2XSksIGludChzeXMuYXJndls3XSkpCg==';
  // 录屏脚本（10/20fps 录任务栏一行，动作前 1.6s 开始录），base64 内联
  const REC_SCRIPT_B64 = 'IyEvYmluL2Jhc2gKIyDnlKjms5U6IHJlYy5zaCA8bW9kZTp1cHxyYWRpby1vbj4gPGR1cuenkj4gPHc+IDxoPiA8eT4gPHByb2ZpbGU+IDxwYXNzd29yZD4gW2Zwc10KIyDor7TmmI46IOS7pSAxMGZwcyDlvZXliLbku7vliqHmoI/kuIDooYzvvIjmlbTooYzvvIx4IOWBj+enu+WbuuWumuS4uiAw77yJ77yM5b2V5Yi25byA5aeLIDEuNiDnp5LlkI7miafooYzliqjkvZzvvIwKIyAgICAgICDnlKjkuo7mjZXmjYnjgIxXSUZJIOi/nuaOpeS4reOAjeeahOeerOaAgei/h+eoi+aViOaenO+8m+W9leWDj+eUseiwg+eUqOaWueeUqCBweXRob24g6ISa5pys6YCQ5bin6Kej5p6Q44CCCm1vZGU9IiQxIgpkdXI9IiQyIgpydz0iJDMiCnJoPSIkNCIKcnk9IiQ1Igpwcm9maWxlPSIkNiIKcGFzc3dvcmQ9IiQ3IgpmcHM9IiQ4IgppZiBbIC16ICIkZnBzIiBdOyB0aGVuCiAgZnBzPTEwCmZpCnJhdz0vdG1wL21pZHNjZW5lLTE1MDQxMzktZnJhbWVzLnJhdwphY3Q9L3RtcC9taWRzY2VuZS0xNTA0MTM5LWFjdC5sb2cKZXhwb3J0IERJU1BMQVk9OjAKcm0gLWYgIiRyYXciICIkYWN0IgpmZm1wZWcgLWxvZ2xldmVsIGVycm9yIC15IC1mIHgxMWdyYWIgLWRyYXdfbW91c2UgMCAtZnJhbWVyYXRlICIkZnBzIiAtdmlkZW9fc2l6ZSAke3J3fXgke3JofSAtaSA6MCswLCR7cnl9IC10ICIkZHVyIiAtZiByYXd2aWRlbyAtcGl4X2ZtdCByZ2IyNCAiJHJhdyIgPiAvZGV2L251bGwgMj4mMSAmCmZmcGlkPSQhCnNsZWVwIDEuNgppZiBbICIkbW9kZSIgPSAidXAiIF07IHRoZW4KICBlY2hvICIkcGFzc3dvcmQiIHwgc3VkbyAtUyAtcCAnJyBubWNsaSBjb25uZWN0aW9uIHVwICIkcHJvZmlsZSIgPj4gIiRhY3QiIDI+JjEKZWxpZiBbICIkbW9kZSIgPSAicmFkaW8tb24iIF07IHRoZW4KICBlY2hvICIkcGFzc3dvcmQiIHwgc3VkbyAtUyAtcCAnJyBubWNsaSByYWRpbyB3aWZpIG9uID4+ICIkYWN0IiAyPiYxCmZpCndhaXQgJGZmcGlkCmVjaG8gZG9uZQo=';

  // AI 视觉断言只落在「面板网络卡片的大字文案」上（"无线网络/未连接"这类状态文字，AI 读得准）；
  // 任务栏 16px 小图标实测 AI 无法可靠分辨形状（同一张画面，步骤 1 判"有线图标"、步骤 2 判"扇形 WiFi 带红叉"，
  // 而两次的条带像素指纹字节级相同），故图标不变性改用条带像素指纹判定，AI 不参与形状判断。
  const panelCardPrompt = (netText, stateText) => `当前已打开屏幕右下角的快捷面板：面板左上角的网络卡片显示"${netText}"，`
    + `状态文字为"${stateText}"`;

  // 屏幕分辨率（xdotool 坐标系）
  let screenSize = { w: 1920, h: 1080 };
  // 用例开始时的插件区基线（图标数 / 像素指纹 / 图标中心）与面板打开后的指纹基线
  let baseline = { count: 0, hash: '', centers: [] };
  let stripOpenHash = '';
  // 任务栏窗口几何与插件区条带范围（绝对坐标，左闭右开）
  let dockGeom = { x: 0, y: 0, w: 0, h: 0 };
  let stripRange = { x1: 0, x2: 0 };
  // 用例开始时的插件勾选状态 / 连接配置列表 / 无线开关 / 已连接无线名（收尾还原比对）
  let originChecked = [];
  let originProfiles = [];
  let originRadio = 'enabled';
  let originWifiConn = '';
  // 被临时关闭 autoconnect 的无线配置名（收尾恢复）
  let wifiAutoOff = [];
  // 无线网卡设备名 / PCI 地址 / 驱动名
  let wifiDev = '';
  let wifiPci = '';
  let wifiDriver = '';
  // 本次用于手动连接/自动回连的开放热点
  let ssid = '';
  // 是否已把无线网卡 unbind（收尾必须 bind 回来）
  let wifiUnbound = false;
  // 步骤 1 打开的快捷面板窗口 id（后续步骤据此证明"面板未重开、图标动态更新"）
  let panelId = '';
  // 步骤 2 由"连接中"瞬态算出的网络图标槽（步骤 4 比对用）
  let netSlot = { x1: 0, x2: 0 };

  // ── 工具函数：读窗口几何（xdotool getwindowgeometry --shell）──
  const readGeom = async (system, id) => {
    const out = String((await system.exec(`xdotool getwindowgeometry --shell ${id}`)).stdout || '');
    const values = Object.create(null); // 动态键值表：Object.create(null) 让 TS 推断为 any，同时是合法 JS（框架按 JS 执行脚本）
    out.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length === 2) {
        values[parts[0].trim()] = parts[1].trim();
      }
    });
    return {
      x: parseInt(values.X, 10),
      y: parseInt(values.Y, 10),
      w: parseInt(values.WIDTH, 10),
      h: parseInt(values.HEIGHT, 10),
    };
  };

  // ── 工具函数：读任务栏窗口几何（一次读取后缓存：任务栏位置在用例期间不变，而每次读要 2 次 exec）──
  let dockGeomCache = null;
  const readDockGeom = async (system) => {
    if (dockGeomCache) {
      return dockGeomCache;
    }
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map(item => item.trim()).filter(Boolean);
    assertTrue(ids.length > 0, '前置条件失败：未找到任务栏窗口（org.deepin.ds.dock）');
    dockGeomCache = await readGeom(system, ids[0]);
    return dockGeomCache;
  };

  // ── 工具函数：鼠标移到桌面空白处（避免 hover 态影响截图与像素指纹）──
  const parkMouse = async (system) => {
    await system.exec('xdotool mousemove 960 300');
  };

  // ── 工具函数：抓任务栏一行并聚类出插件区图标（x=中心，w=宽度，均已换算为屏幕坐标）──
  // "鼠标移到空白处 → 停 400ms 防 hover 高亮 → 抓图 → 像素解析"合并成一条命令：
  // 原来这 4 步是 4 次 exec（读几何 2 次 + ffmpeg + python），平台机上每次 exec 还多一次报告截图开销。
  // 注意必须用 sh -c 包一层：框架给 system.exec 加的 DISPLAY/XAUTHORITY 前缀只作用于命令串的第一条命令，
  // 直接写 "xdotool ... && ffmpeg ..." 时 ffmpeg 拿不到 XAUTHORITY，会报
  // "Authorization required, but no authorization protocol specified / Cannot open display :0+..." (exit 251)。
  const readLayout = async (system) => {
    const geom = await readDockGeom(system);
    const cmd = `sh -c 'xdotool mousemove 960 300 sleep 0.4 && ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 `
      + `-video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${RAW_ROW} `
      + `&& python3 ${FP_SCRIPT} layout ${RAW_ROW} ${geom.w} ${geom.h} ${geom.x}'`;
    const out = await system.exec(cmd);
    const items = String(out.stdout || '').trim().split(/\s+/).filter(Boolean).map(token => {
      const parts = token.split(':');
      return { x: parseInt(parts[0], 10), w: parseInt(parts[1], 10) };
    }).filter(item => item.x > screenSize.w / 2);
    return { geom, items };
  };

  // ── 工具函数：对最近一次抓取的 RAW_ROW 求条带 md5（依赖 stripRange）──
  const readStripHash = async (system, geom) => {
    assertTrue(stripRange.x2 - stripRange.x1 > 50,
      `内部错误：插件区条带范围无效（${stripRange.x1}~${stripRange.x2}）`);
    const out = await system.exec(`python3 ${FP_SCRIPT} strip ${RAW_ROW} ${geom.w} ${geom.h} ${geom.x} ${stripRange.x1} ${stripRange.x2}`);
    return String(out.stdout || '').trim();
  };

  // ── 工具函数：抓一次 → 出图标位置 + 条带指纹（readLayout 内部已把鼠标移到空白处，这里不再重复移）──
  const readStrip = async (system) => {
    const layout = await readLayout(system);
    const hash = await readStripHash(system, layout.geom);
    return { geom: layout.geom, items: layout.items, centers: layout.items.map(item => item.x), hash };
  };

  // ── 工具函数：计算插件区条带范围（时间日期是最宽的簇，作右边界锚点；最左插件簇作左边界）──
  const computeStripRange = (items) => {
    const clocks = items.filter(item => item.x > screenSize.w * 0.9 && item.w >= 40).sort((a, b) => b.w - a.w);
    assertTrue(clocks.length > 0, '前置条件失败：未能在任务栏插件区定位时间日期插件');
    const clock = clocks[0];
    const left = items.reduce((min, item) => Math.min(min, item.x - Math.floor((item.w - 1) / 2)), 99999);
    return { x1: left - 14, x2: clock.x - Math.floor((clock.w - 1) / 2) - 14 };
  };

  // ── 工具函数：插件勾选状态（Dock1 plugins 每项为 id/名称/key/分类/图标/bool）──
  const readCheckedPlugins = async (system) => {
    const raw = String((await system.exec(`busctl --user call ${DOCK_BUS} plugins`)).stdout || '');
    const pairs = [];
    const pattern = /"([^"]+)"\s+"[^"]*"\s+"[^"]*"\s+"[^"]*"\s+"[^"]*"\s+(true|false)/g;
    let matched = pattern.exec(raw);
    while (matched !== null) {
      pairs.push({ id: matched[1], on: matched[2] === 'true' });
      matched = pattern.exec(raw);
    }
    return pairs;
  };

  // ── 工具函数：网络状态（4 条 nmcli 合并成一次 exec，解析结果与公共方法 net.readNetworkState 完全一致）──
  // 平台报告机上每次 system.exec 除命令本身外还要多生成一次报告截图（实测 1.2~1.7s），
  // 而 net.readNetworkState 内部是 4 次 exec；本用例要读二十几次网络状态（含轮询），
  // 仅这一项在平台上就吃掉 2 分钟以上，故合并成 1 次（beforeAll 里会与公共方法做一次一致性自检）。
  const STATE_SEP = '@@MIDSCENE-1504139@@';
  const readState = async (system) => {
    const cmd = 'nmcli -t -f NAME,TYPE,AUTOCONNECT connection show'
      + `; echo '${STATE_SEP}'`
      + '; nmcli -t -f NAME,TYPE,DEVICE connection show --active'
      + `; echo '${STATE_SEP}'`
      + '; nmcli -t -f WIFI general'
      + `; echo '${STATE_SEP}'`
      + '; nmcli -t -f DEVICE,TYPE,STATE device';
    const out = String((await system.exec(cmd)).stdout || '');
    const parts = out.split(STATE_SEP);
    if (parts.length !== 4) {
      // 兜底：合并读取异常时回退公共方法，保证判据不会因为读取方式变化而失真
      console.log(`  - 合并读取网络状态输出异常（分段 ${parts.length} 段），回退 net.readNetworkState`);
      return net.readNetworkState({ system });
    }
    const splitLines = (output) => String(output || '').split('\n').map(line => line.trim()).filter(Boolean);
    const profiles = splitLines(parts[0]).map(line => {
      const fields = line.split(':');
      return { name: fields[0], type: fields[1], autoconnect: fields[2] };
    });
    const activeConnections = splitLines(parts[1]).map(line => {
      const fields = line.split(':');
      return { name: fields[0], type: fields[1], device: fields[2] };
    });
    const wifiRadio = String(parts[2] || '').trim() || 'unknown';
    const deviceStates = splitLines(parts[3]).map(line => {
      const fields = line.split(':');
      return { device: fields[0], type: fields[1], state: fields[2] };
    });
    return { profiles, activeConnections, deviceStates, wifiRadio };
  };

  // ── 工具函数：当前无线网卡设备名（无设备时返回空串）──
  const readWifiDev = async (system) => {
    const devices = net.findWifiDevices(await readState(system));
    return devices.length > 0 ? devices[0].device : '';
  };

  // ── 工具函数：当前无线网卡设备状态（connected / disconnected / unavailable / 空串=设备不存在）──
  const readWifiDeviceState = async (system, device) => {
    const devices = net.findWifiDevices(await readState(system));
    const hit = devices.filter(item => item.device === device)[0];
    return hit ? hit.state : '';
  };

  // ── 工具函数：轮询等待 ──
  const waitUntil = async (check, timeoutMs, intervalMs = 500) => {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      if (await check()) {
        return true;
      }
      await sleep(intervalMs);
    }
    return false;
  };

  // ── 工具函数：无线网卡 unbind / bind（模拟拔插，走公共 sudoCmd）──
  const unbindWifi = async (system, passWord) => {
    await system.exec(net.sudoCmd(passWord, `sh -c "echo ${wifiPci} > /sys/bus/pci/drivers/${wifiDriver}/unbind"`));
  };

  const bindWifi = async (system, passWord) => {
    await system.exec(net.sudoCmd(passWord, `sh -c "echo ${wifiPci} > /sys/bus/pci/drivers/${wifiDriver}/bind"`));
  };

  // ── 工具函数：读快捷面板窗口（关闭时仍是 10x10 的小窗口，用尺寸判断是否打开）──
  const readPanel = async (system) => {
    const out = String((await system.exec('xwininfo -root -tree 2>/dev/null | grep "dde-shell/panelpopup"')).stdout || '');
    const line = out.split('\n').filter(item => item.trim().length > 0)[0] || '';
    const geo = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    return {
      id: line.trim().split(/\s+/)[0] || '',
      open: !!geo && parseInt(geo[1], 10) > 100 && parseInt(geo[2], 10) > 100,
      w: geo ? parseInt(geo[1], 10) : 0,
      h: geo ? parseInt(geo[2], 10) : 0,
    };
  };

  // ── 工具函数：定位快捷面板开关（时间日期左侧紧邻的那个插件簇）──
  const findQuickPanelToggle = (items) => {
    const clocks = items.filter(item => item.x > screenSize.w * 0.9 && item.w >= 40);
    assertTrue(clocks.length > 0, '未能在任务栏插件区定位时间日期插件，无法打开快捷面板');
    const clockLeft = clocks[0].x - Math.floor((clocks[0].w - 1) / 2);
    const candidates = items.filter(item => item.x + Math.floor((item.w - 1) / 2) < clockLeft);
    assertTrue(candidates.length > 0, '未能在时间日期左侧定位快捷面板开关图标');
    return candidates.reduce((right, item) => (item.x > right.x ? item : right), candidates[0]);
  };

  // ── 工具函数：关闭快捷面板（Escape 对本面板无效，必须点桌面空白处）──
  const closeQuickPanel = async (system) => {
    if (!(await net.isPanelPopupOpen({ system }))) {
      return;
    }
    const x = Math.floor(screenSize.w / 3);
    const y = Math.floor(screenSize.h / 4);
    // 移鼠标 + 停顿 + 点击合成一条命令（平台机上每次 exec 还多一次报告截图开销）
    await system.exec(`xdotool mousemove ${x} ${y} sleep 0.3 click 1`);
    const closed = await waitUntil(async () => !(await net.isPanelPopupOpen({ system })), 8000, 300);
    assertTrue(closed, '快捷面板未能关闭（点击桌面空白处后面板仍处于打开状态）');
    await parkMouse(system);
    await sleep(600);
  };

  // ── 工具函数：打开快捷面板（确定性点击开关图标 + 窗口尺寸校验，最多 3 次）──
  const openQuickPanel = async (system) => {
    for (let round = 1; round <= 3; round += 1) {
      const layout = await readLayout(system);
      const toggle = findQuickPanelToggle(layout.items);
      const clickY = layout.geom.y + Math.floor(layout.geom.h / 2);
      // 移鼠标 + 停顿 + 点击合成一条命令（平台机上每次 exec 还多一次报告截图开销）
      await system.exec(`xdotool mousemove ${toggle.x} ${clickY} sleep 0.3 click 1`);
      if (await waitUntil(() => net.isPanelPopupOpen({ system }), 8000, 400)) {
        console.log(`  - 快捷面板已打开（点击 x=${toggle.x}, y=${clickY}）`);
        return;
      }
      console.log(`  - 第 ${round} 次点击快捷面板开关未弹出面板，重试`);
      await closeQuickPanel(system);
    }
    throw new Error('无法打开快捷面板（3 次点击均未弹出）');
  };

  // ── 工具函数：AI 视觉断言（失败重试一次）──
  const aiAssertRetry = async (agent, prompt, label) => {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        await agent.aiAssert(prompt, { deepThink: true });
        return;
      } catch (err) {
        console.log(`  - 第 ${attempt} 次确认${label}未通过（${String(err).slice(0, 100)}），重试`);
        if (attempt < 2) {
          await sleep(1500);
        }
      }
    }
    throw new Error(`无法确认${label}`);
  };

  // ── 工具函数：用框架自带截图能力录制当前屏幕（device.screenshotBase64 → PNG base64）──
  const captureScreen = async (device, label) => {
    let base64 = '';
    try {
      base64 = await device.screenshotBase64();
    } catch (err) {
      console.log(`  - 录制屏幕失败（${label}）：${String(err).slice(0, 100)}`);
    }
    assertTrue(typeof base64 === 'string' && base64.length > 1000,
      `屏幕录制失败：未能通过 device.screenshotBase64() 取得「${label}」的屏幕画面`);
    return base64;
  };

  // ── 工具函数：抓任务栏插件区条带并放大 4 倍（便于在报告里看清 16px 的网络图标），失败返回空串 ──
  // 抓图 + base64 合并成一条命令（平台机上每次 exec 还多一次报告截图开销）
  const captureStripZoom = async (system, label) => {
    try {
      const w = stripRange.x2 - stripRange.x1;
      const out = String((await system.exec(`ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 -video_size ${w}x${dockGeom.h} `
        + `-i :0+${stripRange.x1},${dockGeom.y} -frames:v 1 -vf scale=iw*4:ih*4:flags=neighbor ${ZOOM_PNG} `
        + `&& base64 -w0 ${ZOOM_PNG}`)).stdout || '').trim();
      if (out.length > 2000 && out.indexOf('iVBORw0KGgo') === 0) {
        console.log(`  - 任务栏插件区放大图已生成（${label}，base64 ${out.length} 字符）`);
        return out;
      }
      console.log(`  - 任务栏插件区放大图生成失败（${label}）：base64 长度 ${out.length}`);
    } catch (err) {
      console.log(`  - 任务栏插件区放大图生成失败（${label}）：${String(err).slice(0, 100)}`);
    }
    return '';
  };

  // ── 工具函数：录制任务栏一行 + 在录制过程中执行动作（up=手动连接 / radio-on=开启无线开关）──
  const recordTransient = async (system, mode, seconds, passWord, fps) => {
    await parkMouse(system);
    await sleep(600);
    // 第 6 个参数是"要操作的连接配置名"（步骤 4 走自动回连、不直接用），第 7 个是 sudo 口令，第 8 个是录制帧率
    const out = await system.exec(`bash ${REC_SCRIPT} ${mode} ${seconds} ${dockGeom.w} ${dockGeom.h} ${dockGeom.y} '${TEMP_WIFI}' '${passWord}' ${fps}`);
    const text = String(out.stdout || '').trim();
    assertTrue(text.indexOf('done') !== -1, `录制任务栏画面失败（${mode}）：${text.slice(0, 200)}`);
    const actLog = String((await system.exec(`cat ${ACT_LOG} 2>/dev/null`)).stdout || '').trim();
    console.log(`  - 已录制任务栏 ${seconds}s（${fps}fps，动作在开始 1.6s 后执行）；动作输出: ${actLog || '(空)'}`);
  };

  // ── 工具函数：解析录像的逐帧条带指纹（返回 { total, baseHash, runs }）──
  const readVideoRuns = async (system) => {
    const out = String((await system.exec(`python3 ${FP_SCRIPT} frames ${RAW_VIDEO} ${dockGeom.w} ${dockGeom.h} ${stripRange.x1} ${stripRange.x2} 0`)).stdout || '');
    const lines = out.split('\n').map(line => line.trim()).filter(Boolean);
    assertTrue(lines.length >= 3, `录像解析失败：python 输出异常（${out.slice(0, 200)}）`);
    const total = parseInt(String(lines[0]).split(/\s+/)[1], 10) || 0;
    const baseHash = String(lines[1]).split(/\s+/)[1] || '';
    const runs = [];
    for (let i = 2; i < lines.length; i += 1) {
      const parts = lines[i].split(/\s+/);
      if (parts.length < 4) {
        continue;
      }
      let cols = null;
      if (parts[3] !== '-') {
        const seg = parts[3].split('-');
        cols = [parseInt(seg[0], 10), parseInt(seg[1], 10)];
      }
      runs.push({ start: parseInt(parts[0], 10), end: parseInt(parts[1], 10), hash: parts[2], cols });
    }
    return { total, baseHash, runs };
  };

  // ── 工具函数：分析"WIFI 连接中"瞬态（过程效果）：必须有变化、变化只在一个图标槽内，结束后回到基线 ──
  const analyzeTransient = (video, refHash, label, requireRecovery, minChangedFrames) => {
    assertTrue(video.total >= 60, `${label}：录制帧数过少（${video.total} 帧），无法判断"WIFI 连接中"过程效果`);
    const runs = video.runs;
    assertTrue(runs.length >= 2, `${label}：录制结果只有 ${runs.length} 段，无法判断过程效果`);
    assertEqual(runs[0].hash, refHash,
      `${label}：动作开始前任务栏插件区就不在基线状态（帧 0~${runs[0].end} 指纹 ${runs[0].hash} vs ${refHash}）`);
    const changed = runs.filter(run => run.hash !== refHash);
    assertTrue(changed.length > 0,
      `${label}：整个连接过程中任务栏插件区像素没有任何变化，未出现"WIFI 连接中"的状态过程效果`);
    let changedFrames = 0;
    changed.forEach(run => {
      changedFrames += run.end - run.start + 1;
    });
    assertTrue(changedFrames >= minChangedFrames,
      `${label}：连接过程中只有 ${changedFrames} 帧发生变化（${video.total} 帧录制），未能捕捉到"WIFI 连接中"过程效果`);
    const withCols = changed.filter(run => run.cols !== null);
    assertEqual(withCols.length, changed.length, `${label}：有变化的帧未能定位到具体变化列`);
    let slotX1 = 99999;
    let slotX2 = 0;
    withCols.forEach(run => {
      slotX1 = Math.min(slotX1, run.cols[0]);
      slotX2 = Math.max(slotX2, run.cols[1]);
    });
    assertTrue(slotX2 - slotX1 <= 32,
      `${label}：连接过程中的变化区域宽 ${slotX2 - slotX1}px（${slotX1}~${slotX2}），超过一个图标宽度，说明不止网络图标在变化`);
    const lastRun = runs[runs.length - 1];
    const recovered = lastRun.hash === refHash;
    if (requireRecovery) {
      assertEqual(lastRun.hash, refHash,
        `${label}：连接结束后任务栏插件区未恢复为有线图标基线（末帧 ${lastRun.hash} vs ${refHash}）`);
    }
    return {
      total: video.total,
      changed: changedFrames,
      first: changed[0].start,
      lastIndex: changed[changed.length - 1].end,
      slot: { x1: slotX1, x2: slotX2 },
      recovered,
    };
  };

  // ── 工具函数：解析录像 + 断言 ──
  const readTransient = async (system, label, requireRecovery, minChangedFrames) => {
    const video = await readVideoRuns(system);
    return analyzeTransient(video, stripOpenHash, label, requireRecovery, minChangedFrames);
  };

  // ── 工具函数：删除用例期间新增的连接配置（临时无线配置 + NM 自动生成的重复配置），保留用例开始时的配置 ──
  const cleanupExtraProfiles = async (system, passWord) => {
    const state = await readState(system);
    const extras = state.profiles.map(item => item.name).filter(name => originProfiles.indexOf(name) === -1);
    for (let i = 0; i < extras.length; i += 1) {
      const result = await system.exec(net.sudoCmd(passWord, `nmcli connection delete '${extras[i]}'`));
      const text = String(result.stdout || '').trim().split('\n').pop() || '';
      console.log(`  - 已删除用例期间新增的连接配置: ${extras[i]}（${text}）`);
    }
    if (extras.length > 0) {
      await system.exec(net.sudoCmd(passWord, 'nmcli connection reload'));
      await sleep(1500);
    }
    return extras;
  };

  beforeAll(async ({ system, env }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    const passWord = (env && env.testPassword) || process.env.TEST_PASSWORD || '';

    const display = await system.exec('xdotool getdisplaygeometry');
    const size = String(display.stdout || '').trim().split(/\s+/);
    assertEqual(size.length, 2, '前置条件失败：无法获取屏幕分辨率');
    screenSize = { w: parseInt(size[0], 10), h: parseInt(size[1], 10) };

    // 写入像素指纹脚本 / 录屏脚本（base64 内联，避免换行与引号转义）
    await system.exec(`rm -f ${FP_SCRIPT} ${REC_SCRIPT} ${RAW_ROW} ${RAW_VIDEO} ${ZOOM_PNG} ${ACT_LOG}`);
    await system.exec(`python3 -c "import base64;open('${FP_SCRIPT}','wb').write(base64.b64decode('${FP_SCRIPT_B64}'))"`);
    await system.exec(`python3 -c "import base64;open('${REC_SCRIPT}','wb').write(base64.b64decode('${REC_SCRIPT_B64}'))"`);
    const fpSize = parseInt(String((await system.exec(`stat -c %s ${FP_SCRIPT}`)).stdout || '0').trim(), 10) || 0;
    const recSize = parseInt(String((await system.exec(`stat -c %s ${REC_SCRIPT}`)).stdout || '0').trim(), 10) || 0;
    assertTrue(fpSize > 900, `前置条件失败：像素指纹脚本写入失败（${FP_SCRIPT} 仅 ${fpSize} 字节）`);
    assertTrue(recSize > 300, `前置条件失败：录屏脚本写入失败（${REC_SCRIPT} 仅 ${recSize} 字节）`);

    // 关闭可能残留的浮层，鼠标移开
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(600);
    await closeQuickPanel(system);
    await parkMouse(system);

    // 前置条件：有线已连接 + 存在无线网卡（步骤 2 要"新接入"它，步骤 1 前会被解绑）
    // 自检：本用例把 4 条 nmcli 合并成一次 exec 读取，解析结果必须与公共方法 net.readNetworkState 完全一致
    const state = await readState(system);
    const stateReference = await net.readNetworkState({ system });
    assertEqual(JSON.stringify(state), JSON.stringify(stateReference),
      '内部错误：合并读取网络状态的结果与公共方法 net.readNetworkState 不一致');
    console.log('  - 网络状态合并读取自检通过（与 net.readNetworkState 结果一致）');
    assertTrue(net.findActiveEthernet(state).length > 0,
      '前置条件失败：有线网络未连接（用例要求"只有有线网线"，且本机控制链路依赖有线）');
    const wifiDevices = net.findWifiDevices(state);
    assertTrue(wifiDevices.length > 0,
      '前置条件失败：系统未检测到无线网卡设备（用例步骤 2 需要"新接入无线网卡"）');
    wifiDev = wifiDevices[0].device;
    originRadio = state.wifiRadio;
    const activeWifi = state.activeConnections.filter(item => item.type === '802-11-wireless');
    originWifiConn = activeWifi.length > 0 ? activeWifi[0].name : '';
    if (originRadio !== 'enabled') {
      await system.exec(net.sudoCmd(passWord, 'nmcli radio wifi on'));
      assertTrue(await waitUntil(async () => (await readState(system)).wifiRadio === 'enabled', 20000),
        '前置条件失败：无法打开无线网络开关');
    }
    console.log(`  - 屏幕 ${screenSize.w}x${screenSize.h}；有线已连接；无线网卡 ${wifiDev}`
      + `（无线开关 ${originRadio}，已连接无线 ${originWifiConn || '无'}）`);

    // 无线网卡 PCI 地址与驱动名（拔插用）
    const pciPath = String((await system.exec(`readlink -f /sys/class/net/${wifiDev}/device`)).stdout || '').trim();
    const driverPath = String((await system.exec(`readlink -f /sys/class/net/${wifiDev}/device/driver`)).stdout || '').trim();
    wifiPci = pciPath.split('/').pop();
    wifiDriver = driverPath.split('/').pop();
    assertTrue(wifiPci.length > 0 && wifiDriver.length > 0,
      `前置条件失败：无法解析无线网卡 PCI 地址/驱动名（${pciPath} / ${driverPath}）`);

    // 选一个当前可连的开放热点（此刻网卡在位才能扫描；步骤 2 手动连接、步骤 4 自动回连都用它）
    ssid = (await net.pickOpenSsid({ system }, ['uniontech-m', 'uniontech'])) || '';
    assertTrue(ssid !== '', '前置条件失败：当前环境没有可连接的开放热点（无法验证"手动连接 WIFI / 自动回连"）');
    console.log(`  - 无线网卡 PCI ${wifiPci}，驱动 ${wifiDriver}；本次使用开放热点 ${ssid}`);

    // 记录插件勾选状态 / 连接配置名单（收尾比对），并把已有无线配置的 autoconnect 临时关掉
    // （否则步骤 2「接入网卡后仍应处于未连接」会被自动回连破坏）
    originChecked = (await readCheckedPlugins(system)).filter(item => item.on).map(item => item.id).sort();
    originProfiles = state.profiles.map(item => item.name).sort();
    const wifiProfiles = state.profiles.filter(item => item.type === '802-11-wireless' && item.autoconnect === 'yes');
    for (let i = 0; i < wifiProfiles.length; i += 1) {
      await system.exec(net.sudoCmd(passWord, `nmcli connection modify '${wifiProfiles[i].name}' connection.autoconnect no`));
      wifiAutoOff.push(wifiProfiles[i].name);
    }
    if (wifiAutoOff.length > 0) {
      console.log(`  - 已临时关闭已有无线配置的自动连接：${wifiAutoOff.join('/')}（收尾恢复）`);
    }

    // 前置「只有有线网线」：解绑无线网卡驱动，让系统真正没有无线设备
    await unbindWifi(system, passWord);
    wifiUnbound = true;
    assertTrue(await waitUntil(async () => (await readWifiDev(system)) === '', 40000),
      `前置条件失败：解绑无线网卡驱动后 nmcli 仍能读到无线网卡（${(await readWifiDev(system)) || '无'}）`);
    await sleep(4000);

    // 基线：插件区图标位置 + 条带像素指纹（同一状态连拍两次必须一致，防动画/瞬态误判）
    await parkMouse(system);
    await sleep(400);
    const first = await readLayout(system);
    assertTrue(first.items.length >= 5, `前置条件失败：任务栏插件区识别到的图标过少（${first.items.length} 个）`);
    dockGeom = first.geom;
    stripRange = computeStripRange(first.items);
    const firstHash = await readStripHash(system, first.geom);
    const second = await readStrip(system);
    assertEqual(second.hash, firstHash, '前置条件失败：任务栏插件区像素不稳定（同一状态两次抓取不一致）');
    baseline = { count: first.items.length, hash: firstHash, centers: first.items.map(item => item.x) };
    console.log(`  - 无线网卡已解绑（当前只有有线网线）；插件区图标 ${baseline.count} 个（${baseline.centers.join('/')}），`
      + `条带 x=${stripRange.x1}~${stripRange.x2}，像素指纹 ${baseline.hash}`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1504139-【任务栏】【插件区域】新接入/开启无线WIFI后，插件区域网络图标保持不变', async ({ agent, device, system, env }) => {
    console.log('========== 用例执行开始 ==========');
    const passWord = (env && env.testPassword) || process.env.TEST_PASSWORD || '';

    // ── 步骤 1：任务栏新插件区网络图标展示（默认有线网线图标）──
    console.log('[步骤 1/4] 检查任务栏插件区默认网络图标（只有有线网线）');
    const state1 = await readState(system);
    assertTrue(net.findActiveEthernet(state1).length > 0, '步骤 1/4：前置不成立，有线网络未连接');
    assertEqual(await readWifiDev(system), '',
      '步骤 1/4：前置不成立，系统仍能读到无线网卡设备（用例要求只有有线网线）');
    const step1 = await readStrip(system);
    assertEqual(step1.items.length, baseline.count,
      `步骤 1/4：任务栏插件区图标数 ${step1.items.length}，预期 ${baseline.count}`);
    assertEqual(step1.hash, baseline.hash,
      `步骤 1/4：任务栏插件区显示与用例开始时不一致（${step1.hash} vs ${baseline.hash}）`);
    // 打开快捷面板：面板卡片文案大而明确，与任务栏小图标同屏，一次 AI 断言可同时覆盖"网络状态 + 任务栏图标仍有线"
    await openQuickPanel(system);
    await sleep(1500);
    const panel1 = await readPanel(system);
    assertTrue(panel1.open, '步骤 1/4：快捷面板未打开');
    panelId = panel1.id;
    // 面板打开后开关图标带高亮背景，暗色聚类会多出一簇（实测 10 → 11），此处只以条带指纹为准
    const open1 = await readStrip(system);
    stripOpenHash = open1.hash;
    const shot1 = await captureScreen(device, '步骤 1 默认有线图标');
    const zoom1 = await captureStripZoom(system, '步骤 1 默认有线图标');
    console.log(`  - 面板 ${panelId}（${panel1.w}x${panel1.h}）已打开：面板开关图标呈打开态，插件区条带指纹 ${baseline.hash} → ${stripOpenHash}`
      + '（后续步骤统一以面板打开态指纹为基线）');
    console.log(`  - nmcli 无任何无线设备、有线 connected；插件区 ${step1.items.length} 个图标，像素指纹 ${step1.hash} 与用例开始一致`);
    await agent.recordToReport('步骤 1：任务栏插件区网络图标展示（默认有线网线图标）', {
      content: `前置条件「只有有线网线」已就绪：通过解绑无线网卡驱动让系统无任何无线设备，nmcli 只看到有线连接（connected）。`
        + `任务栏插件区共 ${step1.items.length} 个图标（${step1.centers.join('/')}），条带 x=${stripRange.x1}~${stripRange.x2} 的像素指纹 `
        + `${baseline.hash} 与用例开始时完全一致。打开快捷面板（窗口 ${panelId}，面板开关图标呈打开态，条带指纹变为 ${stripOpenHash}）复核：`
        + '网络卡片显示"有线网络/有线连接"，任务栏网络图标为有线网络（网线/以太网）图标，符合用例预期 1「默认展示有线网线图标」。',
      screenshots: [
        { base64: shot1, description: '只有有线网线时打开快捷面板：网络卡片"有线网络/有线连接"，任务栏网络图标为有线图标' },
        { base64: zoom1, description: '任务栏插件区条带放大 4 倍（时间日期左侧）：网络图标为有线网络图标' },
      ],
    });
    await aiAssertRetry(agent, panelCardPrompt('有线网络', '有线连接'),
      '步骤 1 面板卡片为"有线网络/有线连接"');

    // ── 步骤 2-1：新接入无线网卡（保持有线图标不变）──
    console.log('[步骤 2/4] 新接入无线网卡（PCI 驱动 bind），校验任务栏网络图标保持不变');
    const shot2Before = await captureScreen(device, '步骤 2 接入无线网卡前');
    await bindWifi(system, passWord);
    wifiUnbound = false;
    assertTrue(await waitUntil(async () => (await readWifiDev(system)) === wifiDev, 40000),
      `步骤 2/4：接入无线网卡后 nmcli 仍读不到无线网卡 ${wifiDev}`);
    await sleep(4000);
    const state2a = await readState(system);
    assertTrue(net.findActiveEthernet(state2a).length > 0, '步骤 2/4：接入无线网卡后有线网络断开了');
    assertTrue(!net.isWifiConnected(state2a), '步骤 2/4：接入无线网卡后无线网络已自动连接（用例要求先处于未连接状态）');
    assertEqual(state2a.activeConnections.filter(item => item.type === '802-11-wireless').length, 0,
      '步骤 2/4：接入无线网卡后出现了活动无线连接（预期未连接）');
    const wifiState2a = await readWifiDeviceState(system, wifiDev);
    const strip2a = await readStrip(system);
    assertEqual(strip2a.hash, stripOpenHash,
      `步骤 2/4：接入无线网卡后任务栏插件区像素发生变化（${strip2a.hash} vs 基线 ${stripOpenHash}），网络图标不应改变`);
    const panel2a = await readPanel(system);
    assertEqual(panel2a.id, panelId, '步骤 2/4：快捷面板被重开（窗口 id 变化），插件图标不是动态更新');
    assertTrue(panel2a.open, '步骤 2/4：快捷面板未保持打开状态');
    const shot2a = await captureScreen(device, '步骤 2 接入无线网卡后');
    const zoom2a = await captureStripZoom(system, '步骤 2 接入无线网卡后');
    console.log(`  - 无线网卡 ${wifiDev} 已接入（状态 ${wifiState2a}，无线开关 ${state2a.wifiRadio}，无活动无线连接）；`
      + `任务栏插件区条带指纹仍为 ${stripOpenHash}，面板 ${panelId} 未重开`);
    await agent.recordToReport('步骤 2-1：新接入无线网卡（未连接），网络图标保持有线图标不变', {
      content: `通过 PCI 驱动 bind 模拟接入一台未连接任何网络的 WIFI 设备（${wifiPci} / ${wifiDriver}）：nmcli 出现无线网卡 `
        + `${wifiDev}（状态 ${wifiState2a}），无线开关 ${state2a.wifiRadio}，无活动无线连接，有线保持 connected。`
        + `任务栏插件区条带像素指纹仍为 ${stripOpenHash}（与接入前完全相同），快捷面板窗口 ${panelId} 未重开、仍处于打开状态，`
        + '面板网络卡片动态更新为"无线网络/未连接"，而任务栏网络图标保持有线网络图标不变，与用例预期 2 的前半段一致。',
      screenshots: [
        { base64: shot2Before, description: '接入无线网卡前：任务栏网络图标为有线图标，面板卡片"有线网络/有线连接"' },
        { base64: shot2a, description: '接入无线网卡后（面板未重开）：面板卡片变为"无线网络/未连接"，任务栏网络图标仍为有线图标' },
        { base64: zoom2a, description: '任务栏插件区条带放大 4 倍：接入无线网卡后网络图标仍为有线网络图标' },
      ],
    });
    await aiAssertRetry(agent, panelCardPrompt('无线网络', '未连接'),
      '步骤 2-1 面板卡片为"无线网络/未连接"');

    // ── 步骤 2-2：手动连接 WIFI：录制"WIFI 连接中"过程效果 + 连接结束后恢复有线图标 ──
    console.log('  - 创建临时无线配置（autoconnect=no，先手动连接）并录制连接过程');
    await system.exec(net.sudoCmd(passWord, `nmcli connection add type wifi con-name '${TEMP_WIFI}' ssid '${ssid}' `
      + `ifname ${wifiDev} connection.autoconnect no ipv4.never-default yes ipv6.never-default yes`));
    await sleep(2500);
    assertTrue(!net.isWifiConnected(await readState(system)),
      '步骤 2/4：新建无线配置后设备被自动激活（预期只有执行手动连接时才连接）');
    const strip2bPre = await readStrip(system);
    assertEqual(strip2bPre.hash, stripOpenHash,
      `步骤 2/4：创建无线配置后任务栏插件区像素发生变化（${strip2bPre.hash} vs ${stripOpenHash}）`);
    const shot2bBefore = await captureScreen(device, '步骤 2 手动连接 WIFI 前');
    await recordTransient(system, 'up', 16, passWord, 10);
    assertTrue(await waitUntil(async () => net.isWifiConnected(await readState(system)), 30000),
      `步骤 2/4：手动连接 ${ssid} 后无线设备未进入已连接状态`);
    await sleep(2500);
    const trans2 = await readTransient(system, '步骤 2/4', true, 3);
    netSlot = trans2.slot;
    const strip2b = await readStrip(system);
    assertEqual(strip2b.hash, stripOpenHash,
      `步骤 2/4：WIFI 连接结束后任务栏插件区未恢复为有线图标基线（${strip2b.hash} vs ${stripOpenHash}）`);
    const panel2b = await readPanel(system);
    assertEqual(panel2b.id, panelId, '步骤 2/4：快捷面板被重开（窗口 id 变化），插件图标不是动态更新');
    assertTrue(panel2b.open, '步骤 2/4：快捷面板未保持打开状态');
    // 连接成功后打开 autoconnect，供步骤 4「开启无线开关后自动回连」使用
    await system.exec(net.sudoCmd(passWord, `nmcli connection modify '${TEMP_WIFI}' connection.autoconnect yes`));
    const shot2bAfter = await captureScreen(device, '步骤 2 WIFI 连接完成后');
    const zoom2b = await captureStripZoom(system, '步骤 2 WIFI 连接完成后');
    console.log(`  - 手动连接 ${ssid} 完成：录制 ${trans2.total} 帧（10fps），第 ${trans2.first}~${trans2.lastIndex} 帧出现变化`
      + `（共 ${trans2.changed} 帧，变化列 ${trans2.slot.x1}~${trans2.slot.x2} = 网络图标槽），结束后条带指纹恢复 ${stripOpenHash}；`
      + `面板 ${panelId} 未重开，卡片更新为"无线网络/${ssid}"`);
    await agent.recordToReport('步骤 2-2：手动连接 WIFI——连接中出现"WIFI 连接中"过程效果，连接结束后恢复有线图标', {
      content: `手动执行 nmcli connection up ${TEMP_WIFI}（ssid=${ssid}）连接 WIFI，同时以 10fps 录制任务栏一行 ${trans2.total} 帧（动作在录制开始 1.6s 后执行）：`
        + `第 ${trans2.first}~${trans2.lastIndex} 帧任务栏插件区出现变化，共 ${trans2.changed} 帧，且变化列全部落在 ${trans2.slot.x1}~${trans2.slot.x2}`
        + `（宽 ${trans2.slot.x2 - trans2.slot.x1 + 1}px，正是网络图标所在的图标槽）→ 即"WIFI 连接中"的状态过程效果；`
        + `连接结束后条带像素指纹恢复为 ${stripOpenHash}（与连接前完全相同），即恢复成有线网络图标；`
        + `面板窗口 ${panelId} 全程未重开、仍打开，卡片动态更新为"无线网络/${ssid}"，与用例预期 2 的后半段一致。`,
      screenshots: [
        { base64: shot2bBefore, description: `手动连接 ${ssid} 前：面板卡片"无线网络/未连接"，任务栏网络图标为有线图标` },
        { base64: shot2bAfter, description: `连接 ${ssid} 完成后：面板卡片"无线网络/${ssid}"，任务栏网络图标恢复为有线图标` },
        { base64: zoom2b, description: '任务栏插件区条带放大 4 倍：连接结束后网络图标为有线网络图标' },
      ],
    });
    await aiAssertRetry(agent, panelCardPrompt('无线网络', ssid),
      `步骤 2-2 面板卡片为"无线网络/${ssid}"`);

    // ── 步骤 3：关闭无线网络开关（保持有线图标，WIFI 断开正常）──
    console.log('[步骤 3/4] 关闭无线网络开关，校验网络图标保持有线、WIFI 断开正常');
    const shot3Before = await captureScreen(device, '步骤 3 关闭无线网络开关前');
    const radioOffOut = await system.exec(net.sudoCmd(passWord, 'nmcli radio wifi off'));
    // sudo -S 会把「请输入密码」「[sudo] password for xxx:」这类口令提示写到 stderr（stdout 是"验证成功"），
    // 它只是提示、不是报错（本地与平台机行为一致）。先剔除口令提示，再判定是否真的出错；
    // 原来直接断言 stderr 为空，平台上就失败在这一步（AssertionError: 关闭无线网络开关报错（请输入密码））。
    const radioErr = String((radioOffOut && radioOffOut.stderr) || '')
      .replace(/请输入密码|密码：|Password:|\[sudo\]\s*password for [^:]*:/g, '')
      .trim();
    assertEqual(radioOffOut && radioOffOut.exitCode, 0,
      `步骤 3/4：关闭无线网络开关命令执行失败（exitCode ${radioOffOut && radioOffOut.exitCode}）`);
    assertEqual(radioErr, '', `步骤 3/4：关闭无线网络开关报错（${radioErr}）`);
    assertTrue(await waitUntil(async () => (await readState(system)).wifiRadio === 'disabled', 20000),
      '步骤 3/4：关闭无线网络开关后 nmcli 仍显示 enabled');
    assertTrue(await waitUntil(async () => !net.isWifiConnected(await readState(system)), 20000),
      '步骤 3/4：关闭无线网络开关后无线连接未断开（WIFI 断开过程异常）');
    await sleep(2500);
    const state3 = await readState(system);
    const wifiState3 = await readWifiDeviceState(system, wifiDev);
    assertEqual(state3.activeConnections.filter(item => item.type === '802-11-wireless').length, 0,
      '步骤 3/4：关闭无线网络开关后仍存在活动无线连接');
    assertTrue(net.findActiveEthernet(state3).length > 0, '步骤 3/4：关闭无线网络开关后有线网络断开了');
    const strip3 = await readStrip(system);
    assertEqual(strip3.hash, stripOpenHash,
      `步骤 3/4：关闭无线网络开关后任务栏插件区像素发生变化（${strip3.hash} vs 基线 ${stripOpenHash}），网络图标不应改变`);
    const panel3 = await readPanel(system);
    assertEqual(panel3.id, panelId, '步骤 3/4：快捷面板被重开（窗口 id 变化），插件图标不是动态更新');
    assertTrue(panel3.open, '步骤 3/4：快捷面板未保持打开状态');
    const shot3After = await captureScreen(device, '步骤 3 关闭无线网络开关后');
    const zoom3 = await captureStripZoom(system, '步骤 3 关闭无线网络开关后');
    console.log(`  - 无线开关 ${state3.wifiRadio}，无线设备状态 ${wifiState3}，活动无线连接 0 个，有线仍 connected；`
      + `任务栏插件区条带指纹仍为 ${stripOpenHash}，面板 ${panelId} 未重开`);
    await agent.recordToReport('步骤 3：关闭无线网络开关——网络图标保持有线图标不变，WIFI 断开正常', {
      content: `执行 nmcli radio wifi off 关闭无线网络开关：无线开关变为 ${state3.wifiRadio}，无线设备 ${wifiDev} 状态 ${wifiState3}，`
        + `活动无线连接数 0（WIFI 正常断开），有线保持 connected。任务栏插件区条带像素指纹仍为 ${stripOpenHash}（与关闭前完全相同），`
        + `快捷面板窗口 ${panelId} 未重开，面板网络卡片动态更新为"无线网络/关闭"，任务栏网络图标保持有线网络图标不变，`
        + '与用例预期 3 一致。',
      screenshots: [
        { base64: shot3Before, description: `关闭无线开关前：面板卡片"无线网络/${ssid}"（已连接），任务栏网络图标为有线图标` },
        { base64: shot3After, description: '关闭无线开关后（面板未重开）：面板卡片变为"无线网络/关闭"，任务栏网络图标仍为有线图标' },
        { base64: zoom3, description: '任务栏插件区条带放大 4 倍：关闭无线开关后网络图标仍为有线网络图标' },
      ],
    });
    await aiAssertRetry(agent, panelCardPrompt('无线网络', '关闭'),
      '步骤 3 面板卡片为"无线网络/关闭"');

    // ── 步骤 4：开启无线网络开关（自动回连 + 连接中过程效果 + 恢复有线图标）──
    console.log('[步骤 4/4] 开启无线网络开关，校验自动回连与"WIFI 连接中"过程效果');
    const shot4Before = await captureScreen(device, '步骤 4 开启无线网络开关前');
    await recordTransient(system, 'radio-on', 26, passWord, 20);
    assertTrue(await waitUntil(async () => (await readState(system)).wifiRadio === 'enabled', 25000),
      '步骤 4/4：开启无线网络开关后 nmcli 仍显示 disabled');
    assertTrue(await waitUntil(async () => net.isWifiConnected(await readState(system)), 45000),
      `步骤 4/4：开启无线网络开关后未自动回连到 ${ssid}（用例预期自动回连）`);
    await sleep(2500);
    const trans4 = await readTransient(system, '步骤 4/4', false, 1);
    assertTrue(Math.abs(trans4.slot.x1 - netSlot.x1) <= 4 && Math.abs(trans4.slot.x2 - netSlot.x2) <= 4,
      `步骤 4/4：连接中过程效果的变化位置（${trans4.slot.x1}~${trans4.slot.x2}）与步骤 2（${netSlot.x1}~${netSlot.x2}）不一致，`
      + '说明变化的不是同一个网络图标');
    const strip4 = await readStrip(system);
    assertEqual(strip4.hash, stripOpenHash,
      `步骤 4/4：自动回连结束后任务栏插件区未恢复为有线图标基线（${strip4.hash} vs ${stripOpenHash}）`);
    const panel4 = await readPanel(system);
    assertEqual(panel4.id, panelId, '步骤 4/4：快捷面板被重开（窗口 id 变化），插件图标不是动态更新');
    assertTrue(panel4.open, '步骤 4/4：快捷面板未保持打开状态');
    const state4 = await readState(system);
    assertTrue(net.isWifiConnected(state4), '步骤 4/4：开启无线开关后无线网络未自动回连');
    const shot4After = await captureScreen(device, '步骤 4 自动回连完成后');
    const zoom4 = await captureStripZoom(system, '步骤 4 自动回连完成后');
    console.log(`  - 开启无线开关后自动回连 ${ssid}：录制 ${trans4.total} 帧，第 ${trans4.first}~${trans4.lastIndex} 帧出现变化`
      + `（共 ${trans4.changed} 帧，变化列 ${trans4.slot.x1}~${trans4.slot.x2}，与步骤 2 的网络图标槽一致），`
      + `结束后条带指纹恢复 ${stripOpenHash}；面板 ${panelId} 未重开，卡片更新为"无线网络/${ssid}"`);
    await agent.recordToReport('步骤 4：开启无线网络开关——自动回连 WIFI，连接中出现过程效果，结束后恢复有线图标', {
      content: `执行 nmcli radio wifi on 开启无线网络开关：NetworkManager 依据已保存的无线配置（${TEMP_WIFI}，autoconnect=yes）`
        + `自动回连 ${ssid}，无需人工干预。同时以 20fps 录制任务栏一行 ${trans4.total} 帧`
        + `（自动回连在已保存配置下很快完成，过程效果比手动连接更短，故提高帧率）：第 ${trans4.first}~${trans4.lastIndex} 帧出现变化，`
        + `共 ${trans4.changed} 帧，变化列 ${trans4.slot.x1}~${trans4.slot.x2}（与步骤 2 手动连接时的网络图标槽完全一致）`
        + '→ 同样出现"WIFI 连接中"的状态过程效果；自动回连结束后条带像素指纹恢复为 '
        + `${stripOpenHash}，即恢复成有线网络图标。快捷面板窗口 ${panelId} 全程未重开，卡片动态更新为"无线网络/${ssid}"，`
        + '与用例预期 4 一致。',
      screenshots: [
        { base64: shot4Before, description: '开启无线开关前：面板卡片"无线网络/关闭"，任务栏网络图标为有线图标' },
        { base64: shot4After, description: `自动回连 ${ssid} 完成后：面板卡片"无线网络/${ssid}"，任务栏网络图标恢复为有线图标` },
        { base64: zoom4, description: '任务栏插件区条带放大 4 倍：自动回连结束后网络图标为有线网络图标' },
      ],
    });
    await aiAssertRetry(agent, panelCardPrompt('无线网络', ssid),
      `步骤 4 面板卡片为"无线网络/${ssid}"`);
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1504139', 'level3'] });

  afterAll(async ({ system, env }) => {
    console.log('========== afterAll ==========');
    if (!net) {
      net = await import(NET_COMMON_PATH);
    }
    const passWord = (env && env.testPassword) || process.env.TEST_PASSWORD || '';
    await parkMouse(system);

    // 1) 关闭快捷面板
    if (await net.isPanelPopupOpen({ system })) {
      await closeQuickPanel(system);
    }
    assertFalse((await readPanel(system)).open, '环境还原失败：快捷面板仍处于打开状态');

    // 2) 无线开关恢复为开启
    if ((await readState(system)).wifiRadio !== 'enabled') {
      await system.exec(net.sudoCmd(passWord, 'nmcli radio wifi on'));
      assertTrue(await waitUntil(async () => (await readState(system)).wifiRadio === 'enabled', 25000),
        '环境还原失败：无线网络开关未能恢复为开启状态');
    }
    console.log(`  - 快捷面板已关闭；无线网络开关已恢复 ${(await readState(system)).wifiRadio}`);

    // 3) 删除用例期间新增的连接配置（临时无线配置 + NM 自动生成的重复配置）
    const removedFirst = await cleanupExtraProfiles(system, passWord);

    // 4) 断开可能自动连上的无线连接（用例开始时没有无线连接时必须保持无连接）
    const activeEnd = (await readState(system)).activeConnections.filter(item => item.type === '802-11-wireless');
    if (activeEnd.length > 0 && originWifiConn === '') {
      await system.exec(net.sudoCmd(passWord, `nmcli connection down '${activeEnd[0].name}'`));
      await sleep(2000);
    }

    // 5) 把无线网卡 bind 回来（用例开始时设备在位）
    if (wifiUnbound) {
      await bindWifi(system, passWord);
      wifiUnbound = false;
      assertTrue(await waitUntil(async () => (await readWifiDev(system)) !== '', 40000),
        '环境还原失败：bind 驱动后 nmcli 仍未识别到无线网卡');
      await sleep(3000);
    }

    // 6) 恢复被临时关闭 autoconnect 的无线配置
    for (let i = 0; i < wifiAutoOff.length; i += 1) {
      await system.exec(net.sudoCmd(passWord, `nmcli connection modify '${wifiAutoOff[i]}' connection.autoconnect yes`));
    }

    // 7) bind 之后 NM 可能又生成重复配置，再清一次
    const removedSecond = await cleanupExtraProfiles(system, passWord);
    const removedAll = removedFirst.concat(removedSecond);

    // 8) 断言：连接配置名单 / 插件勾选 / 有线连接 与用例开始一致
    const endState = await readState(system);
    const endProfiles = endState.profiles.map(item => item.name).sort();
    assertEqual(endProfiles.join('/'), originProfiles.join('/'),
      `环境还原失败：连接配置名单与用例开始时不一致（${endProfiles.join('/')} vs ${originProfiles.join('/')}）`);
    const endChecked = (await readCheckedPlugins(system)).filter(item => item.on).map(item => item.id).sort();
    assertEqual(endChecked.join('/'), originChecked.join('/'), '环境还原失败：任务栏插件勾选状态与用例开始时不一致');
    assertTrue(net.findActiveEthernet(endState).length > 0, '环境还原失败：有线网络未连接');

    // 9) 任务栏插件区像素指纹恢复（允许 UI 收尾刷新）
    let lastHash = '';
    const restored = await waitUntil(async () => {
      const now = await readStrip(system);
      lastHash = now.hash;
      return now.hash === baseline.hash;
    }, 30000, 2500);
    assertTrue(restored, `环境还原失败：任务栏插件区像素指纹未恢复到用例开始时（${lastHash} vs ${baseline.hash}）`);
    console.log(`  - 插件区像素指纹已恢复 ${baseline.hash}；插件勾选状态、连接配置名单、有线连接均与用例开始一致`);

    // 10) 删除临时文件（脚本 / 抓图 / 录像 / 放大图）
    await system.exec(`rm -f ${FP_SCRIPT} ${REC_SCRIPT} ${RAW_ROW} ${RAW_VIDEO} ${ZOOM_PNG} ${ACT_LOG}`);
    const leftover = String((await system.exec(`ls ${FP_SCRIPT} ${REC_SCRIPT} ${RAW_ROW} ${RAW_VIDEO} ${ZOOM_PNG} ${ACT_LOG} 2>/dev/null`)).stdout || '').trim();
    assertEqual(leftover, '', `环境还原失败：临时文件未清理干净（${leftover}）`);
    console.log(`  - 已删除临时脚本/截图/录像；用例期间新增的连接配置已清理（${removedAll.length > 0 ? removedAll.join('/') : '无'}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
