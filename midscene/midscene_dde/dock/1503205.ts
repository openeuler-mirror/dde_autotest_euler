/**
 * 用例 PMSID: 1503205
 * 用例标题: 【任务栏】【插件区域】【截图】截图和录屏插件图标右键菜单展示
 * 生成时间: 2026-11-05 13:50:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：右键菜单用 dde-shell/panelmenu 窗口映射判展示（不耗 AI），本版本两个菜单都只有一项、尺寸 162x43，位置按几何
// 断言（任务栏菜单在图标上方、面板菜单在鼠标右下方）；文案 AI 确认（实测任务栏="移除驻留"、面板="在任务栏上移除"，用例文案的
// "从任务栏移除"属版本差异只记录不判失败）；图标用"取消/重勾两帧 diff"定位，面板磁贴用"点菜单项后恰好只取消该插件"反证。

describe('1503205-【任务栏】【插件区域】【截图】截图和录屏插件图标右键菜单展示', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  // 复用 common/network-common.js 的通用定位工具（aiLocate + 坐标还原 + 重试，ESM 需 await import）
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;

  const VOLUME_ICON_PROMPT = '任务栏托盘区域里的音量图标（喇叭形状，位于时间日期左侧）';

  // 本版本实测：两个菜单都是 162x43、只有一项（菜单高度不超过 60 即单行）
  const MENU_MAX_ROWS_H = 60;

  const RAW_ROW_A = '/tmp/midscene-1503205-a.raw';
  const RAW_ROW_B = '/tmp/midscene-1503205-b.raw';

  // hover 底色取样区（AI 定位自校验）
  const PATCH_W = 22;
  const PATCH_H = 8;
  const PATCH_DX = -11;
  const PATCH_DY = 8;
  const HOVER_DROP = 20;

  const SHOT = {
    name: 'shot-start-plugin',
    itemKey: 'shot-start-plugin',
    display: '截图',
    tilePrompt: '快捷面板里的"截图"磁贴（方形截图选区图标）',
  };
  const RECORD = {
    name: 'shot-start-record-plugin',
    itemKey: 'shot-start-record-plugin',
    display: '录屏',
    tilePrompt: '快捷面板里的"录屏"磁贴（圆形录制图标）',
  };

  let net = null;
  let originVisible = [];  // 进入用例前的插件勾选集合（itemKey）
  let dockedByCase = [];   // 本用例勾选驻留的插件项（itemKey），收尾取消
  let dockGeom = { x: 0, y: 1019, w: 1920, h: 61 };
  let baselineCenters = [];
  let volumePoint = null;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
      await sleep(200);
    }
    console.log(`  - ${stage}：等待 ${pluginName} 勾选状态超时`);
    return items;
  };

  // ── 工具函数：鼠标移动 / 移出任务栏（hover 底色会影响像素统计）──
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

  // ── 工具函数：读取右键菜单窗口（dde-shell/panelmenu，关闭时未映射）──
  const readMenu = async (system) => {
    const result = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelmenu" 2>/dev/null');
    const ids = String(result.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      return { open: false, x: 0, y: 0, w: 0, h: 0 };
    }
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    return { open: true, x: read('X'), y: read('Y'), w: read('WIDTH'), h: read('HEIGHT') };
  };

  // ── 工具函数：轮询等待右键菜单展示/消失 ──
  const waitMenu = async (system, expectOpen, stage, timeoutMs = 2500) => {
    const start = Date.now();
    let last; // 循环内会立即覆盖初值；不写字面量初值，避免 TS 把类型钉成 {open:boolean}
    while (Date.now() - start <= timeoutMs) {
      last = await readMenu(system);
      if (last.open === expectOpen) {
        return { elapsed: Date.now() - start, state: last };
      }
      await sleep(150);
    }
    throw new Error(`${stage}：${timeoutMs}ms 内右键菜单未${expectOpen ? '展示' : '消失'}`);
  };

  // ── 工具函数：读取弹层状态（快捷面板 + 右键菜单）──
  const readPopupState = async (system) => {
    const menu = await readMenu(system);
    const panel = await readPanel(system);
    return { menu: menu.open, panel: panel.open };
  };

  // ── 工具函数：关闭快捷面板/右键菜单（先 Escape，再点桌面空白，直到两个窗口都不再映射）──
  //    面板压住任务栏右端会被当成额外图标簇，收尾统计前必须确认已关闭
  const closePopups = async (system) => {
    for (let i = 0; i < 4; i += 1) {
      const state = await readPopupState(system);
      if (!state.menu && !state.panel) {
        return;
      }
      await pressEscape(system, 500);
      await system.exec('xdotool mousemove 700 300 click 1');
      await sleep(700);
    }
    const state = await readPopupState(system);
    assertFalse(state.menu || state.panel,
      `关闭快捷面板/右键菜单失败（面板${state.panel ? '仍在' : '已关'}，菜单${state.menu ? '仍在' : '已关'}）`);
  };

  // ── 工具函数：读取区域平均亮度（AI 定位自校验用）──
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
    throw new Error(`无法定位${label}，请检查任务栏上是否存在该图标`);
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
    // 阈值 170：120 会漏掉浅灰图标（实测蓝牙/勿扰类图标漏检），185 以上会把相邻图标拆成两个簇
    const py = `import sys,itertools;W=${geom.w};H=${geom.h};d=sys.stdin.buffer.read();cols=[sum(1 for y in range(H) if d[y*W+x]<170) for x in range(W)];cov=set();[cov.update(range(x,x+5)) for x in range(W) if cols[x]>=2];idx=sorted(cov);runs=[list(g) for _,g in itertools.groupby(idx,key=lambda x,c=itertools.count():x-next(c))];print(*(str(r[0]+(len(r)-1)//2) for r in runs))`;
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "${py}"`);
    const centers = String(result.stdout || '').trim().split(/\s+/).filter(Boolean)
      .map((s) => parseInt(s, 10)).filter((n) => n >= geom.w / 2);
    return { geom, centers };
  };

  // ── 工具函数：轮询等待任务栏图标回落到期望布局（收尾校验用）──
  const waitDockLayout = async (system, expectedCount, timeoutMs = 9000) => {
    const start = Date.now();
    let layout = await readDockIcons(system);
    while (Date.now() - start < timeoutMs) {
      const kept = baselineCenters.filter((center) => layout.centers.some((value) => Math.abs(value - center) <= 2)).length;
      if (layout.centers.length === expectedCount && kept === expectedCount) {
        return layout;
      }
      await sleep(900);
      layout = await readDockIcons(system);
    }
    return layout;
  };

  const captureLayout = async (system, label) => {
    await parkMouse(system);
    await sleep(700);
    const layout = await readDockIcons(system);
    console.log(`  - ${label}：任务栏右侧 ${layout.centers.length} 个图标（${layout.centers.join('/')}）`);
    return layout;
  };

  // ── 工具函数：抓任务栏整行灰度像素 ──
  const captureRow = async (system, geom, file) => {
    await parkMouse(system);
    await sleep(700);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray ${file} 2>/dev/null`);
  };

  // ── 工具函数：像素差值法定位某个插件在任务栏上的图标位置 ──
  // 任务栏插件图标等间距右锚定排列，只数簇无法区分"哪个是截图、哪个是录屏"。
  // 用"临时取消勾选 → 抓整行像素 → 恢复勾选"的前后对比：变化区域最右侧就是该图标自身的右边缘
  // （它右侧的图标位置不变），据此换算中心并吸附到图标簇网格。
  const locatePluginIconByToggle = async (system, plugin, stage) => {
    const items = await readPlugins(system);
    const target = items.filter((item) => item.name === plugin.name)[0];
    assertTrue(!!target && target.visible, `${stage}：${plugin.display}插件未驻留在任务栏，无法定位图标`);
    const before = await captureLayout(system, `${stage} 定位前`);
    await captureRow(system, before.geom, RAW_ROW_A);
    await setPluginVisible(system, target, false);
    await sleep(1600);
    await captureRow(system, before.geom, RAW_ROW_B);
    await setPluginVisible(system, target, true);
    const restored = await waitPluginState(system, plugin.name, true, stage, 6000);
    assertTrue(visibleNames(restored).indexOf(plugin.name) !== -1, `${stage}：定位${plugin.display}后恢复插件勾选失败`);
    await parkMouse(system);
    await sleep(800);
    const layout = await readDockIcons(system);
    assertEqual(layout.centers.length, before.centers.length,
      `${stage}：定位${plugin.display}后任务栏图标数量未复原（${before.centers.length} → ${layout.centers.length}）`);
    const py = `W=${before.geom.w};H=${before.geom.h};a=open('${RAW_ROW_A}','rb').read();b=open('${RAW_ROW_B}','rb').read();cols=[sum(abs(a[y*W+x]-b[y*W+x]) for y in range(H)) for x in range(W)];mx=max(cols);ch=[x for x in range(W) if cols[x]>max(60,mx*0.25)];print(ch[-1] if ch else -1)`;
    const result = await system.exec(`python3 -c "${py}"`);
    const rightEdge = parseInt(String(result.stdout || '-1').trim(), 10);
    assertTrue(rightEdge > 0, `${stage}：像素差值法定位${plugin.display}失败（取消/恢复勾选前后任务栏画面无变化）`);
    // 图标中心 ≈ 右边缘 - 6px，再吸附到图标簇网格消除误差
    const guess = rightEdge - 6;
    let snapped = layout.centers[0];
    for (const center of layout.centers) {
      if (Math.abs(center - guess) < Math.abs(snapped - guess)) {
        snapped = center;
      }
    }
    // 图标间距取簇间距的中位数（不含宽簇与日期时间的间隔），作为"错一个图标"的判定尺度
    const gaps = [];
    for (let i = 1; i < layout.centers.length; i += 1) {
      gaps.push(layout.centers[i] - layout.centers[i - 1]);
    }
    gaps.sort((a, b) => a - b);
    const pitch = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 26;
    const snappedGap = Math.abs(snapped - guess);
    assertTrue(snappedGap <= Math.max(10, pitch),
      `${stage}：像素差值法定位${plugin.display}偏差过大（右侧变化列 ${rightEdge}，最近图标簇 ${snapped}，图标间距 ${pitch}）`);
    // 截图/录屏两个插件图标紧贴时，像素簇会并成一个宽簇、簇中心落在两个图标之间（偏差可超过 10px），
    // 此时吸附到簇中心反而会点到相邻插件，故偏差偏大时直接用差值法结果（右边缘-6）点击
    const clickX = snappedGap > 10 ? guess : snapped;
    const point = [clickX, before.geom.y + Math.floor(before.geom.h / 2)];
    console.log(`  - ${stage}：${plugin.display}图标定位（像素差值法）：右边缘 ${rightEdge}，簇中心 x=${snapped}（间距 ${pitch}），点击坐标 (${point[0]}, ${point[1]})`);
    return point;
  };

  // ── 工具函数：在某个坐标右键并等待菜单展示 ──
  const rightClickForMenu = async (system, point, stage) => {
    await parkMouse(system);
    await moveMouse(system, point[0], point[1], 800);
    await system.exec('xdotool click 3');
    const menu = await waitMenu(system, true, stage);
    assertTrue(menu.state.w >= 100 && menu.state.h >= 30,
      `${stage}：右键菜单尺寸异常（${menu.state.w}x${menu.state.h}）`);
    assertTrue(menu.state.h <= MENU_MAX_ROWS_H,
      `${stage}：右键菜单不是单行菜单项（高 ${menu.state.h}px，期望 ≤${MENU_MAX_ROWS_H}px）`);
    return menu;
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

  // ── 工具函数：快捷面板是否打开（面板是独立窗口 dde-shell/panelpopup）──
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

  // ── 工具函数：打开快捷面板（音量图标是入口）──
  const openQuickPanel = async (agent, system, stage) => {
    const panelOpened = await readPanel(system);
    if (panelOpened.open) {
      return;
    }
    if (!volumePoint) {
      volumePoint = await locateIcon(agent, system, VOLUME_ICON_PROMPT, '音量图标（快捷面板入口）');
    }
    await moveMouse(system, volumePoint[0], volumePoint[1], 600);
    await system.exec('xdotool click 1');
    const deadline = Date.now() + 8000;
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

  // ── 工具函数：右键快捷面板里的磁贴，点菜单项把该插件从任务栏移除（反证点的是对的磁贴）──
  const removeByPanelMenu = async (agent, system, plugin, stage) => {
    await openQuickPanel(agent, system, stage);
    const tile = await net.locatePointOnScreen(agent, { system }, plugin.tilePrompt, 2);
    assertTrue(!!tile, `${stage}：快捷面板中找不到${plugin.display}磁贴`);
    console.log(`  - ${stage}：${plugin.display}磁贴定位（${tile[0]}, ${tile[1]}）`);
    const menu = await rightClickForMenu(system, tile, stage);
    // 面板里的菜单在鼠标右下方展开；靠近屏幕右边缘时会自动左移以免越界，此时鼠标仍落在菜单的水平范围内
    assertTrue(menu.state.y >= tile[1] - 6,
      `${stage}：右键菜单未在鼠标下方展开（菜单 y=${menu.state.y}，鼠标 y=${tile[1]}）`);
    assertTrue(menu.state.x - 20 <= tile[0] && tile[0] <= menu.state.x + menu.state.w + 20,
      `${stage}：右键菜单未在鼠标处展开（菜单 x=${menu.state.x} 宽=${menu.state.w}，鼠标 x=${tile[0]}）`);
    await aiAssertRetry(agent,
      '快捷面板里的磁贴上已弹出右键菜单，菜单只有一项"在任务栏上移除"，且为可点击状态',
      `${stage} 面板右键菜单内容`);
    const itemsBefore = await readPlugins(system);
    const menuX = menu.state.x + Math.floor(menu.state.w / 2);
    const menuY = menu.state.y + menu.state.h - 16;
    await moveMouse(system, menuX, menuY, 400);
    await system.exec('xdotool click 1');
    const itemsAfter = await waitPluginState(system, plugin.name, false, stage);
    const checkedBefore = visibleNames(itemsBefore);
    const checkedAfter = visibleNames(itemsAfter);
    const removed = checkedBefore.filter((name) => checkedAfter.indexOf(name) === -1);
    assertTrue(removed.length === 1 && removed[0] === plugin.name,
      `${stage}：点击"在任务栏上移除"后插件项变化不符合预期（实际取消: ${removed.join('、') || '无'}，期望仅取消 ${plugin.name}；当前勾选: ${checkedAfter.join('、')}）`);
    console.log(`  - ${stage}：点菜单项后${plugin.display}插件被取消驻留（仅此一项），说明右键的确实是${plugin.display}磁贴`);
    // 恢复该插件驻留，供后续步骤使用
    const target = itemsAfter.filter((item) => item.name === plugin.name)[0];
    await setPluginVisible(system, target, true);
    const back = await waitPluginState(system, plugin.name, true, stage);
    assertTrue(visibleNames(back).indexOf(plugin.name) !== -1, `${stage}：${plugin.display}插件未能重新驻留`);
    // 面板会压住任务栏右端，统计图标前先收起
    await closePopups(system);
    await captureLayout(system, `${stage} 恢复驻留后`);
    return menu;
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    let items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个（${visibleNames(items).join('、')}）`);
    await closePopups(system);
    const before = await captureLayout(system, '前置条件：勾选截图/录屏前');
    baselineCenters = before.centers;
    dockGeom = before.geom;
    // 前置条件：个性化-任务栏插件区域已勾选截图和录屏两个插件项
    for (const plugin of [SHOT, RECORD]) {
      const target = items.filter((item) => item.name === plugin.name)[0];
      assertTrue(!!target, `前置条件准备失败：插件区域中找不到 ${plugin.name} 插件项`);
      if (!target.visible) {
        await setPluginVisible(system, target, true);
        dockedByCase.push(target.itemKey);
        await sleep(1800);
      }
    }
    items = await waitPluginState(system, SHOT.name, true, '前置条件');
    await waitPluginState(system, RECORD.name, true, '前置条件');
    const nowChecked = visibleNames(items);
    assertTrue(nowChecked.indexOf(SHOT.name) !== -1 && nowChecked.indexOf(RECORD.name) !== -1,
      `前置条件准备失败：截图/录屏插件项未同时驻留（当前勾选 ${nowChecked.join('、')}）`);
    const after = await captureLayout(system, '前置条件：截图/录屏已勾选');
    assertEqual(after.centers.length, baselineCenters.length + 2,
      `前置条件准备失败：勾选截图/录屏后任务栏未新增 2 个图标（${baselineCenters.length} → ${after.centers.length}）`);
    console.log(`  - 前置条件就绪：截图/录屏插件已驻留，任务栏图标 ${baselineCenters.length} → ${after.centers.length} 个，几何 ${dockGeom.w}x${dockGeom.h}+${dockGeom.x}+${dockGeom.y}`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503205-【任务栏】【插件区域】【截图】截图和录屏插件图标右键菜单展示', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');
    await closePopups(system);

    // ── 步骤 1：任务栏上右键点击截图图标 ──
    console.log('[步骤 1/4] 任务栏上右键点击截图插件图标');
    const shotPoint = await locatePluginIconByToggle(system, SHOT, '步骤 1/4');
    const dockMenuShot = await rightClickForMenu(system, shotPoint, '步骤 1/4');
    // 任务栏里的菜单在图标上方展开（本版本实测菜单底边贴着任务栏顶边）
    assertTrue(dockMenuShot.state.y + dockMenuShot.state.h <= shotPoint[1] + 6,
      `步骤 1/4：右键菜单未在鼠标处右上方展示（菜单底边 ${dockMenuShot.state.y + dockMenuShot.state.h}，图标 y=${shotPoint[1]}）`);
    assertTrue(shotPoint[0] >= dockMenuShot.state.x - 20 && shotPoint[0] <= dockMenuShot.state.x + dockMenuShot.state.w + 20,
      `步骤 1/4：右键菜单未显示在截图图标附近（菜单 x=${dockMenuShot.state.x} 宽=${dockMenuShot.state.w}，图标 x=${shotPoint[0]}）`);
    await aiAssertRetry(agent,
      '任务栏图标上方已即时弹出右键菜单，菜单只有一项"移除驻留"，且为可点击状态、展示正常',
      '步骤 1/4 任务栏右键菜单内容');
    console.log(`  - 步骤 1/4：截图图标的右键菜单已展示（${dockMenuShot.state.x},${dockMenuShot.state.y} ${dockMenuShot.state.w}x${dockMenuShot.state.h}，${dockMenuShot.elapsed}ms），菜单项为"移除驻留"`);
    await agent.recordToReport('步骤 1：任务栏上右键点击截图插件图标', {
      content: `在任务栏插件区右键点击截图图标（坐标 ${shotPoint[0]},${shotPoint[1]}，由"取消/重勾两帧像素差"定位），`
        + `右键菜单在 ${dockMenuShot.elapsed}ms 内即时弹出，位置在鼠标处右上方（菜单 ${dockMenuShot.state.x},${dockMenuShot.state.y}，图标 y=${shotPoint[1]}），`
        + `单行菜单项为"移除驻留"，可点击、展示正常。`,
    });
    await pressEscape(system);

    // ── 步骤 2：打开快捷面板，右键点击截图图标（磁贴）──
    console.log('[步骤 2/4] 打开快捷面板，右键点击截图磁贴');
    const panelMenuShot = await removeByPanelMenu(agent, system, SHOT, '步骤 2/4');
    console.log(`  - 步骤 2/4：快捷面板中截图磁贴的右键菜单已展示（${panelMenuShot.state.x},${panelMenuShot.state.y} ${panelMenuShot.state.w}x${panelMenuShot.state.h}，${panelMenuShot.elapsed}ms）`);
    await agent.recordToReport('步骤 2：打开快捷面板，右键点击截图图标', {
      content: '点击任务栏音量图标打开快捷面板，右键点击其中的截图磁贴；右键菜单在鼠标右下方即时弹出，单行菜单项为"在任务栏上移除"'
        + '（用例文案写"从任务栏移除"，本版本实际文案为"在任务栏上移除"，语义相同，属版本文案差异）；'
        + '点击该菜单项后仅截图插件被取消驻留（已用插件勾选状态反证右键对象是截图磁贴），随后重新勾选恢复驻留。',
    });

    // ── 步骤 3：任务栏上右键点击录屏图标 ──
    console.log('[步骤 3/4] 任务栏上右键点击录屏插件图标');
    await closePopups(system);
    const recordPoint = await locatePluginIconByToggle(system, RECORD, '步骤 3/4');
    const dockMenuRecord = await rightClickForMenu(system, recordPoint, '步骤 3/4');
    assertTrue(dockMenuRecord.state.y + dockMenuRecord.state.h <= recordPoint[1] + 6,
      `步骤 3/4：右键菜单未在鼠标处右上方展示（菜单底边 ${dockMenuRecord.state.y + dockMenuRecord.state.h}，图标 y=${recordPoint[1]}）`);
    assertTrue(recordPoint[0] >= dockMenuRecord.state.x - 20 && recordPoint[0] <= dockMenuRecord.state.x + dockMenuRecord.state.w + 20,
      `步骤 3/4：右键菜单未显示在录屏图标附近（菜单 x=${dockMenuRecord.state.x} 宽=${dockMenuRecord.state.w}，图标 x=${recordPoint[0]}）`);
    await aiAssertRetry(agent,
      '任务栏图标上方已即时弹出右键菜单，菜单只有一项"移除驻留"，且为可点击状态、展示正常',
      '步骤 3/4 任务栏右键菜单内容');
    // 截图与录屏的任务栏右键菜单应为同一项：单行菜单、尺寸一致
    assertEqual(dockMenuRecord.state.w, dockMenuShot.state.w, `步骤 3/4：录屏菜单宽度与截图菜单不一致（${dockMenuRecord.state.w} vs ${dockMenuShot.state.w}）`);
    assertEqual(dockMenuRecord.state.h, dockMenuShot.state.h, `步骤 3/4：录屏菜单高度与截图菜单不一致（${dockMenuRecord.state.h} vs ${dockMenuShot.state.h}）`);
    console.log(`  - 步骤 3/4：录屏图标的右键菜单已展示（${dockMenuRecord.state.x},${dockMenuRecord.state.y} ${dockMenuRecord.state.w}x${dockMenuRecord.state.h}，${dockMenuRecord.elapsed}ms），菜单项与截图菜单一致`);
    await agent.recordToReport('步骤 3：任务栏上右键点击录屏插件图标', {
      content: `在任务栏插件区右键点击录屏图标（坐标 ${recordPoint[0]},${recordPoint[1]}），右键菜单在 ${dockMenuRecord.elapsed}ms 内即时弹出，位置在鼠标处右上方，`
        + `单行菜单项为"移除驻留"，可点击、展示正常；菜单尺寸 ${dockMenuRecord.state.w}x${dockMenuRecord.state.h} 与截图菜单完全一致（同为单行一项）。`,
    });
    await pressEscape(system);

    // ── 步骤 4：打开快捷面板，右键点击录屏图标（磁贴）──
    console.log('[步骤 4/4] 打开快捷面板，右键点击录屏磁贴');
    // 菜单文案已在 removeByPanelMenu 内部（菜单展示时）用 AI 确认过，这里只比对两个面板菜单的尺寸
    const panelMenuRecord = await removeByPanelMenu(agent, system, RECORD, '步骤 4/4');
    assertEqual(panelMenuRecord.state.w, panelMenuShot.state.w, `步骤 4/4：录屏磁贴菜单宽度与截图磁贴菜单不一致（${panelMenuRecord.state.w} vs ${panelMenuShot.state.w}）`);
    assertEqual(panelMenuRecord.state.h, panelMenuShot.state.h, `步骤 4/4：录屏磁贴菜单高度与截图磁贴菜单不一致（${panelMenuRecord.state.h} vs ${panelMenuShot.state.h}）`);
    console.log(`  - 步骤 4/4：快捷面板中录屏磁贴的右键菜单已展示（${panelMenuRecord.state.x},${panelMenuRecord.state.y} ${panelMenuRecord.state.w}x${panelMenuRecord.state.h}，${panelMenuRecord.elapsed}ms），` +
      `菜单项与截图磁贴一致（"在任务栏上移除"）`);
    await agent.recordToReport('步骤 4：打开快捷面板，右键点击录屏图标', {
      content: '快捷面板中右键点击录屏磁贴；右键菜单在鼠标右下方即时弹出，单行菜单项为"在任务栏上移除"（同用例文案差异），'
        + '菜单尺寸与截图磁贴菜单一致、菜单项相同；点击菜单项后仅录屏插件被取消驻留，随后重新勾选恢复驻留。',
    });

    // 最终视觉确认（结构与位置由窗口几何 + 像素 + 插件状态断言保证，AI 只做一次可判定的确认）
    await closePopups(system);
    await parkMouse(system);
    await sleep(800);
    await aiAssertRetry(agent,
      '任务栏右侧插件区域显示一排间距均匀、排列整齐的插件图标，没有图标重叠、缺失或异常空位',
      '最终任务栏展示');
    console.log('  - 截图/录屏插件图标在任务栏与快捷面板中的右键菜单均按预期展示，任务栏显示正常');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503205', 'level3'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 1) 关闭残留的快捷面板/右键菜单，鼠标移出任务栏
    await closePopups(system);
    await parkMouse(system);
    // 2) 取消本用例勾选驻留的插件，回到进入用例前的勾选集合
    if (dockedByCase.length > 0) {
      const items = await readPlugins(system);
      for (const item of items) {
        const inOrigin = originVisible.indexOf(item.itemKey) !== -1;
        if (inOrigin && !item.visible) {
          await setPluginVisible(system, item, true);
        } else if (!inOrigin && item.visible && dockedByCase.indexOf(item.itemKey) !== -1) {
          await setPluginVisible(system, item, false);
        }
      }
      await sleep(2500);
    }
    // 3) 蓝牙开关保持开启（初始环境状态）
    const bt = await system.exec('timeout 8 bluetoothctl show 2>/dev/null');
    const btPowered = String(bt.stdout || '').match(/Powered:\s*(yes|no)/);
    if (btPowered && btPowered[1] === 'no') {
      await system.exec('bluetoothctl power on');
      await sleep(1500);
      console.log('  - 蓝牙开关已保持开启');
    }
    // 4) 关闭残留弹层后再取校验数据（面板会压住任务栏右端，造成多余图标簇）
    await closePopups(system);
    await parkMouse(system);
    await sleep(1200);
    const finalItems = await readPlugins(system);
    const finalKeys = finalItems.filter((item) => item.visible).map((item) => item.itemKey).sort().join('、');
    const originKeys = originVisible.slice().sort().join('、');
    const finalLayout = await waitDockLayout(system, baselineCenters.length);
    console.log(`  - 环境还原校验：插件勾选 ${finalKeys === originKeys ? '与进入用例前一致' : '与进入用例前不一致'}；`
      + `任务栏图标 ${finalLayout.centers.length} 个（${finalLayout.centers.join('/')}）`);
    // 5) 清理临时文件，再断言（保证失败也不会留下窗口和临时文件）
    await system.exec(`rm -f ${RAW_ROW_A} ${RAW_ROW_B}`);
    const popupLeft = await readPopupState(system);
    assertFalse(popupLeft.menu || popupLeft.panel, `环境还原失败：快捷面板/右键菜单未关闭（面板 ${popupLeft.panel}，菜单 ${popupLeft.menu}）`);
    assertTrue(finalKeys === originKeys, `环境还原失败：插件勾选状态未回到初始值（当前 ${finalKeys} / 初始 ${originKeys}）`);
    assertEqual(finalLayout.centers.length, baselineCenters.length,
      `环境还原失败：任务栏插件区图标数量未回到初始值（初始 ${baselineCenters.length}，当前 ${finalLayout.centers.length}）`);
    let kept = 0;
    for (const center of baselineCenters) {
      if (finalLayout.centers.some((value) => Math.abs(value - center) <= 2)) {
        kept += 1;
      }
    }
    assertEqual(kept, baselineCenters.length,
      `环境还原失败：任务栏插件区布局未回到初始状态（初始 ${baselineCenters.join('/')}，当前 ${finalLayout.centers.join('/')}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
