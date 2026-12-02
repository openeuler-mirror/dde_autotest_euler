/**
 * 用例 PMSID: 1504091
 * 用例标题: 【任务栏】【插件区域】个性化插件区域重新勾选拖拽驻留的插件后，在任务栏插件区同步展现到原拖动驻留位置上
 * 生成时间: 2026-11-05 13:10:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：位置以 DConfig org.deepin.dde.shell / org.deepin.ds.dock.tray 的 collapsable/pinned/hiddenSurfaceIds 为权威
// （列表序=渲染序），再用任务栏整行逐格像素差 SAD 证明图标真在对应槽位（同状态 0、换位 1 万+，跳过最右 3 格）；面板磁贴须
// 按下→停 800ms→分段移动→松开，避开飞行模式；取消/重勾用 setItemOnDock，afterAll 写回三份配置 + 重启 dde-shell 后断言。
//
// ── 2026-11-16 修复记录（上一版在 10.20.50.34 上 600s 超时失败）──
//   上一版不是断言失败，而是「Test timeout after 600000ms」：跑到步骤 2 取消完勾选就被掐断，剩下重新勾选 + 步骤 3/4
//   全没执行；afterAll 里那条「亮度 插件未同步恢复驻留」是被掐断后测试体仍在后台跑、与 afterAll 抢跑产生的假失败。
//   耗时实测定位（失败日志 315 张报告截图 / 261 次 system.exec）：**每执行一条 system.exec，框架都会附一张内嵌 HTML
//   截图（约 1.4s）**，所以真正的成本是「命令条数」，不是命令本身（261 条命令执行时间合计只有 86s）。上一版最肥的几处：
//     · dragTileToDock 用 20 条 xdotool mousemove 做拖拽插值 —— 3 次拖拽 66 条命令；
//     · readDockGeom 每次 readDockIcons 都重新 search+geometry（22 条），任务栏几何整个用例内不变；
//     · readTrayOrder 每读一次排序配置就起 3 条 dde-dconfig（24 条）；
//     · readPanel / dismissPopups 各拆成 2 条命令（16 + 16 条）；
//     · locatePoint 每次定位都做 2 次 ffmpeg 亮度采样自校验（12 条 ffmpeg），AI 定位本身已 12~14s；
//     · 每次开面板都重新 AI 定位音量图标，取消勾选逐项 setItemOnDock + sleep(700)。
//   改法（均为等价判定，不改断言口径）：
//     1) 拖拽插值/松开合并成一条 python（沿用 1504091 dragIcon 已验证的写法）；拖拽 22 → 4 条命令；
//     2) 任务栏几何读一次后缓存（readDockGeom(refresh=true) 才重读）；
//     3) 排序配置三键合并成一条命令（echo 分隔符切分）；
//     4) readPanel 用 `xdotool search ... getwindowgeometry --shell %@` 一条命令；dismissPopups 用 `;` 串成一条；
//     5) 去掉亮度采样自校验：定位可靠性改由「拖拽后插件项自动勾选 + 插件区图标数 +1」这条既有结局判据兜底，
//        定位点再做屏幕/面板范围校验；音量图标只在第一次 AI 定位，之后复用坐标（点不开再重新定位）；
//     6) 取消勾选三项合并成一条命令后再统一轮询校验；各处 sleep 收到既有实测的最小值。
//   环境还原口径不变（写回三份配置 + 重启 dde-shell 后断言勾选集合/顺序/坐标）。
//
// 插件区范围不能写死：插件区是"从右往左"增长的，驻留插件变多后新图标会落到 x<1500 —— 旧实现用固定窗口
// geom.w-420（=1500）裁左边界，于是"插件已驻留（Dock1 勾选=true）"却被读成"图标数没变"，拖拽被判失败（2026-11-11 实测：
// 勿扰/剪贴板驻留后 1505/1531，第三个亮度落在 1479 被裁掉）。现在以最宽的「时间日期」簇为锚点、按边缘间距连续扩展，
// 插件区边界自动落在与运行中应用图标之间的空白处。

describe('1504091-【任务栏】【插件区域】个性化插件区域重新勾选拖拽驻留的插件后，在任务栏插件区同步展现到原拖动驻留位置上', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const ccCmd = 'busctl --user call org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1';
  // 复用 common/network-common.js 的通用定位工具（aiLocate + 坐标还原 + 重试，ESM 需 await import）
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;

  const VOLUME_ICON_PROMPT = '任务栏托盘区域里的音量图标（喇叭形状，位于时间日期左侧）';
  // 从快捷面板拖到插件区的三类插件（1504037 已验证可用；避开飞行模式，它会切断网络）
  const DRAG_CASES = [
    { plugin: 'dnd-mode', itemKey: 'dnd-mode-key', display: '勿扰模式', tilePrompt: '快捷面板里的"勿扰模式"功能图标（月亮图标）' },
    { plugin: 'clipboard', itemKey: 'clipboard-key', display: '剪贴板', tilePrompt: '快捷面板里的"剪贴板"功能图标' },
    { plugin: 'dde-brightness', itemKey: 'dde-brightness', display: '亮度', tilePrompt: '快捷面板里亮度调节行最左侧的太阳图标' },
  ];
  const UNCHECK_ORDER_1 = ['clipboard', 'dnd-mode', 'dde-brightness'];
  const RECHECK_ORDER_1 = ['dde-brightness', 'dnd-mode', 'clipboard'];
  const UNCHECK_ORDER_2 = ['dnd-mode', 'dde-brightness', 'clipboard'];

  const ROW_BASE = '/tmp/midscene-1504091-base.raw';
  const ROW_PREV = '/tmp/midscene-1504091-prev.raw';
  const ROW_NOW = '/tmp/midscene-1504091-now.raw';

  const SAME_TOL = 300;    // 同一状态两帧的逐格像素差上限（实测恒为 0）
  const CHANGE_MIN = 2000; // 判定图标换位/增删的逐格像素差下限（实测 9000+）
  const TRAY_TAIL = 3;     // 跳过最右侧的时间日期/AI 图标（时间会刷新）

  let net = null;
  let originVisible = [];  // 进入用例前的插件勾选集合（itemKey）
  let originOrder = { collapsable: [], pinned: [], hidden: [] }; // 进入用例前的排序配置
  let dockGeom = { x: 0, y: 1021, w: 1920, h: 59 };
  let geomReady = false;    // 任务栏几何是否已真实读到（整个用例内不会变，读一次即可）
  let baselineCenters = []; // 进入用例前任务栏右侧图标坐标
  let brightnessBefore = '';
  let prepared = false;     // beforeAll 是否成功采集基线
  let volumePoint = null;   // 音量图标（快捷面板入口）坐标缓存
  let hiddenTracked = false; // 本机 dde-shell 是否维护 hiddenSurfaceIds（取消勾选的插件是否写进该列表）

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const surfaceIdOf = (dragCase) => `${dragCase.plugin}::${dragCase.itemKey}`;
  const displayOf = (pluginName) => {
    const target = DRAG_CASES.filter((item) => item.plugin === pluginName)[0];
    return target ? target.display : pluginName;
  };
  const listEqual = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);
  const setEqual = (a, b) => listEqual(a.slice().sort(), b.slice().sort());
  const maxSad = (values) => values.reduce((max, value) => (value > max ? value : max), 0);

  // ── 工具函数：读取插件区域插件列表 ──
  const readPlugins = async (system) => {
    const result = await system.exec(`${dockCmd} plugins --json=short`);
    const text = (result.stdout || '').trim();
    const start = text.indexOf('{');
    if (start === -1) {
      throw new Error(`读取插件区域插件列表失败: ${text}`);
    }
    const data = JSON.parse(text.slice(start)).data[0] || [];
    return data.map((item) => ({
      name: item[0],
      display: item[1],
      itemKey: item[2],
      settingKey: item[3],
      visible: item[5],
    }));
  };

  const visibleNames = (items) => items.filter((item) => item.visible).map((item) => item.name);

  // ── 工具函数：勾选/取消勾选某个插件项（等同控制中心-个性化-任务栏-插件区域开关）──
  const setPluginVisible = async (system, item, visible) => {
    await system.exec(`${dockCmd} setItemOnDock ssb ${item.settingKey} ${item.itemKey} ${visible ? 'true' : 'false'}`);
  };

  // ── 工具函数：轮询等待某个插件项的勾选状态变成期望值 ──
  const waitPluginState = async (system, pluginName, visible, stage, timeoutMs = 6000) => {
    const start = Date.now();
    let items = [];
    while (Date.now() - start <= timeoutMs) {
      items = await readPlugins(system);
      const target = items.filter((item) => item.name === pluginName)[0];
      if (target && target.visible === visible) {
        return items;
      }
      await sleep(300);
    }
    console.log(`  - ${stage}：等待 ${pluginName} 勾选状态超时`);
    return items;
  };

  // ── 工具函数：勾选/取消勾选并等待插件项状态同步 ──
  //    这些写是"读-改-写"同一份插件勾选列表，偶发被后续/在途的写覆盖（2026-11-16 实测 dnd-mode 被覆盖后
  //    读回仍是勾选），所以状态没同步就补写一次，最多 3 轮，仍不行才判失败。
  const togglePlugin = async (system, items, pluginName, visible, stage) => {
    const target = items.filter((item) => item.name === pluginName)[0];
    assertTrue(!!target, `${stage}：插件区域中找不到 ${pluginName} 插件项`);
    assertTrue(target.visible !== visible, `${stage}：${pluginName} 当前状态已为 ${visible ? '勾选' : '未勾选'}，无法执行操作`);
    const hit = (list) => (visibleNames(list).indexOf(pluginName) !== -1) === visible;
    let after = [];
    for (let round = 1; round <= 3; round += 1) {
      await setPluginVisible(system, target, visible);
      after = await waitPluginState(system, pluginName, visible, stage);
      if (hit(after)) {
        return after;
      }
      console.log(`  - ${stage}：${pluginName} 勾选状态未同步（第 ${round} 次写后），补写`);
    }
    assertTrue(hit(after), `${stage}：${pluginName} 插件项未同步${visible ? '勾选' : '取消勾选'}`);
    return after;
  };

  // ── 工具函数：读取蓝牙开关状态（有适配器返回 yes/no，无适配器返回 unknown）──
  const readBluetoothPower = async (system) => {
    const result = await system.exec('timeout 8 bluetoothctl show 2>/dev/null');
    const matched = String(result.stdout || '').match(/Powered:\s*(yes|no)/);
    return matched ? matched[1] : 'unknown';
  };

  // ── 工具函数：读取亮度（拖拽亮度磁贴后若有改动需还原）──
  const readBrightness = async (system) => {
    const result = await system.exec('busctl --user get-property org.deepin.dde.Display1 /org/deepin/dde/Display1 org.deepin.dde.Display1 Brightness 2>/dev/null');
    return String(result.stdout || '').trim();
  };

  // ── 工具函数：读取任务栏插件排序配置（dde-shell TraySortOrderModel 的持久化数据）──
  // 三份列表合并成一条命令（每条 system.exec 都会附一张报告截图，约 1.4s，拆三条纯属浪费）
  const readTrayOrder = async (system) => {
    const keyOf = key => `dde-dconfig get -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k ${key}`;
    const result = await system.exec(`${keyOf('collapsableSurfaceIds')}; echo '###SEP###'; `
      + `${keyOf('pinnedSurfaceIds')}; echo '###SEP###'; ${keyOf('hiddenSurfaceIds')}`);
    const parts = String(result.stdout || '').split('###SEP###');
    assertTrue(parts.length === 3,
      `读取任务栏插件顺序失败：输出分段异常（${String(result.stdout || '').slice(0, 300)}）`);
    const parseKey = (text, key) => {
      const start = text.indexOf('[');
      const end = text.lastIndexOf(']');
      if (start === -1 || end === -1) {
        throw new Error(`读取任务栏插件顺序失败（${key}）：${text.slice(0, 300)}`);
      }
      return JSON.parse(text.slice(start, end + 1));
    };
    // 历史拖拽/其他脚本可能把同一个 surfaceId 重复写进配置（实测 clipboard/brightness/dnd-mode
    // 各有 2 项）。TraySortOrderModel 渲染时按"首次出现的 VisualIndex"生效，后出现的重复项会被跳过，
    // 因此这里也按首次出现去重，避免 indexOf/列表比较被陈旧重复项带偏。
    const unique = (list) => list.filter((value, index) => list.indexOf(value) === index);
    return {
      collapsable: unique(parseKey(parts[0], 'collapsableSurfaceIds')),
      pinned: unique(parseKey(parts[1], 'pinnedSurfaceIds')),
      hidden: unique(parseKey(parts[2], 'hiddenSurfaceIds')),
    };
  };

  // ── 工具函数：写回任务栏插件排序配置（用于环境还原）──
  const writeTrayList = async (system, key, value) => {
    await system.exec(`dde-dconfig set -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k ${key} -v '${JSON.stringify(value)}'`);
  };

  // ── 工具函数：某个 surfaceId 在排序配置中的分区与下标 ──
  const findSurface = (order, surfaceId) => {
    const collapsable = order.collapsable.indexOf(surfaceId);
    if (collapsable !== -1) {
      return { section: 'collapsable', index: collapsable };
    }
    const pinned = order.pinned.indexOf(surfaceId);
    if (pinned !== -1) {
      return { section: 'pinned', index: pinned };
    }
    return { section: '', index: -1 };
  };

  // ── 工具函数：鼠标移动 / 移出任务栏（hover 底色会影响像素统计）──
  const moveMouse = async (system, x, y, waitMs = 350) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    await moveMouse(system, 960, 360, 500);
  };

  // ── 工具函数：关闭快速设置面板/右键菜单等弹层 ──
  //    弹层会盖住任务栏右侧插件区，导致聚类把面板内容当成图标（实测出现过假簇）。
  //    Escape + 点击空白合成一条命令（每条 system.exec 都要多花一张报告截图）
  const dismissPopups = async (system) => {
    await system.exec('xdotool key Escape; xdotool mousemove 700 300 click 1');
    await sleep(500);
  };

  // ── 工具函数：定位元素（AI 定位 + 屏幕范围校验；定位是否可用由后续结局判据兜底）──
  //    上一版还做 2 次 ffmpeg 亮度采样做 hover 底色自校验（每次定位多 2 条命令），
  //    但真正的判定在调用方：插件项是否自动勾选、插件区图标数是否 +1、快捷面板是否真的打开。
  const locatePoint = async (agent, system, prompt, label, preferredPoint, { bounds = null } = {}) => {
    const clampInto = (point) => {
      if (!bounds) {
        return point;
      }
      const [minX, minY, maxX, maxY] = bounds;
      if (point[0] < minX || point[0] > maxX || point[1] < minY || point[1] > maxY) {
        return null;
      }
      return point;
    };
    if (preferredPoint && clampInto(preferredPoint)) {
      return preferredPoint;
    }
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const point = await net.locatePointOnScreen(agent, { system }, prompt, 1);
      if (point && clampInto(point)) {
        console.log(`  - ${label}定位成功（${point[0]}, ${point[1]}）`);
        return point;
      }
      console.log(`  - 第 ${attempt} 次定位${label}失败或超出范围（${point ? `${point[0]}, ${point[1]}` : '无返回值'}），重试`);
    }
    throw new Error(`无法定位${label}`);
  };

  // ── 工具函数：快捷面板是否打开（面板是独立窗口 dde-shell/panelpopup）──
  //    search + getwindowgeometry 用 %@ 串成一条命令（关闭时窗口仍是 10x10）
  const readPanel = async (system) => {
    const found = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelpopup" '
      + 'getwindowgeometry --shell %@ 2>/dev/null');
    const text = String(found.stdout || '');
    const wm = text.match(/WIDTH=(\d+)/);
    const hm = text.match(/HEIGHT=(\d+)/);
    const w = wm ? parseInt(wm[1], 10) : 0;
    const h = hm ? parseInt(hm[1], 10) : 0;
    if (w <= 100 || h <= 100) {
      return { open: false };
    }
    const xm = text.match(/X=(-?\d+)/);
    const ym = text.match(/Y=(-?\d+)/);
    return { open: true, w, h, x: xm ? parseInt(xm[1], 10) : 0, y: ym ? parseInt(ym[1], 10) : 0 };
  };

  // ── 工具函数：打开快捷面板（音量图标是入口；先点空白关掉可能残留的面板）──
  //    音量图标只在第一次 AI 定位，之后复用坐标（拖入插件是往插件区左侧插，音量图标位置稳定）；
  //    点不开再重新定位一次，做到「快」且「点错能自愈」。
  const openQuickPanel = async (agent, system, stage) => {
    await moveMouse(system, 700, 300, 300);
    await system.exec('xdotool click 1');
    await sleep(600);
    for (let round = 1; round <= 2; round += 1) {
      const volume = await locatePoint(agent, system, VOLUME_ICON_PROMPT,
        `音量图标（快捷面板入口）${round > 1 ? '（重新定位）' : ''}`, round === 1 ? volumePoint : null,
        { bounds: [dockGeom.w * 0.6, dockGeom.y - 20, dockGeom.w, dockGeom.y + dockGeom.h + 10] });
      await moveMouse(system, volume[0], volume[1], 400);
      await system.exec('xdotool click 1');
      const deadline = Date.now() + 8000;
      while (Date.now() < deadline) {
        const panel = await readPanel(system);
        if (panel.open) {
          console.log(`  - ${stage}：快捷面板已打开（${panel.w}x${panel.h}）`);
          volumePoint = volume;
          return { point: volume, panel };
        }
        await sleep(400);
      }
      console.log(`  - ${stage}：点击（${volume[0]}, ${volume[1]}）后快捷面板未打开，${round === 1 ? '重新定位音量图标' : '放弃'}`);
    }
    throw new Error(`${stage}：点击音量图标后快捷面板未打开`);
  };

  // ── 工具函数：把面板磁贴拖到任务栏插件区（Qt Drag.Automatic：按住停顿再分段移动）──
  //    插值移动 + 停留 + 松开合并成一条 python 命令（上一版 20 条 xdotool，每条都要多一张报告截图）
  const dragTileToDock = async (system, from, to, stage, label) => {
    const py = `import subprocess,time;r=lambda *a: subprocess.run(['xdotool']+list(a),stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);`
      + `fx,fy=${from[0]},${from[1]};tx,ty=${to[0]},${to[1]};`
      + `r('mousemove',str(fx),str(fy));time.sleep(0.5);r('mousedown','1');time.sleep(0.8);`
      + `[(r('mousemove',str(int(round(fx+(tx-fx)*i/20))),str(int(round(fy+(ty-fy)*i/20)))),time.sleep(0.03)) for i in range(1,21)];`
      + `time.sleep(0.6);r('mouseup','1')`;
    await system.exec(`python3 -c "${py}"`);
    await sleep(1600);
    console.log(`  - ${stage}：${label}已拖拽到任务栏插件区（落点 ${to[0]},${to[1]}）`);
  };

  // ── 工具函数：读取任务栏几何（整个用例内不变，读一次后缓存）──
  const readDockGeom = async (system, refresh = false) => {
    if (!refresh && geomReady) {
      return dockGeom;
    }
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      throw new Error('未找到任务栏窗口（org.deepin.ds.dock），环境异常');
    }
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    const geom = { x: read('X'), y: read('Y'), w: read('WIDTH') || 1920, h: read('HEIGHT') || 48 };
    geomReady = geom.w > 100 && geom.h > 10;
    if (geomReady) {
      dockGeom = geom;
    }
    return geom;
  };

  // ── 工具函数：从任务栏整行的聚类结果里切出「右侧插件区域」 ──
  //    锚点是任务栏上唯一宽度 ≥55px 的「时间日期」簇（实测 75~76px）；从锚点向两侧按"边缘间距"连续扩展：
  //    相邻插件槽位间距 26px、图标宽 16~20px，边缘间距实测 ≤12px，而插件区与运行中应用图标之间 >100px，
  //    因此遇到第一处 >24px 的空白即为插件区边界。时间日期被隐藏时拿不到锚点，退化为旧的固定窗口。
  const pluginAreaClusters = (clusters, geom) => {
    const GAP_MAX = 24;
    const TIME_MIN_WIDTH = 55;
    const edgeGap = (prev, cur) => (cur.center - cur.width / 2) - (prev.center + prev.width / 2);
    const rightHalf = clusters.filter((item) => item.center > geom.w / 2);
    if (rightHalf.length === 0) {
      return [];
    }
    const timeClusters = rightHalf.filter((item) => item.width >= TIME_MIN_WIDTH);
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
    const picked = clusters.slice(left, right + 1).filter((item) => item.center < geom.w - 8);
    return picked.length >= 3 ? picked : clusters.filter((item) => item.center >= geom.w - 420);
  };

  // ── 工具函数：抓任务栏一行，按暗色像素聚类出图标位置 ──
  const readDockIcons = async (system) => {
    const geom = await readDockGeom(system);
    // 阈值 170：120 会漏掉浅灰图标（勿扰模式月亮、蓝牙），185 以上会把相邻图标拆成两个簇；
    // 输出「中心:宽度」，宽度用于按边缘间距切分插件区域
    const py = `import sys,itertools;W=${geom.w};H=${geom.h};d=sys.stdin.buffer.read();cols=[sum(1 for y in range(H) if d[y*W+x]<170) for x in range(W)];cov=set();[cov.update(range(x,x+5)) for x in range(W) if cols[x]>=2];idx=sorted(cov);runs=[list(g) for _,g in itertools.groupby(idx,key=lambda x,c=itertools.count():x-next(c))];print(*(str(r[0]+(len(r)-1)//2)+':'+str(len(r)) for r in runs))`;
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "${py}"`);
    const clusters = String(result.stdout || '').trim().split(/\s+/).filter(Boolean).map((item) => {
      const parts = item.split(':');
      return { center: parseInt(parts[0], 10), width: parseInt(parts[1], 10) || 0 };
    }).filter((item) => item.center > 0);
    // 只统计任务栏最右侧的插件区域：左侧是运行中应用的窗口图标（会随开/关窗口增删）
    const area = pluginAreaClusters(clusters, geom);
    const centers = area.map((item) => item.center);
    return { geom, centers, area, raw: clusters.map((item) => item.center) };
  };

  // ── 工具函数：插件区相邻图标的「边缘间距」+ 间距断言 ──
  //    "图标排列整齐、没有异常空白空位"这类空间关系 AI 判不准（实测截图明明整齐却返回 false），
  //    改用像素确定性校验：槽位间距 26px、图标宽 16~20px，相邻边缘间距实测 5~10px；
  //    只要少画一个图标，相邻边缘间距就会跳到 ≥26px。
  const pluginEdgeGaps = (area) => {
    const gaps = [];
    for (let i = 1; i < area.length; i += 1) {
      gaps.push((area[i].center - area[i].width / 2) - (area[i - 1].center + area[i - 1].width / 2));
    }
    return gaps;
  };

  const assertPluginSpacing = (area, label) => {
    const gaps = pluginEdgeGaps(area);
    assertTrue(gaps.length > 0, `${label}：只识别到 ${area.length} 个图标簇，无法校验图标间距`);
    assertEqual(gaps.filter((gap) => gap < 2 || gap > 16).length, 0,
      `${label}：插件图标间距不均匀或有空白空位（相邻边缘间距 ${gaps.join('/')} px）`);
    console.log(`  - ${label}：相邻插件图标边缘间距 ${gaps.join('/')} px（全部在 2~16px 内），无图标缺失/空白空位`);
  };

  // ── 工具函数：抓任务栏整行灰度像素 ──
  const captureRow = async (system, file) => {
    await parkMouse(system);
    await sleep(400);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${dockGeom.w}x${dockGeom.h} -i :0+${dockGeom.x},${dockGeom.y} -frames:v 1 -f rawvideo -pix_fmt gray ${file} 2>/dev/null`);
  };

  // ── 工具函数：逐格像素差（SAD）：以给定槽位中心裁 24xH 的格子逐像素比较 ──
  //    同一状态恒为 0；图标换位/增删时单格上万。返回顺序与传入槽位一致。
  const cellSads = async (system, fileA, fileB, centers) => {
    if (centers.length === 0) {
      return [];
    }
    const py = `W=${dockGeom.w};H=${dockGeom.h};a=open('${fileA}','rb').read();b=open('${fileB}','rb').read();g=[${centers.join(',')}];`
      + `print(' '.join(str(sum(abs(a[y*W+x]-b[y*W+x]) for y in range(H) for x in range(c-12,c+12))) for c in g))`;
    const result = await system.exec(`python3 -c "${py}"`);
    return String(result.stdout || '').trim().split(/\s+/).filter(Boolean).map((s) => parseInt(s, 10));
  };

  // 参与像素比对的槽位：跳过最右侧时间日期/AI 图标
  const traySlots = (centers) => centers.slice(0, Math.max(1, centers.length - TRAY_TAIL));

  // ── 工具函数：拖动任务栏图标（按下 → 悬停 800ms → 30 步插值 → 停留 900ms → 松开）──
  const dragIcon = async (system, fromX, toX) => {
    const y = dockGeom.y + Math.floor(dockGeom.h / 2);
    await system.exec(`xdotool mousemove ${fromX} ${y}`);
    await sleep(300);
    await system.exec('xdotool mousedown 1');
    await sleep(800);
    const py = `import subprocess,time;f=${fromX};t=${toX};y=${y};`
      + `[(subprocess.run(['xdotool','mousemove',str(int(round(f+(t-f)*i/30))),str(y)]),time.sleep(0.06)) for i in range(1,31)];time.sleep(0.9)`;
    await system.exec(`python3 -c "${py}"`);
    await system.exec('xdotool mouseup 1');
    await sleep(1200);
    // 拖拽落点若正好在插件区右侧的"快速设置"按钮上，松手会被当成点击并弹出面板，盖住插件区
    await dismissPopups(system);
    await parkMouse(system);
  };

  // ── 工具函数：打开控制中心 → 个性化 → 桌面和任务栏 → 插件区域 ──
  const openControlCenterPluginArea = async (system) => {
    await system.exec(`${ccCmd} ShowPage s personalization/dock/pluginArea`);
    for (let i = 0; i < 24; i += 1) {
      await sleep(400);
      // 用 wmctrl 判断控制中心窗口是否存在：DDE 下 xdotool --onlyvisible 对该窗口不可靠
      const found = await system.exec('wmctrl -l | grep -c "控制中心" || true');
      if (parseInt(String(found.stdout || '0').trim(), 10) > 0) {
        await sleep(1000); // 等待页面切换动画结束
        return;
      }
    }
    throw new Error('打开控制中心插件区域页面失败（未找到控制中心窗口）');
  };

  // ── 工具函数：关闭控制中心，返回关闭后仍可见的控制中心窗口数 ──
  const closeControlCenter = async (system) => {
    await system.exec(`${ccCmd} Hide`);
    await sleep(1000);
    const found = await system.exec('wmctrl -l | grep -c "控制中心" || true');
    return parseInt(String(found.stdout || '0').trim(), 10) || 0;
  };

  // 两个布局的图标坐标是否完全一致（±2px，允许像素抖动）
  const sameCenters = (a, b) => {
    if (a.length !== b.length) {
      return false;
    }
    return a.every((center) => b.some((value) => Math.abs(value - center) <= 2));
  };

  // 布局 a 中有多少个坐标能在布局 b 中原样找到（用于断言"其余图标位置不变"）
  const keptCount = (a, b) => a.filter((center) => b.some((value) => Math.abs(value - center) <= 2)).length;

  // ── 工具函数：抓一次布局并打印 ──
  const captureLayout = async (system, label) => {
    await parkMouse(system);
    await sleep(400);
    const layout = await readDockIcons(system);
    console.log(`  - ${label}：${layout.centers.length} 个图标（${layout.centers.join('/')}）`);
    return layout;
  };

  // ── 工具函数：轮询等待任务栏图标数量满足条件 ──
  const waitForLayout = async (system, check, stage, timeoutMs = 9000) => {
    const start = Date.now();
    let layout = await readDockIcons(system);
    while (!check(layout.centers.length) && Date.now() - start < timeoutMs) {
      await sleep(600);
      layout = await readDockIcons(system);
    }
    console.log(`  - ${stage}：任务栏右侧 ${layout.centers.length} 个图标（${layout.centers.join('/')}）`);
    return layout;
  };

  // ── 工具函数：从快捷面板把一个插件拖到插件区最左侧 ──
  const dockPluginFromPanel = async (agent, system, dragCase, stage) => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      // 先关掉可能残留的弹层，再采「拖动前」布局（面板本身可能压到任务栏右端）
      await dismissPopups(system);
      await parkMouse(system);
      await sleep(400);
      const before = await readDockIcons(system);
      let panel = await readPanel(system);
      if (!panel.open) {
        panel = (await openQuickPanel(agent, system, stage)).panel;
      }
      // 磁贴定位限定在面板矩形内（±20px），防止 AI 把面板外的东西当磁贴
      const tilePoint = await locatePoint(agent, system, dragCase.tilePrompt, `${stage} ${dragCase.display}`, null,
        { bounds: [panel.x - 20, panel.y - 20, panel.x + panel.w + 20, panel.y + panel.h + 20] });
      if (!(await readPanel(system)).open) {
        console.log(`  - ${stage}：定位${dragCase.display}后快捷面板被关闭，重新打开重试`);
        continue;
      }
      // 落点：插件区最左侧两个图标之间（插到插件区首位），避开直接压在某一个图标上
      const target = [before.centers[0] + 13, dockGeom.y + Math.floor(dockGeom.h / 2)];
      await dragTileToDock(system, tilePoint, target, stage, dragCase.display);
      await dismissPopups(system);
      const items = await waitPluginState(system, dragCase.plugin, true, stage);
      const checked = visibleNames(items).indexOf(dragCase.plugin) !== -1;
      const after = await waitForLayout(system, (count) => count > before.centers.length, `${stage} 拖入后`);
      if (checked && after.centers.length > before.centers.length) {
        console.log(`  - ${stage}：${dragCase.display}插件已驻留到插件区（图标 ${before.centers.length} → ${after.centers.length} 个）`);
        return { before, after, checked };
      }
      console.log(`  - ${stage}：第 ${attempt} 次拖拽未生效（插件勾选=${checked}，图标 ${before.centers.length} → ${after.centers.length}，`
        + `任务栏整行聚类 ${after.raw.join('/')}）`);
    }
    throw new Error(`${stage}：无法把${dragCase.display}插件拖到任务栏插件区`);
  };

  // ── 工具函数：取消勾选一组插件并校验图标同步消失 ──
  //    逐项 set + 等待（一条命令连发三条会互相覆盖，实测至少丢一条），每项约 2 条 system.exec。
  //    是否写进 hiddenSurfaceIds 因版本而异：本机（10.20.50.34，UOS 25）取消勾选后 hiddenSurfaceIds 恒为空，
  //    未驻留状态只体现在插件项勾选与任务栏图标消失上，所以 hidden 断言按 hiddenTracked 开关执行。
  const uncheckGroup = async (system, names, stage) => {
    let items = await readPlugins(system);
    for (const name of names) {
      items = await togglePlugin(system, items, name, false, `${stage} 取消勾选`);
      await sleep(400);
    }
    const hidden = (await readTrayOrder(system)).hidden;
    if (hiddenTracked) {
      for (const name of names) {
        const dragCase = DRAG_CASES.filter((item) => item.plugin === name)[0];
        assertTrue(hidden.indexOf(surfaceIdOf(dragCase)) !== -1, `${stage}：${displayOf(name)} 插件未同步进入未驻留列表`);
      }
    } else {
      console.log(`  - ${stage}：本机 dde-shell 不维护未驻留列表（hiddenSurfaceIds 恒为空），未驻留以插件项取消勾选 + 任务栏图标同步消失为准`);
    }
    return items;
  };

  // ── 工具函数：按给定顺序重新勾选一组插件并校验图标同步出现 ──
  //    顺序本身是本用例的观测点（重新勾选的顺序 vs 图标落位），所以这里必须逐项 set + 等待，
  //    只把每项后的 sleep 收到够渲染的最小值。
  const recheckGroup = async (system, names, stage) => {
    let items = await readPlugins(system);
    for (const name of names) {
      items = await togglePlugin(system, items, name, true, `${stage} 重新勾选`);
      await sleep(400);
    }
    if (hiddenTracked) {
      const hidden = (await readTrayOrder(system)).hidden;
      for (const name of names) {
        const dragCase = DRAG_CASES.filter((item) => item.plugin === name)[0];
        assertTrue(hidden.indexOf(surfaceIdOf(dragCase)) === -1, `${stage}：${displayOf(name)} 插件未同步恢复驻留`);
      }
    }
    return items;
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    let items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    // 前置条件：插件区只有默认插件——三个待拖拽插件默认不驻留，已驻留的先取消勾选
    const unchecked = [];
    for (const dragCase of DRAG_CASES) {
      const target = items.filter((item) => item.name === dragCase.plugin)[0];
      assertTrue(!!target, `前置条件准备失败：插件区域中找不到 ${dragCase.plugin} 插件项`);
      if (target.visible) {
        await setPluginVisible(system, target, false);
        unchecked.push(dragCase.display);
        await sleep(900);
      }
    }
    if (unchecked.length > 0) {
      await sleep(1200);
      for (let round = 1; round <= 2; round += 1) {
        items = await readPlugins(system);
        const stillOn = DRAG_CASES.filter((dragCase) => visibleNames(items).indexOf(dragCase.plugin) !== -1);
        if (stillOn.length === 0) {
          break;
        }
        console.log(`  - 前置条件：${stillOn.map((dragCase) => dragCase.display).join('、')} 仍未取消驻留，第 ${round} 次补写`);
        for (const dragCase of stillOn) {
          const target = items.filter((item) => item.name === dragCase.plugin)[0];
          await setPluginVisible(system, target, false);
          await sleep(700);
        }
      }
      console.log(`  - 前置条件：已取消驻留 ${unchecked.join('、')}（用例结束后按初始状态还原）`);
    }
    // 采基线：勾选集合 + 排序配置（环境还原以此刻为准）
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    originOrder = await readTrayOrder(system);
    // 本机是否维护 hiddenSurfaceIds：此刻三个插件刚被取消勾选，若列表里能查到它们就按严格断言走
    hiddenTracked = DRAG_CASES.some((dragCase) => originOrder.hidden.indexOf(surfaceIdOf(dragCase)) !== -1);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个（${visibleNames(items).join('、')}）`);
    console.log(`  - 进入用例前任务栏插件顺序：collapsable ${originOrder.collapsable.length} 项，pinned ${originOrder.pinned.length} 项，`
      + `hidden ${originOrder.hidden.length} 项（${hiddenTracked ? '本机维护未驻留列表' : '本机不维护未驻留列表，以插件项勾选状态为准'}）`);
    // 前置条件：蓝牙开关开启（蓝牙插件图标只在开机时渲染；收尾也保持开启）
    if ((await readBluetoothPower(system)) !== 'yes') {
      await system.exec('bluetoothctl power on');
      await sleep(2000);
      console.log('  - 前置条件：蓝牙开关已开启');
    }
    brightnessBefore = await readBrightness(system);
    console.log(`  - 前置条件：当前亮度 ${brightnessBefore}`);
    // 采任务栏几何与图标基线
    await dismissPopups(system);
    let layout = await readDockIcons(system);
    for (let attempt = 1; attempt <= 3 && layout.centers.length < 5; attempt += 1) {
      console.log(`  - 任务栏插件区只识别到 ${layout.centers.length} 个图标（可能被弹层遮挡），关闭弹层后重试第 ${attempt} 次`);
      await dismissPopups(system);
      await sleep(1000);
      layout = await readDockIcons(system);
    }
    dockGeom = layout.geom;
    baselineCenters = layout.centers;
    await captureRow(system, ROW_BASE);
    prepared = true;
    assertTrue(baselineCenters.length >= 5, `初始任务栏插件区图标数量异常（${baselineCenters.length} 个）`);
    console.log(`  - 前置条件就绪：任务栏几何 ${dockGeom.w}x${dockGeom.h}+${dockGeom.x}+${dockGeom.y}，插件区图标 ${baselineCenters.length} 个（${baselineCenters.join('/')}）`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1504091-【任务栏】【插件区域】个性化插件区域重新勾选拖拽驻留的插件后，在任务栏插件区同步展现到原拖动驻留位置上', async ({ agent, device, system }) => {
    console.log('========== 用例执行开始 ==========');
    try {
      assertTrue(prepared && baselineCenters.length >= 5, `初始任务栏插件区图标数量异常（${baselineCenters.length} 个）`);

      // ── 步骤 0：打开到 控制中心 → 个性化 → 桌面和任务栏 → 插件区域 ──
      console.log('[步骤 0] 打开到控制中心-个性化-桌面和任务栏-插件区域');
      await openControlCenterPluginArea(system);
      await sleep(1200);
      let ccOk = false;
      for (let attempt = 1; attempt <= 2 && !ccOk; attempt += 1) {
        try {
          // 只断言"页面身份"（面包屑 + 标题）：插件项列表里出现哪些项取决于插件当前是否驻留、
          // 列表滚动位置和本机硬件（例如蓝牙插件只在适配器在线时才出现），把它写进断言会让 AI
          // 以"列表里没有蓝牙"为由判 false（2026-11-12 实测），而页面其实已经打开。
          // 插件项本身由脚本自己的 busctl 勾选状态与任务栏像素校验覆盖。
          await agent.aiAssert('屏幕上显示了一个设置窗口，面包屑路径为"个性化 / 桌面和任务栏 / 插件区域"，'
            + '页面标题为"插件区域"，下方是带开关按钮的插件项列表', { deepThink: true });
          ccOk = true;
        } catch (err) {
          console.log(`  - 第 ${attempt} 次确认插件区域页面未通过（${String(err).slice(0, 100)}），重试`);
          if (attempt < 2) {
            await sleep(1500);
            await openControlCenterPluginArea(system);
            await sleep(1500);
          }
        }
      }
      assertTrue(ccOk, '未确认控制中心-个性化-桌面和任务栏-插件区域页面已显示');
      console.log('  - 控制中心插件区域页面已打开');
      await agent.recordToReport('步骤 0：打开控制中心-个性化-桌面和任务栏-插件区域', {
        content: '通过 ControlCenter1.ShowPage 直达 personalization/dock/pluginArea 页面，并用 AI 视觉确认面包屑为"个性化 / 桌面和任务栏 / 插件区域"、页面标题为"插件区域"、下方为插件项开关列表。',
      });
      // 步骤 1 要操作快捷面板，先收起控制中心，避免挡住面板入口
      const ccHidden = await closeControlCenter(system);
      console.log(`  - 已暂时收起控制中心（残留可见窗口 ${ccHidden} 个）`);

      // ── 步骤 1：从快捷面板拖拽插件图标到插件区 ──
      console.log(`[步骤 1/4] 从快捷面板把 ${DRAG_CASES.map((item) => item.display).join('、')} 拖拽到任务栏插件区`);
      for (let index = 0; index < DRAG_CASES.length; index += 1) {
        const dragCase = DRAG_CASES[index];
        await dockPluginFromPanel(agent, system, dragCase, `步骤 1/4-${index + 1}`);
      }
      // 面板收起 + 采布局
      await dismissPopups(system);
      const afterDock = await waitForLayout(system, (count) => count >= baselineCenters.length + 2, '步骤 1/4 全部拖入后');
      const orderAfterDock = await readTrayOrder(system);
      console.log(`  - 步骤 1/4：排序配置 collapsable=${JSON.stringify(orderAfterDock.collapsable)} pinned=${JSON.stringify(orderAfterDock.pinned)} hidden=${JSON.stringify(orderAfterDock.hidden)}`);
      const dockSpots = DRAG_CASES.map((dragCase) => {
        const spot = findSurface(orderAfterDock, surfaceIdOf(dragCase));
        return { name: dragCase.plugin, display: dragCase.display, section: spot.section, index: spot.index };
      });
      for (const spot of dockSpots) {
        assertTrue(spot.index >= 0, `步骤 1/4：${spot.display} 插件未出现在任务栏插件排序配置中（未驻留）`);
        assertTrue(orderAfterDock.hidden.indexOf(surfaceIdOf(DRAG_CASES.filter((item) => item.plugin === spot.name)[0])) === -1,
          `步骤 1/4：${spot.display} 插件仍处于未驻留状态`);
      }
      assertTrue(dockSpots[0].section === dockSpots[1].section && dockSpots[1].section === dockSpots[2].section,
        `步骤 1/4：三个插件未驻留在同一分区（${dockSpots.map((spot) => `${spot.display}:${spot.section}`).join('、')}）`);
      // 用例预期 1 只要求"在插件区正常驻留，插件图标位置显示正常"，并未要求三个插件之间的先后顺序；
      // 拖拽落点是相对"光标下的图标"插入（TraySortOrderModel::dropToDockTray），并不保证每次都插到最前面，
      // 而且排序配置里可能残留历史重复项，所以这里不再断言"顺序与拖拽顺序相反"，只校验驻留结果本身。
      const spotsByIndex = dockSpots.slice().sort((a, b) => a.index - b.index);
      assertEqual(afterDock.centers.length, baselineCenters.length + 3,
        `步骤 1/4：任务栏插件区图标数量未按预期增加 3 个（初始 ${baselineCenters.length} 个，当前 ${afterDock.centers.length} 个）`);
      for (let i = 0; i < spotsByIndex.length; i += 1) {
        for (let j = i + 1; j < spotsByIndex.length; j += 1) {
          assertNotEqual(spotsByIndex[i].index, spotsByIndex[j].index,
            `步骤 1/4：${spotsByIndex[i].display} 与 ${spotsByIndex[j].display} 在插件区被记录到同一个位置（${spotsByIndex[i].index}）`);
        }
      }
      console.log(`  - 步骤 1/4：三个插件均已驻留到插件区（排序配置首现位置：${spotsByIndex.map((spot) => `${spot.display}:第${spot.index}位`).join('、')}），任务栏图标 ${baselineCenters.length} → ${afterDock.centers.length} 个`);
      // 视觉确认：拖入的插件图标已在插件区展示
      await parkMouse(system);
      await sleep(800);
      let dockVisual = false;
      for (let attempt = 1; attempt <= 2 && !dockVisual; attempt += 1) {
        try {
          // AI 判不出 16px 托盘图标的具体形状：之前写"包含勿扰模式月亮图标、剪贴板图标""没有重叠"，
          // 它会以"没看到月亮图标"为由返回 false（与 1504333 同类）。这里只断言"插件图标行正常渲染"，
          // 图标数量/互不重叠已由上面的像素聚类中心数（初始 +3）与排序配置唯一位置确定性校验。
          await agent.aiAssert('屏幕底部任务栏的右侧区域显示出一排插件图标，并且最右侧的时间与日期文本清晰可见、未被遮挡', { deepThink: true });
          dockVisual = true;
        } catch (err) {
          console.log(`  - 第 ${attempt} 次视觉确认拖入结果未通过（${String(err).slice(0, 100)}），重试`);
          await sleep(1200);
        }
      }
      assertTrue(dockVisual, '视觉确认失败：从快捷面板拖入的插件图标未正常展示在任务栏插件区');
      await agent.recordToReport('步骤 1：从快捷面板拖拽插件图标到插件区', {
        content: `点任务栏音量图标打开快捷面板，依次把${DRAG_CASES.map((item) => item.display).join('、')}磁贴拖到任务栏插件区后松开；`
          + `三个插件项均自动同步为已勾选（DBus 已校验），并驻留到插件区（排序配置首现位置：${dockSpots.map((spot) => `${spot.display}:第${spot.index}位`).join('、')}）；`
          + `任务栏右侧图标由 ${baselineCenters.length} 个增加到 ${afterDock.centers.length} 个，图标显示正常。`,
      });

      // 打开控制中心插件区域页面（后续取消/重新勾选都在该页面所对应的开关上完成）
      await openControlCenterPluginArea(system);
      await sleep(1200);

      // ── 步骤 2：取消勾选拖拽驻留的插件，再按随机顺序重新勾选 ──
      console.log(`[步骤 2/4] 在插件区域取消勾选 ${UNCHECK_ORDER_1.join('、')}，再按 ${RECHECK_ORDER_1.join('、')} 顺序重新勾选`);
      const layoutS2 = await captureLayout(system, '步骤 2/4 取消勾选前');
      await captureRow(system, ROW_BASE);
      const orderS2 = await readTrayOrder(system);
      await uncheckGroup(system, UNCHECK_ORDER_1, '步骤 2/4');
      const layoutS2Off = await waitForLayout(system, (count) => count <= layoutS2.centers.length - 2, '步骤 2/4 取消勾选后');
      const namesVisibleOff = visibleNames(await readPlugins(system));
      for (const name of UNCHECK_ORDER_1) {
        assertTrue(namesVisibleOff.indexOf(name) === -1, `步骤 2/4：${displayOf(name)} 插件项未同步取消勾选`);
      }
      console.log(`  - 步骤 2/4：${UNCHECK_ORDER_1.length} 个插件项全部取消勾选，任务栏对应图标同步消失（${layoutS2.centers.length} → ${layoutS2Off.centers.length} 个）`);
      await agent.recordToReport('步骤 2：在“插件区域”中取消勾选上述插件', {
        content: `在控制中心-个性化-桌面和任务栏-插件区域页面，依次取消勾选 ${UNCHECK_ORDER_1.map((name) => displayOf(name)).join('、')}（DBus 勾选状态已校验为未勾选）；`
          + `任务栏插件区图标由 ${layoutS2.centers.length} 个减少到 ${layoutS2Off.centers.length} 个，对应图标即时同步消失。`,
      });

      await recheckGroup(system, RECHECK_ORDER_1, '步骤 2/4');
      const layoutS2Back = await waitForLayout(system, (count) => count >= layoutS2.centers.length, '步骤 2/4 重新勾选后');
      const orderS2Back = await readTrayOrder(system);
      assertTrue(listEqual(orderS2Back.collapsable, orderS2.collapsable) && listEqual(orderS2Back.pinned, orderS2.pinned),
        `步骤 2/4：重新勾选后插件位置发生变化（插件排序配置被改写：collapsable ${orderS2Back.collapsable.join(',')} / 初始 ${orderS2.collapsable.join(',')}）`);
      assertEqual(keptCount(layoutS2.centers, layoutS2Back.centers), layoutS2.centers.length,
        `步骤 2/4：重新勾选后有图标槽位缺失（取消勾选前 ${layoutS2.centers.join('/')}，重新勾选后 ${layoutS2Back.centers.join('/')}）`);
      await captureRow(system, ROW_NOW);
      const sadS2 = await cellSads(system, ROW_BASE, ROW_NOW, traySlots(layoutS2.centers));
      assertTrue(maxSad(sadS2) <= SAME_TOL,
        `步骤 2/4：重新勾选后任务栏插件图标未回到拖动驻留的位置（逐格像素差 ${sadS2.join('/')}）`);
      console.log(`  - 步骤 2/4：插件依次重新展现（图标 ${layoutS2Off.centers.length} → ${layoutS2Back.centers.length} 个），排序配置与取消勾选前完全一致，逐格像素差最大 ${maxSad(sadS2)}（即图标位置完全一致）`);
      await agent.recordToReport('步骤 2：按随机顺序重新勾选上述插件', {
        content: `按与取消勾选不同的随机顺序重新勾选 ${RECHECK_ORDER_1.map((name) => displayOf(name)).join('、')}；图标数量恢复到 ${layoutS2Back.centers.length} 个，`
          + `任务栏插件排序配置（collapsableSurfaceIds / pinnedSurfaceIds）与取消勾选前逐项一致，整行逐格像素差最大 ${maxSad(sadS2)}，`
          + '即插件依次同步展现后仍保持在拖动驻留的位置。',
      });

      // ── 步骤 3：在插件区多次拖动不同图标互换位置 ──
      console.log('[步骤 3/4] 在任务栏插件区多次拖动不同图标互换位置');
      const layoutS3 = await captureLayout(system, '步骤 3/4 拖动前');
      await captureRow(system, ROW_PREV);
      let orderS3 = await readTrayOrder(system);
      assertTrue(layoutS3.centers.length >= 6, `步骤 3/4：任务栏插件区图标数量异常（${layoutS3.centers.length} 个）`);
      const dragPlans = [
        { from: layoutS3.centers[0], to: layoutS3.centers[2], label: '第 1 次拖动（最左侧图标 → 右侧第 3 个图标位）' },
        { from: layoutS3.centers[1], to: layoutS3.centers[3], label: '第 2 次拖动（左侧第 2 个图标 → 右侧第 4 个图标位）' },
      ];
      let movedCount = 0;
      for (let index = 0; index < dragPlans.length; index += 1) {
        const plan = dragPlans[index];
        const orderBeforeDrag = orderS3;
        let changed = false;
        for (let attempt = 1; attempt <= 3 && !changed; attempt += 1) {
          await dragIcon(system, plan.from, plan.to);
          await captureRow(system, ROW_NOW);
          const sad = await cellSads(system, ROW_PREV, ROW_NOW, traySlots(layoutS3.centers));
          const orderNow = await readTrayOrder(system);
          const orderChanged = !(listEqual(orderNow.collapsable, orderBeforeDrag.collapsable) && listEqual(orderNow.pinned, orderBeforeDrag.pinned));
          changed = orderChanged && maxSad(sad) > CHANGE_MIN;
          console.log(`  - 步骤 3/4：${plan.label}，第 ${attempt} 次拖动后排序配置${orderChanged ? '已变化' : '未变化'}，逐格像素差最大 ${maxSad(sad)}`);
          if (changed) {
            orderS3 = orderNow;
            movedCount += 1;
            await system.exec(`cp ${ROW_NOW} ${ROW_PREV}`);
          }
        }
        assertTrue(changed, `步骤 3/4：${plan.label} 未生效（排序配置或任务栏画面没有变化）`);
        const layoutNow = await waitForLayout(system, (count) => count === layoutS3.centers.length, `步骤 3/4 第 ${index + 1} 次拖动后`);
        assertEqual(keptCount(layoutS3.centers, layoutNow.centers), layoutS3.centers.length,
          `步骤 3/4：拖动后出现图标槽位缺失（拖动前 ${layoutS3.centers.join('/')}，拖动后 ${layoutNow.centers.join('/')}）`);
      }
      // 拖动后三个插件必须仍然驻留，且位置（排序配置顺序）已改变
      const orderAfterDrag = await readTrayOrder(system);
      for (const dragCase of DRAG_CASES) {
        assertTrue(orderAfterDrag.hidden.indexOf(surfaceIdOf(dragCase)) === -1, `步骤 3/4：拖动后 ${dragCase.display} 插件丢失（变为未驻留）`);
      }
      const dragSpots = DRAG_CASES.map((dragCase) => ({ name: dragCase.plugin, display: dragCase.display, ...findSurface(orderAfterDrag, surfaceIdOf(dragCase)) }));
      const ltrAfterDrag = dragSpots.slice().sort((a, b) => a.index - b.index).map((spot) => spot.name);
      console.log(`  - 步骤 3/4：${movedCount} 次拖动均生效，插件图标更换位置后显示正常；当前插件区顺序（从左到右）${ltrAfterDrag.map((name) => displayOf(name)).join('、')}`);
      await agent.recordToReport('步骤 3：在插件区多次拖动不同图标互换位置', {
        content: `在任务栏插件区按住图标拖动 ${movedCount} 次（每次落点取右侧相邻的图标位）互换位置；每次拖动后任务栏插件排序配置都同步更新、整行逐格像素差最大超过 ${CHANGE_MIN}（画面确有变化），`
          + `图标数量保持 ${layoutS3.centers.length} 个、没有图标丢失；拖动后插件区从左到右为 ${ltrAfterDrag.map((name) => displayOf(name)).join('、')}，图标更换位置显示正常。`,
      });

      // ── 步骤 4：再次取消勾选，再按随机顺序重新勾选，保持最近拖动后的位置 ──
      const recheckOrder2 = [ltrAfterDrag[1], ltrAfterDrag[2], ltrAfterDrag[0]];
      assertFalse(listEqual(recheckOrder2, ltrAfterDrag),
        '步骤 4/4：重新勾选顺序与图标当前从左到右顺序相同，无法验证"非从左到右"');
      console.log(`[步骤 4/4] 再次取消勾选 ${UNCHECK_ORDER_2.join('、')}，再按 ${recheckOrder2.map((name) => displayOf(name)).join('、')}（与拖动后从左到右顺序不同）重新勾选`);
      const layoutS4 = await captureLayout(system, '步骤 4/4 取消勾选前');
      await captureRow(system, ROW_BASE);
      const orderS4 = await readTrayOrder(system);
      await uncheckGroup(system, UNCHECK_ORDER_2, '步骤 4/4');
      const layoutS4Off = await waitForLayout(system, (count) => count <= layoutS4.centers.length - 2, '步骤 4/4 取消勾选后');
      await captureRow(system, ROW_NOW);
      const sadS4Off = await cellSads(system, ROW_BASE, ROW_NOW, traySlots(layoutS4.centers));
      assertTrue(maxSad(sadS4Off) > CHANGE_MIN, `步骤 4/4：取消勾选后任务栏插件图标未同步消失（逐格像素差 ${sadS4Off.join('/')}）`);
      console.log(`  - 步骤 4/4：${UNCHECK_ORDER_2.length} 个插件项再次全部取消勾选，任务栏对应图标同步消失（${layoutS4.centers.length} → ${layoutS4Off.centers.length} 个）`);
      await agent.recordToReport('步骤 4：再次在“插件区域”中取消勾选上述插件', {
        content: `再次在控制中心-个性化-桌面和任务栏-插件区域页面取消勾选 ${UNCHECK_ORDER_2.map((name) => displayOf(name)).join('、')}；`
          + `任务栏插件区图标由 ${layoutS4.centers.length} 个减少到 ${layoutS4Off.centers.length} 个，对应图标即时同步消失（逐格像素差最大 ${maxSad(sadS4Off)}）。`,
      });

      await recheckGroup(system, recheckOrder2, '步骤 4/4');
      const layoutS4Back = await waitForLayout(system, (count) => count >= layoutS4.centers.length, '步骤 4/4 重新勾选后');
      const orderS4Back = await readTrayOrder(system);
      assertTrue(listEqual(orderS4Back.collapsable, orderS4.collapsable) && listEqual(orderS4Back.pinned, orderS4.pinned),
        `步骤 4/4：重新勾选后插件未保持最近拖动后的位置（插件排序配置被改写：collapsable ${orderS4Back.collapsable.join(',')} / 拖动后 ${orderS4.collapsable.join(',')}）`);
      assertEqual(keptCount(layoutS4.centers, layoutS4Back.centers), layoutS4.centers.length,
        `步骤 4/4：重新勾选后有图标槽位缺失（取消勾选前 ${layoutS4.centers.join('/')}，重新勾选后 ${layoutS4Back.centers.join('/')}）`);
      await captureRow(system, ROW_NOW);
      const sadS4 = await cellSads(system, ROW_BASE, ROW_NOW, traySlots(layoutS4.centers));
      assertTrue(maxSad(sadS4) <= SAME_TOL,
        `步骤 4/4：重新勾选后任务栏插件图标未回到最近拖动后的位置（逐格像素差 ${sadS4.join('/')}）`);
      // 再次确认"非从左到右的先后顺序"：重新勾选顺序与拖动后从左到右顺序不同，但最终位置一致
      const finalSpots = DRAG_CASES.map((dragCase) => ({ name: dragCase.plugin, display: dragCase.display, ...findSurface(orderS4Back, surfaceIdOf(dragCase)) }));
      const finalLtr = finalSpots.slice().sort((a, b) => a.index - b.index).map((spot) => spot.name);
      assertTrue(listEqual(finalLtr, ltrAfterDrag), `步骤 4/4：重新勾选后插件相互顺序发生变化（期望 ${ltrAfterDrag.map((name) => displayOf(name)).join('、')}，实际 ${finalLtr.map((name) => displayOf(name)).join('、')}）`);
      assertFalse(listEqual(recheckOrder2, finalLtr), '步骤 4/4：重新勾选顺序与最终从左到右顺序相同，未体现"非从左到右的先后顺序"');
      console.log(`  - 步骤 4/4：插件按 ${recheckOrder2.map((name) => displayOf(name)).join('、')} 依次重新展现，最终从左到右仍为 ${finalLtr.map((name) => displayOf(name)).join('、')}（保持最近拖动后的位置，逐格像素差最大 ${maxSad(sadS4)}）`);
      await agent.recordToReport('步骤 4：再次按随机顺序重新勾选上述插件', {
        content: `按 ${recheckOrder2.map((name) => displayOf(name)).join('、')} 的顺序（与拖动后从左到右顺序 ${finalLtr.map((name) => displayOf(name)).join('、')} 不同）重新勾选；`
          + `图标数量恢复到 ${layoutS4Back.centers.length} 个，插件排序配置与最近一次拖动后逐项一致，整行逐格像素差最大 ${maxSad(sadS4)}，`
          + '即插件依次同步展现后保持最近拖动后的位置，而不是按勾选先后从左到右排列。',
      });

      // 最终视觉确认：位置关系由排序配置 + 逐格像素差断言保证，"间距均匀/没有异常空位"改用
      // 像素边缘间距确定性校验；AI 只断言它稳定能判的「时间日期两行文本」——
      // 16px 托盘图标它判不准，写"包含电池/蓝牙"反而会以"没看到蓝牙"为由误判 false。
      await parkMouse(system);
      await sleep(800);
      const finalIcons = await readDockIcons(system);
      assertPluginSpacing(finalIcons.area, '任务栏插件区最终状态');
      let visualOk = false;
      for (let attempt = 1; attempt <= 2 && !visualOk; attempt += 1) {
        try {
          await agent.aiAssert('屏幕底部任务栏最右侧显示两行完整文本：上一行是时间（形如 12:17），'
            + '下一行是日期（形如 2026/11/12）', { deepThink: true });
          visualOk = true;
        } catch (err) {
          console.log(`  - 第 ${attempt} 次视觉确认未通过（${String(err).slice(0, 100)}），重试`);
          await sleep(1200);
        }
      }
      assertTrue(visualOk, '视觉确认失败：任务栏插件区图标显示异常');
      console.log('  - 拖拽驻留 + 两轮取消/随机重新勾选 + 多次拖动换位后，插件仍显示在最近拖动后的位置，显示正常');
      console.log('========== 用例执行结束 ==========');
    } catch (err) {
      // 把失败信息也写进 HTML 报告：assertTrue/assertEqual 默认只写 .log，报告里看不到
      try {
        const message = err instanceof Error ? err.message : String(err);
        const stack = err instanceof Error ? (err.stack || '') : '';
        const shot = await device.screenshotBase64();
        await agent.recordToReport('❌ 断言失败', {
          content: `用例执行失败：${message}\n\n${stack}`,
          screenshots: [
            { base64: shot, description: '断言失败时的屏幕' },
          ],
        });
      } catch (reportErr) {
        console.log(`  - 失败信息写入 HTML 报告失败：${String(reportErr).slice(0, 160)}`);
      }
      throw err;
    }
  }, { timeout: 600000, tags: ['1504091', 'level4'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    await system.exec('xdotool key Escape');
    await sleep(600);
    await moveMouse(system, 960, 360, 500);
    // 0) 先收起快捷面板，避免残留弹层
    const panel = await readPanel(system);
    if (panel.open) {
      await moveMouse(system, 700, 300, 300);
      await system.exec('xdotool click 1');
      await sleep(600);
    }
    // 1) 按进入用例前的插件勾选集合严格还原
    let restored = 0;
    const items = await readPlugins(system);
    for (const item of items) {
      const inOrigin = originVisible.indexOf(item.itemKey) !== -1;
      if (inOrigin && !item.visible) {
        await setPluginVisible(system, item, true);
        restored += 1;
      } else if (!inOrigin && item.visible) {
        await setPluginVisible(system, item, false);
        restored += 1;
      }
    }
    if (restored > 0) {
      await sleep(2500);
    }
    const after = await readPlugins(system);
    console.log(`  - 已还原插件区域勾选状态（改动 ${restored} 项）：${visibleNames(after).length} 个插件项处于勾选（${visibleNames(after).join('、')}）`);
    // 2) 拖拽会改写插件排序配置，写回进入用例前的顺序并重启 dde-shell 让内存与配置一致
    const orderNow = await readTrayOrder(system);
    const orderDirty = !listEqual(orderNow.collapsable, originOrder.collapsable)
      || !listEqual(orderNow.pinned, originOrder.pinned)
      || !setEqual(orderNow.hidden, originOrder.hidden);
    if (orderDirty) {
      await writeTrayList(system, 'collapsableSurfaceIds', originOrder.collapsable);
      await writeTrayList(system, 'pinnedSurfaceIds', originOrder.pinned);
      await writeTrayList(system, 'hiddenSurfaceIds', originOrder.hidden);
      console.log('  - 已写回进入用例前的插件排序/驻留配置，重启 dde-shell 使其生效');
      await system.exec('systemctl --user restart dde-shell@DDE');
      await sleep(12000);
      for (let attempt = 1; attempt <= 10; attempt += 1) {
        try {
          const checkItems = await readPlugins(system);
          if (checkItems.length > 0) {
            break;
          }
        } catch (err) {
          console.log(`  - dde-shell 重启后第 ${attempt} 次读取插件列表失败，继续等待`);
        }
        await sleep(1500);
      }
      // dde-shell 起来后会用自己的内存模型把 collapsableSurfaceIds 再落盘一次，未驻留插件之间的先后可能被重排
      // （实测 dnd-mode 被移回 battery 之后），因此在重启稳定后再补写一次
      const orderAfterRestart = await readTrayOrder(system);
      if (!listEqual(orderAfterRestart.collapsable, originOrder.collapsable)) {
        await writeTrayList(system, 'collapsableSurfaceIds', originOrder.collapsable);
        await sleep(2000);
        console.log('  - dde-shell 重启后重排了 collapsable，已再次写回进入用例前的顺序');
      }
    } else {
      console.log('  - 插件排序/驻留配置未变化，无需写回');
    }
    // 2b) dde-shell 重启后会按自己的内存模型把 collapsable 里的插件重新点亮（2026-11-16 实测：重启后
    //     dde-brightness / eye-comfort-mode / notification / onboard / airplane-mode / system-monitor
    //     六个本应未驻留的插件又变成已勾选），所以在重启稳定后再按初始勾选集合核对一遍、不一致就补写。
    for (let round = 1; round <= 3; round += 1) {
      const now = await readPlugins(system);
      const needOn = now.filter((item) => originVisible.indexOf(item.itemKey) !== -1 && !item.visible);
      const needOff = now.filter((item) => originVisible.indexOf(item.itemKey) === -1 && item.visible);
      if (needOn.length === 0 && needOff.length === 0) {
        if (round > 1) {
          console.log(`  - 重启后插件勾选集合已补写还原（第 ${round - 1} 轮补写后一致）`);
        }
        break;
      }
      console.log(`  - 重启后插件勾选集合与初始不一致（应勾选 ${needOn.map((item) => item.name).join('、') || '无'}；`
        + `应取消 ${needOff.map((item) => item.name).join('、') || '无'}），第 ${round} 轮补写`);
      // 逐项写（写入之间有间隔，避免同一份勾选列表的"读-改-写"互相覆盖），下一轮再核对
      for (const item of needOn) {
        await setPluginVisible(system, item, true);
        await sleep(700);
      }
      for (const item of needOff) {
        await setPluginVisible(system, item, false);
        await sleep(700);
      }
      await sleep(1500);
    }
    // 3) 蓝牙开关保持开启（初始环境状态）
    if ((await readBluetoothPower(system)) === 'no') {
      await system.exec('bluetoothctl power on');
      await sleep(1500);
      console.log('  - 蓝牙开关已保持开启');
    }
    // 4) 亮度若被拖拽改动则还原
    const brightnessNow = await readBrightness(system);
    if (brightnessBefore && brightnessNow !== brightnessBefore) {
      console.log(`  - 亮度被改动（${brightnessBefore} → ${brightnessNow}），尝试还原`);
      const matched = brightnessBefore.match(/"([^"]+)"\s+([\d.]+)/);
      if (matched) {
        await system.exec(`busctl --user set-property org.deepin.dde.Display1 /org/deepin/dde/Display1 org.deepin.dde.Display1 Brightness a{sd} 1 "${matched[1]}" ${matched[2]}`);
        await sleep(800);
      }
      console.log(`  - 还原后亮度: ${await readBrightness(system)}`);
    } else {
      console.log('  - 亮度未变化，无需还原');
    }
    await parkMouse(system);
    await sleep(1200);
    // 5) 环境还原校验数据
    const finalItems = await readPlugins(system);
    const finalKeys = finalItems.filter((item) => item.visible).map((item) => item.itemKey).sort().join('、');
    const originKeys = originVisible.slice().sort().join('、');
    const finalOrder = await readTrayOrder(system);
    const finalLayout = await readDockIcons(system);
    // collapsable 里既有"已驻留（勾选）"插件也有未驻留插件：未驻留插件的先后不体现在界面上，而且 dde-shell
    // 重启后会按内存模型重排它们（实测写回配置 + 重启后 dnd-mode 仍被移回 battery 之后）。所以这里严格比对
    // "已驻留插件的相对顺序"，未驻留插件造成的差异只记日志，避免拿一个界面上不存在的差异判还原失败。
    const surfaceOf = (item) => `${item.name}::${item.itemKey}`;
    const visibleOrderOf = (list) => list.filter((value) => {
      const matched = finalItems.filter((item) => surfaceOf(item) === value)[0];
      return Boolean(matched) && originVisible.indexOf(matched.itemKey) !== -1;
    });
    const finalVisibleOrder = visibleOrderOf(finalOrder.collapsable);
    const originVisibleOrder = visibleOrderOf(originOrder.collapsable);
    const collapsableOk = listEqual(finalVisibleOrder, originVisibleOrder);
    if (!listEqual(finalOrder.collapsable, originOrder.collapsable)) {
      console.log(`  - 注：collapsable 中未驻留插件的先后与进入用例前不同（不影响界面）：当前 ${finalOrder.collapsable.join(',')} / 初始 ${originOrder.collapsable.join(',')}`);
    }
    console.log(`  - 环境还原校验：插件勾选 ${finalKeys === originKeys ? '与进入用例前一致' : '与进入用例前不一致'}；`
      + `排序配置 collapsable（已驻留插件顺序）${collapsableOk ? '一致' : '不一致'}、pinned ${listEqual(finalOrder.pinned, originOrder.pinned) ? '一致' : '不一致'}、`
      + `未驻留集合 ${setEqual(finalOrder.hidden, originOrder.hidden) ? '一致' : '不一致'}；图标 ${finalLayout.centers.length} 个（${finalLayout.centers.join('/')}）`);
    // 6) 先清理现场，再断言（保证失败也不会留下窗口和临时文件）
    const ccLeft = await closeControlCenter(system);
    console.log(`  - 已关闭控制中心（残留可见窗口 ${ccLeft} 个）`);
    await system.exec(`rm -f ${ROW_BASE} ${ROW_PREV} ${ROW_NOW}`);
    assertTrue(ccLeft === 0, `环境还原失败：控制中心窗口未关闭（残留 ${ccLeft} 个）`);
    assertTrue(finalKeys === originKeys, `环境还原失败：插件勾选状态未回到初始值（当前 ${finalKeys} / 初始 ${originKeys}）`);
    assertTrue(collapsableOk, `环境还原失败：已驻留插件在 collapsable 中的先后顺序未回到初始值（当前 ${finalVisibleOrder.join(',')} / 初始 ${originVisibleOrder.join(',')}）`);
    assertTrue(listEqual(finalOrder.pinned, originOrder.pinned), `环境还原失败：插件顺序（pinned）未回到初始值（当前 ${finalOrder.pinned.join(',')} / 初始 ${originOrder.pinned.join(',')}）`);
    assertTrue(setEqual(finalOrder.hidden, originOrder.hidden), `环境还原失败：未驻留插件集合未回到初始值（当前 ${finalOrder.hidden.join(',')} / 初始 ${originOrder.hidden.join(',')}）`);
    assertEqual(keptCount(baselineCenters, finalLayout.centers), baselineCenters.length, `环境还原失败：任务栏插件区布局未回到初始状态（初始 ${baselineCenters.join('/')}，当前 ${finalLayout.centers.join('/')}）`);
    assertTrue(sameCenters(baselineCenters, finalLayout.centers), `环境还原失败：任务栏插件区图标坐标与初始不一致（初始 ${baselineCenters.join('/')}，当前 ${finalLayout.centers.join('/')}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
