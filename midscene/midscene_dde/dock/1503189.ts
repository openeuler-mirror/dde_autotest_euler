/**
 * 用例 PMSID: 1503189
 * 用例标题: 【任务栏】【插件区域】【全局搜索】全局搜索插件图标左键点击打开全局搜索框
 * 生成时间: 2026-11-05 16:20:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：全局搜索框是 dde-grand-search 类的 760x68 窗口（水平居中、桌面偏上，输入后展开为 760x520），"可输入"用"输入
// 文字后窗口变高 + AI 确认文字出现"判定，开/关只按窗口映射状态与几何断言；面板磁贴点击后要求"面板消失 + 搜索框出现"同时
// 成立。用例步骤 3（多次快速点击图标）按要求不纳入本脚本，脚本执行用例步骤 1、2、4。
//
// 断言分工（实测结论）：AI 对"快捷面板"这个词指向不稳定 —— 曾把底部任务栏、搜索结果面板都当成"快捷面板"，
// 因此所有"某个弹层已关闭/不存在"的负向结论一律用窗口映射（xdotool search 的 panelpopup/panelmenu/dde-grand-search）
// 确定性证明，AI 只保留"搜索框在上方居中、框内有文字 uos、处于可输入状态"这类正向视觉确认。

describe('1503189-【任务栏】【插件区域】【全局搜索】全局搜索插件图标左键点击打开全局搜索框', () => {
  const caseDir = process.env.TESTCASE_DIR;
  // 复用 common/network-common.js 的通用定位工具（aiLocate + 坐标还原 + 重试，ESM 需 await import）
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;

  const VOLUME_ICON_PROMPT = '任务栏托盘区域里的音量图标（喇叭形状，位于时间日期左侧）';
  const SEARCH_ICON_PROMPT = '任务栏上的"全局搜索"图标（放大镜形状，位于最左侧启动器图标右边）';
  const SEARCH_TILE_PROMPT = '快捷面板里的"全局搜索"磁贴（放大镜图标，位于"护眼模式"右侧）';
  const SEARCH_WINDOW_TITLE = 'DDE Grand Search';
  const SEARCH_WINDOW_CLASS = 'dde-grand-search';

  // 同一个进程还会弹"搜索设置"窗口（696x529），用宽度区分：搜索框 760，设置窗口 696
  const BOX_MIN_W = 700;
  const BOX_MAX_W = 820;
  // 输入态高 68，输入文字后展开态高 520
  const BOX_INPUT_MIN_H = 40;
  const BOX_INPUT_MAX_H = 120;
  const BOX_EXPANDED_MIN_H = 200;

  // hover 底色取样区（AI 定位音量图标时自校验）
  const PATCH_W = 22;
  const PATCH_H = 8;
  const PATCH_DX = -11;
  const PATCH_DY = 8;
  const HOVER_DROP = 20;

  let net = null;
  let screen = { w: 1920, h: 1080 };
  let dockGeom = { x: 0, y: 1019, w: 1920, h: 61 };
  let baselineCenters = [];
  let volumePoint = null;
  let searchPoint = null;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ── 工具函数：鼠标移动 / 移出任务栏（避开悬浮提示和 hover 底色）──
  const moveMouse = async (system, x, y, waitMs = 600) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    // 桌面偏上空白处：既不在任务栏上，也不落在搜索框（y≥270）上
    await moveMouse(system, Math.floor(screen.w / 2), 150, 500);
  };

  const pressEscape = async (system, waitMs = 800) => {
    await system.exec('xdotool key Escape');
    await sleep(waitMs);
  };

  // ── 工具函数：点击任务栏图标（先把鼠标移开清掉悬浮提示，再快速落点到图标上左键）──
  const clickDockIcon = async (system, point) => {
    await parkMouse(system);
    await sleep(700);
    await moveMouse(system, point[0], point[1], 200);
    await system.exec('xdotool click 1');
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
    // 阈值 170：120 会漏掉浅灰图标，185 以上会把相邻图标拆成两个簇
    const py = `import sys,itertools;W=${geom.w};H=${geom.h};d=sys.stdin.buffer.read();cols=[sum(1 for y in range(H) if d[y*W+x]<170) for x in range(W)];cov=set();[cov.update(range(x,x+5)) for x in range(W) if cols[x]>=2];idx=sorted(cov);runs=[list(g) for _,g in itertools.groupby(idx,key=lambda x,c=itertools.count():x-next(c))];print(*(str(r[0]+(len(r)-1)//2) for r in runs))`;
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "${py}"`);
    // 只统计右侧托盘区（左半部分是应用图标，会随应用增减变化，与本用例无关）
    const centers = String(result.stdout || '').trim().split(/\s+/).filter(Boolean)
      .map((s) => parseInt(s, 10)).filter((n) => n >= geom.w / 2);
    return { geom, centers };
  };

  const captureLayout = async (system, label) => {
    await parkMouse(system);
    await sleep(700);
    const layout = await readDockIcons(system);
    console.log(`  - ${label}：任务栏托盘区图标 ${layout.centers.length} 个（${layout.centers.join('/')}）`);
    return layout;
  };

  // ── 工具函数：读取所有可见的 dde-grand-search 窗口（搜索框 / 搜索设置窗口同进程）──
  const readSearchWindows = async (system) => {
    const result = await system.exec(`xdotool search --onlyvisible --class ${SEARCH_WINDOW_CLASS} 2>/dev/null`);
    const ids = String(result.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const wins = [];
    for (const id of ids) {
      const geo = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
      const text = String(geo.stdout || '');
      const read = (key) => {
        const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
        return matched ? parseInt(matched[1], 10) : 0;
      };
      wins.push({ id, x: read('X'), y: read('Y'), w: read('WIDTH'), h: read('HEIGHT') });
    }
    return wins;
  };

  // ── 工具函数：全局搜索框状态（按宽度区分搜索框与搜索设置窗口）──
  const readSearchBox = async (system) => {
    const wins = await readSearchWindows(system);
    const box = wins.filter((win) => win.w >= BOX_MIN_W && win.w <= BOX_MAX_W)[0];
    if (!box) {
      return { open: false, others: wins.length, id: '', x: 0, y: 0, w: 0, h: 0 };
    }
    return { open: true, id: box.id, x: box.x, y: box.y, w: box.w, h: box.h, others: wins.length - 1 };
  };

  const waitSearchBox = async (system, expectOpen, stage, timeoutMs = 4000) => {
    const start = Date.now();
    let last; // 循环内会立即覆盖初值；不写字面量初值，避免 TS 把类型钉成 {open:boolean}
    while (Date.now() - start <= timeoutMs) {
      last = await readSearchBox(system);
      if (last.open === expectOpen) {
        return { elapsed: Date.now() - start, state: last };
      }
      await sleep(120);
    }
    throw new Error(`${stage}：全局搜索框未${expectOpen ? '弹出' : '消失'}（${timeoutMs}ms 内）`);
  };

  // ── 工具函数：断言搜索框已弹出且位置/尺寸符合"桌面偏上方、可输入"──
  const assertBoxOpened = async (system, stage, timeoutMs = 4000) => {
    const opened = await waitSearchBox(system, true, stage, timeoutMs);
    assertTrue(opened.state.w >= BOX_MIN_W && opened.state.w <= BOX_MAX_W,
      `${stage}：全局搜索框宽度异常（${opened.state.w}px，期望 ${BOX_MIN_W}~${BOX_MAX_W}）`);
    assertTrue(opened.state.h >= BOX_INPUT_MIN_H && opened.state.h <= BOX_INPUT_MAX_H,
      `${stage}：全局搜索框不是可输入的初始状态（高 ${opened.state.h}px，期望 ${BOX_INPUT_MIN_H}~${BOX_INPUT_MAX_H}）`);
    const centerDelta = Math.abs((opened.state.x + opened.state.w / 2) - screen.w / 2);
    assertTrue(centerDelta <= 60,
      `${stage}：全局搜索框未水平居中（框中心 ${opened.state.x + opened.state.w / 2}，屏幕中心 ${screen.w / 2}）`);
    assertTrue(opened.state.y >= 0 && opened.state.y <= screen.h / 2,
      `${stage}：全局搜索框未显示在桌面偏上方（y=${opened.state.y}）`);
    console.log(`  - ${stage}：全局搜索框已弹出（${opened.elapsed}ms，${opened.state.w}x${opened.state.h}+${opened.state.x}+${opened.state.y}）`);
    return opened;
  };

  // ── 工具函数：往搜索框输入文字，用"框体展开（出现结果列表）"证明处于可输入状态 ──
  const typeIntoBox = async (system, text, stage) => {
    await system.exec(`xdotool type --delay 50 "${text}"`);
    await sleep(1300);
    const state = await readSearchBox(system);
    assertTrue(state.open, `${stage}：输入文字后全局搜索框消失了`);
    assertTrue(state.h >= BOX_EXPANDED_MIN_H,
      `${stage}：输入"${text}"后搜索框未展开出结果（高 ${state.h}px，期望 ≥${BOX_EXPANDED_MIN_H}px），可能无法输入`);
    console.log(`  - ${stage}：输入"${text}"后搜索框展开（${state.w}x${state.h}），处于可输入状态`);
    return state;
  };

  // ── 工具函数：快捷面板是否打开（dde-shell/panelpopup；展开态实测 330x470，关闭态可能以 10x10 残窗存在，按尺寸判定）──
  const readPanel = async (system) => {
    const found = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelpopup" 2>/dev/null');
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      return { open: false, w: 0, h: 0 };
    }
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const text = String(geo.stdout || '');
    const w = text.match(/WIDTH=(\d+)/);
    const h = text.match(/HEIGHT=(\d+)/);
    const width = w ? parseInt(w[1], 10) : 0;
    const height = h ? parseInt(h[1], 10) : 0;
    return { open: width > 100 && height > 100, w: width, h: height };
  };

  const readPanelMenu = async (system) => {
    const result = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelmenu" 2>/dev/null');
    const ids = String(result.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    return { open: ids.length > 0 };
  };

  // ── 工具函数：关闭快捷面板/右键菜单（轮询确认窗口都不再映射）──
  const closePopups = async (system) => {
    for (let i = 0; i < 4; i += 1) {
      const menu = await readPanelMenu(system);
      const panel = await readPanel(system);
      if (!menu.open && !panel.open) {
        return;
      }
      await pressEscape(system, 500);
      await system.exec('xdotool mousemove 700 300 click 1');
      await sleep(700);
    }
    const menu = await readPanelMenu(system);
    const panel = await readPanel(system);
    assertFalse(menu.open || panel.open,
      `关闭快捷面板/右键菜单失败（面板${panel.open ? '仍在' : '已关'}，菜单${menu.open ? '仍在' : '已关'}）`);
  };

  // ── 工具函数：确定性校验「快捷面板/右键菜单已关闭」（只认窗口是否还在映射，不依赖 AI）──
  const assertPanelClosed = async (system, stage) => {
    const panel = await readPanel(system);
    const menu = await readPanelMenu(system);
    assertFalse(panel.open, `${stage}：快捷面板仍在显示（dde-shell/panelpopup 仍映射）`);
    assertFalse(menu.open, `${stage}：右键菜单仍在显示（dde-shell/panelmenu 仍映射）`);
    console.log(`  - ${stage}：确定性校验通过（快捷面板、右键菜单窗口均已消失）`);
  };

  // ── 工具函数：确定性校验「桌面没有弹层残留」（面板/菜单/搜索框/搜索设置窗口都不在窗口列表里）──
  const assertPopupsClosed = async (system, stage) => {
    const panel = await readPanel(system);
    const menu = await readPanelMenu(system);
    const wins = await readSearchWindows(system);
    assertFalse(panel.open, `${stage}：快捷面板仍在显示`);
    assertFalse(menu.open, `${stage}：右键菜单仍在显示`);
    assertEqual(wins.length, 0, `${stage}：全局搜索框/搜索设置窗口仍在显示（${wins.length} 个）`);
    console.log(`  - ${stage}：确定性校验通过（无快捷面板、无右键菜单、无全局搜索窗口）`);
  };

  // ── 工具函数：读取区域平均亮度（AI 定位音量图标时自校验）──
  const readLuma = async (system, x, y) => {
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${PATCH_W}x${PATCH_H} -i :0+${x},${y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "import sys;d=sys.stdin.buffer.read();print(round(sum(d)/len(d)) if d else -1)"`);
    return parseFloat(String(result.stdout || '-1').trim());
  };

  // ── 工具函数：AI 定位图标（hover 底色自校验，定位偏了重新定位）──
  const locateIcon = async (agent, system, prompt, label) => {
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
      if (baseline - hovered >= HOVER_DROP) {
        console.log(`  - ${label}定位成功（${point[0]}, ${point[1]}）：基线亮度 ${Math.round(baseline)}，悬停亮度 ${Math.round(hovered)}`);
        return point;
      }
      console.log(`  - 第 ${attempt} 次定位${label}未通过悬停自校验（基线 ${Math.round(baseline)}，悬停 ${Math.round(hovered)}），重试`);
    }
    throw new Error(`无法定位${label}`);
  };

  // ── 工具函数：打开快捷面板（音量图标是入口）──
  const openQuickPanel = async (agent, system, stage) => {
    const current = await readPanel(system);
    if (current.open) {
      return;
    }
    if (!volumePoint) {
      volumePoint = await locateIcon(agent, system, VOLUME_ICON_PROMPT, '音量图标（快捷面板入口）');
    }
    await moveMouse(system, volumePoint[0], volumePoint[1], 600);
    await system.exec('xdotool click 1');
    const deadline = Date.now() + 9000;
    while (Date.now() < deadline) {
      const panel = await readPanel(system);
      if (panel.open && panel.w > 100 && panel.h > 100) {
        console.log(`  - ${stage}：快捷面板已打开（${panel.w}x${panel.h}）`);
        return;
      }
      await sleep(400);
    }
    throw new Error(`${stage}：点击音量图标后快捷面板未打开`);
  };

  // ── 工具函数：AI 断言（失败重试一次，避免模型偶发抖动）──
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

  // ── 工具函数：关掉可能残留的全局搜索框/搜索设置窗口 ──
  const closeSearchUi = async (system, stage) => {
    const box = await readSearchBox(system);
    if (box.open) {
      await pressEscape(system, 900);
    }
    const left = await readSearchWindows(system);
    if (left.length > 0) {
      await system.exec(`wmctrl -c "${SEARCH_WINDOW_TITLE}"`);
      await sleep(1200);
    }
    const finalWins = await readSearchWindows(system);
    assertEqual(finalWins.length, 0, `${stage}：全局搜索框/搜索设置窗口未能关闭（仍有 ${finalWins.length} 个）`);
    console.log(`  - ${stage}：全局搜索框/搜索设置窗口已全部关闭`);
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    const display = await system.exec('xdotool getdisplaygeometry');
    const size = String(display.stdout || '').trim().split(/\s+/);
    if (size.length === 2) {
      screen = { w: parseInt(size[0], 10), h: parseInt(size[1], 10) };
    }
    await closePopups(system);
    await closeSearchUi(system, '前置条件');
    const layout = await captureLayout(system, '前置条件');
    dockGeom = layout.geom;
    baselineCenters = layout.centers;
    assertTrue(baselineCenters.length > 0, '前置条件失败：任务栏托盘区没有识别到任何图标');
    // 本机（10.20.50.54）实测：全局搜索是任务栏常驻项，不在 Dock1 plugins() 插件列表里，个性化里也没有可切换的勾选项，
    // 因此这里只确认任务栏图标存在（步骤 1 用 AI 定位 + 搜索框弹出反证），没有需要还原的插件配置。
    console.log(`  - 前置条件就绪：屏幕 ${screen.w}x${screen.h}，任务栏几何 ${dockGeom.w}x${dockGeom.h}+${dockGeom.x}+${dockGeom.y}，`
      + `托盘区图标 ${baselineCenters.length} 个；全局搜索为本机常驻任务栏项（无插件勾选配置可改）`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503189-【任务栏】【插件区域】【全局搜索】全局搜索插件图标左键点击打开全局搜索框', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');
    await closePopups(system);
    await closeSearchUi(system, '用例开始前清理');

    // ── 步骤 1：鼠标点击全局搜索图标 ──
    console.log('[步骤 1/4] 鼠标点击任务栏上的全局搜索图标');
    searchPoint = await locateIcon(agent, system, SEARCH_ICON_PROMPT, '任务栏"全局搜索"图标');
    await clickDockIcon(system, searchPoint);
    const opened1 = await assertBoxOpened(system, '步骤 1/4');
    const typed1 = await typeIntoBox(system, 'midscene', '步骤 1/4');
    await parkMouse(system);
    await sleep(400);
    await aiAssertRetry(agent,
      '桌面偏上方居中位置展示了全局搜索框，输入框内显示已输入的文字"midscene"并有光标，下方列出搜索结果，处于可输入状态',
      '步骤 1/4 全局搜索框');
    console.log(`  - 步骤 1/4：点击图标后 ${opened1.elapsed}ms 内调出全局搜索框（${opened1.state.w}x${opened1.state.h}，桌面偏上方），可输入`);
    await agent.recordToReport('步骤 1：鼠标点击全局搜索图标', {
      content: `点击任务栏"全局搜索"图标（坐标 ${searchPoint[0]},${searchPoint[1]}，AI 定位 + 悬停自校验）后，${opened1.elapsed}ms 内调出全局搜索框：`
        + `${opened1.state.w}x${opened1.state.h}+${opened1.state.x}+${opened1.state.y}，水平居中、位于桌面偏上方；`
        + `向框内输入"midscene"后框体展开为 ${typed1.w}x${typed1.h} 并列出搜索结果（AI 确认输入框内文字与光标），处于可输入状态。`,
    });

    // ── 步骤 2：再次鼠标点击全局搜索图标 ──
    console.log('[步骤 2/4] 再次鼠标点击全局搜索图标');
    await clickDockIcon(system, searchPoint);
    const closed2 = await waitSearchBox(system, false, '步骤 2/4');
    assertEqual(closed2.state.others, 0, `步骤 2/4：全局搜索框消失后仍残留 ${closed2.state.others} 个搜索窗口`);
    console.log(`  - 步骤 2/4：再次点击图标后 ${closed2.elapsed}ms 内全局搜索框即时消失`);
    await agent.recordToReport('步骤 2：再次鼠标点击全局搜索图标', {
      content: `在全局搜索框已展开（含搜索结果）状态下再次点击任务栏"全局搜索"图标，${closed2.elapsed}ms 内搜索框即时消失，`
        + '没有残留任何搜索窗口。',
    });
    await parkMouse(system);

    // ── 步骤 4：打开快捷面板，鼠标点击全局搜索图标 ──
    console.log('[步骤 4/4] 打开快捷面板，鼠标点击全局搜索图标');
    await openQuickPanel(agent, system, '步骤 4/4');
    const searchTile = await net.locatePointOnScreen(agent, { system }, SEARCH_TILE_PROMPT, 2);
    assertTrue(!!searchTile, '步骤 4/4：快捷面板中找不到"全局搜索"磁贴');
    console.log(`  - 步骤 4/4："全局搜索"磁贴定位（${searchTile[0]}, ${searchTile[1]}）`);
    await moveMouse(system, searchTile[0], searchTile[1], 700);
    await system.exec('xdotool click 1');
    // 期望：快捷面板消失 + 全局搜索框调出（两件事都要成立）
    const panelClosedMs = await (async () => {
      const start = Date.now();
      while (Date.now() - start <= 4000) {
        const panel = await readPanel(system);
        if (!panel.open) {
          return Date.now() - start;
        }
        await sleep(150);
      }
      throw new Error('步骤 4/4：点击面板中的全局搜索磁贴后快捷面板未消失');
    })();
    const opened4 = await assertBoxOpened(system, '步骤 4/4');
    // 「磁贴点击后面板消失」由窗口映射确定性证明；AI 只负责确认搜索框的正向视觉状态
    // （历史失败：断言里带「快捷面板已不再显示」，模型两次把底部任务栏/搜索结果面板当成快捷面板判 false）
    await assertPanelClosed(system, '步骤 4/4 点击磁贴后');
    const typed4 = await typeIntoBox(system, 'uos', '步骤 4/4');
    await parkMouse(system);
    await sleep(400);
    await assertPanelClosed(system, '步骤 4/4 搜索框展开后');
    await aiAssertRetry(agent,
      '桌面偏上方居中位置展示了全局搜索框，输入框内显示已输入的文字"uos"并有光标，下方列出搜索结果，处于可输入状态',
      '步骤 4/4 全局搜索框');
    console.log(`  - 步骤 4/4：面板 ${panelClosedMs}ms 内消失，搜索框 ${opened4.elapsed}ms 内调出（${opened4.state.w}x${opened4.state.h}，桌面偏上方），可输入`);
    await agent.recordToReport('步骤 4：打开快捷面板，鼠标点击全局搜索图标', {
      content: `点击任务栏音量图标打开快捷面板后，点击面板中的"全局搜索"磁贴（坐标 ${searchTile[0]},${searchTile[1]}）：`
        + `快捷面板在 ${panelClosedMs}ms 内消失，${opened4.elapsed}ms 内调出全局搜索框（${opened4.state.w}x${opened4.state.h}+${opened4.state.x}+${opened4.state.y}，`
        + `水平居中、桌面偏上方）；输入"uos"后框体展开为 ${typed4.w}x${typed4.h}（AI 确认文字与光标），处于可输入状态。`,
    });

    // 收尾：关闭搜索框，做一次整体视觉确认（"没有弹层残留"同样用窗口映射确定性证明）
    await pressEscape(system, 1000);
    await closeSearchUi(system, '收尾');
    await closePopups(system);
    await parkMouse(system);
    await sleep(700);
    await assertPopupsClosed(system, '收尾');
    await aiAssertRetry(agent,
      '桌面底部任务栏显示正常，任务栏左端的"全局搜索"放大镜图标与其它任务栏图标排列整齐，当前界面为正常桌面状态',
      '最终界面状态');
    console.log('  - 任务栏图标与快捷面板都能正常调出/关闭全局搜索框，位置与可输入状态均符合预期');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503189', 'level3'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 1) 关闭可能残留的全局搜索框、快捷面板、右键菜单，鼠标移出任务栏
    await closePopups(system);
    await closeSearchUi(system, 'afterAll');
    await parkMouse(system);
    await sleep(800);
    // 2) 环境还原校验：任务栏托盘区布局应与进入用例前一致（本用例不修改任何插件配置）
    const finalLayout = await readDockIcons(system);
    const finalPanel = await readPanel(system);
    const finalMenu = await readPanelMenu(system);
    const finalSearch = await readSearchWindows(system);
    console.log(`  - 环境还原校验：托盘区图标 ${finalLayout.centers.length} 个（${finalLayout.centers.join('/')}）；`
      + `面板 ${finalPanel.open ? '仍打开' : '已关闭'}，右键菜单 ${finalMenu.open ? '仍打开' : '已关闭'}，`
      + `搜索框/搜索设置窗口 ${finalSearch.length === 0 ? '已关闭' : `仍残留 ${finalSearch.length} 个`}`);
    assertFalse(finalPanel.open, '环境还原失败：快捷面板未关闭');
    assertFalse(finalMenu.open, '环境还原失败：右键菜单未关闭');
    assertEqual(finalSearch.length, 0, `环境还原失败：全局搜索框/搜索设置窗口未关闭（残留 ${finalSearch.length} 个）`);
    assertEqual(finalLayout.centers.length, baselineCenters.length,
      `环境还原失败：任务栏托盘区图标数量未回到初始值（初始 ${baselineCenters.length}，当前 ${finalLayout.centers.length}）`);
    let kept = 0;
    for (const center of baselineCenters) {
      if (finalLayout.centers.some((value) => Math.abs(value - center) <= 2)) {
        kept += 1;
      }
    }
    assertEqual(kept, baselineCenters.length,
      `环境还原失败：任务栏托盘区布局未回到初始状态（初始 ${baselineCenters.join('/')}，当前 ${finalLayout.centers.join('/')}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
