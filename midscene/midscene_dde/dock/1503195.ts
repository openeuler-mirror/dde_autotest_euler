/**
 * 用例 PMSID: 1503195
 * 用例标题: 【任务栏】【插件区域】【全局搜索】全局搜索插件图标右键菜单展示和操作
 * 生成时间: 2026-11-05 15:25:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：任务栏"全局搜索"的右键菜单窗口没有 WM_NAME（xwininfo 里为空），只能按"右键后新出现 + 尺寸 162x44 + 位于图标
// 上方"识别；快捷面板菜单仍是 dde-shell/panelmenu（162x43，在鼠标下方）。菜单项点击效果用"菜单/面板是否消失 + DDE Grand
// Search 窗口是否打开"判定，文案用 AI 确认。右键前须把鼠标移开清掉悬浮提示，否则 tooltip 会吞掉右键（实测需重试）。

describe('1503195-【任务栏】【插件区域】【全局搜索】全局搜索插件图标右键菜单展示和操作', () => {
  const caseDir = process.env.TESTCASE_DIR;
  // 复用 common/network-common.js 的通用定位工具（aiLocate + 坐标还原 + 重试，ESM 需 await import）
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;

  const VOLUME_ICON_PROMPT = '任务栏托盘区域里的音量图标（喇叭形状，位于时间日期左侧）';
  const SEARCH_ICON_PROMPT = '任务栏上的"全局搜索"图标（放大镜形状，位于最左侧启动器图标右边）';
  const SEARCH_TILE_PROMPT = '快捷面板里的"全局搜索"磁贴（放大镜图标，位于"护眼模式"右侧）';
  const SEARCH_WINDOW_TITLE = 'DDE Grand Search';
  const SEARCH_WINDOW_CLASS = 'dde-grand-search';

  // 本版本实测：两种右键菜单都只有一项，高度 43/44（超过 60 即不是单行菜单）
  const MENU_MAX_ROW_H = 60;

  // hover 底色取样区（AI 定位音量图标时自校验）
  const PATCH_W = 22;
  const PATCH_H = 8;
  const PATCH_DX = -11;
  const PATCH_DY = 8;
  const HOVER_DROP = 20;

  let net = null;
  let dockGeom = { x: 0, y: 1019, w: 1920, h: 61 };
  let baselineCenters = [];
  let volumePoint = null;
  let searchPoint = null;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ── 工具函数：鼠标移动 / 移出任务栏（悬浮提示与 hover 底色都会干扰判断）──
  const moveMouse = async (system, x, y, waitMs = 600) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    await moveMouse(system, 960, 360, 500);
  };

  const pressEscape = async (system, waitMs = 800) => {
    await system.exec('xdotool key Escape');
    await sleep(waitMs);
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
    console.log(`  - ${label}：任务栏图标 ${layout.centers.length} 个（${layout.centers.join('/')}）`);
    return layout;
  };

  // ── 工具函数：解析窗口树（任务栏右键菜单没有 WM_NAME，只能从窗口树里按几何识别）──
  const listWindows = async (system) => {
    const result = await system.exec('xwininfo -root -tree 2>/dev/null');
    const lines = String(result.stdout || '').split('\n');
    const wins = [];
    for (const line of lines) {
      const head = line.match(/^\s*(0x[0-9a-f]+)\s+"([^"]*)"/);
      if (!head) {
        continue;
      }
      const cls = line.match(/\("([^"]*)"\s+"([^"]*)"\)/);
      // 同一行里几何会出现两次（相对父窗口 / 绝对坐标），取最后一次即屏幕绝对坐标
      const geoRe = /(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/g;
      let geo = null;
      let matched = null;
      while ((matched = geoRe.exec(line)) !== null) {
        geo = matched;
      }
      if (!geo) {
        continue;
      }
      wins.push({
        id: head[1],
        name: head[2],
        instance: cls ? cls[1] : '',
        klass: cls ? cls[2] : '',
        w: parseInt(geo[1], 10),
        h: parseInt(geo[2], 10),
        x: parseInt(geo[3], 10),
        y: parseInt(geo[4], 10),
      });
    }
    return wins;
  };

  const isViewable = async (system, id) => {
    const result = await system.exec(`xwininfo -id ${id} 2>/dev/null`);
    return /Map State:\s*IsViewable/.test(String(result.stdout || ''));
  };

  // ── 工具函数：读取快捷面板里的右键菜单（dde-shell/panelmenu，按窗口名识别）──
  const readPanelMenu = async (system) => {
    const result = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelmenu" 2>/dev/null');
    const ids = String(result.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      return { open: false, id: '', x: 0, y: 0, w: 0, h: 0 };
    }
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    return { open: true, id: ids[0], x: read('X'), y: read('Y'), w: read('WIDTH'), h: read('HEIGHT') };
  };

  const waitPanelMenu = async (system, stage, timeoutMs = 3500) => {
    const start = Date.now();
    let last; // 循环内会立即覆盖初值
    while (Date.now() - start <= timeoutMs) {
      last = await readPanelMenu(system);
      if (last.open && last.w >= 100 && last.h >= 28) {
        return { elapsed: Date.now() - start, state: last };
      }
      await sleep(150);
    }
    throw new Error(`${stage}：${timeoutMs}ms 内快捷面板右键菜单未展示`);
  };

  // ── 工具函数：读取任务栏图标上方的右键菜单（窗口无 WM_NAME ⇒ 按"新出现 + 尺寸 + 贴在图标上方"识别）──
  const readDockMenuNear = async (system, iconPoint, beforeIds) => {
    const wins = await listWindows(system);
    const candidates = wins.filter((win) => (beforeIds.indexOf(win.id) === -1
      && (win.klass === 'org.deepin.dde-shell' || win.name.indexOf('panelmenu') !== -1)
      && win.w >= 120 && win.w <= 420 && win.h >= 28 && win.h <= MENU_MAX_ROW_H
      && Math.abs(win.y + win.h - iconPoint[1]) <= 24
      && iconPoint[0] >= win.x - 30 && iconPoint[0] <= win.x + win.w + 30));
    for (const candidate of candidates) {
      if (await isViewable(system, candidate.id)) {
        return candidate;
      }
    }
    return null;
  };

  const waitDockMenu = async (system, iconPoint, beforeIds, timeoutMs) => {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      const menu = await readDockMenuNear(system, iconPoint, beforeIds);
      if (menu) {
        return { elapsed: Date.now() - start, state: menu };
      }
      await sleep(200);
    }
    return null;
  };

  // ── 工具函数：右键任务栏图标（先把鼠标移开清掉悬浮提示，tooltip 在时会吞掉右键，实测需重试）──
  const rightClickDockIcon = async (system, point, stage, attempts = 3) => {
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      await parkMouse(system);
      await sleep(900);
      const beforeIds = (await listWindows(system)).map((win) => win.id);
      await moveMouse(system, point[0], point[1], 250);
      await system.exec('xdotool click 3');
      const menu = await waitDockMenu(system, point, beforeIds, 2600);
      if (menu) {
        return menu;
      }
      console.log(`  - ${stage}：第 ${attempt} 次右键未弹出菜单（悬浮提示可能吞掉右键），重试`);
      await pressEscape(system, 400);
    }
    throw new Error(`${stage}：右键任务栏"全局搜索"图标后未弹出右键菜单`);
  };

  // ── 工具函数：轮询等待任务栏右键菜单消失 ──
  const waitDockMenuHidden = async (system, iconPoint, stage, timeoutMs = 3000) => {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      const menu = await readDockMenuNear(system, iconPoint, []);
      if (!menu) {
        return Date.now() - start;
      }
      await sleep(150);
    }
    throw new Error(`${stage}：点击菜单项后任务栏右键菜单未消失`);
  };

  // ── 工具函数：快捷面板是否打开（dde-shell/panelpopup）──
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
    return { open: true, w: w ? parseInt(w[1], 10) : 0, h: h ? parseInt(h[1], 10) : 0 };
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

  // ── 工具函数：搜索设置窗口（DDE Grand Search）状态 ──
  const readSearchWindow = async (system) => {
    const result = await system.exec(`xdotool search --onlyvisible --class ${SEARCH_WINDOW_CLASS} 2>/dev/null`);
    const ids = String(result.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      return { open: false, id: '', x: 0, y: 0, w: 0, h: 0 };
    }
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    return { open: true, id: ids[0], x: read('X'), y: read('Y'), w: read('WIDTH'), h: read('HEIGHT') };
  };

  const waitSearchWindow = async (system, expectOpen, stage, timeoutMs = 10000) => {
    const start = Date.now();
    let last; // 循环内会立即覆盖初值
    while (Date.now() - start <= timeoutMs) {
      last = await readSearchWindow(system);
      if (last.open === expectOpen) {
        return { elapsed: Date.now() - start, state: last };
      }
      await sleep(250);
    }
    throw new Error(`${stage}：搜索设置窗口未${expectOpen ? '打开' : '关闭'}（${timeoutMs}ms 内）`);
  };

  // ── 工具函数：断言"搜索设置"窗口正常打开（窗口类 + 标题 + 尺寸 + 可交互）──
  const assertSearchWindowOpened = async (system, stage) => {
    const opened = await waitSearchWindow(system, true, stage);
    const nameRes = await system.exec(`xdotool getwindowname ${opened.state.id}`);
    const title = String(nameRes.stdout || '').trim();
    assertTrue(title.indexOf(SEARCH_WINDOW_TITLE) !== -1,
      `${stage}：打开的窗口不是"搜索设置"窗口（实际窗口标题 "${title}"）`);
    assertTrue(opened.state.w >= 400 && opened.state.h >= 300,
      `${stage}："搜索设置"窗口尺寸异常（${opened.state.w}x${opened.state.h}）`);
    console.log(`  - ${stage}："${title}" 窗口已打开（${opened.elapsed}ms，${opened.state.w}x${opened.state.h}+${opened.state.x}+${opened.state.y}）`);
    return { elapsed: opened.elapsed, state: opened.state, title };
  };

  // ── 工具函数：关闭"搜索设置"窗口（wmctrl 关不掉时用焦点 + Alt+F4 兜底）──
  const closeSearchWindow = async (system, stage) => {
    const current = await readSearchWindow(system);
    if (!current.open) {
      return;
    }
    await system.exec(`wmctrl -c "${SEARCH_WINDOW_TITLE}"`);
    await sleep(1200);
    const after = await readSearchWindow(system);
    if (after.open) {
      await system.exec(`xdotool windowactivate ${after.id}`);
      await sleep(500);
      await system.exec('xdotool key --clearmodifiers alt+F4');
      await sleep(1200);
    }
    const finalState = await readSearchWindow(system);
    assertFalse(finalState.open, `${stage}：清理"搜索设置"窗口失败`);
    console.log(`  - ${stage}："搜索设置"窗口已关闭`);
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

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    await closePopups(system);
    await closeSearchWindow(system, '前置条件');
    const layout = await captureLayout(system, '前置条件');
    dockGeom = layout.geom;
    baselineCenters = layout.centers;
    assertTrue(baselineCenters.length > 0, '前置条件失败：任务栏上没有识别到任何图标');
    // 本机（10.20.50.54）实测：全局搜索是任务栏常驻项，不在 Dock1 plugins() 插件列表里，个性化里也没有可切换的勾选项，
    // 因此这里只确认任务栏图标存在（步骤 1 里用 AI 定位 + 右键菜单内容反证），没有需要还原的插件配置。
    console.log(`  - 前置条件就绪：任务栏几何 ${dockGeom.w}x${dockGeom.h}+${dockGeom.x}+${dockGeom.y}，图标 ${baselineCenters.length} 个；`
      + '全局搜索为本机常驻任务栏项（无插件勾选配置可改）');
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503195-【任务栏】【插件区域】【全局搜索】全局搜索插件图标右键菜单展示和操作', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');
    await closePopups(system);
    await closeSearchWindow(system, '用例开始前清理');

    // ── 步骤 1：鼠标右键点击任务栏上的全局搜索图标 ──
    console.log('[步骤 1/4] 鼠标右键点击任务栏上的全局搜索图标');
    searchPoint = await locateIcon(agent, system, SEARCH_ICON_PROMPT, '任务栏"全局搜索"图标');
    const dockMenuSearch = await rightClickDockIcon(system, searchPoint, '步骤 1/4');
    assertTrue(dockMenuSearch.state.h <= MENU_MAX_ROW_H,
      `步骤 1/4：右键菜单不是单行菜单项（高 ${dockMenuSearch.state.h}px，期望 ≤${MENU_MAX_ROW_H}px）`);
    // 任务栏菜单在鼠标处右上方展开
    assertTrue(dockMenuSearch.state.y + dockMenuSearch.state.h <= searchPoint[1] + 8,
      `步骤 1/4：右键菜单未在鼠标处右上方展示（菜单底边 ${dockMenuSearch.state.y + dockMenuSearch.state.h}，图标 y=${searchPoint[1]}）`);
    assertTrue(searchPoint[0] >= dockMenuSearch.state.x - 30 && searchPoint[0] <= dockMenuSearch.state.x + dockMenuSearch.state.w + 30,
      `步骤 1/4：右键菜单未显示在全局搜索图标附近（菜单 x=${dockMenuSearch.state.x} 宽=${dockMenuSearch.state.w}，图标 x=${searchPoint[0]}）`);
    await aiAssertRetry(agent,
      '任务栏"全局搜索"图标上方已即时弹出右键菜单，菜单只有一项"搜索设置"，为可选择状态、展示正常',
      '步骤 1/4 任务栏右键菜单内容');
    console.log(`  - 步骤 1/4：右键菜单已展示（${dockMenuSearch.state.x},${dockMenuSearch.state.y} ${dockMenuSearch.state.w}x${dockMenuSearch.state.h}，${dockMenuSearch.elapsed}ms），菜单项为"搜索设置"`);
    await agent.recordToReport('步骤 1：鼠标右键点击任务栏全局搜索图标', {
      content: `右键点击任务栏"全局搜索"图标（坐标 ${searchPoint[0]},${searchPoint[1]}，AI 定位 + 悬停自校验），`
        + `右键菜单在 ${dockMenuSearch.elapsed}ms 内即时弹出，位置在鼠标处右上方（菜单 ${dockMenuSearch.state.x},${dockMenuSearch.state.y}，图标 y=${searchPoint[1]}），`
        + '单行菜单项为"搜索设置"，为可选择状态、展示正常。',
    });

    // ── 步骤 2：鼠标点击右键菜单项"搜索设置" ──
    console.log('[步骤 2/4] 鼠标点击右键菜单项：搜索设置');
    const dockMenuX = dockMenuSearch.state.x + Math.floor(dockMenuSearch.state.w / 2);
    const dockMenuY = dockMenuSearch.state.y + dockMenuSearch.state.h - 14;
    await moveMouse(system, dockMenuX, dockMenuY, 400);
    await system.exec('xdotool click 1');
    const dockMenuHiddenMs = await waitDockMenuHidden(system, searchPoint, '步骤 2/4');
    const dockOpened = await assertSearchWindowOpened(system, '步骤 2/4');
    await aiAssertRetry(agent,
      '屏幕上正常打开了"搜索设置"窗口，窗口内展示"搜索范围"等设置项，界面完整、展示正常，没有花屏或空白',
      '步骤 2/4 搜索设置窗口内容');
    await agent.recordToReport('步骤 2：鼠标点击右键菜单项：搜索设置', {
      content: `点击菜单项"搜索设置"后，右键菜单在 ${dockMenuHiddenMs}ms 内即时消失，并在 ${dockOpened.elapsed}ms 内打开"${dockOpened.title}"`
        + `（${dockOpened.state.w}x${dockOpened.state.h}），窗口内"搜索范围"设置项排列完整、界面展示正常。`,
    });
    await closeSearchWindow(system, '步骤 2/4');
    await parkMouse(system);

    // ── 步骤 3：打开快捷面板，鼠标右键点击全局搜索图标 ──
    console.log('[步骤 3/4] 打开快捷面板，鼠标右键点击全局搜索图标');
    await openQuickPanel(agent, system, '步骤 3/4');
    const searchTile = await net.locatePointOnScreen(agent, { system }, SEARCH_TILE_PROMPT, 2);
    assertTrue(!!searchTile, '步骤 3/4：快捷面板中找不到"全局搜索"磁贴');
    console.log(`  - 步骤 3/4："全局搜索"磁贴定位（${searchTile[0]}, ${searchTile[1]}）`);
    await moveMouse(system, searchTile[0], searchTile[1], 800);
    await system.exec('xdotool click 3');
    const panelMenuSearch = await waitPanelMenu(system, '步骤 3/4');
    assertTrue(panelMenuSearch.state.h <= MENU_MAX_ROW_H,
      `步骤 3/4：面板右键菜单不是单行菜单项（高 ${panelMenuSearch.state.h}px，期望 ≤${MENU_MAX_ROW_H}px）`);
    // 面板菜单在鼠标处右下方展开；靠近屏幕右边缘会自动左移避免越界，此时鼠标仍落在菜单水平范围内
    assertTrue(panelMenuSearch.state.y >= searchTile[1] - 10 && panelMenuSearch.state.y <= searchTile[1] + 200,
      `步骤 3/4：面板右键菜单未在鼠标下方展开（菜单 y=${panelMenuSearch.state.y}，鼠标 y=${searchTile[1]}）`);
    assertTrue(searchTile[0] >= panelMenuSearch.state.x - 20 && searchTile[0] <= panelMenuSearch.state.x + panelMenuSearch.state.w + 20,
      `步骤 3/4：面板右键菜单未在鼠标处展开（菜单 x=${panelMenuSearch.state.x} 宽=${panelMenuSearch.state.w}，鼠标 x=${searchTile[0]}）`);
    await aiAssertRetry(agent,
      '快捷面板里的"全局搜索"磁贴上已弹出右键菜单，菜单只有一项"搜索设置"，为可选择状态、展示正常',
      '步骤 3/4 面板右键菜单内容');
    console.log(`  - 步骤 3/4：面板右键菜单已展示（${panelMenuSearch.state.x},${panelMenuSearch.state.y} ${panelMenuSearch.state.w}x${panelMenuSearch.state.h}，${panelMenuSearch.elapsed}ms），菜单项为"搜索设置"`);
    await agent.recordToReport('步骤 3：打开快捷面板，鼠标右键点击全局搜索图标', {
      content: `打开快捷面板（点击任务栏音量图标），右键点击面板中的"全局搜索"磁贴（坐标 ${searchTile[0]},${searchTile[1]}）；`
        + `右键菜单在 ${panelMenuSearch.elapsed}ms 内即时弹出，位置在鼠标处右下方（菜单 ${panelMenuSearch.state.x},${panelMenuSearch.state.y}），`
        + '单行菜单项为"搜索设置"，为可选择状态、展示正常。',
    });

    // ── 步骤 4：鼠标继续操作点击右键菜单项"搜索设置" ──
    console.log('[步骤 4/4] 鼠标继续操作点击右键菜单项：搜索设置');
    const panelMenuX = panelMenuSearch.state.x + Math.floor(panelMenuSearch.state.w / 2);
    const panelMenuY = panelMenuSearch.state.y + panelMenuSearch.state.h - 14;
    await moveMouse(system, panelMenuX, panelMenuY, 400);
    await system.exec('xdotool click 1');
    const popupGone = await (async () => {
      const start = Date.now();
      while (Date.now() - start <= 3000) {
        const menu = await readPanelMenu(system);
        const panel = await readPanel(system);
        if (!menu.open && !panel.open) {
          return Date.now() - start;
        }
        await sleep(150);
      }
      throw new Error('步骤 4/4：点击菜单项后快捷面板或右键菜单未即时消失');
    })();
    const panelOpened = await assertSearchWindowOpened(system, '步骤 4/4');
    await aiAssertRetry(agent,
      '屏幕上正常打开了"搜索设置"窗口，窗口内展示"搜索范围"等设置项，界面完整、展示正常，没有花屏或空白',
      '步骤 4/4 搜索设置窗口内容');
    await agent.recordToReport('步骤 4：鼠标继续操作点击右键菜单项：搜索设置', {
      content: `在快捷面板上点击菜单项"搜索设置"后，快捷面板与右键菜单在 ${popupGone}ms 内一起即时消失，`
        + `并在 ${panelOpened.elapsed}ms 内打开"${panelOpened.title}"（${panelOpened.state.w}x${panelOpened.state.h}），窗口内"搜索范围"设置项排列完整、界面展示正常。`,
    });
    await closeSearchWindow(system, '步骤 4/4');

    // 最终视觉确认（位置与状态由窗口几何 + 标题 + 窗口是否消失来判定，AI 只做一次整体确认）
    await closePopups(system);
    await parkMouse(system);
    await sleep(800);
    await aiAssertRetry(agent,
      '桌面底部任务栏显示正常，左侧的"全局搜索"放大镜图标与其他图标排列整齐，当前没有打开任何弹窗或"搜索设置"窗口',
      '最终界面状态');
    console.log('  - 任务栏与快捷面板中右键点击全局搜索图标均展示"搜索设置"菜单，点击后正常打开"搜索设置"窗口');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503195', 'level3'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 1) 关闭可能残留的快捷面板 / 右键菜单 / 搜索设置窗口，鼠标移出任务栏
    await closePopups(system);
    await closeSearchWindow(system, 'afterAll');
    await parkMouse(system);
    await sleep(800);
    // 2) 环境还原校验：任务栏图标布局应与进入用例前一致（本用例不修改任何插件配置）
    const finalLayout = await readDockIcons(system);
    const finalPanels = await readPanel(system);
    const finalMenu = await readPanelMenu(system);
    const finalSearch = await readSearchWindow(system);
    let dockMenuLeft = null;
    if (searchPoint) {
      dockMenuLeft = await readDockMenuNear(system, searchPoint, []);
    }
    console.log(`  - 环境还原校验：任务栏图标 ${finalLayout.centers.length} 个（${finalLayout.centers.join('/')}）；`
      + `面板 ${finalPanels.open ? '仍打开' : '已关闭'}，右键菜单 ${finalMenu.open || !!dockMenuLeft ? '仍打开' : '已关闭'}，`
      + `搜索设置窗口 ${finalSearch.open ? '仍打开' : '已关闭'}`);
    assertFalse(finalPanels.open, '环境还原失败：快捷面板未关闭');
    assertFalse(finalMenu.open || !!dockMenuLeft, '环境还原失败：右键菜单未关闭');
    assertFalse(finalSearch.open, '环境还原失败："搜索设置"窗口未关闭');
    assertEqual(finalLayout.centers.length, baselineCenters.length,
      `环境还原失败：任务栏图标数量未回到初始值（初始 ${baselineCenters.length}，当前 ${finalLayout.centers.length}）`);
    let kept = 0;
    for (const center of baselineCenters) {
      if (finalLayout.centers.some((value) => Math.abs(value - center) <= 2)) {
        kept += 1;
      }
    }
    assertEqual(kept, baselineCenters.length,
      `环境还原失败：任务栏图标布局未回到初始状态（初始 ${baselineCenters.join('/')}，当前 ${finalLayout.centers.join('/')}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
