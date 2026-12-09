/**
 * 用例 PMSID: 1935871
 * 用例标题: 【任务栏】【应用区域】右键菜单操作-多次右键不同的应用图标都可正常弹出
 * 生成时间: 2026-11-09
 * 用例编写人: UT002485（卢燕 ）
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 带超时的Promise包装（AI服务偶发挂起时快速失败，避免整测超时） */
async function withTimeout(p, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI调用超时(${label})`)), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** 带超时+重试的AI断言（失败间隔1.5s重试1次，用尽才抛错） */
async function aiAssertSafe(agent, desc) {
  try {
    await withTimeout(agent.aiAssert(desc), 120000, desc.slice(0, 20));
  } catch (e) {
    console.log(`断言失败，1.5s后重试1次: ${desc}`);
    await sleep(1500);
    await withTimeout(agent.aiAssert(desc), 120000, `重试:${desc.slice(0, 20)}`);
  }
}

/** 设置任务栏隐藏模式（dbus daemon.Dock1 HideMode: 0=一直显示 1=一直隐藏 2=智能隐藏） */
async function setHideMode(system, mode) {
  await system.exec(`dbus-send --session --print-reply --dest=org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.freedesktop.DBus.Properties.Set string:"org.deepin.dde.daemon.Dock1" string:"HideMode" variant:int32:${mode}`);
  await sleep(1800);
}

/** 用 pcService 把鼠标移动到任务栏底部热区（触发隐藏任务栏显示） */
async function moveToDockHotZone(device, cx = 960) {
  const pc = device.getPCService();
  await pc.mouse.move([{ x: cx, y: 540 }]);
  await sleep(300);
  await pc.mouse.move([{ x: cx, y: 1075 }]);
  await sleep(1500);
}

/** 最小化除桌面/任务栏外的所有窗口，便于 AI 观察任务栏显示/隐藏状态 */
async function minimizeAllWindows(system) {
  const r = await system.exec('wmctrl -l');
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
    if (!m) continue;
    if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
    await system.exec('xdotool windowminimize ' + m[1]);
  }
  await sleep(1000);
}

/** 通过 wmctrl 获取任务栏几何（取最左侧 dock 窗口） */
async function getDockGeo(system) {
  const r = await system.exec('wmctrl -l -G 2>/dev/null');
  for (const line of String(r.stdout || '').split('\n')) {
    if (line.includes('org.deepin.ds.dock')) {
      const p = line.trim().split(/\s+/);
      return { x: +p[2], y: +p[3], w: +p[4], h: +p[5] };
    }
  }
  return null;
}

/** 任务栏图标簇像素扫描：截取 dock 带后按直方图自适应背景亮度（与托盘扫描同方案），
 * 输出各图标簇绝对 x 范围；同时统计黄色像素列（文件夹图标特征 r>140,g>100,b<130,r-b>40），
 * 用于确定性定位文件管理器图标。返回 { dock, clusters:[{x0,x1,cx,hasYellow}] } */
async function scanDockIconClusters(system) {
  const dock = await getDockGeo(system);
  if (!dock || !(dock.w > 0) || !(dock.h > 0)) {
    throw new Error('未找到任务栏窗口（wmctrl 未列出 org.deepin.ds.dock），无法扫描应用图标');
  }
  if (dock.h > dock.w) {
    throw new Error(`任务栏为竖直方向（${JSON.stringify(dock)}），图标簇扫描按水平任务栏设计，请先将任务栏位置调整为下`);
  }
  const W = dock.w, H = dock.h, X = dock.x, Y = dock.y;
  const cmd = `import -window root /tmp/1935871_dock.png && convert /tmp/1935871_dock.png -crop ${W}x${H}+${X}+${Y} +repage txt:- 2>/dev/null | awk 'function h2d(c){return index("0123456789abcdef",tolower(c))-1} NR>1{if(match($0,/#([0-9a-fA-F]{6})/)){hex=substr($0,RSTART+1,6);r=h2d(substr(hex,1,1))*16+h2d(substr(hex,2,1));g=h2d(substr(hex,3,1))*16+h2d(substr(hex,4,1));b=h2d(substr(hex,5,1))*16+h2d(substr(hex,6,1));n++;val[n]=(r+g+b)/3;col[n]=$1+0;yr[n]=r;ygr[n]=g;yb[n]=b;hist[int(val[n]/32)]++}}END{mb=0;mc=-1;for(i=0;i<8;i++)if(hist[i]+0>mc){mc=hist[i]+0;mb=i}bg=mb*32+16;print "BG " bg;l=(bg>=128)?1:0;thr=l?bg-40:bg+40;for(j=1;j<=n;j++){d=l?(val[j]<thr):(val[j]>thr);if(d)dark[col[j]]++;if(yr[j]>140&&ygr[j]>100&&yb[j]<130&&yr[j]-yb[j]>40)yel[col[j]]++}s=-1;line="";for(i=0;i<${W};i++){dd=(dark[i]>0)?1:0;if(dd&&s<0)s=i;else if(!dd&&s>=0){line=line s " " (i-1) " ";s=-1}}if(s>=0)line=line s " " (${W - 1});print line;ys=-1;yline="";for(i=0;i<${W};i++){d=(yel[i]>0)?1:0;if(d&&ys<0)ys=i;else if(!d&&ys>=0){yline=yline ys " " (i-1) " ";ys=-1}}if(ys>=0)yline=yline ys " " (${W - 1});print "YEL " yline}'`;
  const r = await system.exec(cmd);
  if (r.exitCode !== 0) {
    throw new Error(`任务栏截图/解析命令执行失败（exitCode=${r.exitCode}，stderr=${String(r.stderr || '').trim()}）——是环境问题；若提示 import/convert 不存在请先 apt install -y imagemagick`);
  }
  const out = String(r.stdout || '').trim().split('\n');
  const raw = (out[1] || '').trim().split(/\s+/).map(Number);
  const yelRaw = (out.find((l) => l.startsWith('YEL ')) || 'YEL').slice(4).trim().split(/\s+/).map(Number);
  const groups = [];
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const last = groups[groups.length - 1];
    if (last && raw[i] - last.x1 <= 5) last.x1 = raw[i + 1]; // 实测图标内部可有4px背景间隙，需合并
    else groups.push({ x0: raw[i] + X, x1: raw[i + 1] + X });
  }
  const yelRanges = [];
  for (let i = 0; i + 1 < yelRaw.length; i += 2) {
    if (yelRaw[i + 1] >= yelRaw[i]) yelRanges.push({ a: yelRaw[i] + X, b: yelRaw[i + 1] + X });
  }
  const clusters = groups
    .filter((g) => g.x1 >= g.x0 && g.x1 - g.x0 >= 10 && g.x1 - g.x0 <= 90) // 图标簇合理宽度，过滤分隔线/噪点
    .map((g) => ({
      x0: g.x0,
      x1: g.x1,
      cx: Math.round((g.x0 + g.x1) / 2),
      hasYellow: yelRanges.some((yr) => yr.a <= g.x1 && yr.b >= g.x0),
    }));
  console.log(`任务栏图标簇: ${clusters.map((c) => `${c.cx}${c.hasYellow ? '(黄)' : ''}`).join(',') || '(空)'}（dock x=${X},y=${Y},w=${W},h=${H}）`);
  return { dock, clusters };
}

/** 已验证的图标位置缓存（按 AI hover 描述键）：场景1 的定位经 AI 断言确认后缓存，
 * 场景2/3 复用缓存坐标——隐藏模式下 AI hover 漂移大（实测可偏 26px 落入图标间隙），
 * 且失败那次的落点距相邻两簇几乎等距（20/21px），"最近簇"有选错风险 */
const dockIconCache = {};

/** 确定性定位应用图标簇中心：优先复用缓存；文件管理器按黄色文件夹特征；其它（终端等）
 * 按 hover 提示点最近的非黄色应用簇；兜底吸附 hover 点 ±30px 内最近簇。
 * 返回 { x0, x1, cx, cy, byYellow, byNear, fromCache } 或 null */
async function locateDockIcon(system, desc, hintX) {
  const { dock, clusters } = await scanDockIconClusters(system);
  if (!clusters.length) return null;
  // 排除最左启动器图标（dock左缘70px内，实测启动器含黄色成分必须排除）与右侧托盘区（右侧500px）
  const appArea = clusters.filter((c) => c.cx > dock.x + 70 && c.cx < dock.x + dock.w - 500);
  if (!appArea.length) return null;
  const cy = dock.y + Math.round(dock.h / 2);
  // 缓存命中：该描述此前已定位过（且随后断言通过），直接复用避免 hover 漂移
  const cached = dockIconCache[desc];
  if (cached) {
    const match = appArea.find((c) => Math.abs(c.cx - cached.cx) <= 10);
    if (match) return { ...match, cy, byYellow: false, byNear: false, fromCache: true };
    console.log(`缓存位置 cx=${cached.cx} 在当前扫描中未找到匹配簇，重新定位`);
  }
  const nearest = (pool, ref) => pool.reduce((a, b) => (Math.abs(a.cx - ref) < Math.abs(b.cx - ref) ? a : b));
  const cacheIt = (c) => {
    dockIconCache[desc] = { x0: c.x0, x1: c.x1, cx: c.cx };
    return c;
  };
  const isFileManager = desc.indexOf('文件管理器') >= 0;
  if (isFileManager) {
    const yellows = appArea.filter((c) => c.hasYellow);
    if (yellows.length) {
      const pick = hintX != null ? nearest(yellows, hintX) : yellows[0];
      return { ...cacheIt(pick), cy, byYellow: true, byNear: false, fromCache: false };
    }
  } else {
    const nonYellows = appArea.filter((c) => !c.hasYellow);
    if (nonYellows.length) {
      const pick = hintX != null ? nearest(nonYellows, hintX) : nonYellows.reduce((a, b) => (a.cx < b.cx ? a : b));
      return { ...cacheIt(pick), cy, byYellow: false, byNear: true, fromCache: false };
    }
  }
  // 兜底: 吸附 hover 点最近簇（±30px），避免点进图标间空隙
  if (hintX != null) {
    let best = null, bd = 31;
    for (const c of appArea) {
      const d = Math.abs(c.cx - hintX);
      if (d < bd) { bd = d; best = c; }
    }
    if (best) return { ...cacheIt(best), cy, byYellow: false, byNear: true, fromCache: false };
  }
  return null;
}

/** 右键任务栏应用图标（2026-11-13 重构）：
 * AI hover 仅作粗定位提示（降级为 hint，失败不阻塞），随后截屏扫描任务栏图标簇
 * 确定性定位目标（文件管理器=黄色簇 / 终端=hover 最近非黄簇），右键点击簇中心——
 * 修复原实现直接点击 hover 坐标，漂移 26px 落入图标空隙弹出任务栏菜单的问题。
 * keepHotZone=true（隐藏模式场景）：跳过"移开鼠标"动作，避免任务栏因鼠标离开热区而隐藏 */
async function rightClickTaskbarIcon(device, agent, system, desc, keepHotZone = false) {
  const pc = device.getPCService();
  if (!keepHotZone) {
    // 先把鼠标移开，避免光标残留在其它图标上影响 AI 定位（仅一直显示模式）
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(300);
  }
  let hintX = null;
  try {
    await withTimeout(agent.aiHover(desc), 180000, `hover:${desc.slice(0, 20)}`);
    await sleep(500);
    const r = await system.exec('xdotool getmouselocation');
    const m = String(r.stdout || '').match(/x:(\d+)\s+y:(\d+)/);
    if (m) hintX = +m[1];
    console.log(`AI hover 粗定位: (${m ? m[1] : '?'},${m ? m[2] : '?'})`);
  } catch (e) {
    console.log(`AI hover 失败（不阻塞，改用图标簇像素定位）: ${e.message}`);
  }
  const loc = await locateDockIcon(system, desc, hintX);
  if (!loc) throw new Error(`未能在任务栏定位到应用图标（${desc}），无法执行右键`);
  const tag = loc.fromCache ? '缓存(场景1已断言验证)' : loc.byYellow ? '黄色文件夹特征' : (hintX != null ? 'hover最近簇' : '最左非黄簇');
  console.log(`右键目标: 图标簇 ${loc.x0}~${loc.x1} 中心 (${loc.cx},${loc.cy}) [${tag}]${hintX != null && !loc.fromCache ? `（hover提示x=${hintX}）` : ''}`);
  await system.exec(`xdotool mousemove ${loc.cx} ${loc.cy} sleep 0.3 click 3`);
  await sleep(1500);
}

/** 直接启动文件管理器并等待窗口出现 */
async function openFileManager(system) {
  console.log('通过命令直接启动文件管理器: dde-file-manager -n');
  await system.exec('nohup /usr/bin/dde-file-manager -n > /dev/null 2>&1 &');
  // 等待文件管理器窗口出现（最多 25 秒）
  for (let i = 0; i < 50; i++) {
    await sleep(500);
    const r = await system.exec('wmctrl -l -x -G');
    const found = String(r.stdout || '').split('\n').some(line => /dde-file-manager/i.test(line));
    if (found) {
      console.log('文件管理器窗口已出现');
      await sleep(800);
      return;
    }
  }
  throw new Error('文件管理器窗口在 25 秒内未出现');
}

/** 查找测试新开的终端窗口（wmctrl -l -x -G 按WM_CLASS匹配，仅基线之外），返回 {id,x,y,w,h} 或 null */
async function findNewTerminalWindow(system, baseline) {
  const r = await system.exec('wmctrl -l -x -G');
  for (const line of String(r.stdout || '').split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p.length < 8) continue;
    // WM_CLASS占p[6]+p[7]两列（instance class，不同应用列位有差异），联合匹配
    if (!/terminal/i.test((p[6] || '') + ' ' + (p[7] || ''))) continue;
    if (baseline.includes(p[0])) continue;
    return { id: p[0], x: +p[2], y: +p[3], w: +p[4], h: +p[5] };
  }
  return null;
}

/** 关闭基线之外的窗口（wmctrl -ic，仅测试新开的窗口） */
async function closeNewWindowsOnly(system, baseline) {
  const r = await system.exec('wmctrl -l');
  for (const line of String(r.stdout || '').split('\n')) {
    const p = line.trim().split(/\s+/);
    if (!p[0] || !/^0x/.test(p[0])) continue;
    if (baseline.includes(p[0])) continue;
    const title = p.slice(3).join(' ');
    if (title === '桌面' || title.indexOf('org.deepin.ds.dock') >= 0) continue;
    await system.exec('wmctrl -ic ' + p[0]);
    await sleep(600);
  }
}

describe('1935871-【任务栏】【应用区域】右键菜单操作-多次右键不同的应用图标都可正常弹出', () => {
  let baseline = [];

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 记录窗口基线，打开驻留应用（文管、终端）确保任务栏有多个应用图标');
    // 记录跑测前用户已有窗口ID基线，清理时仅关闭基线之外的新开窗口
    baseline = (await system.exec('wmctrl -l')).stdout.split('\n').map(l => l.trim().split(/\s+/)[0]).filter(Boolean);
    // 前置: 任务栏上有多个驻留应用图标，已打开部分应用
    try {
      await withTimeout(uos.openApp('文件管理器', { waitAfterOpen: 2500 }), 120000, '打开文管');
    } catch (e) {
      console.log(`uos.openApp 打开文件管理器失败，改用命令启动: ${e.message}`);
      await openFileManager(system);
    }
    await sleep(1000);
    try {
      await withTimeout(uos.openApp('终端', { waitAfterOpen: 2000 }), 120000, '打开终端');
    } catch (e) {
      console.log(`uos.openApp 打开终端失败，改用命令启动: ${e.message}`);
      await system.exec('nohup /usr/bin/deepin-terminal > /dev/null 2>&1 &');
      for (let i = 0; i < 50; i++) {
        await sleep(500);
        const r = await system.exec('wmctrl -l -x -G');
        const found = String(r.stdout || '').split('\n').some(line => /deepin-terminal/i.test(line));
        if (found) { console.log('终端窗口已出现'); await sleep(800); break; }
      }
    }
    await sleep(1000);
  });

  test('1935871-【任务栏】【应用区域】右键菜单操作-多次右键不同的应用图标都可正常弹出', async ({ device, uos, agent, system }) => {
    const pc = device.getPCService();
    // 场景1: 任务栏一直展示时，分别右键点击多个应用图标
    console.log('场景1: 任务栏一直显示，右键文件管理器图标');
    await setHideMode(system, 0);
    await rightClickTaskbarIcon(device, agent, system, '任务栏应用区域的文件管理器图标（黄色文件夹样式）');
    await aiAssertSafe(agent, '任务栏上弹出了文件管理器图标的右键菜单，菜单中包含多个选项（如"驻留"、"关闭所有"等文字选项），菜单展示正常');
    // 前一菜单先消失，再右键下一个图标
    await device.pressKey('ESC');
    await sleep(1000);
    console.log('场景1: 右键终端图标');
    await rightClickTaskbarIcon(device, agent, system, '任务栏应用区域的终端图标');
    await sleep(800);
    await aiAssertSafe(agent, '任务栏上弹出了终端图标的右键菜单，菜单中包含多个选项，菜单展示正常');
    await device.pressKey('ESC');
    await sleep(800);

    // 场景2: 任务栏一直隐藏时，分别右键点击多个应用图标
    console.log('场景2: 任务栏一直隐藏，鼠标移到底部热区唤出任务栏后右键');
    await setHideMode(system, 1);
    // 鼠标必须移离底部热区（场景1右键后仍悬停在图标上），否则任务栏因悬停保持显示；
    // 同时最小化所有窗口，避免应用窗口遮挡底部导致 AI 无法判断任务栏隐藏状态
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await minimizeAllWindows(system);
    await aiAssertSafe(agent, '屏幕底部没有显示任务栏，任务栏处于一直隐藏状态');
    await moveToDockHotZone(device);
    await rightClickTaskbarIcon(device, agent, system, '任务栏应用区域的文件管理器图标（黄色文件夹样式）', true);
    await sleep(800);
    await aiAssertSafe(agent, '屏幕底部任务栏保持展示，且任务栏上弹出了文件管理器图标的右键菜单（含多个选项），均展示正常');
    await device.pressKey('ESC');
    await sleep(1000);
    await moveToDockHotZone(device);
    await rightClickTaskbarIcon(device, agent, system, '任务栏应用区域的终端图标', true);
    await sleep(800);
    await aiAssertSafe(agent, '屏幕底部任务栏保持展示，且任务栏上弹出了终端图标的右键菜单（含多个选项），均展示正常');
    await device.pressKey('ESC');
    await sleep(800);

    // 场景3: 任务栏智能隐藏，窗口与任务栏重叠使任务栏隐藏，再分别右键
    console.log('场景3: 智能隐藏，窗口遮挡后任务栏隐藏，唤出后右键');
    await setHideMode(system, 2);
    // 先唤出任务栏，让 AI 看到任务栏当前是显示的
    await pc.mouse.move([{ x: 960, y: 1070 }]);
    await sleep(1200);
    await aiAssertSafe(agent, '屏幕底部显示有任务栏，任务栏包含应用图标');
    // 把终端窗口激活并最大化以遮挡任务栏，触发智能隐藏
    const termWin = await findNewTerminalWindow(system, baseline);
    if (!termWin) throw new Error('未找到测试新开的终端窗口（WM_CLASS含terminal）');
    console.log(`终端窗口: id=${termWin.id} x=${termWin.x} y=${termWin.y} w=${termWin.w} h=${termWin.h}`);
    await system.exec('wmctrl -ia ' + termWin.id);
    await sleep(500);
    // 使用 wmctrl 将终端窗口最大化，使其底部区域与任务栏重叠，触发智能隐藏
    await system.exec('wmctrl -ir ' + termWin.id + ' -b add,maximized_vert,maximized_horz');
    await sleep(2500);
    // 鼠标移离底部热区，避免悬停导致任务栏保持显示
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(2000);
    await aiAssertSafe(agent, '屏幕底部没有显示任务栏，任务栏处于隐藏状态');
    // 鼠标移到底部热区，任务栏重新显示后右键
    await moveToDockHotZone(device);
    await rightClickTaskbarIcon(device, agent, system, '任务栏应用区域的文件管理器图标（黄色文件夹样式）', true);
    await sleep(800);
    await aiAssertSafe(agent, '屏幕底部任务栏保持展示（显示在遮挡窗口之上），且弹出了文件管理器图标的右键菜单，均展示正常');
    await device.pressKey('ESC');
    await sleep(1000);
    await moveToDockHotZone(device);
    await rightClickTaskbarIcon(device, agent, system, '任务栏应用区域的终端图标', true);
    await sleep(800);
    await aiAssertSafe(agent, '屏幕底部任务栏保持展示（显示在遮挡窗口之上），且弹出了终端图标的右键菜单，均展示正常');
    await device.pressKey('ESC');
    await sleep(800);

    // 清理: 关闭测试新开的窗口（仅基线之外）
    await closeNewWindowsOnly(system, baseline);
    await sleep(1000);
  }, { timeout: 600000, tags: ['1935871', 'level3'] });
  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏一直显示，关闭残留菜单与测试新开窗口');
    try {
      await device.pressKey('ESC');
      await setHideMode(system, 0);
      await closeNewWindowsOnly(system, baseline);
    } catch (e) {
      console.log(`afterAll清理异常: ${e.message}`);
    }
    await sleep(500);
  });
});
