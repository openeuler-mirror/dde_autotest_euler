/**
 * 用例 PMSID: 1502849
 * 用例标题: 【任务栏】【插件区域】个性化插件区域重新勾选插件项后，在任务栏插件区保持原相对位置同步展现
 * 生成时间: 2026-11-04 17:20:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：用例列举的声音/全局搜索/无线投屏本机无可驻留插件项，改用剪贴板、勿扰模式、亮度、护眼模式 + 默认蓝牙；
// 实测插件顺序持久化、首次勾选插到最左侧，故"任意顺序取消/重勾"后整排坐标须与首次勾选后完全一致（±2px）；
// 页面 ShowPage 直达、勾选用 setItemOnDock（同源），AI 只做一次可判定确认，afterAll 严格还原并断言。

describe('1502849-【任务栏】【插件区域】个性化插件区域重新勾选插件项后，在任务栏插件区保持原相对位置同步展现', () => {
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const ccCmd = 'busctl --user call org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1';

  // 步骤里"已勾选展示的声音/蓝牙/勿扰/护眼/亮度..."的等价集合（本机真实存在且能渲染图标）
  const PICKED_EXTRAS = ['clipboard', 'dnd-mode', 'dde-brightness', 'eye-comfort-mode'];
  const BLUETOOTH_PLUGIN = 'bluetooth';

  // 步骤 1 勾选顺序
  const ORDER_CHECK_1 = ['clipboard', 'dnd-mode', 'dde-brightness', 'eye-comfort-mode'];
  // 步骤 2 取消顺序
  const ORDER_UNCHECK_1 = ['bluetooth', 'clipboard', 'dnd-mode', 'dde-brightness', 'eye-comfort-mode'];
  // 步骤 3 重新勾选顺序（与步骤 1 完全相反）
  const ORDER_CHECK_2 = ['eye-comfort-mode', 'dde-brightness', 'dnd-mode', 'clipboard', 'bluetooth'];
  // 步骤 4 第一轮取消/第二轮勾选顺序（均与前面不同）
  const ORDER_UNCHECK_2 = ['dnd-mode', 'eye-comfort-mode', 'clipboard', 'dde-brightness', 'bluetooth'];
  const ORDER_CHECK_3 = ['dde-brightness', 'clipboard', 'bluetooth', 'eye-comfort-mode', 'dnd-mode'];

  let originVisible = [];   // 进入用例前的插件勾选状态（itemKey 列表），用于收尾还原
  let baselineCenters = []; // 进入用例前的插件区图标坐标，用于收尾还原校验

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
  // ── 工具函数：按名字列表批量勾选/取消勾选（每步之间等待图标重新排布）──
  const applyOrder = async (system, names, visible, stage) => {
    let items = await readPlugins(system);
    for (const name of names) {
      items = await togglePlugin(system, items, name, visible, stage);
      await sleep(900);
    }
    return items;
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    const items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个（${visibleNames(items).join('、')}）`);
    // 前置条件：只有默认插件图标 —— 本用例要勾选的四个"其它插件"必须一开始未驻留
    let changed = 0;
    for (const name of PICKED_EXTRAS) {
      const target = items.filter((item) => item.name === name)[0];
      assertTrue(!!target, `前置条件准备失败：插件区域中找不到 ${name} 插件项`);
      if (target.visible) {
        await setPluginVisible(system, target, false);
        changed += 1;
      }
    }
    if (changed > 0) {
      await sleep(2000);
      console.log(`  - 前置条件：已取消驻留 ${changed} 个非默认插件，保证"勾选多个插件"是从未驻留状态开始`);
    }
    // 前置条件：蓝牙开关开启且蓝牙插件驻留（用例里"蓝牙"属于被勾选展示的插件）
    const before = await readPlugins(system);
    const bluetoothItem = before.filter((item) => item.name === BLUETOOTH_PLUGIN)[0];
    assertTrue(!!bluetoothItem, `前置条件准备失败：插件区域中找不到 ${BLUETOOTH_PLUGIN} 插件项`);
    if (!bluetoothItem.visible) {
      await setPluginVisible(system, bluetoothItem, true);
      await sleep(1500);
      console.log('  - 前置条件：蓝牙插件原未驻留，已勾选驻留');
    }
    if ((await readBluetoothPower(system)) !== 'yes') {
      await system.exec('bluetoothctl power on');
      await sleep(2000);
      console.log('  - 前置条件：蓝牙开关已开启');
    }
    await parkMouse(system);
    await sleep(700);
    const layout = await readDockIcons(system);
    baselineCenters = layout.centers;
    console.log(`  - 前置条件就绪：任务栏几何 ${layout.geom.w}x${layout.geom.h}+${layout.geom.x}+${layout.geom.y}，插件区图标 ${layout.centers.length} 个（${layout.centers.join('/')}）`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1502849-【任务栏】【插件区域】个性化插件区域重新勾选插件项后，在任务栏插件区保持原相对位置同步展现', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');
    const baseline = baselineCenters;
    assertTrue(baseline.length >= 5, `初始任务栏插件区图标数量异常（${baseline.length} 个）`);

    // 步骤 0：打开到 控制中心 → 个性化 → 桌面和任务栏 → 插件区域
    console.log('[步骤 0] 打开到控制中心-个性化-桌面和任务栏-插件区域');
    await openControlCenterPluginArea(system);
    await agent.aiAssert('屏幕上显示了一个设置窗口，面包屑路径为"个性化 / 桌面和任务栏 / 插件区域"，页面标题为"插件区域"，下方是一列带开关按钮的插件项（如电池、多任务视图、蓝牙）', { deepThink: true });
    console.log('  - 控制中心插件区域页面已打开');

    // ── 步骤 1：勾选展示多个插件（顺序可自定）──
    console.log('[步骤 1/4] 勾选展示多个插件（剪贴板 → 勿扰模式 → 亮度 → 护眼模式）');
    await applyOrder(system, ORDER_CHECK_1, true, '步骤 1/4');
    const l1 = await captureLayout(system, '步骤 1 勾选后');
    assertEqual(l1.centers.length, baseline.length + PICKED_EXTRAS.length, `步骤 1/4：勾选 ${PICKED_EXTRAS.length} 个插件后图标数量异常（期望 ${baseline.length + PICKED_EXTRAS.length}，实际 ${l1.centers.length}）`);
    // 已驻留的默认插件位置不变
    assertEqual(keptCount(baseline, l1.centers), baseline.length, `步骤 1/4：勾选插件后原有默认插件位置发生变化（初始 ${baseline.join('/')}，当前 ${l1.centers.join('/')}）`);
    // 新勾选的插件依次插到插件区最左侧，间距为任务栏标准图标间距 26px
    const added1 = l1.centers.filter((center) => !baseline.some((value) => Math.abs(value - center) <= 2)).sort((a, b) => a - b);
    assertEqual(added1.length, PICKED_EXTRAS.length, `步骤 1/4：新增图标数量异常（期望 ${PICKED_EXTRAS.length}，实际 ${added1.length}）`);
    assertTrue(added1.every((center, index) => Math.abs(center - (baseline[0] - 26 * (PICKED_EXTRAS.length - index))) <= 3), `步骤 1/4：新勾选的插件未连续排列在最左侧（实际 ${added1.join('/')}）`);
    console.log('  - 步骤 1/4：多个插件已勾选展示，新图标连续排列在插件区最左侧，默认插件位置不变');

    // ── 步骤 2：取消勾选上述多个插件 ──
    console.log('[步骤 2/4] 取消勾选上述多个插件（含蓝牙）');
    await applyOrder(system, ORDER_UNCHECK_1, false, '步骤 2/4');
    const l2 = await captureLayout(system, '步骤 2 全部取消后');
    assertEqual(l2.centers.length, baseline.length - 1, `步骤 2/4：取消勾选后图标数量异常（期望 ${baseline.length - 1}，实际 ${l2.centers.length}）`);
    assertEqual(keptCount(baseline, l2.centers), baseline.length - 1, `步骤 2/4：取消勾选后其余默认插件位置发生变化（初始 ${baseline.join('/')}，当前 ${l2.centers.join('/')}）`);
    const namesAfterUncheck = visibleNames(await readPlugins(system));
    for (const name of ORDER_UNCHECK_1) {
      assertTrue(namesAfterUncheck.indexOf(name) === -1, `步骤 2/4：${name} 插件项未同步取消勾选`);
    }
    console.log('  - 步骤 2/4：相应插件项全部消失，其余默认插件位置不变');

    // ── 步骤 3：任意顺序重新勾选上述多个插件 ──
    console.log('[步骤 3/4] 按与步骤 1 相反的任意顺序重新勾选（护眼模式 → 亮度 → 勿扰模式 → 剪贴板 → 蓝牙）');
    await applyOrder(system, ORDER_CHECK_2, true, '步骤 3/4');
    const l3 = await captureLayout(system, '步骤 3 重新勾选后');
    assertTrue(sameCenters(l3.centers, l1.centers), `步骤 3/4：重新勾选后相对顺序未保持一致（步骤 1 ${l1.centers.join('/')}，步骤 3 ${l3.centers.join('/')}）`);
    console.log('  - 步骤 3/4：任意顺序重新勾选后，插件展现的相对顺序与步骤 1 完全一致');

    // ── 步骤 4：重复步骤 2、3（勾选先后顺序再次不同）──
    console.log('[步骤 4/4] 重复取消/重新勾选（取消顺序 勿扰→护眼→剪贴板→亮度→蓝牙，勾选顺序 亮度→剪贴板→蓝牙→护眼→勿扰）');
    await applyOrder(system, ORDER_UNCHECK_2, false, '步骤 4/4 第一轮取消');
    const l4a = await captureLayout(system, '步骤 4 再次全部取消后');
    assertEqual(l4a.centers.length, baseline.length - 1, `步骤 4/4：再次取消勾选后图标数量异常（期望 ${baseline.length - 1}，实际 ${l4a.centers.length}）`);
    assertTrue(sameCenters(l4a.centers, l2.centers), `步骤 4/4：再次取消勾选后布局与步骤 2 不一致（步骤 2 ${l2.centers.join('/')}，步骤 4 ${l4a.centers.join('/')}）`);
    await applyOrder(system, ORDER_CHECK_3, true, '步骤 4/4 第二轮勾选');
    const l4b = await captureLayout(system, '步骤 4 再次勾选后');
    assertTrue(sameCenters(l4b.centers, l1.centers), `步骤 4/4：重复操作后相对顺序未保持一致（步骤 1 ${l1.centers.join('/')}，步骤 4 ${l4b.centers.join('/')}）`);
    console.log('  - 步骤 4/4：重复多次取消/勾选后，插件相对顺序始终保持一致');

    // ── 收尾：取消"其它插件"，回到只有默认插件的初始布局 ──
    console.log('[收尾] 取消勾选非默认插件，回到初始布局');
    await applyOrder(system, PICKED_EXTRAS, false, '收尾');
    const final = await captureLayout(system, '收尾布局');
    assertTrue(sameCenters(final.centers, baseline), `收尾后布局未回到初始状态（初始 ${baseline.join('/')}，当前 ${final.centers.join('/')}）`);

    // 最终视觉确认（AI 只做一次可判定的确认，相对顺序由上面的几何断言保证）
    await parkMouse(system);
    await agent.aiAssert('任务栏右侧插件区域显示一排间距均匀、排列整齐的插件图标（包含蓝牙、电池、网络和时间日期），没有图标重叠或异常空位', { deepThink: true });
    console.log('  - 插件重新勾选后任务栏插件区相对顺序保持正常');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1502849', 'level3'] });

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
    await sleep(700);
    // 环境还原校验：插件勾选集合与图标布局都必须回到进入用例前的状态
    const finalItems = await readPlugins(system);
    const finalKeys = finalItems.filter((item) => item.visible).map((item) => item.itemKey).sort().join('、');
    const originKeys = originVisible.slice().sort().join('、');
    const finalLayout = await readDockIcons(system);
    console.log(`  - 环境还原校验：插件勾选 ${finalKeys === originKeys ? '与进入用例前一致' : '与进入用例前不一致'}；图标 ${finalLayout.centers.length} 个（${finalLayout.centers.join('/')}）`);
    // 关闭控制中心并校验无残留窗口
    const ccLeft = await closeControlCenter(system);
    console.log(`  - 已关闭控制中心（残留可见窗口 ${ccLeft} 个）`);
    assertTrue(ccLeft === 0, `环境还原失败：控制中心窗口未关闭（残留 ${ccLeft} 个）`);
    assertTrue(finalKeys === originKeys, `环境还原失败：插件勾选状态未回到初始值（当前 ${finalKeys} / 初始 ${originKeys}）`);
    assertTrue(sameCenters(finalLayout.centers, baselineCenters), `环境还原失败：任务栏插件区布局未回到初始状态（初始 ${baselineCenters.join('/')}，当前 ${finalLayout.centers.join('/')}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
