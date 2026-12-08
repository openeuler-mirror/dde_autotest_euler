/**
 * 用例 PMSID: 1504137
 * 用例标题: 【任务栏】【插件区域】拔掉/关闭无线WIFI后，插件区域网络图标动态更新展示
 * 生成时间: 2026-11-06 15:10:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json
//   前置条件：同时存在有线网线和无线WIFI，正常登录系统桌面，插件区域存在网络插件图标
//   步骤：1. 任务栏新插件区网络图标展示
//         2. 关闭无线网络开关
//         3. 在步骤 1 的基础上，直接拔掉无线网卡
//   预期：1. 优先展示有线网络图标
//         2. 保持有线网络图标显示不变，更新过程正常
//         3. 保持有线网络图标显示不变，更新过程正常
// 需求背景：SR-01316：任务栏面板及新特性、功能开发(#35501)
//
// 实现说明：
//   1) network 是固定插件：setItemOnDock / setPluginVisible 对它都不生效（实测勾选状态与可见性恒为 true），
//      无法用「勾选差分」把网络图标单独框出来，故改用「插件区条带像素指纹」做像素级不变断言：抓任务栏一行
//      → 按暗色像素聚类（阈值 170）→ 取「最左插件簇 -14」到「时间日期插件左边缘 -14」的条带求 md5。
//      实测该条带同一状态连拍 6 次、两轮「关/开无线」前后逐簇指纹零差异，可作为稳定判据。
//   2) 「优先展示有线网络图标」用 AI 视觉断言（实测 3/3 能区分双方块有线图标与扇形 WiFi 图标）。
//   3) 「关闭无线网络开关」= sudo nmcli radio wifi off：普通用户直接执行 nmcli radio 会被 polkit 拒绝
//      （实测「Not authorized to perform this operation」，且状态不会变化），改走 sudo 才能真实切换系统无线开关。
//   4) 步骤 3「直接拔掉无线网卡」用 PCIe 驱动 unbind 模拟热拔插：本机无线网卡是内置 RTL8822CE（物理拔不了），
//      但 unbind 后 wlp2s0 会从 nmcli/NetworkManager 设备列表消失，与物理拔掉在 UI 层等价；实测 rebind 后约 7s 恢复、
//      有线全程 connected。afterAll 必须 rebind 并断言设备回来（lspci 仍可见该 PCI 设备，仅驱动解绑）。
//   5) 有线是本机控制链路（远程服务走有线），全程不动有线，收尾断言有线仍 active。
//   6) 关闭/禁用无线网卡的过程用框架自带截图能力录制到报告：device.screenshotBase64() 抓图 +
//      recordToReport(title, { content, screenshots }) 附在步骤条目下（关闭前 / 刚关闭瞬间 / 关闭后复核）。
//   7) 「网络图标」的 AI 断言一律先打开快捷面板再断言：面板里的网络卡片尺寸大、文案明确（实测 初始 无线网络/未连接、
//      关无线开关后 无线网络/关闭、拔掉网卡后 有线网络/有线连接），与任务栏小图标同屏，可同时证明「无线已关闭/网卡已移除」
//      与「任务栏网络图标仍是有线图标」。注意 Escape 关不掉快捷面板，必须点桌面空白处关闭（实测）。
describe('1504137-【任务栏】【插件区域】拔掉/关闭无线WIFI后，插件区域网络图标动态更新展示', () => {
  const caseDir = process.env.TESTCASE_DIR;
  // 公共方法为 ESM 形式（根 package.json type=module），不能用 require，用动态 import 加载
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
  let net = null;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  const DOCK_BUS = 'org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const FP_SCRIPT = '/tmp/midscene-1504137-fp.py';
  const RAW_ROW = '/tmp/midscene-1504137-row.raw';
  // 像素指纹工具（layout 聚类 / strip 条带 md5），base64 内联，避免换行与引号转义问题
  const FP_SCRIPT_B64 = 'aW1wb3J0IHN5cwppbXBvcnQgaGFzaGxpYgoKCmRlZiBsb2FkKHBhdGgpOgogICAgd2l0aCBvcGVuKHBhdGgsICdyYicpIGFzIGZoOgogICAgICAgIHJldHVybiBmaC5yZWFkKCkKCgpkZWYgZG9fbGF5b3V0KGRhdGEsIHcsIGgsIHhvZmYpOgogICAgY29scyA9IFtdCiAgICBmb3IgeCBpbiByYW5nZSh3KToKICAgICAgICBkYXJrID0gMAogICAgICAgIGZvciB5IGluIHJhbmdlKGgpOgogICAgICAgICAgICBpID0gKHkgKiB3ICsgeCkgKiAzCiAgICAgICAgICAgIGx1bSA9IChkYXRhW2ldICogMjk5ICsgZGF0YVtpICsgMV0gKiA1ODcgKyBkYXRhW2kgKyAyXSAqIDExNCkgLy8gMTAwMAogICAgICAgICAgICBpZiBsdW0gPCAxNzA6CiAgICAgICAgICAgICAgICBkYXJrICs9IDEKICAgICAgICBjb2xzLmFwcGVuZChkYXJrKQogICAgY292ZXJlZCA9IHNldCgpCiAgICBmb3IgeCBpbiByYW5nZSh3KToKICAgICAgICBpZiBjb2xzW3hdID49IDI6CiAgICAgICAgICAgIGZvciBkIGluIHJhbmdlKDUpOgogICAgICAgICAgICAgICAgaWYgeCArIGQgPCB3OgogICAgICAgICAgICAgICAgICAgIGNvdmVyZWQuYWRkKHggKyBkKQogICAgcnVucyA9IFtdCiAgICBjdXIgPSBbXQogICAgcHJldiA9IC0xMAogICAgZm9yIHggaW4gc29ydGVkKGNvdmVyZWQpOgogICAgICAgIGlmIGN1ciBhbmQgeCAhPSBwcmV2ICsgMToKICAgICAgICAgICAgcnVucy5hcHBlbmQoY3VyKQogICAgICAgICAgICBjdXIgPSBbXQogICAgICAgIGN1ci5hcHBlbmQoeCkKICAgICAgICBwcmV2ID0geAogICAgaWYgY3VyOgogICAgICAgIHJ1bnMuYXBwZW5kKGN1cikKICAgIHByaW50KCcgJy5qb2luKCclZDolZCcgJSAoclswXSArIChsZW4ocikgLSAxKSAvLyAyICsgeG9mZiwgbGVuKHIpKSBmb3IgciBpbiBydW5zKSkKCgpkZWYgZG9fc3RyaXAoZGF0YSwgdywgaCwgeG9mZiwgeDEsIHgyKToKICAgIGxvID0gbWF4KDAsIHgxIC0geG9mZikKICAgIGhpID0gbWluKHcsIHgyIC0geG9mZikKICAgIGJ1ZiA9IGJ5dGVhcnJheSgpCiAgICBmb3IgeSBpbiByYW5nZShoKToKICAgICAgICBiYXNlID0geSAqIHcKICAgICAgICBmb3IgeCBpbiByYW5nZShsbywgaGkpOgogICAgICAgICAgICBpID0gKGJhc2UgKyB4KSAqIDMKICAgICAgICAgICAgYnVmICs9IGRhdGFbaTppICsgM10KICAgIHByaW50KGhhc2hsaWIubWQ1KGJ5dGVzKGJ1ZikpLmhleGRpZ2VzdCgpKQoKCmNtZCA9IHN5cy5hcmd2WzFdCmRhdGEgPSBsb2FkKHN5cy5hcmd2WzJdKQp3ID0gaW50KHN5cy5hcmd2WzNdKQpoID0gaW50KHN5cy5hcmd2WzRdKQppZiBjbWQgPT0gJ2xheW91dCc6CiAgICBkb19sYXlvdXQoZGF0YSwgdywgaCwgaW50KHN5cy5hcmd2WzVdKSkKZWxpZiBjbWQgPT0gJ3N0cmlwJzoKICAgIGRvX3N0cmlwKGRhdGEsIHcsIGgsIGludChzeXMuYXJndls1XSksIGludChzeXMuYXJndls2XSksIGludChzeXMuYXJndls3XSkpCg==';

  // 网络图标外观判据：本机有线网线图标是「两个方块/网口相连」的图形，无线是扇形信号
  const WIRED_ICON_PROMPT = '任务栏右侧插件区（时间日期左侧）的网络图标呈现为「有线网络」图标（由两个方块/网口相连构成的图形），'
    + '不是扇形 WiFi 信号强度图标';

  // 快捷面板断言提示词：面板网络卡片文案 + 任务栏网络图标外观，一次 AI 断言同时覆盖两者
  // （实测卡片文案：初始 无线网络/未连接、关无线开关后 无线网络/关闭、拔掉无线网卡后 有线网络/有线连接）
  const panelIconPrompt = cardText => `当前已打开屏幕右下角的快捷面板：面板左上角的网络卡片显示"${cardText}"；同时`
    + `${WIRED_ICON_PROMPT}，并且该图标没有消失、没有变成带叉的无网络图标`;

  // 屏幕分辨率（xdotool 坐标系）
  let screenSize = { w: 1920, h: 1080 };
  // 用例开始时的插件区基线（图标数 / 像素指纹 / 图标中心）
  let baseline = { count: 0, hash: '', centers: [] };
  // 插件区条带范围（绝对坐标，左闭右开）
  let stripRange = { x1: 0, x2: 0 };
  // 用例开始时的插件勾选状态（收尾比对用）
  let originChecked = [];
  // 无线网卡设备名 / PCI 地址 / 驱动名
  let wifiDev = '';
  let wifiPci = '';
  let wifiDriver = '';
  // 用例开始时的无线开关与已连接无线名（收尾还原用）
  let originRadio = 'enabled';
  let originWifiConn = '';
  // 是否已把无线网卡 unbind（收尾必须 bind 回来）
  let wifiUnbound = false;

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
  // ── 工具函数：读任务栏窗口几何（一次读取后缓存：任务栏位置在用例期间不变，而每次读要 2 次 exec）──
  let dockGeomCache = null;
  const readDockGeom = async (system) => {
    if (dockGeomCache) {
      return dockGeomCache;
    }
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map(s => s.trim()).filter(Boolean);
    assertTrue(ids.length > 0, '前置条件失败：未找到任务栏窗口（org.deepin.ds.dock）');
    dockGeomCache = await readGeom(system, ids[0]);
    return dockGeomCache;
  };

  // ── 工具函数：鼠标移到桌面空白处（避免 hover 态影响截图）──
  const parkMouse = async (system) => {
    await system.exec('xdotool mousemove 960 300');
  };

  // ── 工具函数：抓任务栏一行并聚类出插件区图标（x=中心，w=宽度，均已换算为屏幕坐标）──
  // "鼠标移到空白处 → 停 400ms 防 hover 高亮 → 抓图 → 像素解析"合并成一条命令：
  // 原来这 4 步是 4 次 exec（读几何 2 次 + ffmpeg + python），平台机上每次 exec 还多一次报告截图开销。
  // 必须用 sh -c 包一层：框架给 system.exec 加的 DISPLAY/XAUTHORITY 前缀只作用于命令串的第一条命令，
  // 直接写 "xdotool ... && ffmpeg ..." 时 ffmpeg 拿不到 XAUTHORITY（报 Cannot open display :0+..., exit 251）。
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
  // 而 net.readNetworkState 内部是 4 次 exec（本用例含轮询要读十几次），故合并成 1 次
  // （beforeAll 里会与公共方法做一次一致性自检）。
  const STATE_SEP = '@@MIDSCENE-1504137@@';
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

  // ── 工具函数：AI 视觉断言（失败重试一次）──
  const aiAssertRetry = async (agent, prompt, label) => {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        await agent.aiAssert(prompt, { deepThink: true });
        return;
      } catch (err) {
        console.log(`  - 第 ${attempt} 次确认${label}未通过（${String(err).slice(0, 100)}），重试`);
        if (attempt < 2) {
          await sleep(1200);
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

  // ── 工具函数：打开快捷面板后断言任务栏网络图标，并把面板画面录制进报告 ──
  const assertIconViaQuickPanel = async ({ agent, device, system }, prompt, label) => {
    await openQuickPanel(system);
    try {
      await sleep(1500);
      await aiAssertRetry(agent, prompt, label);
      const shot = await captureScreen(device, `${label}（快捷面板打开）`);
      return shot;
    } finally {
      await closeQuickPanel(system);
    }
  };

  beforeAll(async ({ system, env }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    const passWord = (env && env.testPassword) || process.env.TEST_PASSWORD || '';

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
    // 自检：本用例把 4 条 nmcli 合并成一次 exec 读取，解析结果必须与公共方法 net.readNetworkState 完全一致
    const state = await readState(system);
    const stateReference = await net.readNetworkState({ system });
    assertEqual(JSON.stringify(state), JSON.stringify(stateReference),
      '内部错误：合并读取网络状态的结果与公共方法 net.readNetworkState 不一致');
    console.log('  - 网络状态合并读取自检通过（与 net.readNetworkState 结果一致）');
    assertTrue(net.findActiveEthernet(state).length > 0,
      '前置条件失败：有线网络未连接（用例要求有线网线与无线 WIFI 同时存在，且本机控制链路依赖有线）');
    const wifiDevices = net.findWifiDevices(state);
    wifiDev = wifiDevices.length > 0 ? wifiDevices[0].device : '';
    assertTrue(wifiDev !== '', '前置条件失败：系统未检测到无线网卡设备');
    originRadio = state.wifiRadio;
    const activeWifi = state.activeConnections.filter(item => item.type === '802-11-wireless');
    originWifiConn = activeWifi.length > 0 ? activeWifi[0].name : '';
    if (originRadio !== 'enabled') {
      await system.exec(net.sudoCmd(passWord, 'nmcli radio wifi on'));
      assertTrue(await waitUntil(async () => (await readState(system)).wifiRadio === 'enabled', 20000),
        '前置条件失败：无法打开无线网络开关');
    }
    console.log(`  - 屏幕 ${screenSize.w}x${screenSize.h}；有线已连接；无线网卡 ${wifiDev}（无线开关 ${originRadio}，`
      + `已连接无线 ${originWifiConn || '无'}）`);

    // 无线网卡 PCI 地址与驱动名（拔插用）
    const pciPath = String((await system.exec(`readlink -f /sys/class/net/${wifiDev}/device`)).stdout || '').trim();
    const driverPath = String((await system.exec(`readlink -f /sys/class/net/${wifiDev}/device/driver`)).stdout || '').trim();
    wifiPci = pciPath.split('/').pop();
    wifiDriver = driverPath.split('/').pop();
    assertTrue(wifiPci.length > 0 && wifiDriver.length > 0,
      `前置条件失败：无法解析无线网卡 PCI 地址/驱动名（${pciPath} / ${driverPath}）`);
    console.log(`  - 无线网卡 PCI ${wifiPci}，驱动 ${wifiDriver}`);

    // 基线：插件勾选状态 + 插件区条带像素指纹（同一状态连拍两次必须一致，防动画误判）
    originChecked = (await readCheckedPlugins(system)).filter(item => item.on).map(item => item.id).sort();
    // readLayout 内部已经"移鼠标到空白处 + 停 400ms"，这里不再重复
    const first = await readLayout(system);
    assertTrue(first.items.length >= 5,
      `前置条件失败：任务栏插件区识别到的图标过少（${first.items.length} 个：${first.items.map(item => item.x).join('/')}）`);
    // 先由首次抓图算出条带范围，再对同一张图求指纹（顺序不能反，否则首次哈希用的是空范围）
    stripRange = computeStripRange(first.items);
    const firstHash = await readStripHash(system, first.geom);
    const second = await readStrip(system);
    assertEqual(second.hash, firstHash, '前置条件失败：任务栏插件区像素不稳定（同一状态两次抓取不一致）');
    baseline = { count: first.items.length, hash: firstHash, centers: first.items.map(item => item.x) };
    console.log(`  - 插件区图标 ${baseline.count} 个（${baseline.centers.join('/')}），`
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

  test('1504137-【任务栏】【插件区域】拔掉/关闭无线WIFI后，插件区域网络图标动态更新展示', async ({ agent, device, system, env }) => {
    console.log('========== 用例执行开始 ==========');
    const passWord = (env && env.testPassword) || process.env.TEST_PASSWORD || '';

    // ── 步骤 1：任务栏新插件区网络图标展示 ──
    console.log('[步骤 1/3] 检查任务栏新插件区网络图标展示（有线优先）');
    let state = await readState(system);
    assertTrue(net.findActiveEthernet(state).length > 0, '步骤 1/3：前置不成立，有线网络未连接');
    assertEqual(await readWifiDev(system), wifiDev, `步骤 1/3：前置不成立，未检测到无线网卡 ${wifiDev}`);
    const step1 = await readStrip(system);
    assertEqual(step1.items.length, baseline.count,
      `步骤 1/3：任务栏插件区图标数 ${step1.items.length}，预期 ${baseline.count}`);
    assertEqual(step1.hash, baseline.hash,
      `步骤 1/3：任务栏插件区显示与用例开始时不一致（${step1.hash} vs ${baseline.hash}）`);
    // 断言任务栏网络图标时先打开快捷面板（面板卡片大、文案明确，与任务栏小图标同屏作佐证）
    const step1PanelShot = await assertIconViaQuickPanel({ agent, device, system },
      panelIconPrompt('无线网络"、状态为"未连接'),
      '快捷面板显示无线未连接、任务栏网络图标为有线图标');
    const step1After = await readStrip(system);
    assertEqual(step1After.hash, baseline.hash,
      `步骤 1/3：快捷面板打开/关闭后任务栏插件区发生了变化（${step1After.hash} vs ${baseline.hash}）`);
    console.log(`  - 插件区 ${step1.items.length} 个图标，像素指纹 ${step1.hash} 与基线一致；`
      + '快捷面板显示"无线网络/未连接"，AI 确认任务栏网络图标仍为有线图标，面板开关未改变图标');
    await agent.recordToReport('步骤 1：任务栏插件区网络图标展示（有线优先）', {
      content: `任务栏插件区共 ${step1.items.length} 个图标（${step1.centers.join('/')}），插件区条带像素指纹 ${step1.hash} 与用例开始时完全一致；`
        + `nmcli 显示有线连接处于 connected、无线网卡 ${wifiDev} 存在但未连接。打开快捷面板复核：面板网络卡片显示"无线网络/未连接"，`
        + '而同屏的任务栏网络图标仍为有线网络图标（双方块/网口相连图形），符合"优先展示有线网络图标"。',
      screenshots: [{
        base64: step1PanelShot,
        description: '打开快捷面板时录制：面板网络卡片显示"无线网络/未连接"，任务栏插件区网络图标仍为有线网络图标',
      }],
    });

    // ── 步骤 2：关闭无线网络开关 ──
    console.log('[步骤 2/3] 关闭无线网络开关，校验网络图标保持有线图标不变');
    // 用户要求：关闭无线开关的过程要录制到屏幕（框架自带 device.screenshotBase64）
    const shotBeforeRadioOff = await captureScreen(device, '步骤 2 关闭无线网络开关前');
    const radioOffOut = await system.exec(net.sudoCmd(passWord, 'nmcli radio wifi off'));
    // sudo -S 会把「请输入密码」「[sudo] password for xxx:」这类口令提示写到 stderr（stdout 是"验证成功"），
    // 它只是提示、不是报错（本地与平台机行为一致）。先剔除口令提示，再判定是否真的出错；
    // 原来直接断言 stderr 为空，平台上就失败在这一步（AssertionError: 关闭无线网络开关的命令报错（请输入密码））。
    const radioErr = String((radioOffOut && radioOffOut.stderr) || '')
      .replace(/请输入密码|密码：|Password:|\[sudo\]\s*password for [^:]*:/g, '')
      .trim();
    assertEqual(radioOffOut && radioOffOut.exitCode, 0,
      `步骤 2/3：关闭无线网络开关的命令执行失败（exitCode ${radioOffOut && radioOffOut.exitCode}）`);
    assertEqual(radioErr.length, 0, `步骤 2/3：关闭无线网络开关的命令报错（${radioErr}）`);
    const radioOff = await waitUntil(async () => (await readState(system)).wifiRadio === 'disabled', 20000);
    const radioValue = (await readState(system)).wifiRadio;
    assertTrue(radioOff, `步骤 2/3：关闭无线网络开关后 nmcli 报告的无线开关状态仍不是 disabled（${radioValue}）`);
    const shotRadioJustOff = await captureScreen(device, '步骤 2 无线网络开关刚变为关闭');
    assertEqual(await readWifiDev(system), wifiDev, `步骤 2/3：关闭无线开关后无线网卡 ${wifiDev} 不应消失（只是关闭开关）`);
    state = await readState(system);
    assertTrue(net.findActiveEthernet(state).length > 0, '步骤 2/3：关闭无线开关后有线网络未保持连接');
    const step2 = await readStrip(system);
    assertEqual(step2.hash, baseline.hash,
      `步骤 2/3：关闭无线网络开关后任务栏插件区发生了变化（${step2.hash} vs ${baseline.hash}），网络图标未保持不变`);
    const step2PanelShot = await assertIconViaQuickPanel({ agent, device, system },
      panelIconPrompt('无线网络"、状态为"关闭'),
      '关闭无线开关后快捷面板显示无线已关闭、任务栏网络图标仍为有线图标');
    const step2After = await readStrip(system);
    assertEqual(step2After.hash, baseline.hash,
      `步骤 2/3：快捷面板打开/关闭后任务栏插件区发生了变化（${step2After.hash} vs ${baseline.hash}）`);
    const shotAfterRadioOff = await captureScreen(device, '步骤 2 关闭无线网络开关后复核');
    console.log(`  - 无线开关已关闭（nmcli WIFI=${radioValue}，网卡 ${wifiDev} 仍在），有线保持 connected；`
      + `插件区像素指纹 ${step2.hash} 不变；快捷面板显示"无线网络/关闭"`);
    await agent.recordToReport('步骤 2：关闭无线网络开关后网络图标保持不变', {
      content: `执行 sudo nmcli radio wifi off 后 nmcli 报告无线开关为 disabled、无线网卡 ${wifiDev} 仍然存在（只是关闭开关），`
        + `有线连接保持 connected；任务栏插件区像素指纹仍为 ${step2.hash}（与用例开始时一致）。打开快捷面板复核：面板网络卡片显示`
        + `"无线网络/关闭"，而同屏的任务栏网络图标仍为有线网络图标，即关闭无线网络开关不改变插件区网络图标。`
        + '（下方截图为关闭前 → 刚关闭瞬间 → 关闭后复核的完整过程录制）',
      screenshots: [
        { base64: shotBeforeRadioOff, description: '关闭无线网络开关前：任务栏网络图标为有线网络图标' },
        { base64: shotRadioJustOff, description: '无线网络开关刚变为关闭的瞬间：任务栏网络图标仍为有线网络图标，无跳变' },
        { base64: step2PanelShot, description: '打开快捷面板复核：面板显示"无线网络/关闭"，任务栏网络图标仍为有线网络图标' },
        { base64: shotAfterRadioOff, description: '关闭面板后复核：插件区像素指纹与用例开始时一致' },
      ],
    });

    // ── 步骤 3：拔掉无线网卡 ──
    console.log('[步骤 3/3] 拔掉无线网卡（驱动 unbind），校验网络图标保持有线图标不变');
    // 用户要求：禁用无线网卡的过程同样录制到屏幕
    const shotBeforeUnbind = await captureScreen(device, '步骤 3 拔掉（禁用）无线网卡前');
    await unbindWifi(system, passWord);
    wifiUnbound = true;
    const deviceGone = await waitUntil(async () => (await readWifiDev(system)) === '', 25000);
    assertTrue(deviceGone, `步骤 3/3：拔掉无线网卡后 nmcli 仍能读到无线网卡设备（${await readWifiDev(system)}）`);
    const shotDeviceGone = await captureScreen(device, '步骤 3 无线网卡刚被移除');
    state = await readState(system);
    assertTrue(net.findActiveEthernet(state).length > 0, '步骤 3/3：拔掉无线网卡后有线网络未保持连接');
    await sleep(1500);
    const step3 = await readStrip(system);
    assertEqual(step3.items.length, baseline.count,
      `步骤 3/3：拔掉无线网卡后任务栏插件区图标数 ${step3.items.length}，预期 ${baseline.count}`);
    assertEqual(step3.hash, baseline.hash,
      `步骤 3/3：拔掉无线网卡后任务栏插件区发生了变化（${step3.hash} vs ${baseline.hash}），网络图标未保持不变`);
    const step3PanelShot = await assertIconViaQuickPanel({ agent, device, system },
      panelIconPrompt('有线网络"、状态为"有线连接'),
      '拔掉无线网卡后快捷面板显示有线已连接、任务栏网络图标仍为有线图标');
    const step3After = await readStrip(system);
    assertEqual(step3After.hash, baseline.hash,
      `步骤 3/3：快捷面板打开/关闭后任务栏插件区发生了变化（${step3After.hash} vs ${baseline.hash}）`);
    const shotAfterUnbind = await captureScreen(device, '步骤 3 拔掉无线网卡后复核');
    console.log(`  - 无线网卡已移除（nmcli 不再列出 ${wifiDev}），有线保持 connected；插件区像素指纹 ${step3.hash} 不变；`
      + '快捷面板显示"有线网络/有线连接"');
    await agent.recordToReport('步骤 3：拔掉无线网卡后网络图标保持不变', {
      content: `通过 PCI 驱动 unbind 模拟拔掉无线网卡（${wifiPci} / ${wifiDriver}）后，nmcli 设备列表不再包含 ${wifiDev}，`
        + `有线连接保持 connected；任务栏插件区图标仍为 ${step3.items.length} 个、像素指纹仍为 ${step3.hash}（与用例开始时一致）。`
        + '打开快捷面板复核：面板网络卡片显示"有线网络/有线连接"，而同屏的任务栏网络图标仍为有线网络图标，'
        + '即拔掉无线网卡不改变插件区网络图标。（下方截图为拔掉前 → 网卡刚消失瞬间 → 拔掉后复核的完整过程录制）',
      screenshots: [
        { base64: shotBeforeUnbind, description: '拔掉（禁用）无线网卡前：任务栏网络图标为有线网络图标' },
        { base64: shotDeviceGone, description: '无线网卡刚被移除的瞬间：任务栏网络图标仍为有线网络图标，无跳变' },
        { base64: step3PanelShot, description: '打开快捷面板复核：面板显示"有线网络/有线连接"，任务栏网络图标仍为有线网络图标' },
        { base64: shotAfterUnbind, description: '关闭面板后复核：插件区像素指纹与用例开始时一致' },
      ],
    });

    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1504137', 'level4'] });

  afterAll(async ({ system, env }) => {
    console.log('========== afterAll ==========');
    const passWord = (env && env.testPassword) || process.env.TEST_PASSWORD || '';

    // 关闭可能残留的浮层，鼠标移开
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(500);
    await closeQuickPanel(system);

    // 1) 无线网卡 bind 回来（模拟插回）
    if (wifiUnbound) {
      await bindWifi(system, passWord);
      const deviceBack = await waitUntil(async () => (await readWifiDev(system)) === wifiDev, 30000);
      assertTrue(deviceBack, `环境还原失败：rebind 后无线网卡 ${wifiDev} 未恢复（当前 ${await readWifiDev(system) || '无设备'}）`);
      wifiUnbound = false;
      console.log(`  - 无线网卡已重新绑定：${wifiDev}（PCI ${wifiPci} / ${wifiDriver}）`);
    }

    // 2) 还原无线网络开关
    if (originRadio === 'enabled') {
      await system.exec(net.sudoCmd(passWord, 'nmcli radio wifi on'));
      const radioBack = await waitUntil(async () => (await readState(system)).wifiRadio === 'enabled', 20000);
      assertTrue(radioBack, `环境还原失败：无线网络开关未恢复到 enabled（当前 ${(await readState(system)).wifiRadio}）`);
      console.log('  - 无线网络开关已恢复为 enabled');
    } else {
      console.log(`  - 无线网络开关初始为 ${originRadio}，保持不变`);
    }

    // 3) 若用例开始时无线已连接，尝试恢复连接
    if (originWifiConn) {
      await system.exec(`nmcli connection up '${originWifiConn}' 2>/dev/null || true`);
      const wifiBack = await waitUntil(async () => net.isWifiConnected(await readState(system)), 30000);
      assertTrue(wifiBack, `环境还原失败：用例开始时已连接的无线网络 ${originWifiConn} 未恢复连接`);
      console.log(`  - 无线连接 ${originWifiConn} 已恢复`);
    }

    // 4) 有线仍连接
    const state = await readState(system);
    assertTrue(net.findActiveEthernet(state).length > 0, '环境还原失败：有线网络未保持连接');

    // 5) 插件勾选状态与用例开始时一致
    const checked = (await readCheckedPlugins(system)).filter(item => item.on).map(item => item.id).sort();
    assertEqual(checked.join(','), originChecked.join(','),
      `环境还原失败：任务栏插件勾选状态与用例开始时不一致（当前 ${checked.join(',')}，初始 ${originChecked.join(',')}）`);

    // 6) 插件区显示（图标数 + 像素指纹）与基线一致
    const restored = await readStrip(system);
    assertEqual(restored.items.length, baseline.count,
      `环境还原失败：任务栏插件区图标数 ${restored.items.length}，预期 ${baseline.count}`);
    assertEqual(restored.hash, baseline.hash,
      `环境还原失败：任务栏插件区显示未恢复到用例开始时的状态（${restored.hash} vs ${baseline.hash}）`);

    // 7) 清理临时文件
    await system.exec(`rm -f ${FP_SCRIPT} ${RAW_ROW}`);
    const leftover = String((await system.exec(`ls ${FP_SCRIPT} ${RAW_ROW} 2>/dev/null`)).stdout || '').trim();
    assertEqual(leftover.length, 0, `环境还原失败：临时文件未清理（${leftover}）`);

    await parkMouse(system);
    await sleep(400);
    console.log(`  - 环境还原校验通过：有线 connected、无线网卡 ${wifiDev}、插件勾选 ${checked.length} 项、`
      + `插件区 ${restored.items.length} 个图标且像素指纹 ${restored.hash} 与基线一致`);
    console.log('========== afterAll 结束 ==========');
  });
});
