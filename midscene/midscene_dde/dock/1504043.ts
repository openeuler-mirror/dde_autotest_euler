/**
 * 用例 PMSID: 1504043
 * 用例标题: 【任务栏】【插件区域】个性化插件区域取消勾选插件项后，任务栏上相应插件图标自动同步消失
 * 生成时间: 2026-11-04 14:55:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：页面用 ControlCenter1.ShowPage 直达，勾选/取消用 Dock1 setItemOnDock（与页面开关同源，已实测一致），
// 勾选集合按"差集恰好只有目标插件"校验；图标即时消失用像素聚类（阈值 170）+ 整行像素差，比较前先抓无操作基线帧做
// 噪声掩码（时钟每分钟刷新），簇数允许 ±1~2、蓝牙不渲染时只跳过数量校验；afterAll 按进入用例前集合还原并断言。

describe('1504043-【任务栏】【插件区域】个性化插件区域取消勾选插件项后，任务栏上相应插件图标自动同步消失', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const dockCmd = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';

  // 用例四类插件在本版本取的代表插件（与用例描述一致）：
  //   大图标类=网络、开关类=蓝牙、功能类=剪贴板、调节类=亮度
  // expectIcon: 'auto' 表示运行时按蓝牙开关状态判定（Powered=yes 才渲染图标）
  const REMOVE_CASES = [
    { plugin: 'network', label: '网络插件（大图标类）', expectIcon: true },
    { plugin: 'bluetooth', label: '蓝牙插件（开关类）', expectIcon: 'auto' },
    { plugin: 'clipboard', label: '剪贴板插件（功能类）', expectIcon: true },
    { plugin: 'dde-brightness', label: '亮度插件（调节类）', expectIcon: true },
  ];

  // 收尾要求（用例明确规定）：网络、蓝牙必须驻留任务栏；剪贴板、亮度不驻留
  const KEEP_ON_DOCK = ['network', 'bluetooth'];
  const KEEP_UNDOCKED = ['clipboard', 'dde-brightness'];
  const ccCmd = 'busctl --user call org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1';

  const ROW_A = '/tmp/midscene-1504043-a.raw';
  const ROW_NOISE = '/tmp/midscene-1504043-n.raw';
  const ROW_B = '/tmp/midscene-1504043-b.raw';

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
  // 页面对象即 dde-control-center 的 plugin-dock 插件（name: pluginArea，parentName: personalization/dock），
  // 用 DBus ShowPage 直达，避免 AI 逐级点击菜单。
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

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    const items = await readPlugins(system);
    if (items.length === 0) {
      throw new Error('读取插件区域插件列表为空，环境异常');
    }
    originVisible = items.filter((item) => item.visible).map((item) => item.itemKey);
    console.log(`  - 插件区域共 ${items.length} 个插件项，进入用例前已勾选 ${originVisible.length} 个（${visibleNames(items).join('、')}）`);
    // 前置条件：蓝牙插件驻留任务栏 + 蓝牙开关保持开启（初始环境默认如此）
    const bluetooth = items.filter((item) => item.name === 'bluetooth')[0];
    if (bluetooth && !bluetooth.visible) {
      await setPluginVisible(system, bluetooth, true);
      await sleep(2500);
      console.log('  - 前置条件：蓝牙插件未驻留在任务栏，已设置为驻留');
    } else if (bluetooth) {
      console.log('  - 前置条件：蓝牙插件已驻留在任务栏');
    }
    let bluetoothPower = await readBluetoothPower(system);
    if (bluetoothPower === 'no') {
      await system.exec('bluetoothctl power on');
      await sleep(2000);
      bluetoothPower = await readBluetoothPower(system);
      console.log(`  - 前置条件：蓝牙开关原为关闭，已开启（当前 ${bluetoothPower}）`);
    } else {
      console.log(`  - 前置条件：蓝牙开关状态 ${bluetoothPower === 'yes' ? '开启' : '未知（无蓝牙适配器，跳过图标校验）'}`);
    }
    assertTrue(bluetoothPower !== 'no', '前置条件准备失败：蓝牙开关未能保持开启');
    // 前置条件：剪贴板、亮度原本不驻留，需先勾选驻留到任务栏；网络、蓝牙初始即驻留（不在则补勾）
    const before = await readPlugins(system);
    for (const removeCase of REMOVE_CASES) {
      const target = before.filter((item) => item.name === removeCase.plugin)[0];
      assertTrue(!!target, `前置条件准备失败：插件区域中找不到 ${removeCase.plugin} 插件项`);
      if (target && !target.visible) {
        await setPluginVisible(system, target, true);
        await sleep(1800);
        console.log(`  - 前置条件：${removeCase.label}原未驻留，已勾选驻留`);
      }
    }
    const now = await readPlugins(system);
    for (const removeCase of REMOVE_CASES) {
      assertTrue(visibleNames(now).indexOf(removeCase.plugin) !== -1, `前置条件准备失败：${removeCase.label}未驻留到任务栏`);
    }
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

  test('1504043-【任务栏】【插件区域】个性化插件区域取消勾选插件项后，任务栏上相应插件图标自动同步消失', async ({ agent, system }) => {
    console.log('========== 用例执行开始 ==========');

    // 步骤 0：打开到 控制中心 → 个性化 → 桌面和任务栏 → 插件区域
    console.log('[步骤 0] 打开到控制中心-个性化-桌面和任务栏-插件区域');
    await openControlCenterPluginArea(system);
    await agent.aiAssert('屏幕上显示了一个设置窗口，面包屑路径为"个性化 / 桌面和任务栏 / 插件区域"，页面标题为"插件区域"，下方是一列带开关按钮的插件项（如电池、多任务视图、蓝牙）', { deepThink: true });
    console.log('  - 控制中心插件区域页面已打开');

    for (let index = 0; index < REMOVE_CASES.length; index++) {
      const removeCase = REMOVE_CASES[index];
      const stage = `步骤 ${index + 1}/${REMOVE_CASES.length}`;
      console.log(`[${stage}] 取消勾选${removeCase.label}，观察任务栏插件区变化`);

      await parkMouse(system);
      const itemsBefore = await readPlugins(system);
      const target = itemsBefore.filter((item) => item.name === removeCase.plugin)[0];
      assertTrue(!!target && target.visible, `${stage}：${removeCase.label}未驻留在任务栏，无法取消勾选`);
      const before = await readDockIcons(system);
      await captureDockRow(system, before.geom, ROW_A);
      await sleep(1200);
      // 基线噪声参考帧：不做任何操作，用来标记时钟这类自己会刷新的区域
      await captureDockRow(system, before.geom, ROW_NOISE);

      // 取消勾选（等同控制中心插件区域取消勾选该插件项）
      await setPluginVisible(system, target, false);
      const itemsAfter = await waitPluginState(system, removeCase.plugin, false, stage);
      const checkedBefore = visibleNames(itemsBefore);
      const checkedAfter = visibleNames(itemsAfter);
      const removed = checkedBefore.filter((name) => checkedAfter.indexOf(name) === -1);
      assertTrue(removed.length === 1 && removed[0] === removeCase.plugin, `${stage}：取消勾选后插件项变化不符合预期（实际取消勾选: ${removed.join('、') || '无'}，期望仅取消 ${removeCase.plugin}；当前勾选: ${checkedAfter.join('、')}）`);
      console.log(`  - ${stage}：控制中心插件项已同步取消勾选（仅 ${removeCase.plugin} 一项）`);

      // 图标即时消失：像素聚类数量 + 前后像素差值双重校验
      await parkMouse(system);
      await sleep(900); // 等任务栏图标归位动画结束
      const after = await readDockIcons(system);
      await captureDockRow(system, before.geom, ROW_B);
      const changedColumn = await rightmostChangedColumn(system, before.geom, ROW_A, ROW_NOISE, ROW_B);
      const expectIcon = removeCase.expectIcon === 'auto'
        ? (await readBluetoothPower(system)) === 'yes'
        : removeCase.expectIcon;
      if (changedColumn <= 0) {
        console.log(`  - ${stage}：任务栏画面无变化，${removeCase.label}当前不渲染图标（蓝牙开关关闭/无适配器），跳过图标数量校验`);
      } else {
        const delta = before.centers.length - after.centers.length;
        assertTrue(delta >= 1 && delta <= 2, `${stage}：取消勾选后${removeCase.label}图标未消失（移除前 ${before.centers.length} 个：${before.centers.join('/')}，移除后 ${after.centers.length} 个：${after.centers.join('/')}）`);
        assertTrue(after.bigGaps <= before.bigGaps, `${stage}：${removeCase.label}图标消失后任务栏出现空洞，图标未自动补齐（大间距 ${before.bigGaps} → ${after.bigGaps}）`);
        console.log(`  - ${stage}：任务栏插件区图标 ${before.centers.length} → ${after.centers.length} 个（减少 ${delta} 个），图标整体自动补齐（大间距 ${after.bigGaps} 个）`);
      }
      if (expectIcon === true && changedColumn <= 0) {
        throw new Error(`${stage}：${removeCase.label}应渲染图标但任务栏画面无变化，环境异常`);
      }
    }

    // 最终视觉确认：任务栏插件区仍是一排等间距的插件图标
    // 说明：AI 无法区分"任务栏固有的 26px 格距"和"缺图标造成的空洞"（也不擅长负向列举），
    // 所以"图标是否补齐"由上面的图标簇数量 + 相邻间距确定性断言保证，这里只做一次可判定的视觉确认。
    await parkMouse(system);
    await agent.aiAssert('任务栏右侧插件区域显示一排等间距排列的插件图标（包含音量、电池和时间日期），图标排列整齐、间距均匀', { deepThink: true });
    console.log('  - 四类插件图标取消勾选后均已从任务栏插件区消失，图标整体自动补齐');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1504043', 'level3'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 关闭可能残留的面板/菜单，鼠标移出任务栏
    await system.exec('xdotool key Escape');
    await sleep(600);
    await moveMouse(system, 960, 360, 500);
    // 按用例收尾要求还原插件区域：网络、蓝牙驻留；剪贴板、亮度不驻留；其余保持进入用例前的状态
    const items = await readPlugins(system);
    const keyByName = {};
    for (const item of items) {
      keyByName[item.name] = item.itemKey;
    }
    const undockKeys = KEEP_UNDOCKED.map((name) => keyByName[name]).filter(Boolean);
    const targetVisible = originVisible.filter((key) => undockKeys.indexOf(key) === -1);
    for (const name of KEEP_ON_DOCK) {
      const key = keyByName[name];
      if (key && targetVisible.indexOf(key) === -1) {
        targetVisible.push(key);
      }
    }
    let restored = 0;
    for (const item of items) {
      const shouldVisible = targetVisible.indexOf(item.itemKey) !== -1;
      if (shouldVisible && !item.visible) {
        await setPluginVisible(system, item, true);
        restored += 1;
      } else if (!shouldVisible && item.visible) {
        await setPluginVisible(system, item, false);
        restored += 1;
      }
    }
    if (restored > 0) {
      await sleep(2500);
    }
    const after = await readPlugins(system);
    console.log(`  - 已还原插件区域勾选状态（改动 ${restored} 项）：${visibleNames(after).length} 个插件项处于勾选（${visibleNames(after).join('、')}）`);
    // 蓝牙前置条件保持：仍驻留任务栏、开关保持开启
    const bluetoothEnd = after.filter((item) => item.name === 'bluetooth')[0];
    if (bluetoothEnd && !bluetoothEnd.visible) {
      await setPluginVisible(system, bluetoothEnd, true);
      await sleep(1500);
      console.log('  - 蓝牙插件已保持驻留在任务栏');
    }
    if ((await readBluetoothPower(system)) === 'no') {
      await system.exec('bluetoothctl power on');
      await sleep(1500);
      console.log('  - 蓝牙开关已保持开启');
    }
    await parkMouse(system);
    // 环境还原校验：插件勾选状态必须与收尾要求一致（网络/蓝牙驻留，剪贴板/亮度不驻留）
    const finalItems = await readPlugins(system);
    const finalVisible = finalItems.filter((item) => item.visible);
    const finalNames = finalVisible.map((item) => item.name);
    const finalKeys = finalVisible.map((item) => item.itemKey).sort().join('、');
    const targetKeys = targetVisible.slice().sort().join('、');
    for (const name of KEEP_ON_DOCK) {
      assertTrue(finalNames.indexOf(name) !== -1, `环境还原失败：${name} 插件未驻留到任务栏`);
    }
    for (const name of KEEP_UNDOCKED) {
      assertTrue(finalNames.indexOf(name) === -1, `环境还原失败：${name} 插件仍驻留在任务栏`);
    }
    console.log(`  - 环境还原校验：插件勾选 ${finalKeys === targetKeys ? '与收尾要求一致（网络/蓝牙驻留，剪贴板/亮度不驻留）' : '与收尾要求不一致'}`);
    // 关闭控制中心并校验无残留窗口
    const ccLeft = await closeControlCenter(system);
    console.log(`  - 已关闭控制中心（残留可见窗口 ${ccLeft} 个）`);
    assertTrue(ccLeft === 0, `环境还原失败：控制中心窗口未关闭（残留 ${ccLeft} 个）`);
    // 清理本脚本产生的临时文件（环境还原要求：不留残留）
    await system.exec(`rm -f ${ROW_A} ${ROW_NOISE} ${ROW_B}`);
    assertTrue(finalKeys === targetKeys, `环境还原失败：插件勾选状态未回到收尾要求（当前 ${finalKeys} / 要求 ${targetKeys}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
