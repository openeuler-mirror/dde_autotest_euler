/**
 * 用例 PMSID: 1504085
 * 用例标题: 【任务栏】【插件区域】个性化插件区域重新勾选改动过位置的插件后，在任务栏插件区同步展现且保持原拖动位置
 * 生成时间: 2026-11-05 09:50:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：Dock1 无排序接口，插件顺序只能靠真实拖拽（按下→停 800ms→30 步插值→停 900ms→松开）；蓝牙槽位用
// "取消→重勾两帧最左差异列"定位，位置断言用 24xH 灰度模板在任务栏整行做 SAD 搜索、以最右侧图标为锚从右往左数槽位；
// 勾选/取消用 setItemOnDock，afterAll 按槽位把图标拖回并断言还原（命令禁 $(...)，xdotool 拆两次调用）。

describe('1504085-【任务栏】【插件区域】个性化插件区域重新勾选改动过位置的插件后，在任务栏插件区同步展现且保持原拖动位置', () => {
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const ccCmd = 'busctl --user call org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1';

  // 参与"取消勾选 / 乱序重新勾选"的默认插件（身份由 plugins() 给出，不依赖像素识别）
  const INVOLVED = ['battery', 'shutdown', 'bluetooth', 'network'];
  const UNCHECK_ORDER = ['shutdown', 'network', 'battery', 'bluetooth'];
  const RECHECK_ORDER = ['bluetooth', 'shutdown', 'battery', 'network'];

  const ROW_BASE = '/tmp/midscene-1504085-base.raw';
  const ROW_NOW = '/tmp/midscene-1504085-now.raw';
  const ROW_OFF = '/tmp/midscene-1504085-off.raw';
  const TMPL_FILE = '/tmp/midscene-1504085-tmpl.raw';

  const SAME_TOL = 1200;   // 同一格"没变化"的容差（原始像素差总和）
  const CHANGE_MIN = 2500; // 判断某个格子内容真的变化了的阈值

  let originVisible = [];    // 进入用例前的插件勾选状态（itemKey）
  let baselineCenters = [];  // 进入用例前插件区图标坐标
  let gridCenters = [];      // 参与像素比对的格子中心（不含时间/音量区）
  let dockGeom = { x: 0, y: 1021, w: 1920, h: 59 };
  let prepared = false;      // beforeAll 是否已成功采集基线
  let dragSubjectX = 0;      // 被拖动插件图标的槽位中心 x
  let dragToX = 0;           // 拖动目标槽位中心 x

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
  const waitPluginState = async (system, pluginName, visible, stage, timeoutMs = 5000) => {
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

  // ── 工具函数：读取蓝牙开关状态（有适配器返回 yes/no，无适配器返回 unknown）──
  const readBluetoothPower = async (system) => {
    const result = await system.exec('timeout 8 bluetoothctl show 2>/dev/null');
    const matched = String(result.stdout || '').match(/Powered:\s*(yes|no)/);
    return matched ? matched[1] : 'unknown';
  };

  // ── 工具函数：移动鼠标 / 鼠标移出任务栏（hover 底色会影响像素统计）──
  const moveMouse = async (system, x, y, waitMs = 600) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    await moveMouse(system, 960, 360, 500);
  };

  // ── 工具函数：关闭快速设置面板/右键菜单等弹层 ──
  //    弹层会盖住任务栏右侧插件区，导致聚类把面板内容当成图标（实测出现过 961/1912 这类假簇）
  const dismissPopups = async (system) => {
    await system.exec('xdotool key Escape');
    await sleep(300);
    await system.exec('xdotool mousemove 1700 300 click 1');
    await sleep(500);
  };

  // ── 工具函数：等待任务栏插件区图标数量达到期望（勾选/拖动后图标显现有延迟）──
  const waitIconsAtLeast = async (system, minCount, stage) => {
    let layout = await readDockIcons(system);
    for (let attempt = 1; attempt <= 8 && layout.centers.length < minCount; attempt += 1) {
      console.log(`  - ${stage}：图标 ${layout.centers.length} 个（期望 ≥ ${minCount}），等待第 ${attempt} 次`);
      await sleep(700);
      layout = await readDockIcons(system);
    }
    return layout;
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
    // 阈值 170：120 会漏掉浅灰图标（勿扰模式月亮、蓝牙），185 以上会把相邻图标拆成两个簇
    const py = `import sys,itertools;W=${geom.w};H=${geom.h};d=sys.stdin.buffer.read();cols=[sum(1 for y in range(H) if d[y*W+x]<170) for x in range(W)];cov=set();[cov.update(range(x,x+5)) for x in range(W) if cols[x]>=2];idx=sorted(cov);runs=[list(g) for _,g in itertools.groupby(idx,key=lambda x,c=itertools.count():x-next(c))];print(*(str(r[0]+(len(r)-1)//2) for r in runs))`;
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "${py}"`);
    // 只统计任务栏最右侧的插件区域：左侧是运行中应用的窗口图标（会随开/关窗口增删），
    // 用屏幕右半区（w/2）过滤不够，实测仍会把 x=1151/1218 这类应用图标算进来。
    const pluginStart = geom.w - 420;
    const rawCenters = String(result.stdout || '').trim().split(/\s+/).filter(Boolean)
      .map((s) => parseInt(s, 10));
    const centers = rawCenters.filter((n) => n >= pluginStart);
    const fallback = rawCenters.filter((n) => n >= geom.w / 2);
    const gaps = [];
    for (let i = 1; i < centers.length; i++) {
      gaps.push(centers[i] - centers[i - 1]);
    }
    // 任务栏图标间距约 26px，出现 ≥40px 的相邻间距说明有空洞
    const bigGaps = gaps.filter((g) => g >= 40).length;
    if (centers.length < 3) {
      // 兜底：插件区域异常拥挤/窗口几何变化时退回屏幕右半区
      return { geom, centers: fallback, bigGaps };
    }
    return { geom, centers, bigGaps };
  };

  // ── 工具函数：抓任务栏整行灰度像素（像素差值校验用）──
  const captureDockRow = async (system, geom, file) => {
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray ${file} 2>/dev/null`);
  };

  // ── 工具函数：返回两次截图最右侧发生变化的列（-1 表示画面完全没变）──
  // noiseFile：不做任何操作、间隔相同的基线帧，用来排除任务栏时钟这类自己会刷新的区域
  const rightmostChangedColumn = async (system, geom, fileA, noiseFile, fileB) => {
    const py = `W=${geom.w};H=${geom.h};a=open('${fileA}','rb').read();n=open('${noiseFile}','rb').read();b=open('${fileB}','rb').read();`
      + `f=lambda x,y:[sum(abs(x[k*W+i]-y[k*W+i]) for k in range(H)) for i in range(W)];`
      + `ca=f(a,b);cn=f(a,n);th=max(60,max(ca)*0.25);nt=max(60,max(cn)*0.25);`
      + `chg=[i for i in range(W) if ca[i]>th and cn[i]<=nt];print(chg[-1] if chg else -1)`;
    const result = await system.exec(`python3 -c "${py}"`);
    return parseInt(String(result.stdout || '-1').trim(), 10);
  };

  // ── 工具函数：打开控制中心 → 个性化 → 桌面和任务栏 → 插件区域 ──
  const openControlCenterPluginArea = async (system) => {
    await system.exec(`${ccCmd} ShowPage s personalization/dock/pluginArea`);
    for (let i = 0; i < 24; i++) {
      await sleep(500);
      // 用 wmctrl 判断控制中心窗口是否存在：DDE 下 xdotool --onlyvisible 对该窗口不可靠（隐藏时也返回 0）
      const found = await system.exec('wmctrl -l | grep -c "控制中心" || true');
      if (parseInt(String(found.stdout || '0').trim(), 10) > 0) {
        await sleep(1500); // 等待页面切换动画结束
        return;
      }
    }
    throw new Error('打开控制中心插件区域页面失败（未找到控制中心窗口）');
  };

  // ── 工具函数：关闭控制中心，返回关闭后仍可见的控制中心窗口数 ──
  const closeControlCenter = async (system) => {
    await system.exec(`${ccCmd} Hide`);
    await sleep(1500);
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

  // ── 工具函数：勾选/取消勾选并等待插件项状态同步 ──
  const togglePlugin = async (system, items, pluginName, visible, stage) => {
    const target = items.filter((item) => item.name === pluginName)[0];
    assertTrue(!!target, `${stage}：插件区域中找不到 ${pluginName} 插件项`);
    assertTrue(target.visible !== visible, `${stage}：${pluginName} 当前状态已为 ${visible ? '勾选' : '未勾选'}，无法执行操作`);
    await setPluginVisible(system, target, visible);
    const after = await waitPluginState(system, pluginName, visible, stage);
    const names = visibleNames(after);
    assertTrue(visible ? names.indexOf(pluginName) !== -1 : names.indexOf(pluginName) === -1, `${stage}：${pluginName} 插件项未同步${visible ? '勾选' : '取消勾选'}`);
    return after;
  };
  // ── 工具函数：把鼠标移开、抓任务栏整行灰度图到文件 ──
  const captureRow = async (system, file) => {
    await parkMouse(system);
    await sleep(650);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${dockGeom.w}x${dockGeom.h} -i :0+${dockGeom.x},${dockGeom.y} -frames:v 1 -f rawvideo -pix_fmt gray ${file} 2>/dev/null`);
  };

  // ── 工具函数：两帧图像逐格比较，返回每格暗像素总量差（顺序与 gridCenters 一致）──
  const cellDiffs = async (system, fileA, fileB) => {
    // 采样行范围按实际任务栏高度取（不同机器任务栏高度不同：1920x59 / 1920x48），不能写死
    const py = `W=${dockGeom.w};H=${dockGeom.h};a=open('${fileA}','rb').read();b=open('${fileB}','rb').read();g=[${gridCenters.join(',')}];`
      + `print(' '.join(str(abs(sum(255-a[y*W+x] for x in range(c-12,c+12) for y in range(0,H))-sum(255-b[y*W+x] for x in range(c-12,c+12) for y in range(0,H)))) for c in g))`;
    const result = await system.exec(`python3 -c "${py}"`);
    return String(result.stdout || '').trim().split(/\s+/).filter(Boolean).map((s) => parseInt(s, 10));
  };

  const maxCellDiff = async (system, fileA, fileB) => {
    const diffs = await cellDiffs(system, fileA, fileB);
    return diffs.reduce((max, value) => (value > max ? value : max), 0);
  };

  // ── 工具函数：拖动任务栏图标（按下 → 悬停 800ms → 30 步插值 → 停留 900ms → 松开）──
  const dragIcon = async (system, fromX, toX) => {
    const y = dockGeom.y + Math.floor(dockGeom.h / 2);
    await system.exec(`xdotool mousemove ${fromX} ${y}`);
    await sleep(500);
    await system.exec('xdotool mousedown 1');
    await sleep(800);
    const py = `import subprocess,time;f=${fromX};t=${toX};y=${y};`
      + `[(subprocess.run(['xdotool','mousemove',str(int(round(f+(t-f)*i/30))),str(y)]),time.sleep(0.06)) for i in range(1,31)];time.sleep(0.9)`;
    await system.exec(`python3 -c "${py}"`);
    await system.exec('xdotool mouseup 1');
    await sleep(1800);
    await parkMouse(system);
    // 拖拽落点若正好在插件区右侧的“快速设置”按钮上，松手会被当成点击并弹出面板，盖住插件区
    await system.exec('xdotool key Escape');
    await sleep(300);
    await system.exec('xdotool mousemove 1700 300 click 1');
    await sleep(400);
  };

  // ── 工具函数：从整行图里裁出某个槽位的图标（24xH 灰度模板）──
  const cropCell = async (system, rowFile, centerX, outFile) => {
    const py = `W=${dockGeom.w};H=${dockGeom.h};d=open('${rowFile}','rb').read();c=${centerX};`
      + `b=bytearray();[b.extend(d[y*W+c-12:y*W+c+12]) for y in range(H)];open('${outFile}','wb').write(bytes(b))`;
    await system.exec(`python3 -c "${py}"`);
  };

  // ── 工具函数：在整行图里搜索模板，返回最佳匹配的槽位中心 x（SAD 最小）──
  const findCellX = async (system, rowFile, tmplFile, searchFrom, searchTo) => {
    const py = `W=${dockGeom.w};H=${dockGeom.h};d=open('${rowFile}','rb').read();t=open('${tmplFile}','rb').read();w=24;`
      + `r=[(sum(abs(d[y*W+x]-t[y*w+(x-c+12)]) for y in range(H) for x in range(c-12,c+12)),c) for c in range(${searchFrom},${searchTo}+1)];`
      + `print(min(r)[1])`;
    const result = await system.exec(`python3 -c "${py}"`);
    return parseInt(String(result.stdout || '').trim(), 10);
  };

  // ── 工具函数：找两帧图里最左侧出现差异的列（用于定位"被取消勾选的插件"在哪个槽位）──
  const findFirstDiffCol = async (system, fileA, fileB, fromX, toX) => {
    const py = `W=${dockGeom.w};H=${dockGeom.h};a=open('${fileA}','rb').read();b=open('${fileB}','rb').read();`
      + `r=[x for x in range(${fromX},${toX}) if sum(1 for y in range(H) if abs(a[y*W+x]-b[y*W+x])>25)>6];print(r[0] if r else -1)`;
    const result = await system.exec(`python3 -c "${py}"`);
    return parseInt(String(result.stdout || '').trim(), 10);
  };

  // ── 工具函数：槽位号以"最右侧图标（时间/AI，右对齐固定不动）"为锚，从右往左数 ──
  //    这样插件区左侧冒出/消失无关图标（托盘驻留应用、更新图标等）时槽位号不漂移。
  const slotOf = (x, centers) => Math.round((centers[centers.length - 1] - x) / 26);
  const centerOfSlot = (centers, slot) => {
    const index = centers.length - 1 - slot;
    return centers[index < 0 ? 0 : index];
  };

  // ── 工具函数：拖动并校验（拖动偶发不生效/少落一格，按画面差重试）──
  const dragWithCheck = async (system, fromX, toX, refFile, expectChanged, stage) => {
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      await dragIcon(system, fromX, toX);
      await captureRow(system, ROW_NOW);
      const diff = await maxCellDiff(system, refFile, ROW_NOW);
      const ok = expectChanged ? diff > CHANGE_MIN : diff <= SAME_TOL;
      console.log(`  - ${stage}：第 ${attempt} 次拖动后与参照画面的最大格子差 ${diff}`);
      if (ok) {
        return diff;
      }
    }
    return -1;
  };

  // ── 工具函数：按当前画面与初始画面的差集，把变化的图标拖回初始顺序 ──
  const restoreRowToBaseline = async (system, stage) => {
    let maxDiff = 0;
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await captureRow(system, ROW_NOW);
      const diffs = await cellDiffs(system, ROW_BASE, ROW_NOW);
      maxDiff = diffs.reduce((max, value) => (value > max ? value : max), 0);
      if (maxDiff <= SAME_TOL) {
        return maxDiff;
      }
      const changed = gridCenters.filter((center, index) => diffs[index] > CHANGE_MIN);
      if (changed.length === 0) {
        return maxDiff;
      }
      const from = changed[changed.length - 1];
      const to = changed[0];
      if (from === to) {
        break;
      }
      console.log(`  - ${stage}：第 ${attempt} 次修正，把 x=${from} 的图标拖到 x=${to}（变化格子 ${changed.join('/')}，最大差 ${maxDiff}）`);
      await dragIcon(system, from, to);
    }
    await captureRow(system, ROW_NOW);
    return await maxCellDiff(system, ROW_BASE, ROW_NOW);
  };

  // ── 工具函数：抓一次布局并打印 ──
  const captureLayout = async (system, label) => {
    await parkMouse(system);
    await sleep(700);
    const layout = await readDockIcons(system);
    console.log(`  - ${label}：${layout.centers.length} 个图标（${layout.centers.join('/')}）`);
    return layout;
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    let items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    // 前置条件：默认插件（电池/关机/蓝牙/网络）必须驻留在任务栏；缺失时先勾选（afterAll 会还原到勾选状态）
    const docked = [];
    for (const name of INVOLVED) {
      const target = items.filter((item) => item.name === name)[0];
      assertTrue(!!target, `前置条件准备失败：插件区域中找不到 ${name} 插件项`);
      if (!target.visible) {
        await setPluginVisible(system, target, true);
        docked.push(name);
        await sleep(700);
      }
    }
    if (docked.length > 0) {
      await sleep(1500);
      items = await readPlugins(system);
      console.log(`  - 前置条件：已勾选驻留缺失的默认插件 ${docked.join('、')}`);
    }
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个（${visibleNames(items).join('、')}）`);
    // 前置条件：蓝牙开关开启（蓝牙插件图标只在开机时渲染）
    if ((await readBluetoothPower(system)) !== 'yes') {
      await system.exec('bluetoothctl power on');
      await sleep(2000);
      console.log('  - 前置条件：蓝牙开关已开启');
    }
    await parkMouse(system);
    await sleep(900);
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
    // 任务栏右侧还可能有托盘驻留应用图标，最右侧两个簇是时间日期和 AI 图标（时间会每分钟刷新），不参与逐格比对
    gridCenters = baselineCenters.slice(0, -2);
    await captureRow(system, ROW_BASE);

    // 通过"取消勾选蓝牙 → 图标消失 → 重新勾选 → 图标回来"确定一个真实插件槽位
    // （插件区左侧可能有托盘驻留应用图标，不能直接拿最左侧簇当插件）
    const bt = items.filter((item) => item.name === 'bluetooth')[0];
    await setPluginVisible(system, bt, false);
    await sleep(1600);
    await captureRow(system, ROW_OFF);
    const firstDiffCol = await findFirstDiffCol(system, ROW_BASE, ROW_OFF, baselineCenters[0] - 26, baselineCenters[baselineCenters.length - 3]);
    await setPluginVisible(system, bt, true);
    await sleep(1600);
    await captureRow(system, ROW_BASE);
    if (firstDiffCol > 0) {
      // 图标消失会让该槽位左侧第一个像素开始变化，图标 24px 宽，中心 = 首个差异列 + 12，再吸附到最近的槽位中心
      const guess = firstDiffCol + 12;
      let nearest = baselineCenters[0];
      for (const center of baselineCenters) {
        if (Math.abs(center - guess) < Math.abs(nearest - guess)) {
          nearest = center;
        }
      }
      dragSubjectX = nearest;
      console.log(`  - 通过取消/重新勾选蓝牙定位到插件槽位 x=${dragSubjectX}（首个差异列 ${firstDiffCol}）`);
    } else {
      dragSubjectX = baselineCenters[0];
      console.log(`  - 取消蓝牙后未检测到差异列，退回使用最左侧簇 x=${dragSubjectX}`);
    }
    dragToX = dragSubjectX + 52;
    await cropCell(system, ROW_BASE, dragSubjectX, TMPL_FILE);
    prepared = true;
    console.log(`  - 前置条件就绪：任务栏几何 ${dockGeom.w}x${dockGeom.h}+${dockGeom.x}+${dockGeom.y}，插件区图标 ${baselineCenters.length} 个（${baselineCenters.join('/')}）`);
    console.log(`  - 拖动对象：默认插件（蓝牙）图标 x=${dragSubjectX}，目标槽位 x=${dragToX}；已采集该图标的 24x${dockGeom.h} 灰度模板`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1504085-【任务栏】【插件区域】个性化插件区域重新勾选改动过位置的插件后，在任务栏插件区同步展现且保持原拖动位置', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');
    assertTrue(prepared && baselineCenters.length >= 5, `初始任务栏插件区图标数量异常（${baselineCenters.length} 个）`);
    const startSlot = slotOf(dragSubjectX, baselineCenters);
    const searchFrom = dragSubjectX - 26 * 2;
    const searchTo = dragSubjectX + 26 * 5;

    // 步骤 0：打开到 控制中心 → 个性化 → 桌面和任务栏 → 插件区域
    console.log('[步骤 0] 打开到控制中心-个性化-桌面和任务栏-插件区域');
    await openControlCenterPluginArea(system);
    await sleep(1200);
    // AI 视觉确认页面已切到"插件区域"：偶发误判（页面动画/截图时机），失败时重开一次页面再确认
    let ccOk = false;
    for (let attempt = 1; attempt <= 2 && !ccOk; attempt += 1) {
      try {
        await agent.aiAssert('屏幕上显示了一个设置窗口，面包屑路径为"个性化 / 桌面和任务栏 / 插件区域"，页面标题为"插件区域"，下方是一列带开关按钮的插件项（如电池、多任务视图、蓝牙）', { deepThink: true });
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

    // ── 步骤 1：拖动默认插件图标改变位置 ──
    console.log(`[步骤 1/2] 在任务栏上把默认插件（蓝牙）图标从 x=${dragSubjectX} 拖到 x=${dragToX}`);
    let movedX = dragSubjectX;
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      await dragIcon(system, dragSubjectX, dragToX);
      await captureRow(system, ROW_NOW);
      movedX = await findCellX(system, ROW_NOW, TMPL_FILE, searchFrom, searchTo);
      const layoutNow = await readDockIcons(system);
      const slotNow = slotOf(movedX, layoutNow.centers);
      console.log(`  - 步骤 1/2：第 ${attempt} 次拖动后，图标模板匹配到 x=${movedX}（第 ${slotNow} 个槽位）`);
      if (slotNow !== startSlot) {
        break;
      }
    }
    await waitIconsAtLeast(system, baselineCenters.length, '步骤 1/2 拖动后');
    const draggedLayout = await captureLayout(system, '拖动后');
    const draggedSlot = slotOf(movedX, draggedLayout.centers);
    assertNotEqual(draggedSlot, startSlot, `步骤 1/2：拖动后插件图标未改变位置（拖动前后都在第 ${startSlot} 个槽位）`);
    assertEqual(keptCount(baselineCenters, draggedLayout.centers), baselineCenters.length, `步骤 1/2：拖动后出现图标缺失（拖动前 ${baselineCenters.join('/')}，拖动后 ${draggedLayout.centers.join('/')}）`);
    console.log(`  - 步骤 1/2：图标已换位（x=${dragSubjectX} → x=${movedX}，第 ${startSlot} → 第 ${draggedSlot} 个槽位），插件区图标数量保持 ${draggedLayout.centers.length} 个，显示正常`);
    // 操作步骤写入报告：用 recordToReport（框架的 logScreenshot 只写 .log，不进 HTML 报告）
    await agent.recordToReport('步骤 1：在任务栏上拖动默认插件图标改变位置', {
      content: `按住任务栏插件区的默认插件（蓝牙）图标，从 x=${dragSubjectX} 拖动到右侧两个图标位 x=${dragToX} 后松开；`
        + `按图标图像模板匹配，该图标由第 ${startSlot} 个槽位移动到第 ${draggedSlot} 个槽位（x=${movedX}），插件区图标数量保持 ${draggedLayout.centers.length} 个，换位后显示正常。`,
    });

    // ── 步骤 2：到插件区域取消勾选这些插件，再按随机顺序重新勾选 ──
    console.log('[步骤 2/2] 在插件区域取消勾选电池/关机/网络/蓝牙，再按随机顺序重新勾选');
    let items = await readPlugins(system);
    for (const name of UNCHECK_ORDER) {
      items = await togglePlugin(system, items, name, false, '步骤 2/2 取消勾选');
      await sleep(700);
    }
    const uncheckedLayout = await captureLayout(system, '取消勾选后');
    assertTrue(uncheckedLayout.centers.length < draggedLayout.centers.length - 2, `步骤 2/2：取消勾选 ${INVOLVED.length} 个插件后任务栏图标未同步减少（拖动后 ${draggedLayout.centers.length} 个，取消勾选后 ${uncheckedLayout.centers.length} 个）`);
    const namesUnchecked = visibleNames(await readPlugins(system));
    for (const name of INVOLVED) {
      assertTrue(namesUnchecked.indexOf(name) === -1, `步骤 2/2：${name} 插件项未同步取消勾选`);
    }
    console.log(`  - 步骤 2/2：${INVOLVED.length} 个插件项全部取消勾选，任务栏对应图标同步消失（${draggedLayout.centers.length} → ${uncheckedLayout.centers.length} 个）`);
    await agent.recordToReport('步骤 2：在“插件区域”中取消勾选上述插件', {
      content: `在控制中心-个性化-桌面和任务栏-插件区域页面，依次取消勾选 ${UNCHECK_ORDER.join('、')}（DBus 状态已校验均为未勾选）；`
        + `任务栏插件区图标由 ${draggedLayout.centers.length} 个减少到 ${uncheckedLayout.centers.length} 个，对应图标即时同步消失。`,
    });

    items = await readPlugins(system);
    for (const name of RECHECK_ORDER) {
      items = await togglePlugin(system, items, name, true, '步骤 2/2 重新勾选');
      await sleep(700);
    }
    await waitIconsAtLeast(system, draggedLayout.centers.length, '步骤 2/2 重新勾选后');
    const recheckLayout = await captureLayout(system, '重新勾选后');
    assertTrue(recheckLayout.centers.length >= draggedLayout.centers.length, `步骤 2/2：重新勾选后任务栏图标未恢复（拖动后 ${draggedLayout.centers.length} 个，重新勾选后 ${recheckLayout.centers.length} 个）`);
    assertEqual(keptCount(draggedLayout.centers, recheckLayout.centers), draggedLayout.centers.length, `步骤 2/2：重新勾选后有图标槽位缺失（拖动后 ${draggedLayout.centers.join('/')}，重新勾选后 ${recheckLayout.centers.join('/')}）`);
    await captureRow(system, ROW_NOW);
    const recheckX = await findCellX(system, ROW_NOW, TMPL_FILE, searchFrom, searchTo);
    const recheckSlot = slotOf(recheckX, recheckLayout.centers);
    assertEqual(recheckSlot, draggedSlot, `步骤 2/2：重新勾选后插件未保持拖动后的位置（拖动后第 ${draggedSlot} 个槽位，重新勾选后第 ${recheckSlot} 个槽位，x=${recheckX}）`);
    console.log(`  - 步骤 2/2：插件依次重新展现（图标 ${draggedLayout.centers.length} → ${recheckLayout.centers.length} 个），被拖动插件仍位于第 ${recheckSlot} 个槽位（x=${recheckX}），与拖动后一致`);
    await agent.recordToReport('步骤 2：按随机顺序重新勾选上述插件', {
      content: `按与取消勾选不同的随机顺序重新勾选 ${RECHECK_ORDER.join('、')}；图标数量恢复到 ${recheckLayout.centers.length} 个，`
        + `按图像模板匹配，被拖动插件重新展现后仍位于第 ${recheckSlot} 个槽位（x=${recheckX}），即保持拖动后的位置。`,
    });

    // ── 收尾：把图标拖回进入用例前的位置 ──
    console.log(`[收尾] 把图标从 x=${movedX} 拖回进入用例前的槽位（第 ${startSlot} 个槽位 x=${dragSubjectX}）`);
    let restoredX = recheckX;
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const layoutNow = await readDockIcons(system);
      const slotNow = slotOf(restoredX, layoutNow.centers);
      if (slotNow === startSlot) {
        break;
      }
      const targetX = centerOfSlot(layoutNow.centers, startSlot);
      console.log(`  - 收尾：第 ${attempt} 次回拖，图标在第 ${slotNow} 个槽位（x=${restoredX}），目标第 ${startSlot} 个槽位 x=${targetX}`);
      await dragIcon(system, restoredX, targetX);
      await captureRow(system, ROW_NOW);
      restoredX = await findCellX(system, ROW_NOW, TMPL_FILE, searchFrom, searchTo);
      console.log(`  - 收尾：回拖后模板匹配到 x=${restoredX}`);
    }
    const restoredLayout = await captureLayout(system, '拖回后');
    const restoredSlot = slotOf(restoredX, restoredLayout.centers);
    assertEqual(restoredSlot, startSlot, `收尾后插件图标未回到进入用例前的槽位（当前第 ${restoredSlot} 个槽位，期望第 ${startSlot} 个，x=${restoredX}）`);
    console.log(`  - 收尾：图标已拖回第 ${startSlot} 个槽位（x=${restoredX}），与进入用例前一致`);
    await agent.recordToReport('收尾：将插件图标拖回进入用例前的位置', {
      content: `把被拖动的插件图标从 x=${movedX} 拖回进入用例前的第 ${startSlot} 个槽位（x=${restoredX}），插件区图标数量与位置关系回到进入用例前状态。`,
    });

    // 最终视觉确认（位置关系由上面的模板匹配断言保证，AI 只做一次可判定的确认）
    await parkMouse(system);
    await sleep(800);
    let visualOk = false;
    for (let attempt = 1; attempt <= 2 && !visualOk; attempt += 1) {
      try {
        await agent.aiAssert('任务栏右侧插件区域显示一排间距均匀、排列整齐的插件图标（包含电池、蓝牙、网络和时间日期），没有图标重叠或异常空位', { deepThink: true });
        visualOk = true;
      } catch (err) {
        console.log(`  - 第 ${attempt} 次视觉确认未通过（${String(err).slice(0, 100)}），重试`);
        await sleep(1200);
      }
    }
    assertTrue(visualOk, '视觉确认失败：任务栏插件区图标显示异常');
    console.log('  - 拖动改位后重新勾选，插件保持拖动后的位置，显示正常');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1504085', 'level4'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    await system.exec('xdotool key Escape');
    await sleep(600);
    await moveMouse(system, 960, 360, 500);
    // 1) 按进入用例前的插件勾选集合严格还原（勾选变化会引起整行图标位移）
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
    // 2) 用被拖动图标的模板匹配判断它是否回到进入用例前的槽位，不在就拖回
    const startSlot = prepared && baselineCenters.length ? slotOf(dragSubjectX, baselineCenters) : 0;
    let restoredX = dragSubjectX;
    if (prepared && baselineCenters.length >= 3) {
      await captureRow(system, ROW_NOW);
      let layout = await readDockIcons(system);
      restoredX = await findCellX(system, ROW_NOW, TMPL_FILE, dragSubjectX - 26 * 2, dragSubjectX + 26 * 5);
      for (let attempt = 1; attempt <= 4 && slotOf(restoredX, layout.centers) !== startSlot; attempt += 1) {
        const targetX = centerOfSlot(layout.centers, startSlot);
        console.log(`  - afterAll：被拖动图标在第 ${slotOf(restoredX, layout.centers)} 个槽位（x=${restoredX}），第 ${attempt} 次拖回第 ${startSlot} 个槽位 x=${targetX}`);
        await dragIcon(system, restoredX, targetX);
        await captureRow(system, ROW_NOW);
        layout = await readDockIcons(system);
        restoredX = await findCellX(system, ROW_NOW, TMPL_FILE, dragSubjectX - 26 * 2, dragSubjectX + 26 * 5);
      }
      console.log(`  - afterAll：回拖后被拖动图标位于第 ${slotOf(restoredX, layout.centers)} 个槽位（x=${restoredX}，期望第 ${startSlot} 个）`);
    }
    // 3) 蓝牙开关保持开启
    if ((await readBluetoothPower(system)) === 'no') {
      await system.exec('bluetoothctl power on');
      await sleep(1500);
      console.log('  - 蓝牙开关已保持开启');
    }
    await parkMouse(system);
    await sleep(900);
    // 4) 环境还原校验数据
    const finalItems = await readPlugins(system);
    const finalKeys = finalItems.filter((item) => item.visible).map((item) => item.itemKey).sort().join('、');
    const originKeys = originVisible.slice().sort().join('、');
    const finalLayout = await readDockIcons(system);
    const finalSlot = prepared ? slotOf(restoredX, finalLayout.centers) : startSlot;
    console.log(`  - 环境还原校验：插件勾选 ${finalKeys === originKeys ? '与进入用例前一致' : '与进入用例前不一致'}；图标 ${finalLayout.centers.length} 个（${finalLayout.centers.join('/')}）；被拖动图标位于第 ${finalSlot} 个槽位（期望第 ${startSlot} 个）`);
    // 5) 先清理现场，再断言（保证失败也不会留下窗口和临时文件）
    const ccLeft = await closeControlCenter(system);
    console.log(`  - 已关闭控制中心（残留可见窗口 ${ccLeft} 个）`);
    await system.exec(`rm -f ${ROW_BASE} ${ROW_OFF} ${ROW_NOW} ${TMPL_FILE}`);
    assertTrue(ccLeft === 0, `环境还原失败：控制中心窗口未关闭（残留 ${ccLeft} 个）`);
    assertTrue(finalKeys === originKeys, `环境还原失败：插件勾选状态未回到初始值（当前 ${finalKeys} / 初始 ${originKeys}）`);
    assertEqual(keptCount(baselineCenters, finalLayout.centers), baselineCenters.length, `环境还原失败：任务栏插件区布局未回到初始状态（初始 ${baselineCenters.join('/')}，当前 ${finalLayout.centers.join('/')}）`);
    assertEqual(finalSlot, startSlot, `环境还原失败：被拖动的插件图标未回到进入用例前的槽位（当前第 ${finalSlot} 个，期望第 ${startSlot} 个）`);
    console.log('========== afterAll 结束 ==========');
  });
});
