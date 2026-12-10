/**
 * 用例 PMSID: 1964695
 * 用例标题: 【任务栏】【托盘区域】【快捷面板】快捷面板中各插件图标区域内都可长按拖动
 * 生成时间: 2026-11-30 10:45:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：【第二轮】统信桌面操作系统V25-【2026Q4】【midscene用例转化】系统应用测试部2026年Q4用例转化--熊林辉-用例.json
// 前置条件：登录到系统桌面
// 步骤：
//   1. 打开任务栏上的快捷面板，在各插件图标区域范围内各位置上分别长按拖动
// 预期：
//   1. 都能响应拖动
//
// 本脚本取「飞行模式」「勿扰模式」两个插件磁贴做代表（与 1964697 同一需求，按需求方要求"列举两个插件"）：
//   两个磁贴都是 68x60 的小磁贴，可在"区域内各位置"逐点长按拖动并逐点确定性校验。
//
// 执行结构（界面类前置全部在 test 内，保证 HTML 报告录制到内容）：
//   前置 1：显示桌面、收起残留弹层，读取原始开关状态、快捷面板插件清单与任务栏插件隐藏清单；
//   前置 2：打开快捷面板（托盘"快捷设置"图标，确定性定位，面板几何 330x470）；
//   前置 3：像素检测面板卡片网格（common/panel_tiles.py），得到每个磁贴的真实矩形；
//   前置 4：定位并核实「飞行模式」「勿扰模式」磁贴（AI 定位只给候选，最终以"点击后状态翻转"定身份）；
//   步骤 1：两个磁贴区域内各 5 个位置（中心 + 四角内缩 8px）分别长按拖动，逐点校验拖动响应，
//          整步聚合为一条 assertTrue + 一条 aiAssert。
//
// 判定口径（拖动响应如何确定性判定）：
//   磁贴拖动的判据是"按住后出现拖动残影窗口"——Qt(xcb) 在拖动开始时创建一个 dde-shell 类的 X 窗口，
//   尺寸约等于磁贴尺寸（68x60 磁贴 → 70x60 残影）。脚本在按下前记下已有窗口 id 快照，
//   在同一次拖动中取两个移动点各采样一次，两处都出现"新窗口 + 尺寸≈磁贴 + 位于拖动路径附近"的残影
//   才判定"响应拖动"（残影位置会滞后指针一个途经点约 142~184px，故不按"中心与指针重合"判定）。
//   同时校验：拖动不得被误判成点击（开关状态必须保持不变）、面板保持展开、
//   任务栏插件隐藏清单 hiddenSurfaceIds 保持不变（说明没有磁贴被拖进托盘）。
//   磁贴矩形来自像素检测、开关状态来自 DBus/dconfig、残影来自 X 窗口几何，
//   AI 只做视觉佐证（包在 aiAssertStable 里，一次重试，避免单次识别抖动把确定性用例判红）。
// 环境约束：afterAll 必须把飞行模式/勿扰模式恢复到用例开始前的状态，并断言校验，
//          同时校验 WiFi/蓝牙电台与任务栏插件隐藏清单均未被改动，最后收起面板与菜单。

describe('1964695-【任务栏】【托盘区域】【快捷面板】快捷面板中各插件图标区域内都可长按拖动', () => {
  const fs = require('fs');
  const caseDir = process.env.TESTCASE_DIR;

  // 面板卡片网格检测脚本（Base64 经 stdin 喂给目标机 python3，不落临时文件）
  const TILES_B64 = Buffer.from(
    fs.readFileSync(`${caseDir}midscene_dde/common/panel_tiles.py`, 'utf8'), 'utf8').toString('base64');
  // 任务栏条带像素统计（定位托盘"快捷设置"入口）
  const STATS_B64 = Buffer.from(
    fs.readFileSync(`${caseDir}midscene_dde/common/dock_appearance_stats.py`, 'utf8'), 'utf8').toString('base64');

  const AIRPLANE_BUS = 'org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1';
  const DND_NS = '-a org.deepin.dde.shell -r org.deepin.dde.shell.notification';
  const QUICK_PLUGINS = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k quickPlugins';
  const HIDDEN_IDS = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k hiddenSurfaceIds';

  // 磁贴区域内取样位置的内缩量（px）：四角各内缩 8px，证明"整个图标区域"都可长按拖动
  const CORNER_INSET = 8;
  // 拖动时每个途经点的插值步数（每步 40ms），模拟真实按住拖动
  const DRAG_STEPS = 12;
  // 拖动残影窗口（按下后新出现的 dde-shell 窗口）判据：
  //   尺寸与磁贴相差不超过 6px（68x60 磁贴 → 70x60 残影），且位于拖动路径附近。
  //   实测残影位置会落后指针一个途经点（142~184px），所以不能用"中心与指针重合"判定。
  const GHOST_SIZE_TOLERANCE = 6;
  const GHOST_DISTANCE = 400;
  // 右键菜单窗口（dde-shell/panelmenu）展开后的最小尺寸（afterAll 校验残留用）
  const MENU_MIN_W = 100;
  const MENU_MIN_H = 50;

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const fail = message => {
    throw new Error(message);
  };

  // 每个步骤一条 aiAssert：识别抖动时重试一次，仍失败才让用例判红
  const aiAssertStable = async (agent, statement) => {
    let lastError = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        await agent.aiAssert(statement, { deepThink: true });
        return;
      } catch (error) {
        lastError = error;
        console.log(`  - aiAssert 第 ${attempt} 次未通过，${attempt < 2 ? '1.2s 后重试' : '判定失败'}：${statement}`);
        if (attempt < 2) {
          await sleep(1200);
        }
      }
    }
    throw lastError;
  };

  // ── 开关状态读取（确定性判据）────────────────────────────────────
  const readAirplane = async system => {
    const out = String((await system.exec(`busctl --system get-property ${AIRPLANE_BUS} Enabled`)).stdout || '');
    const matched = out.match(/\b(true|false)\b/);
    if (!matched) {
      fail(`读取飞行模式状态失败：${out.slice(0, 120)}`);
    }
    return matched[1] === 'true';
  };

  const readAirplaneSupported = async system => {
    const out = String((await system.exec(`busctl --system get-property ${AIRPLANE_BUS} HasAirplaneMode`)).stdout || '');
    return out.indexOf('true') !== -1;
  };

  const readDnd = async system => {
    const out = String((await system.exec(`dde-dconfig --get ${DND_NS} -k dndMode`)).stdout || '');
    if (out.indexOf('true') === -1 && out.indexOf('false') === -1) {
      fail(`读取勿扰模式状态失败：${out.slice(0, 120)}`);
    }
    return out.indexOf('true') !== -1;
  };

  // 飞行模式会通过 rfkill 连带改变 WiFi / 蓝牙电台状态，用例前后要校验并恢复
  const readWifiRadio = async system => {
    const out = String((await system.exec('nmcli radio wifi')).stdout || '').trim().toLowerCase();
    if (out.indexOf('enabled') === -1 && out.indexOf('disabled') === -1) {
      fail(`读取 WiFi 电台状态失败：${out.slice(0, 120)}`);
    }
    return out.indexOf('enabled') !== -1;
  };

  const readBtPowered = async system => {
    const out = String((await system.exec('bluetoothctl show 2>/dev/null')).stdout || '');
    if (out.indexOf('Powered:') === -1) {
      return null;
    }
    return out.indexOf('Powered: yes') !== -1;
  };

  // 任务栏插件隐藏清单：拖到托盘会从这里移除对应插件，是"磁贴没有被拖进托盘"的确定性判据
  const readHiddenIds = async system => {
    const out = String((await system.exec(`timeout 15 ${HIDDEN_IDS}`)).stdout || '');
    const normalized = out.replace(/[/"\s]/g, '');
    if (normalized.charAt(0) !== '[') {
      fail(`读取任务栏插件隐藏清单失败：${out.slice(0, 200)}`);
    }
    return normalized;
  };

  const waitState = async (reader, system, expected, timeoutMs) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await reader(system) === expected) {
        return true;
      }
      await sleep(250);
    }
    return false;
  };

  // ── 窗口几何（面板 / 右键菜单）──────────────────────────────────
  // 只认「真实可见」的窗口：dde-shell 的 panelmenu/panelpopup 关闭后会以「未映射」的形式
  // 留在 X 树里，尺寸偶尔仍是打开时的 162x97（多数时候缩成 10x10），用
  // `xwininfo -root -tree` 解析会把已关闭的菜单当成还开着，误报「右键菜单未能关闭」
  // （2026-12-01 实测：xwininfo 里 162x97+1748+672，而 `xdotool search --onlyvisible` 为空）。
  // 必须先 `xdotool search --onlyvisible` 取真实可见的 id，再逐个 `xwininfo -id` 读几何；
  // 不要用 `xdotool search … getwindowgeometry --shell` 链式写法——没有匹配窗口时
  // getwindowgeometry 会退化成从 stdin 读窗口 id，把 SSH 通道卡死到超时（实测卡 32 分钟）。
  // 每次远程调用都带 `</dev/null`，避免任何命令意外读 stdin。
  const readWindows = async (system, name) => {
    const ids = String((await system.exec(
      `xdotool search --onlyvisible --name '^${name}$' 2>/dev/null </dev/null`)).stdout || '')
      .split('\n').map(item => item.trim()).filter(item => /^[0-9]+$/.test(item));
    const out = [];
    for (const id of ids) {
      out.push(String((await system.exec(`xwininfo -id ${id} 2>/dev/null </dev/null`)).stdout || ''));
    }
    const found = [];
    out.forEach(text => {
      const w = text.match(/Width:\s*(\d+)/);
      const h = text.match(/Height:\s*(\d+)/);
      const x = text.match(/Absolute upper-left X:\s*(-?\d+)/);
      const y = text.match(/Absolute upper-left Y:\s*(-?\d+)/);
      if (!w || !h) {
        return;
      }
      found.push({
        w: Number(w[1]),
        h: Number(h[1]),
        x: x ? Number(x[1]) : 0,
        y: y ? Number(y[1]) : 0,
      });
    });
    return found;
  };

  // 面板展开态：330x470；收起态为 10x10 占位
  const readPanel = async system => {
    const list = await readWindows(system, 'dde-shell/panelpopup');
    const open = list.filter(item => item.w >= 200 && item.h >= 250);
    return open.length > 0 ? open[0] : null;
  };

  const readMenu = async system => {
    const list = await readWindows(system, 'dde-shell/panelmenu');
    const shown = list.filter(item => item.w >= MENU_MIN_W && item.h >= MENU_MIN_H);
    return shown.length > 0 ? shown[0] : null;
  };

  // ── 任务栏几何 / 托盘像素统计（定位快捷面板入口）────────────────
  const readDockGeom = async system => {
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map(item => item.trim()).filter(Boolean);
    if (ids.length === 0) {
      fail('环境异常：未找到任务栏窗口（org.deepin.ds.dock）');
    }
    const geo = String((await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`)).stdout || '');
    const grab = key => {
      const matched = geo.match(new RegExp(`^${key}=(-?\\d+)$`, 'm'));
      return matched ? parseInt(matched[1], 10) : NaN;
    };
    const geom = { x: grab('X'), y: grab('Y'), w: grab('WIDTH'), h: grab('HEIGHT') };
    if (Number.isNaN(geom.w) || geom.w <= 0 || Number.isNaN(geom.y)) {
      fail('环境异常：任务栏几何解析失败');
    }
    return geom;
  };

  // 任务栏插件区采样窗口：右侧 28%（应用图标全在左侧，托盘/插件图标在右侧）
  const trayRegion = dock => {
    const x = dock.x + Math.floor(dock.w * 0.72);
    return { x, y: dock.y, w: dock.w - (x - dock.x), h: dock.h };
  };

  const readStats = async (system, region) => {
    const out = await system.exec(
      `printf %s '${STATS_B64}' | base64 -d | python3 - ${region.x} ${region.y} ${region.w} ${region.h} 45 30 2>&1`);
    const text = String(out.stdout || '');
    const line = text.split('\n').map(item => item.trim()).filter(item => item.charAt(0) === '{').pop();
    if (!line) {
      fail(`像素统计脚本无输出：${text.slice(0, 300)}`);
    }
    return JSON.parse(line);
  };

  // 托盘"快捷设置"开关：时间日期是最宽的簇（w>=40 且靠右），其左侧紧邻的簇即开关
  const locateQuickPanelToggle = async system => {
    const dock = await readDockGeom(system);
    const stats = await readStats(system, trayRegion(dock));
    const clusters = stats.clusters || [];
    if (clusters.length < 2) {
      fail(`定位快捷面板入口失败：插件区图标簇不足（${clusters.length}）`);
    }
    let datetimeIndex = -1;
    let maxWidth = 0;
    clusters.forEach((item, index) => {
      if (item[1] > maxWidth) {
        maxWidth = item[1];
        datetimeIndex = index;
      }
    });
    if (maxWidth < 40) {
      fail(`定位快捷面板入口失败：未找到时间日期簇（最宽 ${maxWidth}px）`);
    }
    if (datetimeIndex < 1) {
      fail('定位快捷面板入口失败：时间日期左侧没有插件簇');
    }
    const toggle = clusters[datetimeIndex - 1];
    return { x: toggle[0] + Math.floor(toggle[1] / 2), y: dock.y + Math.floor(dock.h / 2) };
  };

  let togglePoint = null;

  // 打开快捷面板：点任务栏"快捷设置"开关，并以面板几何（330x470）确认展开
  const openPanel = async (system, stage) => {
    let panel = await readPanel(system);
    if (panel) {
      return panel;
    }
    if (!togglePoint) {
      togglePoint = await locateQuickPanelToggle(system);
      console.log(`  - 快捷面板入口定位：(${togglePoint.x},${togglePoint.y})`);
    }
    await clickPoint(system, togglePoint, 1);
    for (let index = 0; index < 14; index += 1) {
      await sleep(400);
      panel = await readPanel(system);
      if (panel) {
        return panel;
      }
    }
    fail(`${stage}：快捷面板未能展开（点击 (${togglePoint.x},${togglePoint.y}) 后约 5.6s 仍是收起态）`);
  };

  // 收起快捷面板（Escape 对快捷面板无效，再点一次入口开关最可靠）
  const closePanel = async (system, stage) => {
    if (!await readPanel(system)) {
      return;
    }
    if (!togglePoint) {
      togglePoint = await locateQuickPanelToggle(system);
    }
    await clickPoint(system, togglePoint, 1);
    for (let index = 0; index < 16; index += 1) {
      await sleep(400);
      if (!await readPanel(system)) {
        return;
      }
    }
    fail(`${stage}：快捷面板未能收起`);
  };

  // ── 面板卡片网格 ────────────────────────────────────────────────
  const readTileGrid = async (system, panel) => {
    const out = await system.exec(
      `printf %s '${TILES_B64}' | base64 -d | python3 - ${panel.x} ${panel.y} ${panel.w} ${panel.h} 2>&1`);
    const text = String(out.stdout || '');
    const line = text.split('\n').map(item => item.trim()).filter(item => item.charAt(0) === '{').pop();
    if (!line) {
      fail(`快捷面板卡片网格检测无输出：${text.slice(0, 300)}`);
    }
    const parsed = JSON.parse(line);
    if (!parsed.tiles || parsed.tiles.length === 0) {
      fail('快捷面板卡片网格检测结果为空，无法定位插件磁贴');
    }
    return parsed;
  };

  // 磁贴区域内取样位置：中心 + 四角内缩
  const tilePoints = card => {
    const centerX = card.x + Math.floor(card.w / 2);
    const centerY = card.y + Math.floor(card.h / 2);
    return [
      { label: '中心', x: centerX, y: centerY },
      { label: '左上角', x: card.x + CORNER_INSET, y: card.y + CORNER_INSET },
      { label: '右上角', x: card.x + card.w - 1 - CORNER_INSET, y: card.y + CORNER_INSET },
      { label: '左下角', x: card.x + CORNER_INSET, y: card.y + card.h - 1 - CORNER_INSET },
      { label: '右下角', x: card.x + card.w - 1 - CORNER_INSET, y: card.y + card.h - 1 - CORNER_INSET },
    ];
  };

  const insideCard = (card, point, tolerance) => point.x >= card.x - tolerance && point.x <= card.x + card.w + tolerance
    && point.y >= card.y - tolerance && point.y <= card.y + card.h + tolerance;

  const sameCard = (left, right) => Math.abs(left.x - right.x) <= 2 && Math.abs(left.y - right.y) <= 2
    && Math.abs(left.w - right.w) <= 2 && Math.abs(left.h - right.h) <= 2;

  // ── 鼠标动作：插件会忽略"指针刚移入就按下"的点击，故先停稳再轻微抖动后按下 ──
  const clickPoint = async (system, point, button) => {
    await system.exec(`xdotool mousemove ${point.x} ${point.y}`);
    await sleep(900);
    await system.exec(`xdotool mousemove ${point.x + 1} ${point.y}`);
    await sleep(220);
    await system.exec(`xdotool click ${button}`);
    await sleep(300);
  };

  // 单点点击并等待开关翻转：合成点击偶尔被吞，同一坐标最多重试 3 次
  const clickExpectFlip = async (reader, system, point, expected) => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await clickPoint(system, point, 1);
      if (await waitState(reader, system, expected, 5000)) {
        return { ok: true, attempt };
      }
      console.log(`  - (${point.x},${point.y}) 第 ${attempt} 次点击后状态未变为 ${expected}，2s 后重试`);
      await sleep(2000);
    }
    return { ok: false, attempt: 3, actual: await reader(system) };
  };

  // ── 长按拖动 ────────────────────────────────────────────────────
  // 未命名的 dde-shell 窗口（含窗口 id）：拖动残影是按压后临时创建的一个窗口
  const readShellSurfaces = async system => {
    const out = String((await system.exec('xwininfo -root -tree 2>/dev/null')).stdout || '');
    const found = [];
    out.split('\n').forEach(line => {
      if (line.indexOf('("dde-shell" "org.deepin.dde-shell")') === -1) {
        return;
      }
      const geo = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)\s+\+(-?\d+)\+(-?\d+)/);
      if (!geo) {
        return;
      }
      found.push({
        id: line.trim().split(' ')[0],
        w: Number(geo[1]),
        h: Number(geo[2]),
        x: Number(geo[5]),
        y: Number(geo[6]),
      });
    });
    return found;
  };

  // 拖动残影判据：按下后新出现（按下前的窗口 id 快照里没有）、尺寸约等于磁贴、位于拖动路径附近
  const findGhost = (surfaces, baselineIds, card, cursor) => surfaces.filter(item => baselineIds.indexOf(item.id) === -1
    && Math.abs(item.w - card.w) <= GHOST_SIZE_TOLERANCE
    && Math.abs(item.h - card.h) <= GHOST_SIZE_TOLERANCE
    && Math.abs(item.x + Math.floor(item.w / 2) - cursor.x) <= GHOST_DISTANCE
    && Math.abs(item.y + Math.floor(item.h / 2) - cursor.y) <= GHOST_DISTANCE)[0] || null;

  // 拖动途径点：先斜向拖出面板（左上），再拖到更远处；两处都必须在托盘之外，
  // 松手时不会被接收，磁贴留在面板里，环境不受影响
  const dragWaypoints = point => [
    { x: Math.max(120, Math.min(point.x - 150, 1490)), y: Math.max(80, point.y - 50) },
    { x: Math.max(120, Math.min(point.x - 250, 1480)), y: Math.max(80, point.y - 105) },
  ];

  // 一次完整的长按拖动：停稳 → 按住 900ms → 分段插值移动（途中采样残影）→ 松手
  const dragOnce = async (system, start, waypoints, card) => {
    await system.exec(`xdotool mousemove ${start.x} ${start.y}`);
    await sleep(900);
    await system.exec(`xdotool mousemove ${start.x + 1} ${start.y}`);
    await sleep(250);
    // 按下前的窗口快照：之后新出现的同尺寸窗口即拖动残影
    const baselineIds = (await readShellSurfaces(system)).map(item => item.id);
    await system.exec('xdotool mousedown 1');
    await sleep(900);
    const samples = [];
    let last = start;
    for (let index = 0; index < waypoints.length; index += 1) {
      const target = waypoints[index];
      const script = [];
      for (let step = 1; step <= DRAG_STEPS; step += 1) {
        const x = Math.round(last.x + (target.x - last.x) * step / DRAG_STEPS);
        const y = Math.round(last.y + (target.y - last.y) * step / DRAG_STEPS);
        script.push(`xdotool mousemove ${x} ${y}`);
        script.push('sleep 0.04');
      }
      script.push('sleep 0.25');
      await system.exec(script.join('; '));
      samples.push({ cursor: target, ghost: findGhost(await readShellSurfaces(system), baselineIds, card, target) });
      last = target;
    }
    await system.exec('xdotool mouseup 1');
    await sleep(900);
    return samples;
  };

  // 一次拖动 + 判据校验；残影没出现（或拖动被误判成点击导致开关翻转）时重试一次
  const dragExpectGhost = async (reader, system, point, card, expectedState) => {
    let lastSamples = [];
    let lastState = expectedState;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      lastSamples = await dragOnce(system, point, dragWaypoints(point), card);
      lastState = await reader(system);
      const missing = lastSamples.filter(sample => !sample.ghost);
      if (missing.length === 0 && lastState === expectedState) {
        return { ok: true, attempt, samples: lastSamples, state: lastState };
      }
      if (lastState !== expectedState) {
        console.log(`  - (${point.x},${point.y}) 拖动后开关被翻转（${expectedState}→${lastState}），说明这一下被当成点击，点回初始值后重试`);
        await clickPoint(system, point, 1);
        await waitState(reader, system, expectedState, 6000);
      } else {
        console.log(`  - (${point.x},${point.y}) 第 ${attempt} 次拖动未检测到残影（采样 ${missing.length}/${lastSamples.length} 处缺失），1s 后重试`);
        await sleep(1000);
      }
    }
    return { ok: false, attempt: 2, samples: lastSamples, state: await reader(system) };
  };

  // 抓取区域放大图（4x，base64），不落临时文件
  const shotRegionZoom = async (system, region) => {
    const out = await system.exec(`ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 `
      + `-video_size ${region.w}x${region.h} -i :0+${region.x},${region.y} -frames:v 1 `
      + `-vf "scale=iw*4:ih*4:flags=neighbor" -f image2pipe -vcodec png - | base64 -w0`);
    const base64 = String(out.stdout || '').trim();
    if (!base64) {
      fail('区域放大图抓取失败（base64 为空）');
    }
    return base64;
  };

  // 面板被插件动作带走时，把面板重新展开并重新检测网格
  const ensurePanel = async system => {
    const panel = await readPanel(system);
    if (panel) {
      return { panel, grid: await readTileGrid(system, panel) };
    }
    const reopened = await openPanel(system, '步骤中');
    return { panel: reopened, grid: await readTileGrid(system, reopened) };
  };

  // 面板几何变化（插件增删导致卡片重排）时重新检测网格，并按最近中心把已核实磁贴映射到新矩形
  const remapTiles = async system => {
    const state = await ensurePanel(system);
    tileGrid = state.grid;
    resolvedTiles = resolvedTiles.map(item => {
      const centerX = item.card.x + item.card.w / 2;
      const centerY = item.card.y + item.card.h / 2;
      let best = null;
      let bestDistance = Infinity;
      state.grid.tiles.forEach(card => {
        const distance = Math.abs(card.x + card.w / 2 - centerX) + Math.abs(card.y + card.h / 2 - centerY);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = card;
        }
      });
      if (!best || bestDistance > 120) {
        return item;
      }
      return { label: item.label, card: best };
    });
    console.log(`  - 面板重新检测完成：${state.panel.w}x${state.panel.h}，${state.grid.tiles.length} 个磁贴`);
    return state;
  };

  // 面板几何是否仍与前置检测时一致（不一致说明卡片重排，需要重新映射磁贴）
  const panelChanged = panel => !!tileGrid && !!tileGrid.region
    && (panel.w !== tileGrid.region[2] || panel.h !== tileGrid.region[3]);

  let originAirplane = false;
  let originDnd = false;
  let originWifiRadio = true;
  let originBtPowered = null;
  let originHiddenIds = '';
  let panelGeom = null;
  // 初值置 null：使用前都会先经 remapTiles 赋值，判空统一用 !!tileGrid
  let tileGrid = null;
  // 已核实的两个磁贴（afterAll 复位时复用）
  let resolvedTiles = [];

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  test('1964695-【任务栏】【托盘区域】【快捷面板】快捷面板中各插件图标区域内都可长按拖动', async ({ device, agent, system }) => {
    console.log('========== 用例执行开始 ==========');
    const net = await import(`${caseDir}midscene_dde/common/network-common.js`);

    // ── 前置 1：桌面就绪 + 读取原始状态 ──
    console.log('[前置 1/4] 显示桌面、收起残留弹层，读取原始开关状态、快捷面板插件清单与任务栏插件隐藏清单');
    await net.showDesktopSafely({ system });
    await system.exec('xdotool key Escape');
    await sleep(600);
    await system.exec('xdotool mousemove 960 300');
    await sleep(400);
    originAirplane = await readAirplane(system);
    originDnd = await readDnd(system);
    originWifiRadio = await readWifiRadio(system);
    originBtPowered = await readBtPowered(system);
    originHiddenIds = await readHiddenIds(system);
    const airplaneSupported = await readAirplaneSupported(system);
    const quickPlugins = String((await system.exec(QUICK_PLUGINS)).stdout || '');
    console.log(`  - 原始状态：飞行模式=${originAirplane}（硬件支持=${airplaneSupported}）、勿扰模式=${originDnd}、`
      + `WiFi 电台=${originWifiRadio}、蓝牙电台=${originBtPowered}`);
    console.log(`  - 任务栏插件隐藏清单：${originHiddenIds.slice(0, 260)}`);
    console.log(`  - 快捷面板插件清单：${quickPlugins.replace(/\s+/g, ' ').slice(0, 200)}`);
    if (!airplaneSupported) {
      fail('环境异常：本机 HasAirplaneMode=false（无 rfkill 硬件），快捷面板不会有飞行模式磁贴，无法执行本用例');
    }
    if (quickPlugins.indexOf('airplane-mode') === -1 || quickPlugins.indexOf('dnd-mode') === -1) {
      fail(`环境异常：快捷面板插件清单缺少 airplane-mode / dnd-mode（实际 ${quickPlugins.replace(/\s+/g, ' ').slice(0, 200)}）`);
    }
    await agent.recordToReport('前置 1：桌面就绪并读取原始状态', {
      content: `飞行模式=${originAirplane}、勿扰模式=${originDnd}、WiFi 电台=${originWifiRadio}、蓝牙电台=${originBtPowered}；`
        + '快捷面板插件清单包含 airplane-mode 与 dnd-mode；任务栏插件隐藏清单已快照（拖动后需保持不变）',
      screenshots: [{ base64: await device.screenshotBase64(), description: '显示桌面后的初始状态' }],
    });

    // ── 前置 2：打开快捷面板 ──
    console.log('[前置 2/4] 打开任务栏快捷面板');
    panelGeom = await openPanel(system, '前置 2');
    console.log(`  - 快捷面板已展开：${panelGeom.w}x${panelGeom.h}+${panelGeom.x}+${panelGeom.y}`);
    await agent.recordToReport('前置 2：打开快捷面板', {
      content: `快捷面板已展开，几何 ${panelGeom.w}x${panelGeom.h}+${panelGeom.x}+${panelGeom.y}`,
      screenshots: [{ base64: await device.screenshotBase64(), description: '展开后的快捷面板' }],
    });

    // ── 前置 3：像素检测磁贴矩形 ──
    console.log('[前置 3/4] 像素检测快捷面板卡片网格，得到每个插件磁贴的真实矩形');
    const panelRect = { x: panelGeom.x, y: panelGeom.y, w: panelGeom.w, h: panelGeom.h };
    tileGrid = await readTileGrid(system, panelRect);
    const tiles = tileGrid.tiles;
    const rows = tileGrid.rows;
    console.log(`  - 检测到 ${rows.length} 行、${tileGrid.cards.length} 张卡片，其中插件磁贴 ${tiles.length} 个：`
      + tiles.map(item => `(${item.x},${item.y},${item.w}x${item.h})`).join(' '));
    if (tiles.length < 6) {
      fail(`前置：插件磁贴数量偏少（${tiles.length}），快捷面板内容不完整`);
    }
    await agent.recordToReport('前置 3：像素检测插件磁贴矩形', {
      content: `面板 ${panelRect.w}x${panelRect.h}；共 ${rows.length} 行 ${tileGrid.cards.length} 张卡片，`
        + `插件磁贴 ${tiles.length} 个（亮度/音量滑块卡片宽 310，不计入）`,
      screenshots: [{ base64: await shotRegionZoom(system, panelRect), description: '快捷面板放大图（4x）' }],
    });

    // ── 前置 4：定位并核实两个磁贴 ──
    console.log('[前置 4/4] 定位并核实「飞行模式」「勿扰模式」磁贴（以点击后状态翻转确认身份）');
    const targets = [
      { label: '飞行模式', prompt: '快捷面板中的飞行模式磁贴（飞机形状图标，文字为飞行模式）', read: readAirplane },
      { label: '勿扰模式', prompt: '快捷面板中的勿扰模式磁贴（月亮形状图标，文字为勿扰模式）', read: readDnd },
    ];

    const resolveTile = async target => {
      const visual = await net.locatePointOnScreen(agent, { system }, target.prompt, 2);
      if (visual) {
        console.log(`  - AI 视觉定位「${target.label}」候选点：(${visual[0]},${visual[1]})`);
      } else {
        console.log(`  - AI 视觉定位「${target.label}」失败，按磁贴顺序逐个核实`);
      }
      const state = await ensurePanel(system);
      const candidates = state.grid.tiles.slice();
      const scored = candidates.map(card => {
        const hit = visual && insideCard(card, { x: visual[0], y: visual[1] }, 0) ? 1 : 0;
        const distance = visual ? Math.abs(card.y - visual[1]) * 4 + Math.abs(card.x - visual[0]) : 0;
        return { card, hit, distance };
      });
      scored.sort((left, right) => right.hit - left.hit || left.distance - right.distance);

      const maxAttempts = Math.min(scored.length, 6);
      for (let index = 0; index < maxAttempts; index += 1) {
        const card = scored[index].card;
        const center = { x: card.x + Math.floor(card.w / 2), y: card.y + Math.floor(card.h / 2) };
        const before = await target.read(system);
        await clickPoint(system, center, 1);
        const flipped = await waitState(target.read, system, !before, 6000);
        if (flipped) {
          console.log(`  - 「${target.label}」磁贴已核实：矩形 (${card.x},${card.y}) ${card.w}x${card.h}，`
            + `点击后状态 ${before} → ${!before}`);
          // 立即点回初始状态，后续"逐位置拖动"从初始状态重新开始计数
          await clickPoint(system, center, 1);
          await waitState(target.read, system, before, 6000);
          return { label: target.label, card };
        }
        console.log(`  - 候选磁贴 (${card.x},${card.y}) ${card.w}x${card.h} 点击后「${target.label}」状态未翻转，非目标磁贴，继续核实下一个`);
        // 非目标磁贴可能打开了应用窗口/子页面：ESC 收尾并确保面板仍在
        await system.exec('xdotool key Escape');
        await sleep(500);
        await system.exec('xdotool key Escape');
        await sleep(400);
        await ensurePanel(system);
      }
      fail(`前置：未能核实「${target.label}」磁贴（候选 ${maxAttempts} 个磁贴点击均未触发状态翻转）`);
    };

    resolvedTiles = [];
    for (const target of targets) {
      resolvedTiles.push(await resolveTile(target));
    }
    await agent.recordToReport('前置 4：核实飞行模式 / 勿扰模式磁贴', {
      content: resolvedTiles.map(item => `${item.label}：(${item.card.x},${item.card.y}) ${item.card.w}x${item.card.h}`).join('；')
        + '（点击后对应开关翻转，确认是目标磁贴；已点回初始状态）',
      screenshots: [{ base64: await device.screenshotBase64(), description: '核实后的快捷面板' }],
    });

    // ── 步骤 1/1：磁贴区域内各位置长按拖动 ──
    console.log('[步骤 1/1] 在两个插件磁贴区域内各位置分别长按拖动，逐点校验拖动响应');
    const dragResults = [];
    const step1Issues = [];
    const positionLabels = ['中心', '左上角', '右上角', '左下角', '右下角'];
    for (let targetIndex = 0; targetIndex < resolvedTiles.length; targetIndex += 1) {
      const reader = resolvedTiles[targetIndex].label === '飞行模式' ? readAirplane : readDnd;
      const start = await reader(system);
      const first = resolvedTiles[targetIndex];
      console.log(`  - 「${first.label}」磁贴 (${first.card.x},${first.card.y}) ${first.card.w}x${first.card.h}，`
        + `初始状态=${start}，取样位置：${positionLabels.join('、')}`);
      for (let pointIndex = 0; pointIndex < positionLabels.length; pointIndex += 1) {
        const target = resolvedTiles[targetIndex];
        const point = tilePoints(target.card)[pointIndex];
        const result = await dragExpectGhost(reader, system, point, target.card, start);
        const ghostText = result.samples.filter(sample => sample.ghost)
          .map(sample => `${sample.ghost.w}x${sample.ghost.h}@${sample.ghost.x},${sample.ghost.y}`).join(' / ');
        dragResults.push({
          label: target.label,
          position: point.label,
          ok: result.ok,
          attempt: result.attempt,
          ghosts: ghostText,
          stateKept: result.state === start,
        });
        if (!result.ok) {
          const missing = result.samples.filter(sample => !sample.ghost).length;
          step1Issues.push(`「${target.label}」${point.label} (${point.x},${point.y}) 长按拖动后未出现拖动残影`
            + `（${missing}/${result.samples.length} 处采样缺失，重试 ${result.attempt} 次）`);
        } else if (result.state !== start) {
          step1Issues.push(`「${target.label}」${point.label} (${point.x},${point.y}) 长按拖动后开关被误翻转`
            + `（${start}→${result.state}，说明这一下被当成点击）`);
        }
        console.log(`  - 「${target.label}」${point.label} (${point.x},${point.y}) 长按拖动：`
          + `${result.ok ? '拖动残影正常' : '未检测到残影'}${ghostText ? `（${ghostText}）` : ''}，`
          + `面板 ${(await readPanel(system)) ? '保持展开' : '已收起'}，开关 ${result.state === start ? '未被误触' : '被误触'}`);
        // 拖动松手点都在面板与托盘之外，正常不会改变面板状态；若面板收起说明这一下被当成外部点击
        const panelNow = await readPanel(system);
        if (!panelNow) {
          step1Issues.push(`「${target.label}」${point.label} 长按拖动后快捷面板收起（拖动响应后应保持展开）`);
          await remapTiles(system);
        } else if (panelChanged(panelNow)) {
          console.log(`  - 面板几何由 ${tileGrid.region[2]}x${tileGrid.region[3]} 变为 ${panelNow.w}x${panelNow.h}，重新检测磁贴`);
          await remapTiles(system);
        }
      }
    }
    assertTrue(step1Issues.length === 0,
      `步骤 1 未通过：${step1Issues.length > 0 ? step1Issues.join('；') : ''}`);
    console.log(`  - 步骤 1：共 ${dragResults.length} 个位置长按拖动，${dragResults.filter(item => item.ok).length} 个响应拖动；`
      + dragResults.map(item => `${item.label}/${item.position}:${item.ok ? '拖动残影正常' : '无残影'}${item.stateKept ? '' : '(开关被误触)'}`).join('；'));

    const shot1 = await device.screenshotBase64();
    await aiAssertStable(agent,
      '任务栏上方已打开快捷面板，面板中同时可见"飞行模式"（飞机图标）和"勿扰模式"（月亮图标）两个插件磁贴，图标与文字清晰、排列整齐');
    await agent.recordToReport('步骤 1：磁贴区域内各位置长按拖动均响应', {
      content: `对「飞行模式」「勿扰模式」磁贴各 5 个位置（中心 + 四角内缩 8px）长按拖动：`
        + dragResults.map(item => `${item.label}/${item.position} ${item.ok ? '拖动残影正常' : '无残影'}`
          + `${item.stateKept ? '' : '（开关被误触）'}`).join('；')
        + `。判据：长按后出现与磁贴同尺寸（68x60 → 70x60）的拖动残影窗口（${dragResults[0] ? dragResults[0].ghosts : ''} 等），`
        + '且开关状态保持不变、面板保持展开、任务栏插件隐藏清单未变化',
      screenshots: [{ base64: shot1, description: '长按拖动验证后的快捷面板' }],
    });

    // 拖动全程不应改动任务栏插件清单（被拖进托盘会把插件从隐藏清单里移除）
    const hiddenAfterDrag = await readHiddenIds(system);
    assertTrue(hiddenAfterDrag === originHiddenIds,
      `步骤 1 后任务栏插件隐藏清单被改动：${originHiddenIds.slice(0, 200)} → ${hiddenAfterDrag.slice(0, 200)}`);
    console.log('  - 任务栏插件隐藏清单未变化（没有磁贴被拖入托盘）');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1964695', 'level4'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 1) 关闭菜单与快捷面板
    await system.exec('xdotool key Escape');
    await sleep(500);
    if (await readMenu(system)) {
      await system.exec('xdotool key Escape');
      await sleep(600);
    }
    await closePanel(system, 'afterAll');

    // 2) 把飞行模式 / 勿扰模式恢复到用例开始前的状态
    const restoreToggle = async (label, reader, expected) => {
      const current = await reader(system);
      if (current === expected) {
        console.log(`  - ${label}无需恢复（当前 ${current}）`);
        return;
      }
      console.log(`  - ${label}状态为 ${current}，恢复为 ${expected}`);
      const known = resolvedTiles.filter(item => item.label === label)[0];
      const state = await ensurePanel(system);
      const card = known ? state.grid.tiles.filter(item => sameCard(item, known.card))[0] : null;
      if (!card) {
        throw new Error(`afterAll：无法在快捷面板中重新定位「${label}」磁贴，状态未能恢复`);
      }
      const center = { x: card.x + Math.floor(card.w / 2), y: card.y + Math.floor(card.h / 2) };
      await clickPoint(system, center, 1);
      const ok = await waitState(reader, system, expected, 6000);
      if (!ok) {
        throw new Error(`afterAll：点击「${label}」磁贴后状态未恢复为 ${expected}（实际 ${await reader(system)}）`);
      }
      await closePanel(system, 'afterAll');
    };

    await restoreToggle('飞行模式', readAirplane, originAirplane);
    await restoreToggle('勿扰模式', readDnd, originDnd);

    // 3) 飞行模式切换会动 rfkill，WiFi / 蓝牙电台一并恢复并校验
    if (await readWifiRadio(system) !== originWifiRadio) {
      console.log(`  - WiFi 电台状态被飞行模式改动，恢复为 ${originWifiRadio ? 'enabled' : 'disabled'}`);
      await system.exec(`nmcli radio wifi ${originWifiRadio ? 'on' : 'off'}`);
      await sleep(1500);
    }
    const btNow = await readBtPowered(system);
    if (originBtPowered !== null && btNow !== null && btNow !== originBtPowered) {
      console.log(`  - 蓝牙电台状态被飞行模式改动，恢复为 ${originBtPowered ? 'on' : 'off'}`);
      await system.exec(`bluetoothctl power ${originBtPowered ? 'on' : 'off'}`);
      await sleep(1500);
    }

    // 4) 断言校验恢复结果 + 任务栏插件清单未被改动 + 无残留弹层
    assertEqual(await readAirplane(system), originAirplane, 'afterAll：飞行模式状态未恢复');
    assertEqual(await readDnd(system), originDnd, 'afterAll：勿扰模式状态未恢复');
    assertEqual(await readWifiRadio(system), originWifiRadio, 'afterAll：WiFi 电台状态未恢复');
    const btFinal = await readBtPowered(system);
    if (originBtPowered !== null && btFinal !== null) {
      assertEqual(btFinal, originBtPowered, 'afterAll：蓝牙电台状态未恢复');
    }
    const hiddenFinal = await readHiddenIds(system);
    assertEqual(hiddenFinal, originHiddenIds, 'afterAll：任务栏插件隐藏清单未恢复（有插件被拖入/拖出托盘）');
    await system.exec('xdotool mousemove 960 300');
    await sleep(600);
    assertTrue(!await readMenu(system), 'afterAll：仍存在残留的插件右键菜单');
    await closePanel(system, 'afterAll');
    assertTrue(!await readPanel(system), 'afterAll：快捷面板仍处于展开状态');
    await system.exec('rm -f /tmp/midscene_qs.png');
    console.log('  - 飞行模式/勿扰模式/WiFi/蓝牙电台/任务栏插件清单均已恢复，快捷面板与右键菜单已收起');
    console.log('========== afterAll 完成 ==========');
  });
});
