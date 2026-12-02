/**
 * 用例 PMSID: 1504077
 * 用例标题: 【任务栏】【插件区域】个性化插件区域重新勾选默认的插件项后，任务栏的默认插件图标同步展现保持初始位置
 * 生成时间: 2026-11-04 16:55:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：位置以像素聚类几何比对为准（实测插件顺序持久化，取消/重勾回原位，已存在图标不动、只有左边界随数量移动，
// 只有从未驻留的新插件才插到最左侧），重勾后整排坐标须与初始一致（±2px），AI 只做一次可判定确认；比较前先抓无操作
// 基线帧做噪声掩码（时钟每分钟刷新）；页面 ShowPage 直达、勾选用 setItemOnDock，收尾严格还原并断言。

describe('1504077-【任务栏】【插件区域】个性化插件区域重新勾选默认的插件项后，任务栏的默认插件图标同步展现保持初始位置', () => {
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const ccCmd = 'busctl --user call org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1';

  // 默认插件（用例主体）与"其它插件"（从未驻留，勾选后插到最左）
  const DEFAULT_PLUGIN = 'network';
  const OTHER_PLUGIN = 'clipboard';

  const ROW_A = '/tmp/midscene-1504077-a.raw';
  const ROW_NOISE = '/tmp/midscene-1504077-n.raw';
  const ROW_B = '/tmp/midscene-1504077-b.raw';

  let originVisible = []; // 进入用例前的插件勾选状态（itemKey 列表），用于收尾还原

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
    // 只统计屏幕右半区，避开左侧驻留应用图标
    const centers = String(result.stdout || '').trim().split(/\s+/).filter(Boolean)
      .map((s) => parseInt(s, 10)).filter((n) => n >= geom.w / 2);
    const gaps = [];
    for (let i = 1; i < centers.length; i++) {
      gaps.push(centers[i] - centers[i - 1]);
    }
    // 任务栏图标间距约 26px，出现 ≥40px 的相邻间距说明有空洞
    const bigGaps = gaps.filter((g) => g >= 40).length;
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

  // ── 工具函数：抓一次布局并打印 ──
  const captureLayout = async (system, label) => {
    await parkMouse(system);
    await sleep(700);
    const layout = await readDockIcons(system);
    console.log(`  - ${label}：${layout.centers.length} 个图标（${layout.centers.join('/')}）`);
    return layout;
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

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    const items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个（${visibleNames(items).join('、')}）`);
    // 前置条件：默认插件都在任务栏（用例要求"只有默认插件图标，且未更换过位置"）
    const defaultPlugin = items.filter((item) => item.name === DEFAULT_PLUGIN)[0];
    assertTrue(!!defaultPlugin && defaultPlugin.visible, '前置条件准备失败：默认插件（网络）未驻留在任务栏');
    // 前置条件：其它插件（剪贴板）不驻留，保证步骤中"勾选其它插件"是首次勾选
    const otherPlugin = items.filter((item) => item.name === OTHER_PLUGIN)[0];
    assertTrue(!!otherPlugin, '前置条件准备失败：插件区域中找不到剪贴板插件项');
    if (otherPlugin.visible) {
      await setPluginVisible(system, otherPlugin, false);
      await sleep(1500);
      console.log('  - 前置条件：剪贴板插件原已驻留，已取消勾选（保证为首次勾选）');
    }
    // 前置条件：蓝牙开关保持开启（初始环境状态，收尾也保持）
    const bluetoothPower = await readBluetoothPower(system);
    console.log(`  - 前置条件：蓝牙开关状态 ${bluetoothPower === 'yes' ? '开启' : '未知（无蓝牙适配器）'}`);
    await parkMouse(system);
    const layout = await readDockIcons(system);
    console.log(`  - 前置条件就绪：任务栏几何 ${layout.geom.w}x${layout.geom.h}+${layout.geom.x}+${layout.geom.y}，右半区可见图标 ${layout.centers.length} 个（${layout.centers.join('/')}）`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1504077-【任务栏】【插件区域】个性化插件区域重新勾选默认的插件项后，任务栏的默认插件图标同步展现保持初始位置', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');

    // 步骤 0：打开到 控制中心 → 个性化 → 桌面和任务栏 → 插件区域
    console.log('[步骤 0] 打开到控制中心-个性化-桌面和任务栏-插件区域');
    await openControlCenterPluginArea(system);
    await agent.aiAssert('屏幕上显示了一个设置窗口，面包屑路径为"个性化 / 桌面和任务栏 / 插件区域"，页面标题为"插件区域"，下方是一列带开关按钮的插件项（如电池、多任务视图、蓝牙）', { deepThink: true });
    console.log('  - 控制中心插件区域页面已打开');

    // 初始布局（默认插件未更换过位置）
    const init = await captureLayout(system, '初始布局');
    assertTrue(init.centers.length >= 5, `初始任务栏插件区图标数量异常（${init.centers.length} 个）`);
    const rowGeom = init.geom;

    // ── 步骤 1：取消勾选默认插件 → 再次勾选，保持初始位置 ──
    console.log('[步骤 1/3] 取消勾选默认插件（网络）后再次勾选，检查是否回到初始位置');
    let items = await readPlugins(system);
    await togglePlugin(system, items, DEFAULT_PLUGIN, false, '步骤 1/3');
    const s1Off = await captureLayout(system, '取消网络后');
    assertEqual(s1Off.centers.length, init.centers.length - 1, `步骤 1/3：取消勾选默认插件后图标数量未减少（${init.centers.length} → ${s1Off.centers.length}）`);
    assertEqual(keptCount(init.centers, s1Off.centers), init.centers.length - 1, `步骤 1/3：取消勾选默认插件后其它图标位置发生变化（初始 ${init.centers.join('/')}，取消后 ${s1Off.centers.join('/')}）`);
    items = await readPlugins(system);
    await togglePlugin(system, items, DEFAULT_PLUGIN, true, '步骤 1/3');
    const s1Back = await captureLayout(system, '重新勾选网络后');
    assertTrue(sameCenters(s1Back.centers, init.centers), `步骤 1/3：重新勾选默认插件后未保持初始位置（初始 ${init.centers.join('/')}，重新勾选后 ${s1Back.centers.join('/')}）`);
    console.log('  - 步骤 1/3：默认插件即时消失并重新展现，位置与初始完全一致');

    // ── 步骤 2：取消默认插件 → 勾选其它插件 → 再勾选默认插件 ──
    console.log('[步骤 2/3] 取消勾选默认插件（网络）→ 勾选其它插件（剪贴板）→ 再次勾选默认插件');
    items = await readPlugins(system);
    await togglePlugin(system, items, DEFAULT_PLUGIN, false, '步骤 2/3');
    const s2Off = await captureLayout(system, '取消网络后（步骤 2）');
    assertEqual(s2Off.centers.length, init.centers.length - 1, `步骤 2/3：取消默认插件后图标数量未减少（${init.centers.length} → ${s2Off.centers.length}）`);
    assertEqual(keptCount(init.centers, s2Off.centers), init.centers.length - 1, `步骤 2/3：取消默认插件后其它图标位置发生变化（初始 ${init.centers.join('/')}，取消后 ${s2Off.centers.join('/')}）`);
    items = await readPlugins(system);
    await togglePlugin(system, items, OTHER_PLUGIN, true, '步骤 2/3');
    const s2Other = await captureLayout(system, '勾选剪贴板后');
    assertEqual(s2Other.centers.length, init.centers.length, `步骤 2/3：取消默认插件后勾选其它插件，图标数量异常（期望 ${init.centers.length}，实际 ${s2Other.centers.length}）`);
    // 取消默认插件后其余图标位置不变；勾选的其它插件顶到插件区最左侧，其余默认插件仍保持原位
    assertEqual(keptCount(s2Off.centers, s2Other.centers), s2Off.centers.length, `步骤 2/3：勾选其它插件后其余默认插件的位置发生变化（取消后 ${s2Off.centers.join('/')}，勾选后 ${s2Other.centers.join('/')}）`);
    assertTrue(Math.abs(s2Other.centers[0] - (s2Off.centers[0] - 26)) <= 3, `步骤 2/3：其它插件未顶到插件区最左侧（取消后最左 ${s2Off.centers[0]}，勾选后最左 ${s2Other.centers[0]}）`);
    items = await readPlugins(system);
    await togglePlugin(system, items, DEFAULT_PLUGIN, true, '步骤 2/3');
    const s2Back = await captureLayout(system, '再次勾选网络后');
    assertEqual(s2Back.centers.length, init.centers.length + 1, `步骤 2/3：再次勾选默认插件后图标数量异常（期望 ${init.centers.length + 1}，实际 ${s2Back.centers.length}）`);
    assertEqual(keptCount(init.centers, s2Back.centers), init.centers.length, `步骤 2/3：再次勾选默认插件后，默认插件未保持初始相对位置（初始 ${init.centers.join('/')}，当前 ${s2Back.centers.join('/')}）`);
    assertTrue(Math.abs(s2Back.centers[0] - (init.centers[0] - 26)) <= 3, `步骤 2/3：勾选的其它插件位置发生偏移（期望最左 ${init.centers[0] - 26}，实际 ${s2Back.centers[0]}）`);
    console.log('  - 步骤 2/3：其它插件插到最左侧，默认插件重新展现后仍保持初始相对位置');
    // 清理：取消其它插件，回到初始布局
    items = await readPlugins(system);
    await togglePlugin(system, items, OTHER_PLUGIN, false, '步骤 2/3 清理');
    const s2Clean = await captureLayout(system, '步骤 2 清理后');
    assertTrue(sameCenters(s2Clean.centers, init.centers), `步骤 2/3 清理后未回到初始布局（初始 ${init.centers.join('/')}，当前 ${s2Clean.centers.join('/')}）`);

    // ── 步骤 3：先勾选其它插件 → 取消默认插件 → 再勾选默认插件 ──
    console.log('[步骤 3/3] 先勾选其它插件（剪贴板）→ 取消勾选默认插件（网络）→ 再次勾选默认插件');
    items = await readPlugins(system);
    await togglePlugin(system, items, OTHER_PLUGIN, true, '步骤 3/3');
    const s3Other = await captureLayout(system, '勾选剪贴板后');
    assertTrue(Math.abs(s3Other.centers[0] - (init.centers[0] - 26)) <= 3, `步骤 3/3：其它插件未插到插件区最左侧（初始最左 ${init.centers[0]}，当前最左 ${s3Other.centers[0]}）`);
    items = await readPlugins(system);
    await togglePlugin(system, items, DEFAULT_PLUGIN, false, '步骤 3/3');
    const s3Off = await captureLayout(system, '取消网络后');
    assertEqual(s3Off.centers.length, s3Other.centers.length - 1, `步骤 3/3：取消默认插件后图标数量未减少（${s3Other.centers.length} → ${s3Off.centers.length}）`);
    assertEqual(keptCount(s3Other.centers, s3Off.centers), s3Other.centers.length - 1, `步骤 3/3：取消默认插件后其它图标位置发生变化（取消前 ${s3Other.centers.join('/')}，取消后 ${s3Off.centers.join('/')}）`);
    items = await readPlugins(system);
    await togglePlugin(system, items, DEFAULT_PLUGIN, true, '步骤 3/3');
    const s3Back = await captureLayout(system, '再次勾选网络后');
    assertTrue(sameCenters(s3Back.centers, s3Other.centers), `步骤 3/3：再次勾选默认插件后未恢复到勾选其它插件后的布局（期望 ${s3Other.centers.join('/')}，实际 ${s3Back.centers.join('/')}）`);
    console.log('  - 步骤 3/3：先勾选其它插件再取消/勾选默认插件，默认插件回到原相对位置，其它插件位置不变');
    // 清理：取消其它插件，回到初始布局
    items = await readPlugins(system);
    await togglePlugin(system, items, OTHER_PLUGIN, false, '步骤 3/3 清理');
    const s3Clean = await captureLayout(system, '步骤 3 清理后');
    assertTrue(sameCenters(s3Clean.centers, init.centers), `步骤 3/3 清理后未回到初始布局（初始 ${init.centers.join('/')}，当前 ${s3Clean.centers.join('/')}）`);

    // 像素差值留证：最后一次取消/勾选确实改变了任务栏画面（排除时钟噪声）
    await captureDockRow(system, rowGeom, ROW_A);
    await sleep(1200);
    await captureDockRow(system, rowGeom, ROW_NOISE);
    items = await readPlugins(system);
    await togglePlugin(system, items, DEFAULT_PLUGIN, false, '收尾校验');
    await captureDockRow(system, rowGeom, ROW_B);
    const changedColumn = await rightmostChangedColumn(system, rowGeom, ROW_A, ROW_NOISE, ROW_B);
    assertTrue(changedColumn > 0, '取消默认插件后任务栏画面无变化，图标未消失');
    items = await readPlugins(system);
    await togglePlugin(system, items, DEFAULT_PLUGIN, true, '收尾校验');
    const finalLayout = await captureLayout(system, '最终布局');
    assertTrue(sameCenters(finalLayout.centers, init.centers), `最终布局未回到初始位置（初始 ${init.centers.join('/')}，当前 ${finalLayout.centers.join('/')}）`);

    // 最终视觉确认：任务栏插件区仍是一排等间距的插件图标
    // 说明：AI 无法可靠判断细粒度位置保持，位置保持由上面的几何断言保证，这里只做一次可判定的视觉确认。
    await parkMouse(system);
    await agent.aiAssert('任务栏右侧插件区域显示一排等间距排列的插件图标（包含音量、电池和时间日期），图标排列整齐、间距均匀', { deepThink: true });
    console.log('  - 重新勾选默认插件后任务栏图标全部保持初始位置');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1504077', 'level3'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 关闭可能残留的面板/菜单，鼠标移出任务栏
    await system.exec('xdotool key Escape');
    await sleep(600);
    await moveMouse(system, 960, 360, 500);
    // 按进入用例前的插件勾选集合严格还原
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
      await sleep(2500);
    }
    const after = await readPlugins(system);
    console.log(`  - 已还原插件区域勾选状态（改动 ${restored} 项）：${visibleNames(after).length} 个插件项处于勾选（${visibleNames(after).join('、')}）`);
    // 蓝牙开关保持开启
    if ((await readBluetoothPower(system)) === 'no') {
      await system.exec('bluetoothctl power on');
      await sleep(1500);
      console.log('  - 蓝牙开关已保持开启');
    }
    await parkMouse(system);
    // 环境还原校验：插件勾选状态必须与进入用例前完全一致
    const finalItems = await readPlugins(system);
    const finalKeys = finalItems.filter((item) => item.visible).map((item) => item.itemKey).sort().join('、');
    const originKeys = originVisible.slice().sort().join('、');
    console.log(`  - 环境还原校验：插件勾选 ${finalKeys === originKeys ? '与进入用例前一致' : '与进入用例前不一致'}`);
    // 关闭控制中心并校验无残留窗口
    const ccLeft = await closeControlCenter(system);
    console.log(`  - 已关闭控制中心（残留可见窗口 ${ccLeft} 个）`);
    assertTrue(ccLeft === 0, `环境还原失败：控制中心窗口未关闭（残留 ${ccLeft} 个）`);
    // 清理本脚本产生的临时文件（环境还原要求：不留残留）
    await system.exec(`rm -f ${ROW_A} ${ROW_NOISE} ${ROW_B}`);
    assertTrue(finalKeys === originKeys, `环境还原失败：插件勾选状态未回到初始值（当前 ${finalKeys} / 初始 ${originKeys}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
