/**
 * 用例 PMSID: 1850117
 * 用例标题: 【任务栏】【托盘区域】插件图标操作-多次右键点击同一个插件图标
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1850117
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/托盘区域
 */

describe('1850117-【任务栏】【托盘区域】插件图标操作-多次右键点击同一个插件图标', () => {
  let pasi73Env;
  let originPluginKeys = [];

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const DOCK_BUS = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const REQUIRED_PLUGINS = [
    { name: 'network', label: '网络' },
    { name: 'bluetooth', label: '蓝牙' },
    { name: 'battery', label: '电池' },
    { name: 'dde-brightness', label: '亮度' },
    { name: 'clipboard', label: '剪贴板' },
    { name: 'eye-comfort-mode', label: '视觉效果/护眼模式' }
  ];

  const readPlugins = async (system) => {
    const result = await system.exec(`${DOCK_BUS} plugins --json=short`);
    const text = String(result.stdout || '').trim();
    const start = text.indexOf('{');
    if (start === -1) throw new Error(`读取任务栏插件列表失败: ${text}`);
    const data = JSON.parse(text.slice(start)).data[0] || [];
    return data.map((item) => ({
      name: item[0],
      display: item[1],
      itemKey: item[2],
      settingKey: item[3],
      visible: item[5]
    }));
  };

  const setPluginVisible = async (system, item, visible) => {
    await system.exec(`${DOCK_BUS} setItemOnDock ssb ${item.settingKey} ${item.itemKey} ${visible ? 'true' : 'false'}`);
    await sleep(1200);
  };

  const ensureRequiredPlugins = async (system) => {
    const items = await readPlugins(system);
    originPluginKeys = items.filter((item) => item.visible).map((item) => item.itemKey);
    let changed = 0;
    for (const req of REQUIRED_PLUGINS) {
      const item = items.filter((entry) => entry.name === req.name)[0];
      if (!item) throw new Error(`前置条件准备失败：插件区域中找不到 ${req.label} 插件项`);
      if (!item.visible) {
        await setPluginVisible(system, item, true);
        changed += 1;
        console.log(`前置条件：${req.label} 未驻留，已人工驻留`);
      }
    }
    if (changed > 0) {
      await system.exec(`${DOCK_BUS} ReloadPlugins 2>/dev/null || true`);
      await sleep(3000);
    }
    const after = await readPlugins(system);
    for (const req of REQUIRED_PLUGINS) {
      const item = after.filter((entry) => entry.name === req.name)[0];
      if (!item || !item.visible) throw new Error(`前置条件失败：${req.label} 插件仍未驻留任务栏`);
    }
    const visibleCount = after.filter((item) => item.visible).length;
    if (visibleCount < 3) throw new Error(`前置条件失败：驻留插件数量不足（${visibleCount} 个）`);
    console.log(`前置条件就绪：已驻留 ${visibleCount} 个插件，本次人工驻留 ${changed} 个`);
  };

  const restorePlugins = async (system) => {
    const items = await readPlugins(system);
    let changed = 0;
    for (const item of items) {
      const inOrigin = originPluginKeys.indexOf(item.itemKey) !== -1;
      if (inOrigin && !item.visible) {
        await setPluginVisible(system, item, true);
        changed += 1;
      } else if (!inOrigin && item.visible) {
        await setPluginVisible(system, item, false);
        changed += 1;
        console.log(`后置条件：移除人工驻留的插件 ${item.display}`);
      }
    }
    if (changed > 0) {
      await system.exec(`${DOCK_BUS} ReloadPlugins 2>/dev/null || true`);
      await sleep(3000);
    }
    const finalKeys = (await readPlugins(system)).filter((item) => item.visible).map((item) => item.itemKey).sort().join(',');
    const originKeys = originPluginKeys.slice().sort().join(',');
    if (finalKeys !== originKeys) {
      throw new Error(`后置条件失败：插件驻留状态未还原（当前 ${finalKeys} / 初始 ${originKeys}）`);
    }
    console.log(`后置条件完成：插件驻留状态已还原（改动 ${changed} 项）`);
  };

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const { snapshotPasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    pasi73Env = await snapshotPasi73Env(system);
    await ensureRequiredPlugins(system);
    await uos.showDesktop();
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1850117-【任务栏】【托盘区域】插件图标操作-多次右键点击同一个插件图标', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1850117: 【任务栏】【托盘区域】插件图标操作-多次右键点击同一个插件图标');

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    const getDockGeometry = async () => {
      const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
      const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
      if (!m) throw new Error(`获取任务栏几何失败: ${r.stdout} ${r.stderr || ''}`);
      return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
    };

    const isMenuShown = async () => {
      const r = await system.exec("xwininfo -root -tree 2>/dev/null | grep -E 'dde-shell/panelmenu'");
      for (const line of (r.stdout || '').split('\n')) {
        const m = line.match(/(\d+)x(\d+)[-+]\d+[-+]\d+/);
        if (m && Number(m[1]) >= 40 && Number(m[2]) >= 40) return true;
      }
      return false;
    };

    const waitMenuState = async (expected, timeoutMs = 6000) => {
      const deadline = Date.now() + timeoutMs;
      do {
        if ((await isMenuShown()) === expected) return true;
        await sleep(300);
      } while (Date.now() < deadline);
      return false;
    };

    const parkMouse = async () => {
      const size = await system.exec('xdotool getdisplaygeometry');
      const m = (size.stdout || '').trim().match(/(\d+)\s+(\d+)/);
      if (!m) throw new Error('获取屏幕尺寸失败');
      await system.exec(`xdotool mousemove ${Math.round(Number(m[1]) / 2)} ${Math.round(Number(m[2]) / 3)}`);
      await sleep(500);
    };

    const closeMenu = async () => {
      for (let i = 0; i < 3; i++) {
        await device.pressKey('ESC');
        await system.exec('xdotool mousemove 960 400 click 1');
        await sleep(500);
        if (!(await isMenuShown())) return;
      }
    };

    // 采集一次屏幕并做像素分析：
    // 1) 通过“圆圈 + 内部箭头”像素签名定位折叠图标（避免 AI 对 24x24 小图标误判）；
    // 2) 扫描托盘区域图标簇，用于判断折叠区域是否展开以及定位插件图标。
    const analyzeTray = async () => {
      const dock = await getDockGeometry();
      const size = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
      const dm = (size.stdout || '').trim().match(/(\d+)x(\d+)/);
      if (!dm) throw new Error('获取屏幕分辨率失败');
      const W = Number(dm[1]);
      const H = Number(dm[2]);
      const raw = '/tmp/midscene_pasi73_1850117.raw';
      await system.exec(
        `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -draw_mouse 0 -video_size ${W}x${H} -i :0 -frames:v 1 -vf format=gray -f rawvideo -pix_fmt gray ${raw}`
      );
      const startX = dock.x + Math.round(dock.width * 0.6);
      const endX = dock.x + dock.width - 1;
      const bandY0 = dock.y + 4;
      const bandY1 = dock.y + dock.height - 5;
      const py = [
        'import json',
        `W=${W}; H=${H}`,
        `data=open('${raw}','rb').read()`,
        'def comps(mask):',
        ' seen=set(); out=[]',
        ' for p in list(mask):',
        '  if p in seen: continue',
        '  st=[p]; seen.add(p); c=[]',
        '  while st:',
        '   x,y=st.pop(); c.append((x,y))',
        '   for dx in (-1,0,1):',
        '    for dy in (-1,0,1):',
        '     q=(x+dx,y+dy)',
        '     if q in mask and q not in seen:',
        '      seen.add(q); st.append(q)',
        '  out.append(c)',
        ' return out',
        'def bbox(c):',
        ' xs=[p[0] for p in c]; ys=[p[1] for p in c]',
        ' return min(xs),max(xs),min(ys),max(ys)',
        'found=[]',
        'for bx in range(int(W*0.72), W-30, 4):',
        ' for by in range(H-46, H-38, 4):',
        '  bw,bh=30,30',
        '  corners=[data[(by+dy)*W+(bx+dx)] for dx,dy in ((0,0),(bw-1,0),(0,bh-1),(bw-1,bh-1))]',
        '  bg=sum(corners)/4',
        '  mask={(x,y) for y in range(by,by+bh) for x in range(bx,bx+bw) if abs(data[y*W+x]-bg)>45}',
        '  cs=comps(mask)',
        '  for ring in cs:',
        '   x0r,x1r,y0r,y1r=bbox(ring); rw,rh=x1r-x0r+1,y1r-y0r+1',
        '   if not (11<=rw<=18 and 11<=rh<=18 and abs(rw-rh)<=3 and 25<=len(ring)<=100): continue',
        '   for chev in cs:',
        '    if chev is ring: continue',
        '    a0,a1,b0,b1=bbox(chev); cw,chh=a1-a0+1,b1-b0+1',
        '    if 3<=cw<=7 and 6<=chh<=12 and 12<=len(chev)<=38 and a0>=x0r and a1<=x1r and b0>=y0r and b1<=y1r:',
        '     found.append(((x0r+x1r)//2,(y0r+y1r)//2)); break',
        'clusters=[]',
        'cols=[0]*W',
        `for y in range(${bandY0}, ${bandY1}+1):`,
        ' base=y*W',
        ` for x in range(${startX}, ${endX}+1):`,
        '  if data[base+x]<200: cols[x]+=1',
        's=None',
        `for x in range(${startX}, ${endX}+1):`,
        ' d=cols[x]>=3',
        ' if d and s is None: s=x',
        ' elif not d and s is not None: clusters.append((s,x-1)); s=None',
        `if s is not None: clusters.append((s, ${endX}))`,
        'merged=[]',
        'for (a,b) in clusters:',
        ' if merged and a-merged[-1][1]<=3: merged[-1]=(merged[-1][0],b)',
        ' else: merged.append((a,b))',
        "cl=[{'left':a,'right':b,'x':(a+b)//2,'width':b-a+1} for (a,b) in merged if b-a+1>=6]",
        'valid=[]',
        'for (cx,cy) in found:',
        ' for c in cl:',
        "  if abs(c['x']-cx)<=6 and c['width']<=20: valid.append((cx,cy)); break",
        'if valid:',
        " valid.sort(); fold={'x':valid[-1][0],'y':valid[-1][1]}",
        'else:',
        ' fxs=sorted(set([p[0] for p in found]))',
        ' fys=sorted(set([p[1] for p in found]))',
        " fold={'x':(fxs[-1] if fxs else -1),'y':(fys[0] if fys else -1)}",
        "expanded=any(fold['x']-140<c['x']<fold['x']-8 for c in cl) if fold['x']>0 else False",
        "print('TRAYJSON'+json.dumps({'fold':fold,'clusters':cl,'expanded':expanded,'W':W,'H':H}))"
      ].join('\n');
      const r = await system.exec(`DISPLAY=:0 python3 -c "${py}"`);
      const text = String(r.stdout || '');
      const idx = text.indexOf('TRAYJSON');
      if (idx === -1) throw new Error(`托盘像素分析失败: ${text} ${r.stderr || ''}`);
      const data = JSON.parse(text.slice(idx + 'TRAYJSON'.length));
      if (!data.fold || data.fold.x <= 0) throw new Error(`未定位到折叠图标: ${text}`);
      return data;
    };

    // 判断折叠区域是否展开：展开时折叠图标左侧存在插件图标簇。
    const isExpanded = (state) => state.expanded === true;

    // 若误点击折叠图标导致折叠区域收起，则再次点击折叠图标将其展开。
    const ensureExpanded = async () => {
      let state = await analyzeTray();
      for (let attempt = 1; attempt <= 4 && !isExpanded(state); attempt++) {
        console.log(`检测到折叠区域处于收起状态（折叠图标 x=${state.fold.x}），第 ${attempt} 次点击折叠图标展开`);
        await system.exec(`xdotool mousemove ${state.fold.x} ${state.fold.y} && xdotool click 1`);
        await sleep(1000);
        await parkMouse();
        state = await analyzeTray();
      }
      if (!isExpanded(state)) {
        throw new Error(`折叠区域无法展开（折叠图标 x=${state.fold.x}）`);
      }
      return state;
    };

    // 依次被测的插件。offset 为图标中心相对折叠图标的水平偏移：
    // 网络、音量、快捷设置在折叠图标右侧；蓝牙、电池、关机、剪贴板、亮度、护眼模式在展开后的左侧。
    // 该偏移已在本机托盘布局下逐项通过悬浮提示核验。
    const PLUGINS = [
      { label: '网络', offset: 26 },
      { label: '蓝牙', offset: -156 },
      { label: '亮度', offset: -52 },
      { label: '剪贴板', offset: -78 },
      { label: '护眼模式', offset: -26 },
      { label: '电池', offset: -130 }
    ];

    const pickByOffset = (state, offset) => {
      const wantX = state.fold.x + offset;
      const candidates = state.clusters.filter((c) => Math.abs(c.x - wantX) <= 8 && c.width >= 8);
      if (!candidates.length) {
        throw new Error(`未在预定位置定位到插件图标（期望 x≈${wantX}，折叠图标 x=${state.fold.x}）`);
      }
      const target = candidates.sort((a, b) => Math.abs(a.x - wantX) - Math.abs(b.x - wantX))[0];
      return { x: target.x, y: state.fold.y + 5, width: target.width };
    };

    const rightClick = async (pos) => {
      await system.exec(`xdotool mousemove ${pos.x} ${pos.y} && xdotool click 3`);
    };

    // 前置：关闭可能存在的菜单。
    await closeMenu();
    let state;

    // 依次对六个插件各操作两轮：
    // 右键打开菜单 -> 断言菜单显示正常 -> 再次右键同一插件 -> 断言菜单关闭。
    for (const plugin of PLUGINS) {
      state = await ensureExpanded();
      let target = pickByOffset(state, plugin.offset);
      console.log(`被测插件：${plugin.label}，图标位置 ${target.x},${target.y}（折叠图标 x=${state.fold.x}）`);

      for (let round = 1; round <= 2; round++) {
        await rightClick(target);
        if (!(await waitMenuState(true))) {
          // 可能误点击到折叠图标导致收起，展开后重新定位并重试一次。
          state = await ensureExpanded();
          target = pickByOffset(state, plugin.offset);
          await rightClick(target);
          if (!(await waitMenuState(true))) {
            throw new Error(`${plugin.label}插件第${round}轮右键点击后未打开右键菜单`);
          }
        }
        await agent.aiAssert(`第${round}轮右键点击${plugin.label}插件图标后弹出的右键菜单显示正常，菜单项完整、文字清晰、无错位/重叠/截断等异常`, { timeout: 10000 });

        await rightClick(target);
        if (!(await waitMenuState(false))) {
          throw new Error(`${plugin.label}插件第${round}轮再次右键点击同一插件图标后右键菜单未关闭`);
        }
        console.log(`${plugin.label}插件第${round}轮：右键打开右键菜单正常，再次右键菜单关闭正常`);
      }
    }

    await parkMouse();
    console.log('用例 1850117 执行完毕');
  }, { timeout: 900000, tags: ['1850117', 'level3', 'laptop'] });

  afterEach(async ({ device, agent, uos, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
  });

  afterAll(async ({ uos, device, agent, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
    await restorePlugins(system);
    await uos.showDesktop();
  });
});
