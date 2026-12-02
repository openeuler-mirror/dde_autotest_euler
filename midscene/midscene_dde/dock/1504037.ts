/**
 * 用例 PMSID: 1504037
 * 用例标题: 【任务栏】【插件区域】拖动快捷面板插件图标到任务栏插件区后，个性化插件区域图标项自动同步勾选
 * 生成时间: 2026-11-03 19:50:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：勾选状态以 Dock1 plugins() 为权威（与插件区域开关同源），图标是否出现按暗色像素聚类增量判定
// （阈值 170，120 会漏浅灰图标；蓝牙图标取决于 Powered=yes）；面板磁贴 Drag.Automatic 需按下→停 800ms→分段移动→
// 停顿→松开（停顿不足会变点击），落点 dock.w-235，避开飞行模式；命令禁 $(...)/$变量，xdotool 拆两次调用。

describe('1504037-【任务栏】【插件区域】拖动快捷面板插件图标到任务栏插件区后，个性化插件区域图标项自动同步勾选', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  // 复用 common/network-common.js 的通用定位工具（aiLocate + 坐标还原 + 重试，ESM 需 await import）
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;

  const VOLUME_ICON_PROMPT = '任务栏托盘区域里的音量图标（喇叭形状，位于时间日期左侧）';
  // 用例四类插件图标在本版本对应的面板入口
  // expectIcon: 该插件驻留后是否会在任务栏画出图标。'auto' 表示运行时判定——
  // 蓝牙只有开关开启（bluetoothctl show 的 Powered=yes）时才渲染图标，无适配器/开关关闭时不渲染，
  // 此时只校验「插件项同步勾选」，不做图标数量增量校验。
  const DRAG_CASES = [
    { plugin: 'bluetooth', itemKey: 'bluetooth-item-key', tilePrompt: '快捷面板右上角的"蓝牙"卡片', label: '蓝牙插件（大图标类）', expectIcon: 'auto' },
    { plugin: 'dnd-mode', itemKey: 'dnd-mode-key', tilePrompt: '快捷面板里的"勿扰模式"功能图标（月亮图标）', label: '勿扰模式插件（开关类）', expectIcon: true },
    { plugin: 'clipboard', itemKey: 'clipboard-key', tilePrompt: '快捷面板里的"剪贴板"功能图标', label: '剪贴板插件（功能类）', expectIcon: true },
    { plugin: 'dde-brightness', itemKey: 'dde-brightness', tilePrompt: '快捷面板里亮度调节行最左侧的太阳图标', label: '亮度插件（调节类）', expectIcon: true },
  ];

  // hover 底色取样区（AI 定位自校验）
  const PATCH_W = 22;
  const PATCH_H = 8;
  const PATCH_DX = -11;
  const PATCH_DY = 8;
  const HOVER_DROP = 20;

  let net = null;
  let originVisible = []; // 进入用例前的插件勾选状态（itemKey）
  let changedPlugins = []; // 本用例改动的插件项
  let brightnessBefore = ''; // 亮度初始值（拖拽调节类时防止被改）

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ── 工具函数：读取蓝牙开关状态（有适配器返回 yes/no，无适配器返回 unknown）──
  const readBluetoothPower = async (system) => {
    const result = await system.exec('timeout 8 bluetoothctl show 2>/dev/null');
    const matched = String(result.stdout || '').match(/Powered:\s*(yes|no)/);
    return matched ? matched[1] : 'unknown';
  };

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

  // ── 工具函数：勾选/取消勾选插件项（等同控制中心-个性化-任务栏-插件区域开关）──
  const setPluginVisible = async (system, item, visible) => {
    await system.exec(`${dockCmd} setItemOnDock ssb ${item.settingKey} ${item.itemKey} ${visible ? 'true' : 'false'}`);
  };

  // ── 工具函数：轮询等待插件项勾选状态 ──
  const waitPluginState = async (system, pluginName, visible, stage, timeoutMs = 4000) => {
    const start = Date.now();
    let items = [];
    while (Date.now() - start <= timeoutMs) {
      items = await readPlugins(system);
      const target = items.filter((item) => item.name === pluginName)[0];
      if (target && target.visible === visible) {
        return items;
      }
      await sleep(200);
    }
    return items;
  };

  // ── 工具函数：鼠标移动/移出任务栏 ──
  const moveMouse = async (system, x, y, waitMs = 500) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    await moveMouse(system, 960, 360, 400);
  };

  // ── 工具函数：读取区域平均亮度（AI 定位自校验用）──
  const readLuma = async (system, x, y) => {
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${PATCH_W}x${PATCH_H} -i :0+${x},${y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "import sys;d=sys.stdin.buffer.read();print(round(sum(d)/len(d)) if d else -1)"`);
    return parseFloat(String(result.stdout || '-1').trim());
  };

  // ── 工具函数：定位元素（hover 底色自校验；preferredPoint 可复用上次坐标）──
  // allowNoHover: 面板内的磁贴 hover 时没有底色变化，允许「亮度基本不变」通过；任务栏图标必须看到底色变化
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
    for (let attempt = 1; attempt <= 3; attempt++) {
      const point = await net.locatePointOnScreen(agent, { system }, prompt, 1);
      if (!point) {
        console.log(`  - 第 ${attempt} 次定位${label}失败，重试`);
        continue;
      }
      await moveMouse(system, 900, 300, 700);
      const baseline = await readLuma(system, point[0] + PATCH_DX, point[1] + PATCH_DY);
      await moveMouse(system, point[0], point[1], 800);
      const hovered = await readLuma(system, point[0] + PATCH_DX, point[1] + PATCH_DY);
      // 面板内磁贴没有 hover 底色变化，允许「无变化」通过（亮度接近即视为找到）
      const noHoverBg = Math.abs(baseline - hovered) <= 6;
      if (baseline - hovered >= HOVER_DROP || (allowNoHover && noHoverBg)) {
        console.log(`  - ${label}定位成功（${point[0]}, ${point[1]}）：基线亮度 ${Math.round(baseline)}，悬停亮度 ${Math.round(hovered)}`);
        return point;
      }
      console.log(`  - 第 ${attempt} 次定位${label}未通过悬停自校验（基线 ${Math.round(baseline)}，悬停 ${Math.round(hovered)}），重试`);
    }
    throw new Error(`无法定位${label}`);
  };

  // ── 工具函数：读取任务栏几何 ──
  const readDockGeom = async (system) => {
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
    return { x: read('X'), y: read('Y'), w: read('WIDTH') || 1920, h: read('HEIGHT') || 48 };
  };

  // ── 工具函数：抓任务栏一行，按暗色像素聚类出图标位置 ──
  const readDockIcons = async (system) => {
    const geom = await readDockGeom(system);
    // 暗色阈值取 170：任务栏里的浅灰图标（如勿扰模式的月亮、亮度图标）在 120 阈值下会被漏掉，
    // 实测 170 阈值下每新增一个插件图标簇数正好 +1（120/150 会漏、185+ 会把相邻图标拆开）。
    const py = `import sys,itertools;W=${geom.w};H=${geom.h};d=sys.stdin.buffer.read();cols=[sum(1 for y in range(H) if d[y*W+x]<170) for x in range(W)];cov=set();[cov.update(range(x,x+5)) for x in range(W) if cols[x]>=2];idx=sorted(cov);runs=[list(g) for _,g in itertools.groupby(idx,key=lambda x,c=itertools.count():x-next(c))];print(*(str(r[0]+(len(r)-1)//2) for r in runs))`;
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "${py}"`);
    const centers = String(result.stdout || '').trim().split(/\s+/).filter(Boolean)
      .map((s) => parseInt(s, 10)).filter((n) => n >= geom.w / 2);
    return { geom, centers };
  };

  // ── 工具函数：快捷面板是否打开（面板是独立窗口 dde-shell/panelpopup，330x470）──
  const readPanel = async (system) => {
    const found = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelpopup" 2>/dev/null');
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      return { open: false };
    }
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const geoText = String(geo.stdout || '');
    const wm = geoText.match(/WIDTH=(\d+)/);
    const hm = geoText.match(/HEIGHT=(\d+)/);
    const w = wm ? parseInt(wm[1], 10) : 0;
    const h = hm ? parseInt(hm[1], 10) : 0;
    return { open: w > 100 && h > 100, w, h };
  };

  // ── 工具函数：打开快捷面板（音量图标是入口；先点空白关掉可能残留的面板）──
  const openQuickPanel = async (agent, system, stage, volumePoint) => {
    await moveMouse(system, 700, 300, 400);
    await system.exec('xdotool click 1');
    await sleep(900);
    await moveMouse(system, 700, 300, 400);
    const volume = await locatePoint(agent, system, VOLUME_ICON_PROMPT, '音量图标（快捷面板入口）', volumePoint);
    await moveMouse(system, volume[0], volume[1], 500);
    await system.exec('xdotool click 1');
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      const panel = await readPanel(system);
      if (panel.open) {
        console.log(`  - ${stage}：快捷面板已打开（${panel.w}x${panel.h}）`);
        return volume;
      }
      await sleep(400);
    }
    throw new Error(`${stage}：点击音量图标后快捷面板未打开`);
  };

  // ── 工具函数：把面板磁贴拖到任务栏插件区（Qt Drag.Automatic：按住停顿再移动）──
  const dragTileToDock = async (system, from, to, stage, label) => {
    await moveMouse(system, from[0], from[1], 500);
    await system.exec('xdotool mousedown 1');
    await sleep(800);
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
      const x = Math.round(from[0] + ((to[0] - from[0]) * i) / steps);
      const y = Math.round(from[1] + ((to[1] - from[1]) * i) / steps);
      await system.exec(`xdotool mousemove ${x} ${y}`);
      await sleep(30);
    }
    await sleep(600);
    await system.exec('xdotool mouseup 1');
    await sleep(2000);
    console.log(`  - ${stage}：${label}已拖拽到任务栏插件区（落点 ${to[0]},${to[1]}）`);
  };

  // ── 工具函数：确保快捷面板打开并定位待拖动磁贴（定位后若面板被关掉则重开重试）──
  const prepareTileDrag = async (agent, system, dragCase, stage, volumePoint) => {
    for (let attempt = 1; attempt <= 2; attempt++) {
      let point = volumePoint;
      const panel = await readPanel(system);
      if (!panel.open) {
        point = await openQuickPanel(agent, system, stage, point);
      }
      const tilePoint = await locatePoint(agent, system, dragCase.tilePrompt, dragCase.label, null, { allowNoHover: true });
      if ((await readPanel(system)).open) {
        return { tilePoint, volumePoint: point };
      }
      console.log(`  - ${stage}：定位${dragCase.label}后快捷面板被关闭，重新打开重试`);
    }
    throw new Error(`${stage}：无法在快捷面板打开状态下定位${dragCase.label}`);
  };

  // ── 工具函数：读取亮度（调节类拖拽后确认未被改动）──
  const readBrightness = async (system) => {
    const result = await system.exec('busctl --user get-property org.deepin.dde.Display1 /org/deepin/dde/Display1 org.deepin.dde.Display1 Brightness 2>/dev/null');
    return String(result.stdout || '').trim();
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    const items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个（${visibleNames(items).join('、')}）`);
    brightnessBefore = await readBrightness(system);
    console.log(`  - 当前亮度: ${brightnessBefore}`);
    // 前置条件：四个待拖动插件默认未在任务栏插件区展示
    for (const dragCase of DRAG_CASES) {
      const target = items.filter((item) => item.name === dragCase.plugin)[0];
      if (!target) {
        throw new Error(`插件区域中找不到 ${dragCase.plugin} 插件项，环境异常`);
      }
      if (target.visible) {
        await setPluginVisible(system, target, false);
        await sleep(1200);
        console.log(`  - 前置条件：${dragCase.label} 原本已驻留，已取消勾选`);
      }
    }
    const after = await readPlugins(system);
    const stillVisible = DRAG_CASES.filter((dragCase) => visibleNames(after).indexOf(dragCase.plugin) !== -1).map((dragCase) => dragCase.plugin);
    assertTrue(stillVisible.length === 0, `前置条件准备失败：以下插件项仍在任务栏上（${stillVisible.join('、')}）`);
    assertTrue(visibleNames(after).indexOf('network') !== -1, '前置条件准备失败：网络插件项未驻留到任务栏');
    const dock = await readDockGeom(system);
    await parkMouse(system);
    const layout = await readDockIcons(system);
    console.log(`  - 任务栏几何 ${dock.w}x${dock.h}+${dock.x}+${dock.y}，右半区可见图标 ${layout.centers.length} 个`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1504037-【任务栏】【插件区域】拖动快捷面板插件图标到任务栏插件区后，个性化插件区域图标项自动同步勾选', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');
    const dockGeom = await readDockGeom(system);
    // 落点：任务栏右侧插件区（避开左侧驻留应用区与最右侧固定区）
    const dropPoint = [dockGeom.x + dockGeom.w - 235, dockGeom.y + Math.floor(dockGeom.h / 2)];
    let volumePoint = null;
    let panelAsserted = false;

    for (let index = 0; index < DRAG_CASES.length; index++) {
      const dragCase = DRAG_CASES[index];
      const stage = `步骤 ${index + 1}/${DRAG_CASES.length}`;
      console.log(`[${stage}] 拖动${dragCase.label}到任务栏插件区`);

      if (!panelAsserted) {
        // 第一步：打开快捷面板并做一次面板内容的视觉确认
        volumePoint = await openQuickPanel(agent, system, stage, volumePoint);
        await agent.aiAssert('快捷面板已打开，面板中可见"蓝牙""勿扰模式""剪贴板"等插件图标以及亮度、音量调节行', { deepThink: true });
        panelAsserted = true;
      }
      const prepared = await prepareTileDrag(agent, system, dragCase, stage, volumePoint);
      volumePoint = prepared.volumePoint;

      await parkMouse(system);
      const before = await readDockIcons(system);
      await dragTileToDock(system, prepared.tilePoint, dropPoint, stage, dragCase.label);
      const after = await waitPluginState(system, dragCase.plugin, true, stage);
      assertTrue(visibleNames(after).indexOf(dragCase.plugin) !== -1,
        `${stage}：拖动${dragCase.label}后 ${dragCase.plugin} 插件项未自动同步勾选（当前勾选: ${visibleNames(after).join('、')}）`);
      console.log(`  - ${stage}：控制中心-个性化-任务栏-插件区域中${dragCase.label}对应项已自动同步勾选`);
      if (dragCase.expectIcon === false || (dragCase.expectIcon === 'auto' && (await readBluetoothPower(system)) !== 'yes')) {
        // 蓝牙开关关闭/无适配器：插件项勾选后任务栏不渲染图标，此项只校验插件项勾选状态
        console.log(`  - ${stage}：蓝牙开关未开启（无适配器），${dragCase.label}驻留后不渲染任务栏图标，跳过图标数量校验`);
        continue;
      }
      await parkMouse(system);
      await sleep(600);
      const layout = await readDockIcons(system);
      assertEqual(layout.centers.length, before.centers.length + 1,
        `${stage}：拖动${dragCase.label}后任务栏未出现新图标（${before.centers.length} → ${layout.centers.length}）`);
      console.log(`  - ${stage}：任务栏插件区图标数 ${before.centers.length} → ${layout.centers.length}，图标已展示`);
    }

    // 最终视觉确认：拖入的插件图标已在任务栏插件区展示（蓝牙图标仅在开关开启时渲染，不在此断言内）
    await system.exec('xdotool click 1'); // 关掉快捷面板
    await sleep(800);
    await parkMouse(system);
    await agent.aiAssert('任务栏右侧插件区域显示勿扰模式（月亮形状）、剪贴板、亮度（太阳形状）等插件图标', { deepThink: true });
    console.log('  - 拖拽入任务栏的插件图标已展示，个性化插件项同步勾选');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1504037', 'level2', 'smoke'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 关掉快捷面板/菜单，鼠标移出任务栏
    await moveMouse(system, 700, 300, 400);
    await system.exec('xdotool click 1');
    await sleep(800);
    await parkMouse(system);
    const panel = await readPanel(system);
    if (panel.open) {
      await moveMouse(system, 700, 300, 300);
      await system.exec('xdotool click 1');
      await sleep(600);
    }
    // 按进入用例前的勾选状态还原插件区域
    const items = await readPlugins(system);
    let restored = 0;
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
      await sleep(2000);
    }
    const after = await readPlugins(system);
    console.log(`  - 已还原插件区域勾选状态（改动 ${restored} 项）：${visibleNames(after).length} 个插件项处于勾选（${visibleNames(after).join('、')}）`);
    // 亮度若被拖拽改动则还原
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
    // 环境还原校验：插件勾选状态必须回到进入用例前的状态
    const finalItems = await readPlugins(system);
    const finalKeys = finalItems.filter((item) => item.visible).map((item) => item.itemKey).sort().join('、');
    const originKeys = originVisible.slice().sort().join('、');
    console.log(`  - 环境还原校验：插件勾选 ${finalKeys === originKeys ? '与进入用例前一致' : '与进入用例前不一致'}`);
    assertTrue(finalKeys === originKeys, `环境还原失败：插件勾选状态未回到初始值（当前 ${finalKeys} / 初始 ${originKeys}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
