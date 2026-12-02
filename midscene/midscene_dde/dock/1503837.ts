/**
 * 用例 PMSID: 1503837
 * 用例标题: 【任务栏】【快捷面板】快捷操作面板展示后，无线网络设备拔插相关插件图标能动态更新显示
 * 生成时间: 2026-11-09 10:40:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json
//   前置条件：台式机，默认无WIFI设备网络
//   步骤：1. 打开任务栏的快捷面板
//         2. 再接入未连接过的WIFI设备
//         3. 再接入已连接过的WIFI设备
//         4. 再拔掉WIFI设备
//   预期：1. 界面展示效果和排列正常
//         2. 有线网络插件图标更新为无线网络插件，默认未连接状态，同步更新展示“飞行模式”插件图标，默认未开启
//         3. 有线网络插件图标更新为无线网络插件，自动回连后已连接状态，同步更新展示“飞行模式”插件图标，默认未开启
//         4. 无线网络插件图标更新为有线网络插件，自动回连后已连接状态，同步消失“飞行模式”插件图标
// 需求背景：SR-01314：任务栏旧插件兼容(#35505)
//
// 实现说明：
//   1) 用例前置是「台式机默认无 WIFI 设备」，本机是内置 RTL8822CE 无线网卡（物理拔不了）。用户要求用
//      「把无线网卡 down 掉 / 启用无线网卡」来模拟拔插，但实测 `ip link set wlp2s0 down/up` 之后 nmcli 与快捷面板
//      完全不变（设备仍在 NetworkManager 里、面板仍显示"无线网络"），只有 PCIe 驱动 unbind/rebind 能让 wlp2s0
//      真正从 nmcli/面板里消失/出现，因此沿用 1504137 的驱动 unbind/rebind 方案（已与用户确认）。
//   2) 「飞行模式」图标的显隐取决于系统里是否还有任何无线硬件（rfkill）：实测拔掉无线网卡后只要蓝牙适配器还在，
//      飞行模式图标依旧显示（dde-system-daemon 的 AirplaneMode1.HasAirplaneMode 仍为 true，面板布局也不变）。
//      用例前置是「无 WIFI 设备的台式机」且预期 2/4 要求飞行模式图标随无线设备出现/消失，因此用例期间同时 unbind
//      蓝牙（btusb）模拟"整机无无线硬件"，只让无线网卡的 bind/unbind 作为唯一的无线硬件变化；afterAll 全部 bind
//      回来并断言 hci0、Powered、任务栏像素指纹恢复。
//   3) 快捷面板全程只打开一次（步骤 1），步骤 2/3/4 只做硬件拔插，面板不关不重开；每步都断言「面板窗口 id 与
//      步骤 1 相同、仍处于打开状态」，以此证明插件图标是动态更新，而不是重开面板刷新出来的。
//   4) 步骤 2「未连接过的设备」= 系统没有可自动连接的无线配置：用例开始时记录已有无线配置并临时关闭其 autoconnect
//      （收尾还原），插回网卡后设备停在 disconnected；步骤 3「已连接过的设备」= 先拔掉网卡，再创建一个
//      autoconnect=yes 的无线配置后插回，由 NetworkManager 自动回连（脚本不执行 connection up）。
//      两个配置都设 never-default，保证默认路由仍走有线（本机控制链路）。
//   5) 面板卡片文案用 AI 视觉断言（面板卡片字大、文案明确，实测三态可区分）；「飞行模式图标是否出现/消失、
//      是否未开启」另用 AirplaneMode1.HasAirplaneMode / Enabled 做确定性交叉校验，避免只靠 AI。
//   6) 全过程用 device.screenshotBase64() + recordToReport 把「变化前 / 刚变化 / 复核」多帧录进报告；
//      AI 视觉断言统一放在 recordToReport 之后，HTML 报告里断言才会紧跟对应步骤条目（放在之前会被算到上一步名下）。
describe('1503837-【任务栏】【快捷面板】快捷操作面板展示后，无线网络设备拔插相关插件图标能动态更新显示', () => {
  const caseDir = process.env.TESTCASE_DIR;
  // 公共方法为 ESM 形式（根 package.json type=module），不能用 require，用动态 import 加载
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
  let net = null;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  const DOCK_BUS = 'org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const AIRPLANE_BUS = 'org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1';
  const FP_SCRIPT = '/tmp/midscene-1503837-fp.py';
  const RAW_ROW = '/tmp/midscene-1503837-row.raw';
  // 自愈脚本：网卡/蓝牙被上一轮残留 unbind 时用 drivers_probe 重新绑定（base64 内联，避免 $ 与引号转义）
  const HEAL_SCRIPT = '/tmp/midscene-1503837-heal.py';
  const HEAL_SCRIPT_B64 = 'aW1wb3J0IGdsb2IKaW1wb3J0IG9zCgoKZGVmIHJlYWRfdGV4dChwYXRoKToKICAgIHRyeToKICAgICAgICB3aXRoIG9wZW4ocGF0aCkgYXMgaGFuZGxlOgogICAgICAgICAgICByZXR1cm4gaGFuZGxlLnJlYWQoKS5zdHJpcCgpCiAgICBleGNlcHQgRXhjZXB0aW9uOgogICAgICAgIHJldHVybiAnJwoKCmRlZiB3cml0ZV90ZXh0KHBhdGgsIHZhbHVlKToKICAgIHdpdGggb3BlbihwYXRoLCAndycpIGFzIGhhbmRsZToKICAgICAgICBoYW5kbGUud3JpdGUodmFsdWUpCgoKZG9uZSA9IFtdCmZhaWxlZCA9IFtdCgojIDEpIOiTneeJme+8mi9zeXMvY2xhc3MvYmx1ZXRvb3RoIOS4uuepuiA9IGJ0dXNiIOayoee7keS4iu+8iOS4iuS4gOi9ruW8guW4uOS4reaWreeVmeS4i+eahO+8iQppZiBub3Qgb3MubGlzdGRpcignL3N5cy9jbGFzcy9ibHVldG9vdGgnKToKICAgIGZvciBkZXYgaW4gc29ydGVkKGdsb2IuZ2xvYignL3N5cy9idXMvdXNiL2RldmljZXMvKi8nKSk6CiAgICAgICAgaWYgcmVhZF90ZXh0KGRldiArICdiSW50ZXJmYWNlQ2xhc3MnKSAhPSAnZTAnOgogICAgICAgICAgICBjb250aW51ZQogICAgICAgIGlmIG9zLnBhdGguZXhpc3RzKGRldiArICdkcml2ZXInKToKICAgICAgICAgICAgY29udGludWUKICAgICAgICBuYW1lID0gb3MucGF0aC5iYXNlbmFtZShkZXYucnN0cmlwKCcvJykpCiAgICAgICAgdHJ5OgogICAgICAgICAgICB3cml0ZV90ZXh0KCcvc3lzL2J1cy91c2IvZHJpdmVyc19wcm9iZScsIG5hbWUpCiAgICAgICAgICAgIGRvbmUuYXBwZW5kKCdidD0nICsgbmFtZSkKICAgICAgICBleGNlcHQgRXhjZXB0aW9uIGFzIGVycjoKICAgICAgICAgICAgZmFpbGVkLmFwcGVuZCgnYnQ9JyArIG5hbWUgKyAnOicgKyBzdHIoZXJyKSkKCiMgMikg5peg57q/572R5Y2h77ya5rKh5pyJ5Lu75L2VIHdpZmkgbmV0ZGV2ID0gUENJIOe9keWNoeiiqyB1bmJpbmQg5LqGCm5ldGRpciA9ICcvc3lzL2NsYXNzL25ldCcKd2lmaSA9IFtuIGZvciBuIGluIG9zLmxpc3RkaXIobmV0ZGlyKQogICAgICAgIGlmIG9zLnBhdGguZXhpc3RzKG5ldGRpciArICcvJyArIG4gKyAnL3dpcmVsZXNzJykgb3Igb3MucGF0aC5leGlzdHMobmV0ZGlyICsgJy8nICsgbiArICcvcGh5ODAyMTEnKV0KaWYgbm90IHdpZmk6CiAgICBmb3IgZGV2IGluIHNvcnRlZChnbG9iLmdsb2IoJy9zeXMvYnVzL3BjaS9kZXZpY2VzLyovJykpOgogICAgICAgIGlmIG5vdCByZWFkX3RleHQoZGV2ICsgJ2NsYXNzJykuc3RhcnRzd2l0aCgnMHgwMjgwJyk6CiAgICAgICAgICAgIGNvbnRpbnVlCiAgICAgICAgaWYgb3MucGF0aC5leGlzdHMoZGV2ICsgJ2RyaXZlcicpOgogICAgICAgICAgICBjb250aW51ZQogICAgICAgIGJkZiA9IG9zLnBhdGguYmFzZW5hbWUoZGV2LnJzdHJpcCgnLycpKQogICAgICAgIHRyeToKICAgICAgICAgICAgd3JpdGVfdGV4dCgnL3N5cy9idXMvcGNpL2RyaXZlcnNfcHJvYmUnLCBiZGYpCiAgICAgICAgICAgIGRvbmUuYXBwZW5kKCd3aWZpPScgKyBiZGYpCiAgICAgICAgZXhjZXB0IEV4Y2VwdGlvbiBhcyBlcnI6CiAgICAgICAgICAgIGZhaWxlZC5hcHBlbmQoJ3dpZmk9JyArIGJkZiArICc6JyArIHN0cihlcnIpKQoKcHJpbnQoJ2hlYWxlZD0nICsgKCc7Jy5qb2luKGRvbmUpIGlmIGRvbmUgZWxzZSAnbm9uZScpKQpwcmludCgnZmFpbGVkPScgKyAoJzsnLmpvaW4oZmFpbGVkKSBpZiBmYWlsZWQgZWxzZSAnbm9uZScpKQo=';
  // 步骤 3 用来模拟"已连接过的 WIFI 设备"的临时无线配置名
  const TEMP_WIFI = 'MIDSCENE-1503837-WIFI';
  // 像素指纹工具（layout 聚类 / strip 条带 md5），base64 内联，避免换行与引号转义问题
  const FP_SCRIPT_B64 = 'aW1wb3J0IHN5cwppbXBvcnQgaGFzaGxpYgoKCmRlZiBsb2FkKHBhdGgpOgogICAgd2l0aCBvcGVuKHBhdGgsICdyYicpIGFzIGZoOgogICAgICAgIHJldHVybiBmaC5yZWFkKCkKCgpkZWYgZG9fbGF5b3V0KGRhdGEsIHcsIGgsIHhvZmYpOgogICAgY29scyA9IFtdCiAgICBmb3IgeCBpbiByYW5nZSh3KToKICAgICAgICBkYXJrID0gMAogICAgICAgIGZvciB5IGluIHJhbmdlKGgpOgogICAgICAgICAgICBpID0gKHkgKiB3ICsgeCkgKiAzCiAgICAgICAgICAgIGx1bSA9IChkYXRhW2ldICogMjk5ICsgZGF0YVtpICsgMV0gKiA1ODcgKyBkYXRhW2kgKyAyXSAqIDExNCkgLy8gMTAwMAogICAgICAgICAgICBpZiBsdW0gPCAxNzA6CiAgICAgICAgICAgICAgICBkYXJrICs9IDEKICAgICAgICBjb2xzLmFwcGVuZChkYXJrKQogICAgY292ZXJlZCA9IHNldCgpCiAgICBmb3IgeCBpbiByYW5nZSh3KToKICAgICAgICBpZiBjb2xzW3hdID49IDI6CiAgICAgICAgICAgIGZvciBkIGluIHJhbmdlKDUpOgogICAgICAgICAgICAgICAgaWYgeCArIGQgPCB3OgogICAgICAgICAgICAgICAgICAgIGNvdmVyZWQuYWRkKHggKyBkKQogICAgcnVucyA9IFtdCiAgICBjdXIgPSBbXQogICAgcHJldiA9IC0xMAogICAgZm9yIHggaW4gc29ydGVkKGNvdmVyZWQpOgogICAgICAgIGlmIGN1ciBhbmQgeCAhPSBwcmV2ICsgMToKICAgICAgICAgICAgcnVucy5hcHBlbmQoY3VyKQogICAgICAgICAgICBjdXIgPSBbXQogICAgICAgIGN1ci5hcHBlbmQoeCkKICAgICAgICBwcmV2ID0geAogICAgaWYgY3VyOgogICAgICAgIHJ1bnMuYXBwZW5kKGN1cikKICAgIHByaW50KCcgJy5qb2luKCclZDolZCcgJSAoclswXSArIChsZW4ocikgLSAxKSAvLyAyICsgeG9mZiwgbGVuKHIpKSBmb3IgciBpbiBydW5zKSkKCgpkZWYgZG9fc3RyaXAoZGF0YSwgdywgaCwgeG9mZiwgeDEsIHgyKToKICAgIGxvID0gbWF4KDAsIHgxIC0geG9mZikKICAgIGhpID0gbWluKHcsIHgyIC0geG9mZikKICAgIGJ1ZiA9IGJ5dGVhcnJheSgpCiAgICBmb3IgeSBpbiByYW5nZShoKToKICAgICAgICBiYXNlID0geSAqIHcKICAgICAgICBmb3IgeCBpbiByYW5nZShsbywgaGkpOgogICAgICAgICAgICBpID0gKGJhc2UgKyB4KSAqIDMKICAgICAgICAgICAgYnVmICs9IGRhdGFbaTppICsgM10KICAgIHByaW50KGhhc2hsaWIubWQ1KGJ5dGVzKGJ1ZikpLmhleGRpZ2VzdCgpKQoKCmNtZCA9IHN5cy5hcmd2WzFdCmRhdGEgPSBsb2FkKHN5cy5hcmd2WzJdKQp3ID0gaW50KHN5cy5hcmd2WzNdKQpoID0gaW50KHN5cy5hcmd2WzRdKQppZiBjbWQgPT0gJ2xheW91dCc6CiAgICBkb19sYXlvdXQoZGF0YSwgdywgaCwgaW50KHN5cy5hcmd2WzVdKSkKZWxpZiBjbWQgPT0gJ3N0cmlwJzoKICAgIGRvX3N0cmlwKGRhdGEsIHcsIGgsIGludChzeXMuYXJndls1XSksIGludChzeXMuYXJndls2XSksIGludChzeXMuYXJndls3XSkpCg==';

  // 面板网络卡片文案断言提示词（面板卡片字大、文案明确；只做正向断言，负向判断统一走 aiBoolean）。
  // 不描述卡片图标形状：16~24px 描边图标（有线/无线/飞行）在 AI 判定里会互相混淆，
  // 图标本身由任务栏像素指纹 + 快捷面板 busctl/窗口几何确定性校验，这里只咬住卡片标题与状态文字。
  const cardPrompt = (netText, stateText) => `当前已打开屏幕右下角的快捷面板：面板左上角的网络卡片显示"${netText}"，`
    + `状态文字为"${stateText}"；该卡片位于面板第一行左侧，卡片没有消失、也没有停留在其他网络名称上`;

  // 屏幕分辨率（xdotool 坐标系）
  let screenSize = { w: 1920, h: 1080 };
  // 用例开始时的插件区基线（图标数 / 像素指纹 / 图标中心）
  let baseline = { count: 0, hash: '', centers: [] };
  // 插件区条带范围（绝对坐标，左闭右开）
  let stripRange = { x1: 0, x2: 0 };
  // 用例开始时的插件勾选状态与连接配置列表（收尾比对用）
  let originChecked = [];
  let originProfiles = [];
  // 无线网卡设备名 / PCI 地址 / 驱动名
  let wifiDev = '';
  let wifiPci = '';
  let wifiDriver = '';
  // 蓝牙适配器名 / USB 接口 id / 驱动名
  let btName = '';
  let btDev = '';
  let btDriver = 'btusb';
  let btPowered = false;
  // 用例开始时的无线开关 / 已连接无线名 / 飞行模式开关
  let originRadio = 'enabled';
  let originWifiConn = '';
  let airplaneOrigin = false;
  // 用例开始时被临时关闭 autoconnect 的无线配置名
  let wifiAutoOff = [];
  // 是否处于 model 的"拔出"状态（收尾必须 bind 回来）
  let wifiUnbound = false;
  let btUnbound = false;
  // 步骤 1 打开的快捷面板窗口 id（后续步骤据此证明"面板未重开、图标动态更新"）
  let panelId = '';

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

  // ── 工具函数：读任务栏窗口几何 ──
  const readDockGeom = async (system) => {
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map(item => item.trim()).filter(Boolean);
    assertTrue(ids.length > 0, '前置条件失败：未找到任务栏窗口（org.deepin.ds.dock）');
    return readGeom(system, ids[0]);
  };

  // ── 工具函数：鼠标移到桌面空白处（避免 hover 态影响截图）──
  const parkMouse = async (system) => {
    await system.exec('xdotool mousemove 960 300');
  };

  // ── 工具函数：抓任务栏一行并聚类出插件区图标（x=中心，w=宽度，均已换算为屏幕坐标）──
  const readLayout = async (system) => {
    const geom = await readDockGeom(system);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${RAW_ROW}`);
    const out = await system.exec(`python3 ${FP_SCRIPT} layout ${RAW_ROW} ${geom.w} ${geom.h} ${geom.x}`);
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

  // ── 工具函数：抓一次 → 出图标位置 + 条带指纹 ──
  const readStrip = async (system) => {
    await parkMouse(system);
    await sleep(400);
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

  // ── 工具函数：网络状态（统一走公共方法）──
  const readState = async (system) => net.readNetworkState({ system });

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

  // ── 工具函数：蓝牙适配器 unbind / bind（让系统真正"没有无线硬件"，决定飞行模式图标的显隐）──
  const unbindBt = async (system, passWord) => {
    await system.exec(net.sudoCmd(passWord, `sh -c "echo ${btDev} > /sys/bus/usb/drivers/${btDriver}/unbind"`));
  };

  const bindBt = async (system, passWord) => {
    await system.exec(net.sudoCmd(passWord, `sh -c "echo ${btDev} > /sys/bus/usb/drivers/${btDriver}/bind"`));
  };

  // ── 工具函数：蓝牙适配器是否存在 ──
  const readBtExist = async (system) => {
    const out = String((await system.exec('ls /sys/class/bluetooth 2>/dev/null')).stdout || '').trim();
    return out.length > 0;
  };

  // ── 工具函数：蓝牙是否已开启（bluetoothctl show 的 Powered 字段）──
  const readBtPowered = async (system) => {
    const out = String((await system.exec('bluetoothctl show 2>/dev/null | grep Powered')).stdout || '');
    return out.indexOf('yes') !== -1;
  };

  // ── 工具函数：读飞行模式状态（dde-system-daemon，系统总线；HasAirplaneMode=是否有无线硬件）──
  const readAirplane = async (system) => {
    const hasRaw = String((await system.exec(`busctl --system get-property ${AIRPLANE_BUS} HasAirplaneMode`)).stdout || '').trim();
    const enabledRaw = String((await system.exec(`busctl --system get-property ${AIRPLANE_BUS} Enabled`)).stdout || '').trim();
    return { has: hasRaw === 'b true', enabled: enabledRaw === 'b true' };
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
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(300);
    await system.exec('xdotool click 1');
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
      await system.exec(`xdotool mousemove ${toggle.x} ${clickY}`);
      await sleep(300);
      await system.exec('xdotool click 1');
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

  // ── 工具函数：网络卡片文案断言（走 AI 视觉断言，失败重试一次）──
  const assertCardText = async (agent, prompt, label) => aiAssertRetry(agent, prompt, label);

  // ── 工具函数：断言面板中"飞行模式"图标是否存在（负向判断必须走 aiBoolean，aiAssert 判断"不存在"易误判）──
  const assertAirplaneTile = async (agent, expectPresent, label) => {
    const prompt = '当前屏幕右下角已打开快捷面板。请只回答一件事：面板的功能图标区域里是否存在一个'
      + '「飞机形状图标、下方文字为“飞行模式”」的功能图标（该区域还排着 全局搜索、勿扰模式、截图、录屏、剪贴板、'
      + '系统监视器 等图标；注意不要把它和“勿扰模式”的月亮图标、网络卡片里的 WiFi 扇形图标混淆）？';
    let exists = null;
    let lastError = '';
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        exists = await agent.aiBoolean(prompt);
        lastError = '';
        break;
      } catch (err) {
        lastError = String(err).slice(0, 120);
        console.log(`  - 第 ${attempt} 次判断"飞行模式"图标是否存在失败（${lastError}），重试`);
        if (attempt < 2) {
          await sleep(1500);
        }
      }
    }
    assertTrue(exists !== null, `无法确认${label}：AI 未能判断面板中是否存在"飞行模式"图标（${lastError}）`);
    assertEqual(exists, expectPresent,
      `${label}：面板中"飞行模式"图标${exists ? '存在' : '不存在'}，预期${expectPresent ? '存在' : '不存在'}`);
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

  // ── 工具函数：删除用例期间新增的连接配置（临时无线配置 + NM 自动生成的重复配置），保留用例开始时的配置 ──
  // 删除用例期间新增的连接配置（例如无线网卡 bind 回来时 NetworkManager 自动生成的 `有线连接 1`，
  // interface-name=wlp2s0、802-3-ethernet、永不激活）。这类自动配置不是在 bind 的同时出现，而是在
  // 之后 1~3s 才被 NM 写出来，单次 sweep 经常漏掉，所以改成轮询到"配置列表回到初始集合"为止；
  // 仍然超时就抛出，由调用处决定是否继续（afterAll 末尾还会做严格比对）。
  const cleanupExtraProfiles = async (system, passWord, timeoutMs = 20000) => {
    const deadline = Date.now() + timeoutMs;
    let extras = [];
    let lastList = [];
    let round = 0;
    let deleted = 0;
    while (Date.now() < deadline) {
      round += 1;
      const state = await readState(system);
      lastList = state.profiles.map(item => item.name);
      extras = lastList.filter(name => originProfiles.indexOf(name) === -1);
      if (extras.length === 0) {
        if (round > 1) {
          console.log(`  - 第 ${round} 轮复核：连接配置列表已回到用例初始集合（${lastList.sort().join('/')}），`
            + `本次累计删除 ${deleted} 个新增配置`);
        }
        return [];
      }
      for (let i = 0; i < extras.length; i += 1) {
        const result = await system.exec(net.sudoCmd(passWord, `nmcli connection delete '${extras[i]}'`));
        const text = String(result.stdout || '').trim().split('\n').pop() || '';
        deleted += 1;
        console.log(`  - 已删除用例期间新增的连接配置: ${extras[i]}（${text}）`);
      }
      await system.exec(net.sudoCmd(passWord, 'nmcli connection reload'));
      await sleep(1500);
    }
    console.log(`  - 清理新增连接配置超时（${round} 轮）：仍残留 ${extras.join('/')}`);
    return extras;
  };

  // ── 工具函数：自愈上一轮异常中断留下的残留（网卡/蓝牙未 bind + NM 野配置）──
  //   1) /sys/class/bluetooth 为空 或 没有任何 wifi netdev = 驱动被 unbind 了：把对应设备 id 写进
  //      /sys/bus/{usb,pci}/drivers_probe，让内核按 modalias 自己匹配驱动重新绑定（不写死 btusb/网卡驱动名）；
  //   2) 无线网卡每次 bind 回来，NetworkManager 都会写一条 type=802-3-ethernet、interface-name=wlpXs0、
  //      永不激活的野配置（形如"有线连接 5"）；它会被当成用例初始配置，必须先删掉。
  //   框架的 system.exec 会吞掉 $var / $(...)，所以命令里只出现字面量，真正的探测逻辑放在 base64 落地的
  //   python 脚本里。
  const selfHeal = async (system, passWord) => {
    await system.exec(`python3 -c "import base64;open('${HEAL_SCRIPT}','wb').write(base64.b64decode('${HEAL_SCRIPT_B64}'))"`);
    const healOut = String((await system.exec(net.sudoCmd(passWord, `python3 ${HEAL_SCRIPT}`))).stdout || '');
    const healed = (healOut.split('\n').filter(line => line.indexOf('healed=') === 0)[0] || '').trim();
    const failed = (healOut.split('\n').filter(line => line.indexOf('failed=') === 0)[0] || '').trim();
    assertTrue(healed.length > 0, `自愈脚本执行失败：${healOut.trim().slice(0, 200)}`);
    assertTrue(failed === 'failed=none', `自愈脚本重新绑定驱动失败：${failed}（${healOut.trim().slice(0, 200)}）`);
    if (healed === 'healed=none') {
      console.log('  - 自愈：无线网卡与蓝牙驱动均在线，无需修复');
    } else {
      console.log(`  - 自愈：检测到上一轮残留的未绑定设备，已请求内核重新绑定（${healed}）`);
      // drivers_probe 是异步的：无线网卡要等 netdev 出现，蓝牙要等 /sys/class/bluetooth 出现
      assertTrue(await waitUntil(async () => net.findWifiDevices(await readState(system)).length > 0, 40000),
        '自愈失败：重新绑定后仍未出现无线网卡设备');
      assertTrue(await waitUntil(async () => readBtExist(system), 40000), '自愈失败：重新绑定后仍未出现蓝牙适配器');
      await sleep(1500);
    }
    // 删除 NM 为无线网卡自动生成的野配置（类型是有线、但 interface-name 指向 wl*）
    const profiles = (await readState(system)).profiles.filter(item => item.type === '802-3-ethernet');
    for (let i = 0; i < profiles.length; i += 1) {
      const name = profiles[i].name;
      const ifname = String((await system.exec(`nmcli -g connection.interface-name connection show '${name}'`)).stdout || '').trim();
      if (ifname.indexOf('wl') !== 0) continue;
      const result = await system.exec(net.sudoCmd(passWord, `nmcli connection delete '${name}'`));
      const text = String(result.stdout || '').trim().split('\n').pop() || '';
      console.log(`  - 自愈：删除 NM 为无线网卡自动生成的野配置 ${name}（interface-name=${ifname}${text ? `，${text}` : ''}）`);
    }
  };

  beforeAll(async ({ system, env }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    const passWord = (env && env.testPassword) || process.env.TEST_PASSWORD || '';

    // 自愈优先：上一轮异常中断（例如步骤 3 掉控制链路导致 afterAll 只有 180s 来不及补绑）会把
    // 无线网卡/蓝牙留在 unbind 状态，并让 NM 自动生成一条指向无线网卡的野配置；不先修就会永远卡在
    // "前置条件失败：系统未检测到蓝牙适配器"，后面每次重跑都跑不起来。
    await selfHeal(system, passWord);

    const display = await system.exec('xdotool getdisplaygeometry');
    const size = String(display.stdout || '').trim().split(/\s+/);
    assertEqual(size.length, 2, '前置条件失败：无法获取屏幕分辨率');
    screenSize = { w: parseInt(size[0], 10), h: parseInt(size[1], 10) };

    // 写入像素指纹脚本（base64 内联，避免换行与引号转义）
    await system.exec(`rm -f ${FP_SCRIPT} ${RAW_ROW}`);
    await system.exec(`python3 -c "import base64;open('${FP_SCRIPT}','wb').write(base64.b64decode('${FP_SCRIPT_B64}'))"`);
    const scriptSize = parseInt(String((await system.exec(`stat -c %s ${FP_SCRIPT}`)).stdout || '0').trim(), 10) || 0;
    assertTrue(scriptSize > 800, `前置条件失败：像素指纹脚本写入失败（${FP_SCRIPT} 仅 ${scriptSize} 字节）`);

    // 关闭可能残留的浮层，鼠标移开
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(600);
    await closeQuickPanel(system);
    await parkMouse(system);

    // 前置条件：有线已连接 + 存在无线网卡
    const state = await readState(system);
    assertTrue(net.findActiveEthernet(state).length > 0,
      '前置条件失败：有线网络未连接（本机控制链路依赖有线，用例期间必须保持连接）');
    const wifiDevices = net.findWifiDevices(state);
    wifiDev = wifiDevices.length > 0 ? wifiDevices[0].device : '';
    assertTrue(wifiDev !== '',
      '前置条件失败：系统未检测到无线网卡设备（若上次用例异常中断未收尾，请先重新绑定无线网卡驱动）');
    originRadio = state.wifiRadio;
    const activeWifi = state.activeConnections.filter(item => item.type === '802-11-wireless');
    originWifiConn = activeWifi.length > 0 ? activeWifi[0].name : '';
    originProfiles = state.profiles.map(item => item.name).sort();
    console.log(`  - 屏幕 ${screenSize.w}x${screenSize.h}；有线已连接；无线网卡 ${wifiDev}`
      + `（无线开关 ${originRadio}，已连接无线 ${originWifiConn || '无'}）；连接配置 ${originProfiles.join('/')}`);

    if (originRadio !== 'enabled') {
      await system.exec(net.sudoCmd(passWord, 'nmcli radio wifi on'));
      assertTrue(await waitUntil(async () => (await readState(system)).wifiRadio === 'enabled', 20000),
        '前置条件失败：无法打开无线网络开关');
      console.log('  - 无线网络开关已打开（原为关闭）');
    }

    // 无线网卡 PCI 地址与驱动名（拔插用）
    const pciPath = String((await system.exec(`readlink -f /sys/class/net/${wifiDev}/device`)).stdout || '').trim();
    const driverPath = String((await system.exec(`readlink -f /sys/class/net/${wifiDev}/device/driver`)).stdout || '').trim();
    wifiPci = pciPath.split('/').pop();
    wifiDriver = driverPath.split('/').pop();
    assertTrue(wifiPci.length > 0 && wifiDriver.length > 0,
      `前置条件失败：无法解析无线网卡 PCI 地址/驱动名（${pciPath} / ${driverPath}）`);
    console.log(`  - 无线网卡 PCI ${wifiPci}，驱动 ${wifiDriver}`);

    // 蓝牙适配器（USB 接口 id / 驱动名）：用例期间需要一并解绑，才能还原"整机无无线硬件"的前置
    const btEntries = String((await system.exec('ls /sys/class/bluetooth 2>/dev/null')).stdout || '')
      .split('\n').map(item => item.trim()).filter(Boolean);
    assertTrue(btEntries.length > 0,
      '前置条件失败：系统未检测到蓝牙适配器（用例需同时解绑蓝牙，才能还原"无 WIFI 设备的台式机"前置）');
    btName = btEntries[0];
    const btPath = String((await system.exec(`readlink -f /sys/class/bluetooth/${btName}/device`)).stdout || '').trim();
    const btDriverPath = String((await system.exec(`readlink -f /sys/class/bluetooth/${btName}/device/driver`)).stdout || '').trim();
    btDev = btPath.split('/').pop();
    btDriver = btDriverPath.split('/').pop();
    assertTrue(btDev.length > 0 && btDriver.length > 0,
      `前置条件失败：无法解析蓝牙适配器 USB 接口/驱动名（${btPath} / ${btDriverPath}）`);
    btPowered = await readBtPowered(system);
    console.log(`  - 蓝牙适配器 ${btName}（USB ${btDev} / 驱动 ${btDriver}，Powered ${btPowered ? 'yes' : 'no'}）`);

    // 飞行模式初值：用例要求"默认未开启"，若已开启先关闭并记录（收尾恢复）
    airplaneOrigin = (await readAirplane(system)).enabled;
    if (airplaneOrigin) {
      await system.exec(`busctl --system call ${AIRPLANE_BUS} Enable b false`);
      assertTrue(await waitUntil(async () => !(await readAirplane(system)).enabled, 15000),
        '前置条件失败：无法关闭飞行模式（用例要求飞行模式默认未开启）');
      console.log('  - 飞行模式初值为开启，已临时关闭并记录，收尾恢复');
    }

    // 已有无线配置：临时关闭 autoconnect，保证步骤 2 插回网卡后停在"未连接"
    const wifiProfiles = state.profiles.filter(item => item.type === '802-11-wireless');
    for (let i = 0; i < wifiProfiles.length; i += 1) {
      const profile = wifiProfiles[i];
      if (profile.autoconnect === 'yes' || profile.autoconnect === '是') {
        await system.exec(net.sudoCmd(passWord, `nmcli connection modify '${profile.name}' connection.autoconnect no`));
        wifiAutoOff.push(profile.name);
        console.log(`  - 已临时关闭无线配置 ${profile.name} 的自动连接（收尾恢复）`);
      }
    }

    // 基线：插件勾选状态
    originChecked = (await readCheckedPlugins(system)).filter(item => item.on).map(item => item.id).sort();

    // 基线：插件区条带像素指纹（在无线网卡/蓝牙都还在的状态下抓，收尾比对"图标全部恢复"）
    await parkMouse(system);
    await sleep(400);
    const first = await readLayout(system);
    assertTrue(first.items.length >= 5,
      `前置条件失败：任务栏插件区识别到的图标过少（${first.items.length} 个：${first.items.map(item => item.x).join('/')}）`);
    stripRange = computeStripRange(first.items);
    const firstHash = await readStripHash(system, first.geom);
    const second = await readStrip(system);
    assertEqual(second.hash, firstHash, '前置条件失败：任务栏插件区像素不稳定（同一状态两次抓取不一致）');
    baseline = { count: first.items.length, hash: firstHash, centers: first.items.map(item => item.x) };
    console.log(`  - 插件区图标 ${baseline.count} 个（${baseline.centers.join('/')}），`
      + `条带 x=${stripRange.x1}~${stripRange.x2}，像素指纹 ${baseline.hash}`);

    // 还原用例前置「台式机默认无 WIFI 设备」：解绑蓝牙 + 无线网卡（本机为内置网卡/蓝牙，物理拔不了）
    await unbindBt(system, passWord);
    btUnbound = true;
    const btGone = await waitUntil(async () => !(await readBtExist(system)), 40000);
    assertTrue(btGone, '前置条件失败：解绑蓝牙驱动后系统仍能读到蓝牙适配器');
    await unbindWifi(system, passWord);
    wifiUnbound = true;
    const wifiGone = await waitUntil(async () => (await readWifiDev(system)) === '', 40000);
    assertTrue(wifiGone, `前置条件失败：解绑无线网卡驱动后 nmcli 仍能读到无线网卡（${await readWifiDev(system) || '无'}）`);
    const airplaneGone = await waitUntil(async () => !(await readAirplane(system)).has, 40000);
    assertTrue(airplaneGone,
      `前置条件失败：无线网卡与蓝牙都移除后，系统仍判定飞行模式可用（HasAirplaneMode=${(await readAirplane(system)).has}）`);
    console.log(`  - 用例前置已还原：无线网卡 ${wifiDev} 与蓝牙 ${btName} 均已解绑（系统当前无任何无线硬件），`
      + 'HasAirplaneMode=false');
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503837-【任务栏】【快捷面板】快捷操作面板展示后，无线网络设备拔插相关插件图标能动态更新显示', async ({ agent, device, system, env }) => {
    console.log('========== 用例执行开始 ==========');
    const passWord = (env && env.testPassword) || process.env.TEST_PASSWORD || '';

    // ── 步骤 1：打开任务栏的快捷面板 ──
    console.log('[步骤 1/4] 打开任务栏快捷面板，检查初始展示（无无线设备：有线网络卡片、无飞行模式图标）');
    const state1 = await readState(system);
    assertTrue(net.findActiveEthernet(state1).length > 0, '步骤 1/4：前置不成立，有线网络未连接');
    assertEqual(await readWifiDev(system), '', '步骤 1/4：前置不成立，系统仍能读到无线网卡设备（用例要求默认无 WIFI 设备）');
    await openQuickPanel(system);
    await sleep(1500);
    const panel1 = await readPanel(system);
    assertTrue(panel1.open, '步骤 1/4：快捷面板未打开');
    panelId = panel1.id;
    const shot1 = await captureScreen(device, '步骤 1 快捷面板初始展示');
    const airplane1 = await readAirplane(system);
    assertFalse(airplane1.has, '步骤 1/4：系统仍判定飞行模式可用（HasAirplaneMode=true），与面板不显示飞行模式图标不一致');
    assertFalse(airplane1.enabled, '步骤 1/4：飞行模式处于开启状态（预期未开启）');
    const panel1After = await readPanel(system);
    assertEqual(panel1After.id, panelId, '步骤 1/4：快捷面板在检查过程中被重开（窗口 id 变化）');
    assertTrue(panel1After.open, '步骤 1/4：快捷面板未处于打开状态');
    console.log(`  - 面板 ${panelId}（${panel1.w}x${panel1.h}）已打开；网络卡片为"有线网络/有线连接"，无"飞行模式"图标；`
      + 'nmcli 无无线设备、有线 connected');
    await agent.recordToReport('步骤 1：打开快捷面板（无无线设备，界面展示正常）', {
      content: `用例前置「台式机默认无 WIFI 设备」通过解绑无线网卡（${wifiDev} / ${wifiPci}）与蓝牙（${btName}）模拟：`
        + `nmcli 设备列表中已无无线网卡、/sys/class/bluetooth 为空、AirplaneMode1.HasAirplaneMode=false。`
        + `打开快捷面板（窗口 ${panelId}）后：左上角网络卡片显示"有线网络/有线连接"，功能图标区没有"飞行模式"图标，`
        + '面板排列正常，与用例预期 1「界面展示效果和排列正常」一致。',
      screenshots: [{
        base64: shot1,
        description: '快捷面板初始展示：网络卡片为"有线网络/有线连接"，功能图标区没有"飞行模式"图标',
      }],
    });
    // AI 视觉断言放在步骤记录之后：HTML 报告按执行顺序平铺，断言紧跟步骤条目，才不会被误看成"该步骤没有断言"
    await assertCardText(agent, cardPrompt('有线网络', '有线连接'), '步骤 1 网络卡片为"有线网络/有线连接"');
    await assertAirplaneTile(agent, false, '步骤 1 面板中不显示"飞行模式"图标');

    // ── 步骤 2：接入未连接过的 WIFI 设备 ──
    console.log('[步骤 2/4] 接入未连接过的 WIFI 设备（bind 无线网卡驱动，系统无可自动连接的无线配置）');
    const shot2Before = await captureScreen(device, '步骤 2 接入无线设备前');
    await bindWifi(system, passWord);
    wifiUnbound = false;
    const devBack2 = await waitUntil(async () => (await readWifiDev(system)) === wifiDev, 40000);
    assertTrue(devBack2, `步骤 2/4：接入无线设备后 nmcli 未出现无线网卡 ${wifiDev}（当前 ${await readWifiDev(system) || '无'}）`);
    const idle2 = await waitUntil(async () => (await readWifiDeviceState(system, wifiDev)) === 'disconnected', 40000);
    assertTrue(idle2, `步骤 2/4：无线网卡插回后未停在"未连接"状态（当前 ${await readWifiDeviceState(system, wifiDev)}）`);
    const state2 = await readState(system);
    assertEqual(state2.activeConnections.filter(item => item.type === '802-11-wireless').length, 0,
      '步骤 2/4：无线网卡插回后出现了已连接的无线网络，与"默认未连接状态"不符');
    assertEqual(state2.wifiRadio, 'enabled', '步骤 2/4：无线开关不是 enabled（设备接入后无线应保持可用）');
    const hasAirplane2 = await waitUntil(async () => (await readAirplane(system)).has, 30000);
    assertTrue(hasAirplane2, '步骤 2/4：接入无线设备后系统仍判定飞行模式不可用（HasAirplaneMode=false）');
    assertFalse((await readAirplane(system)).enabled, '步骤 2/4：飞行模式被开启了（预期默认未开启）');
    const panel2 = await readPanel(system);
    assertEqual(panel2.id, panelId, '步骤 2/4：快捷面板被关闭后重新打开（窗口 id 变化），面板图标不是动态更新');
    assertTrue(panel2.open, '步骤 2/4：快捷面板未保持打开状态');
    await sleep(2000);
    const shot2After = await captureScreen(device, '步骤 2 接入无线设备后面板动态更新');
    const panel2After = await readPanel(system);
    assertEqual(panel2After.id, panelId, '步骤 2/4：面板检查过程中窗口 id 发生变化（面板被重开）');
    console.log(`  - 无线网卡 ${wifiDev} 已接入（状态 disconnected、无线开关 enabled、无活动无线连接）；`
      + `HasAirplaneMode=true、飞行模式 Enabled=false；面板 ${panelId} 未重开，卡片已动态更新为"无线网络/未连接"并出现"飞行模式"图标`);
    await agent.recordToReport('步骤 2：接入未连接过的 WIFI 设备后插件图标动态更新', {
      content: `通过 PCI 驱动 bind 模拟接入一台"未连接过任何网络"的 WIFI 设备（${wifiPci} / ${wifiDriver}）：`
        + `nmcli 出现无线网卡 ${wifiDev}，状态 disconnected（系统无可自动连接的无线配置），无线开关 enabled，`
        + `AirplaneMode1.HasAirplaneMode 变为 true、Enabled=false。快捷面板窗口 ${panelId} 全程保持打开（id 未变），`
        + '左上角网络卡片由"有线网络/有线连接"动态更新为"无线网络/未连接"，功能图标区同步出现"飞行模式"图标且未开启，'
        + '与用例预期 2 一致。',
      screenshots: [
        { base64: shot2Before, description: '接入无线设备前：面板网络卡片为"有线网络/有线连接"，无"飞行模式"图标' },
        { base64: shot2After, description: '接入未连接过的无线设备后（面板未重开）：网络卡片动态更新为"无线网络/未连接"，并出现"飞行模式"图标' },
      ],
    });
    await assertCardText(agent, cardPrompt('无线网络', '未连接'), '步骤 2 网络卡片切换为"无线网络/未连接"');
    await assertAirplaneTile(agent, true, '步骤 2 面板中出现"飞行模式"图标');

    // ── 步骤 3：接入已连接过的 WIFI 设备（自动回连） ──
    console.log('[步骤 3/4] 接入已连接过的 WIFI 设备（先拔掉，创建可自动连接的无线配置后插回，验证自动回连）');
    const shot3Before = await captureScreen(device, '步骤 3 拔掉无线设备（更换设备）前');
    // 先在有设备时扫描可用热点（拔掉后无法扫描）
    await system.exec(net.sudoCmd(passWord, `nmcli device wifi rescan ifname ${wifiDev}`));
    await sleep(4000);
    const ssid = await net.pickOpenSsid({ system });
    assertTrue(!!ssid, '步骤 3/4：当前环境没有可用的开放无线热点，无法模拟"已连接过的 WIFI 设备"');
    await unbindWifi(system, passWord);
    wifiUnbound = true;
    const gone3 = await waitUntil(async () => (await readWifiDev(system)) === '', 40000);
    assertTrue(gone3, `步骤 3/4：拔掉无线设备后 nmcli 仍能读到无线网卡（${await readWifiDev(system) || '无'}）`);
    await system.exec(net.sudoCmd(passWord, `nmcli connection add type wifi con-name '${TEMP_WIFI}' ssid '${ssid}' ifname ${wifiDev}`));
    await system.exec(net.sudoCmd(passWord, `nmcli connection modify '${TEMP_WIFI}' connection.autoconnect yes ipv4.never-default yes ipv6.never-default yes`));
    assertTrue((await readState(system)).profiles.filter(item => item.name === TEMP_WIFI).length > 0,
      `步骤 3/4：创建"已连接过"的无线配置失败（${TEMP_WIFI}）`);
    console.log(`  - 已为 SSID ${ssid} 创建可自动连接的无线配置 ${TEMP_WIFI}（autoconnect=yes、never-default），模拟"该设备连接过该网络"`);
    const startAt = Date.now();
    await bindWifi(system, passWord);
    wifiUnbound = false;
    const reconnected = await waitUntil(async () => (await readWifiDeviceState(system, wifiDev)) === 'connected', 90000, 1000);
    const costSec = Math.round((Date.now() - startAt) / 1000);
    const state3 = await readState(system);
    const activeWifi3 = state3.activeConnections.filter(item => item.type === '802-11-wireless');
    assertTrue(reconnected && activeWifi3.length === 1,
      `步骤 3/4：无线网卡插回后未自动回连（设备状态 ${await readWifiDeviceState(system, wifiDev)}、活动无线连接 ${activeWifi3.length} 个，耗时 ${costSec}s）`);
    assertEqual(activeWifi3[0].name, TEMP_WIFI,
      `步骤 3/4：自动回连的无线连接不是 ${TEMP_WIFI}（实际 ${activeWifi3[0].name}）`);
    const activeSsid = await net.readActiveWifiSsid({ system });
    assertEqual(activeSsid, ssid, `步骤 3/4：自动回连的 SSID 不是 ${ssid}（实际 ${activeSsid || '空'}）`);
    // 默认路由必须仍在有线（本机控制链路），临时无线配置已设 never-default
    const activeEth3 = net.findActiveEthernet(state3)[0];
    const routeText = String((await system.exec('ip route show default')).stdout || '').trim();
    assertTrue(routeText.indexOf(activeEth3.device) !== -1,
      `步骤 3/4：默认路由未走有线 ${activeEth3.device}（${routeText.replace(/\n/g, ' | ')}）`);
    const airplane3 = await readAirplane(system);
    assertTrue(airplane3.has, '步骤 3/4：接入已连接过的无线设备后系统仍判定飞行模式不可用（HasAirplaneMode=false）');
    assertFalse(airplane3.enabled, '步骤 3/4：飞行模式被开启了（预期默认未开启）');
    const panel3 = await readPanel(system);
    assertEqual(panel3.id, panelId, '步骤 3/4：快捷面板被关闭后重新打开（窗口 id 变化），面板图标不是动态更新');
    assertTrue(panel3.open, '步骤 3/4：快捷面板未保持打开状态');
    await sleep(2000);
    const shot3After = await captureScreen(device, '步骤 3 无线自动回连后面板动态更新');
    const panel3After = await readPanel(system);
    assertEqual(panel3After.id, panelId, '步骤 3/4：面板检查过程中窗口 id 发生变化（面板被重开）');
    console.log(`  - 无线网卡插回后约 ${costSec}s 自动回连到 ${ssid}（配置 ${TEMP_WIFI}，未执行 connection up），默认路由仍走有线；`
      + `HasAirplaneMode=true、飞行模式 Enabled=false；面板 ${panelId} 未重开，卡片动态更新为"无线网络/${ssid}"，"飞行模式"图标仍在`);
    await agent.recordToReport('步骤 3：接入已连接过的 WIFI 设备后自动回连、插件图标动态更新', {
      content: `模拟"接入已连接过的 WIFI 设备"：先拔出无线网卡，创建 autoconnect=yes 的无线配置（SSID ${ssid}，`
        + 'never-default），再通过驱动 bind 插回网卡。NetworkManager 在插回后自动回连（脚本未执行 connection up），'
        + `约 ${costSec}s 后设备状态变为 connected、活动无线连接为 ${TEMP_WIFI}、SSID 为 ${ssid}，默认路由仍走有线；`
        + `AirplaneMode1.HasAirplaneMode=true、Enabled=false。快捷面板窗口 ${panelId} 全程保持打开（id 未变），`
        + `网络卡片由"有线网络/有线连接"动态更新为"无线网络/${ssid}"（已连接），"飞行模式"图标仍然显示且未开启，`
        + '与用例预期 3 一致。',
      screenshots: [
        { base64: shot3Before, description: '拔掉（更换）无线设备前：面板网络卡片为"无线网络/未连接"，有"飞行模式"图标' },
        { base64: shot3After, description: `接入已连接过的无线设备并自动回连后（面板未重开）：网络卡片动态更新为"无线网络/${ssid}"，"飞行模式"图标仍在` },
      ],
    });
    await assertCardText(agent, cardPrompt('无线网络', ssid), `步骤 3 网络卡片显示"无线网络/${ssid}"（已连接）`);
    await assertAirplaneTile(agent, true, '步骤 3 面板中仍显示"飞行模式"图标');

    // ── 步骤 4：拔掉 WIFI 设备 ──
    console.log('[步骤 4/4] 拔掉 WIFI 设备，校验面板动态更新回有线网络并消失"飞行模式"图标');
    const shot4Before = await captureScreen(device, '步骤 4 拔掉无线设备前');
    await unbindWifi(system, passWord);
    wifiUnbound = true;
    const gone4 = await waitUntil(async () => (await readWifiDev(system)) === '', 40000);
    assertTrue(gone4, `步骤 4/4：拔掉无线设备后 nmcli 仍能读到无线网卡（${await readWifiDev(system) || '无'}）`);
    const state4 = await readState(system);
    assertTrue(net.findActiveEthernet(state4).length > 0, '步骤 4/4：拔掉无线设备后有线网络未保持连接');
    assertEqual(state4.activeConnections.filter(item => item.type === '802-11-wireless').length, 0,
      '步骤 4/4：拔掉无线设备后仍存在活动无线连接');
    const noAirplane4 = await waitUntil(async () => !(await readAirplane(system)).has, 40000);
    assertTrue(noAirplane4,
      `步骤 4/4：拔掉无线设备后系统仍判定飞行模式可用（HasAirplaneMode=${(await readAirplane(system)).has}）`);
    assertFalse((await readAirplane(system)).enabled, '步骤 4/4：飞行模式处于开启状态（预期未开启）');
    const panel4 = await readPanel(system);
    assertEqual(panel4.id, panelId, '步骤 4/4：快捷面板被关闭后重新打开（窗口 id 变化），面板图标不是动态更新');
    assertTrue(panel4.open, '步骤 4/4：快捷面板未保持打开状态');
    await sleep(2000);
    const shot4After = await captureScreen(device, '步骤 4 拔掉无线设备后面板动态更新');
    const panel4After = await readPanel(system);
    assertEqual(panel4After.id, panelId, '步骤 4/4：面板检查过程中窗口 id 发生变化（面板被重开）');
    console.log(`  - 无线网卡已拔出（nmcli 无无线设备），有线保持 connected；HasAirplaneMode=false；`
      + `面板 ${panelId} 未重开，卡片动态更新为"有线网络/有线连接"且"飞行模式"图标消失`);
    await agent.recordToReport('步骤 4：拔掉 WIFI 设备后插件图标动态更新', {
      content: `通过 PCI 驱动 unbind 模拟拔掉 WIFI 设备（${wifiPci} / ${wifiDriver}）：nmcli 设备列表不再包含 ${wifiDev}，`
        + '活动无线连接随之消失，有线保持 connected；AirplaneMode1.HasAirplaneMode 变为 false。'
        + `快捷面板窗口 ${panelId} 全程保持打开（id 未变），网络卡片由"无线网络/${ssid}"动态更新为"有线网络/有线连接"，`
        + '功能图标区的"飞行模式"图标同步消失，与用例预期 4 一致。',
      screenshots: [
        { base64: shot4Before, description: `拔掉无线设备前：面板网络卡片为"无线网络/${ssid}"（已连接），有"飞行模式"图标` },
        { base64: shot4After, description: '拔掉无线设备后（面板未重开）：网络卡片动态更新为"有线网络/有线连接"，"飞行模式"图标消失' },
      ],
    });
    await assertCardText(agent, cardPrompt('有线网络', '有线连接'), '步骤 4 网络卡片切回"有线网络/有线连接"');
    await assertAirplaneTile(agent, false, '步骤 4 面板中"飞行模式"图标已消失');

    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503837', 'level4'] });

  afterAll(async ({ system, env }) => {
    console.log('========== afterAll ==========');
    const passWord = (env && env.testPassword) || process.env.TEST_PASSWORD || '';

    // 关闭可能残留的浮层，鼠标移开
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(500);
    await closeQuickPanel(system);
    const panelClosed = await readPanel(system);
    assertFalse(panelClosed.open, '环境还原失败：快捷面板仍处于打开状态');

    // 1) 先删掉临时无线配置（避免插回网卡时被自动连接）与用例期间新增的配置
    await cleanupExtraProfiles(system, passWord);

    // 2) 无线网卡 bind 回来（模拟插回）
    if (wifiUnbound) {
      await bindWifi(system, passWord);
      const deviceBack = await waitUntil(async () => (await readWifiDev(system)) === wifiDev, 40000);
      assertTrue(deviceBack, `环境还原失败：rebind 后无线网卡 ${wifiDev} 未恢复（当前 ${await readWifiDev(system) || '无设备'}）`);
      wifiUnbound = false;
      console.log(`  - 无线网卡已重新绑定：${wifiDev}（PCI ${wifiPci} / ${wifiDriver}）`);
    }

    // 3) 蓝牙 bind 回来，并恢复开启状态
    if (btUnbound) {
      await bindBt(system, passWord);
      const btBack = await waitUntil(async () => readBtExist(system), 40000);
      assertTrue(btBack, '环境还原失败：rebind 后蓝牙适配器未恢复（/sys/class/bluetooth 为空）');
      btUnbound = false;
      if (btPowered && !(await waitUntil(async () => readBtPowered(system), 10000))) {
        await system.exec(net.sudoCmd(passWord, 'bluetoothctl power on'));
      }
      const poweredBack = await waitUntil(async () => (await readBtPowered(system)) === btPowered, 30000);
      assertTrue(poweredBack,
        `环境还原失败：蓝牙适配器 ${btName} 的开启状态未恢复（当前 Powered ${await readBtPowered(system) ? 'yes' : 'no'}，初始 ${btPowered ? 'yes' : 'no'}）`);
      console.log(`  - 蓝牙适配器 ${btName} 已重新绑定（USB ${btDev} / ${btDriver}，Powered ${btPowered ? 'yes' : 'no'}）`);
    }

    // 4) 插回网卡后 NM 会再自动生成配置（`有线连接 1`，1~3s 后才落盘），轮询清理到列表回到初始集合
    const leftovers = await cleanupExtraProfiles(system, passWord, 30000);
    assertEqual(leftovers.length, 0,
      `环境还原失败：插回无线网卡后新增的连接配置未能清除（${leftovers.join('/')}）`);

    // 5) 恢复用例开始前被临时关闭的无线配置自动连接
    for (let i = 0; i < wifiAutoOff.length; i += 1) {
      await system.exec(net.sudoCmd(passWord, `nmcli connection modify '${wifiAutoOff[i]}' connection.autoconnect yes`));
      console.log(`  - 已恢复无线配置 ${wifiAutoOff[i]} 的自动连接`);
    }

    // 6) 恢复无线网络开关
    if (originRadio === 'enabled') {
      await system.exec(net.sudoCmd(passWord, 'nmcli radio wifi on'));
      assertTrue(await waitUntil(async () => (await readState(system)).wifiRadio === 'enabled', 20000),
        `环境还原失败：无线网络开关未恢复到 enabled（当前 ${(await readState(system)).wifiRadio}）`);
      console.log('  - 无线网络开关已恢复为 enabled');
    } else {
      await system.exec(net.sudoCmd(passWord, 'nmcli radio wifi off'));
      assertTrue(await waitUntil(async () => (await readState(system)).wifiRadio === 'disabled', 20000),
        `环境还原失败：无线网络开关未恢复到 disabled（当前 ${(await readState(system)).wifiRadio}）`);
      console.log('  - 无线网络开关已恢复为 disabled');
    }

    // 7) 用例开始时若无线已连接，恢复连接；否则断言插回后处于未连接
    if (originWifiConn) {
      await system.exec(net.sudoCmd(passWord, `nmcli connection up '${originWifiConn}'`));
      assertTrue(await waitUntil(async () => net.isWifiConnected(await readState(system)), 40000),
        `环境还原失败：用例开始时已连接的无线网络 ${originWifiConn} 未恢复连接`);
      console.log(`  - 无线连接 ${originWifiConn} 已恢复`);
    } else {
      const wifiIdle = await waitUntil(async () => (await readWifiDeviceState(system, wifiDev)) === 'disconnected', 30000);
      assertTrue(wifiIdle,
        `环境还原失败：无线网卡 ${wifiDev} 未回到用例开始时的未连接状态（当前 ${await readWifiDeviceState(system, wifiDev) || '设备缺失'}）`);
      console.log(`  - 无线网卡 ${wifiDev} 已恢复为未连接（与用例开始时一致）`);
    }

    // 8) 恢复飞行模式初值，并确认系统重新识别到无线硬件
    if (airplaneOrigin) {
      await system.exec(`busctl --system call ${AIRPLANE_BUS} Enable b true`);
    }
    const airplaneFinal = await readAirplane(system);
    assertEqual(airplaneFinal.enabled, airplaneOrigin,
      `环境还原失败：飞行模式状态未恢复（当前 ${airplaneFinal.enabled}，初始 ${airplaneOrigin}）`);
    assertTrue(airplaneFinal.has, '环境还原失败：系统未重新识别到飞行模式可用（HasAirplaneMode=false）');
    console.log(`  - 飞行模式状态已恢复（Enabled=${airplaneFinal.enabled}，HasAirplaneMode=true）`);

    // 9) 有线仍连接
    const state = await readState(system);
    assertTrue(net.findActiveEthernet(state).length > 0, '环境还原失败：有线网络未保持连接');

    // 10) 连接配置列表与用例开始时一致
    const profilesNow = (await readState(system)).profiles.map(item => item.name).sort();
    assertEqual(profilesNow.join(','), originProfiles.join(','),
      `环境还原失败：连接配置与用例开始时不一致（当前 ${profilesNow.join(',')}，初始 ${originProfiles.join(',')}）`);

    // 11) 插件勾选状态与用例开始时一致
    const checked = (await readCheckedPlugins(system)).filter(item => item.on).map(item => item.id).sort();
    assertEqual(checked.join(','), originChecked.join(','),
      `环境还原失败：任务栏插件勾选状态与用例开始时不一致（当前 ${checked.join(',')}，初始 ${originChecked.join(',')}）`);

    // 12) 任务栏显示（图标数 + 像素指纹）与基线一致（同时证明蓝牙/网络图标已恢复）
    const restored = await readStrip(system);
    assertEqual(restored.items.length, baseline.count,
      `环境还原失败：任务栏插件区图标数 ${restored.items.length}，预期 ${baseline.count}`);
    assertEqual(restored.hash, baseline.hash,
      `环境还原失败：任务栏插件区显示未恢复到用例开始时的状态（${restored.hash} vs ${baseline.hash}），`
      + '可能蓝牙或网络图标未恢复');

    // 13) 清理临时文件
    await system.exec(`rm -f ${FP_SCRIPT} ${RAW_ROW} ${HEAL_SCRIPT}`);
    const leftover = String((await system.exec(`ls ${FP_SCRIPT} ${RAW_ROW} ${HEAL_SCRIPT} 2>/dev/null`)).stdout || '').trim();
    assertEqual(leftover.length, 0, `环境还原失败：临时文件未清理（${leftover}）`);

    await parkMouse(system);
    await sleep(400);
    console.log(`  - 环境还原校验通过：有线 connected、无线网卡 ${wifiDev}（未连接）、蓝牙 ${btName}（Powered ${btPowered ? 'yes' : 'no'}）、`
      + `连接配置 ${profilesNow.length} 项、插件勾选 ${checked.length} 项、任务栏 ${restored.items.length} 个图标且像素指纹 ${restored.hash} 与基线一致`);
    console.log('========== afterAll 结束 ==========');
  });
});
