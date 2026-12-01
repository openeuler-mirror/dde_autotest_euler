/**
 * 用例 PMSID: 1503191
 * 用例标题: 【任务栏】【插件区域】【全局搜索】全局搜索框默认快捷键Shift+Space
 * 生成时间: 2026-11-05 17:05:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：前置"桌面有多个应用窗口"用两个文件管理器窗口（各开一个临时目录）并聚焦其一，按键与输入都走 device.pressKey /
// device.typeText（可被录像与报告记录）；全局搜索框是 dde-grand-search 类的 760x68 窗口（居中、桌面偏上，输入后展开 760x520），
// "可输入"用"输入文字后窗口变高 + AI 确认文字出现"判定。用例步骤 3（多次快速按组合键）按要求不纳入脚本，只跑步骤 1、2。

describe('1503191-【任务栏】【插件区域】【全局搜索】全局搜索框默认快捷键Shift+Space', () => {
  const SEARCH_WINDOW_TITLE = 'DDE Grand Search';
  const SEARCH_WINDOW_CLASS = 'dde-grand-search';
  const FILE_MANAGER_CLASS = 'dde-file-manager';

  // 同一个进程还会弹"搜索设置"窗口（696x529），用宽度区分：搜索框 760，设置窗口 696
  const BOX_MIN_W = 700;
  const BOX_MAX_W = 820;
  // 输入态高 68，输入文字后展开态高 520
  const BOX_INPUT_MIN_H = 40;
  const BOX_INPUT_MAX_H = 120;
  const BOX_EXPANDED_MIN_H = 200;

  // 本用例要打开的两个临时目录（作为"多个应用窗口"的载体）
  const TEMP_DIR_A = '/tmp/midscene-1503191-a';
  const TEMP_DIR_B = '/tmp/midscene-1503191-b';

  let screen = { w: 1920, h: 1080 };
  let dockGeom = { x: 0, y: 1019, w: 1920, h: 61 };
  let baselineCenters = [];
  let baselineAppWindows = [];
  let openedAppWindows = [];
  let focusedWindowId = '';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ── 工具函数：鼠标移动 / 移出任务栏与搜索框 ──
  const moveMouse = async (system, x, y, waitMs = 600) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    // 桌面偏上空白处：既不在任务栏上，也不落在搜索框（y≥270）上
    await moveMouse(system, Math.floor(screen.w / 2), 150, 500);
  };

  // 按键/输入都走框架的 device 层（device.pressKey / device.typeText），这样操作会作为一条记录进报告与录像回放
  const pressEscape = async (device, waitMs = 800) => {
    await device.pressKey('Escape');
    await sleep(waitMs);
  };

  // ── 工具函数：按一次 Shift+Space 组合键（框架级按键，可被录制）──
  const pressShortcut = async (device) => {
    await device.pressKey('Shift', 'Space');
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

  // ── 工具函数：抓任务栏一行，按暗色像素聚类出图标位置（用于还原校验）──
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
      return { open: false, others: wins.length };
    }
    return { open: true, id: box.id, x: box.x, y: box.y, w: box.w, h: box.h, others: wins.length - 1 };
  };

  const waitSearchBox = async (system, expectOpen, stage, timeoutMs = 4000) => {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      const state = await readSearchBox(system);
      if (state.open === expectOpen) {
        return { elapsed: Date.now() - start, state };
      }
      await sleep(100);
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
  const typeIntoBox = async (device, system, text, stage) => {
    await device.typeText(text);
    await sleep(1300);
    const state = await readSearchBox(system);
    assertTrue(state.open, `${stage}：输入文字后全局搜索框消失了`);
    assertTrue(state.h >= BOX_EXPANDED_MIN_H,
      `${stage}：输入"${text}"后搜索框未展开出结果（高 ${state.h}px，期望 ≥${BOX_EXPANDED_MIN_H}px），可能无法输入`);
    console.log(`  - ${stage}：输入"${text}"后搜索框展开（${state.w}x${state.h}），处于可输入状态`);
    return state;
  };

  // ── 工具函数：快捷面板 / 右键菜单状态（还原校验用）──
  const readPanel = async (system) => {
    const found = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelpopup" 2>/dev/null');
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    return { open: ids.length > 0 };
  };

  const readPanelMenu = async (system) => {
    const result = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelmenu" 2>/dev/null');
    const ids = String(result.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    return { open: ids.length > 0 };
  };

  const closePopups = async (device, system) => {
    for (let i = 0; i < 4; i += 1) {
      const menu = await readPanelMenu(system);
      const panel = await readPanel(system);
      if (!menu.open && !panel.open) {
        return;
      }
      await pressEscape(device, 500);
      await system.exec('xdotool mousemove 700 300 click 1');
      await sleep(700);
    }
    const menu = await readPanelMenu(system);
    const panel = await readPanel(system);
    assertFalse(menu.open || panel.open,
      `关闭快捷面板/右键菜单失败（面板${panel.open ? '仍在' : '已关'}，菜单${menu.open ? '仍在' : '已关'}）`);
  };

  // ── 工具函数：关掉可能残留的全局搜索框/搜索设置窗口 ──
  const closeSearchUi = async (device, system, stage) => {
    const box = await readSearchBox(system);
    if (box.open) {
      await pressEscape(device, 900);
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

  // ── 工具函数：文件管理器窗口列表 ──
  const listAppWindows = async (system) => {
    const found = await system.exec(`xdotool search --onlyvisible --class ${FILE_MANAGER_CLASS} 2>/dev/null`);
    return String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
  };

  // ── 工具函数：打开一个文件管理器窗口并等到窗口真正映射 ──
  const openAppWindow = async (system, dir, stage) => {
    await system.exec(`nohup dde-file-manager ${dir} >/dev/null 2>&1 &`);
    const start = Date.now();
    while (Date.now() - start <= 30000) {
      const now = await listAppWindows(system);
      const added = now.filter((id) => baselineAppWindows.indexOf(id) === -1 && openedAppWindows.indexOf(id) === -1);
      if (added.length > 0) {
        openedAppWindows = openedAppWindows.concat(added);
        console.log(`  - ${stage}：文件管理器窗口已打开（目录 ${dir}，窗口 ${added.join(',')}，${Date.now() - start}ms）`);
        return added[0];
      }
      await sleep(500);
    }
    throw new Error(`${stage}：打开目录 ${dir} 的文件管理器窗口失败（30s 内未出现新窗口）`);
  };

  // ── 工具函数：把应用窗口摆到桌面下半部（给搜索框留出上方空间，避免截图混淆）──
  const placeWindow = async (system, id, x, y, w, h, stage) => {
    await system.exec(`wmctrl -i -r ${id} -e 0,${x},${y},${w},${h}`);
    await sleep(800);
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    const actual = { x: read('X'), y: read('Y'), w: read('WIDTH'), h: read('HEIGHT') };
    assertTrue(Math.abs(actual.x - x) <= 40 && Math.abs(actual.y - y) <= 60,
      `${stage}：窗口 ${id} 位置调整失败（期望 ${x},${y}，实际 ${actual.x},${actual.y}）`);
    console.log(`  - ${stage}：窗口 ${id} 已摆放到 ${actual.w}x${actual.h}+${actual.x}+${actual.y}`);
  };

  // ── 工具函数：聚焦到指定窗口（并确认焦点真的落到该窗口）──
  const focusWindow = async (system, id, stage) => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await system.exec(`xdotool windowactivate ${id}`);
      await sleep(900);
      const active = String((await system.exec('xdotool getactivewindow')).stdout || '').trim();
      if (active === id) {
        console.log(`  - ${stage}：窗口 ${id} 已获得焦点`);
        return;
      }
      console.log(`  - ${stage}：第 ${attempt} 次聚焦未生效（当前焦点 ${active || '空'}），重试`);
    }
    throw new Error(`${stage}：无法把焦点切到窗口 ${id}`);
  };

  // ── 工具函数：关闭本用例打开的应用窗口 ──
  const closeAppWindows = async (system) => {
    if (openedAppWindows.length === 0) {
      return;
    }
    for (const id of openedAppWindows) {
      await system.exec(`wmctrl -i -c ${id}`);
      await sleep(400);
    }
    const start = Date.now();
    while (Date.now() - start <= 12000) {
      const now = await listAppWindows(system);
      const left = openedAppWindows.filter((id) => now.indexOf(id) !== -1);
      if (left.length === 0) {
        console.log(`  - 关闭本用例打开的文件管理器窗口完成（${openedAppWindows.join(',')}）`);
        openedAppWindows = [];
        return;
      }
      await sleep(500);
    }
    const now = await listAppWindows(system);
    const left = openedAppWindows.filter((id) => now.indexOf(id) !== -1);
    throw new Error(`关闭应用窗口失败，仍残留窗口 ${left.join(',')}`);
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

  beforeAll(async ({ device, system }) => {
    console.log('========== beforeAll ==========');
    const display = await system.exec('xdotool getdisplaygeometry');
    const size = String(display.stdout || '').trim().split(/\s+/);
    if (size.length === 2) {
      screen = { w: parseInt(size[0], 10), h: parseInt(size[1], 10) };
    }
    await closePopups(device, system);
    await closeSearchUi(device, system, '前置条件');
    const layout = await captureLayout(system, '前置条件');
    dockGeom = layout.geom;
    baselineCenters = layout.centers;
    baselineAppWindows = await listAppWindows(system);
    assertTrue(baselineCenters.length > 0, '前置条件失败：任务栏托盘区没有识别到任何图标');
    // 准备两个临时目录，拉起两个文件管理器窗口，满足用例前置"桌面有多个应用窗口"
    await system.exec(`mkdir -p ${TEMP_DIR_A} ${TEMP_DIR_B}`);
    await openAppWindow(system, TEMP_DIR_A, '前置条件');
    await openAppWindow(system, TEMP_DIR_B, '前置条件');
    const windows = await listAppWindows(system);
    const ours = windows.filter((id) => openedAppWindows.indexOf(id) !== -1);
    assertEqual(ours.length, 2, `前置条件失败：打开的应用窗口数量不符（期望 2 个，实际 ${ours.length} 个）`);
    // 两个窗口并排摆到桌面下半部，让全局搜索框（y=270，展开后到 y=790）在截图中明显浮在桌面上方
    await placeWindow(system, ours[0], 90, 600, 720, 330, '前置条件');
    await placeWindow(system, ours[1], 900, 600, 720, 330, '前置条件');
    focusedWindowId = ours[ours.length - 1];
    await focusWindow(system, focusedWindowId, '前置条件');
    // 本机（10.20.51.191）实测：全局搜索是本机常驻任务栏项，不在 Dock1 plugins() 插件列表里，
    // 也没有可切换的勾选配置，因此前置只确认任务栏显示正常 + 快捷键真实可用（步骤 1 反证）。
    console.log(`  - 前置条件就绪：屏幕 ${screen.w}x${screen.h}，任务栏几何 ${dockGeom.w}x${dockGeom.h}+${dockGeom.x}+${dockGeom.y}，`
      + `托盘区图标 ${baselineCenters.length} 个；已打开 2 个应用窗口并把焦点切到 ${focusedWindowId}`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503191-【任务栏】【插件区域】【全局搜索】全局搜索框默认快捷键Shift+Space', async ({ agent, device, system }) => {
    console.log('========== 用例执行开始 ==========');
    await closePopups(device, system);
    await closeSearchUi(device, system, '用例开始前清理');
    await focusWindow(system, focusedWindowId, '用例开始前');

    // ── 步骤 1：桌面有多个应用窗口，按组合键 Shift+Space ──
    console.log('[步骤 1/3] 桌面有多个应用窗口，按组合键 Shift+Space');
    const windowsBefore = await listAppWindows(system);
    assertTrue(windowsBefore.length >= 2,
      `步骤 1/3：桌面应用窗口数量不足（当前 ${windowsBefore.length} 个，期望 ≥2）`);
    await parkMouse(system);
    await sleep(400);
    const start1 = Date.now();
    await pressShortcut(device);
    const opened1 = await assertBoxOpened(system, '步骤 1/3');
    const total1 = Date.now() - start1;
    const typed1 = await typeIntoBox(device, system, 'midscene', '步骤 1/3');
    await parkMouse(system);
    await sleep(400);
    await aiAssertRetry(agent,
      '屏幕上方居中显示一个搜索框，输入框内已输入文字"midscene"并显示光标，搜索框下方按分组展示了多条搜索结果，处于可输入状态',
      '步骤 1/3 全局搜索框');
    console.log(`  - 步骤 1/3：按 Shift+Space 后 ${total1}ms 内（窗口轮询 ${opened1.elapsed}ms，含远端指令下发耗时）调出全局搜索框`
      + `（${opened1.state.w}x${opened1.state.h}，桌面偏上方），可输入`);
    await agent.recordToReport('步骤 1：桌面有多个应用窗口，按组合键Shift+Space', {
      content: `桌面已有 ${windowsBefore.length} 个应用窗口（两个文件管理器窗口，焦点在 ${focusedWindowId}），按组合键 按 Shift+Space 后`
        + ` ${total1}ms 内即时调出全局搜索框：${opened1.state.w}x${opened1.state.h}+${opened1.state.x}+${opened1.state.y}，`
        + `水平居中、位于桌面偏上方；向框内输入"midscene"后框体展开为 ${typed1.w}x${typed1.h} 并列出搜索结果`
        + '（AI 确认输入框内文字与光标），处于可输入状态。',
    });

    // ── 步骤 2：再次按组合键 Shift+Space ──
    console.log('[步骤 2/3] 再次按组合键 Shift+Space');
    await pressShortcut(device);
    const closed2 = await waitSearchBox(system, false, '步骤 2/3');
    assertEqual(closed2.state.others, 0, `步骤 2/3：全局搜索框消失后仍残留 ${closed2.state.others} 个搜索窗口`);
    console.log(`  - 步骤 2/3：再次按 Shift+Space 后 ${closed2.elapsed}ms 内全局搜索框即时消失`);
    await parkMouse(system);
    await sleep(500);
    const windowsAfter = await listAppWindows(system);
    assertTrue(windowsAfter.length >= 2,
      `步骤 2/3：全局搜索框消失后应用窗口数量异常（当前 ${windowsAfter.length} 个，期望 ≥2）`);
    await aiAssertRetry(agent,
      '桌面上没有显示全局搜索框，可以看到两个文件管理器窗口，桌面底部的任务栏显示正常',
      '步骤 2/3 搜索框消失后的桌面');
    await agent.recordToReport('步骤 2：再次按组合键Shift+Space', {
      content: `在搜索框已展开（含搜索结果）状态下再次按 Shift+Space，${closed2.elapsed}ms 内全局搜索框即时消失，`
        + `没有任何搜索窗口残留，桌面上仍有 ${windowsAfter.length} 个应用窗口（AI 确认桌面无搜索框）。`,
    });

    // 最终视觉确认：搜索框关闭后桌面、应用窗口与任务栏都恢复正常
    await parkMouse(system);
    await sleep(600);
    await aiAssertRetry(agent,
      '桌面底部的任务栏图标排列正常，桌面下半部并排显示两个文件管理器窗口，界面上没有全局搜索框或快捷面板',
      '最终界面状态');
    console.log('  - 用例步骤 1、2 全部通过（用例步骤 3"多次快速按组合键"按要求不纳入本脚本）');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503191', 'level3'] });

  afterAll(async ({ device, system }) => {
    console.log('========== afterAll ==========');
    // 1) 关闭可能残留的全局搜索框、快捷面板、右键菜单，鼠标移出任务栏
    await closePopups(device, system);
    await closeSearchUi(device, system, 'afterAll');
    // 2) 关闭本用例打开的应用窗口，删除临时目录
    await closeAppWindows(system);
    await system.exec(`rm -rf ${TEMP_DIR_A} ${TEMP_DIR_B}`);
    await parkMouse(system);
    await sleep(800);
    // 3) 环境还原校验：任务栏托盘区布局与进入用例前一致，且没有残留窗口
    const finalLayout = await readDockIcons(system);
    const finalPanel = await readPanel(system);
    const finalMenu = await readPanelMenu(system);
    const finalSearch = await readSearchWindows(system);
    const finalApps = await listAppWindows(system);
    const leftoverApps = finalApps.filter((id) => openedAppWindows.indexOf(id) !== -1);
    console.log(`  - 环境还原校验：托盘区图标 ${finalLayout.centers.length} 个（${finalLayout.centers.join('/')}）；`
      + `面板 ${finalPanel.open ? '仍打开' : '已关闭'}，右键菜单 ${finalMenu.open ? '仍打开' : '已关闭'}，`
      + `搜索框/搜索设置窗口 ${finalSearch.length === 0 ? '已关闭' : `仍残留 ${finalSearch.length} 个`}，`
      + `本用例打开的应用窗口 ${leftoverApps.length === 0 ? '已关闭' : `仍残留 ${leftoverApps.length} 个`}`);
    assertFalse(finalPanel.open, '环境还原失败：快捷面板未关闭');
    assertFalse(finalMenu.open, '环境还原失败：右键菜单未关闭');
    assertEqual(finalSearch.length, 0, `环境还原失败：全局搜索框/搜索设置窗口未关闭（残留 ${finalSearch.length} 个）`);
    assertEqual(leftoverApps.length, 0, `环境还原失败：本用例打开的应用窗口未关闭（残留 ${leftoverApps.join(',')}）`);
    const leftoverDirs = String((await system.exec(`ls -d ${TEMP_DIR_A} ${TEMP_DIR_B} 2>/dev/null`)).stdout || '').trim();
    assertEqual(leftoverDirs, '', `环境还原失败：临时目录未删除（${leftoverDirs}）`);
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
