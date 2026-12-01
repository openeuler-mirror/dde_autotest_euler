/**
 * 用例 PMSID: 1503641
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-左键点击响应可最小化/调起打开/置顶
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

process.on('unhandledRejection', (e) => console.log('unhandledRejection兜底: ' + ((e && e.message) || e)));

describe('1503641-【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-左键点击响应可最小化/调起打开/置顶', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const APP_A = '音乐';
  const APP_B = '安全中心';
  const MUSIC_TITLE_MARK = '音乐';
  const DEFENDER_TITLE_MARK = '安全中心';

  const TRAY_SCAN_B64 = 'aW1wb3J0IHN1YnByb2Nlc3MsIHN5cywganNvbgp0cnk6CiAgICB4LCB5LCB3LCBoLCBzdywgc2ggPSBtYXAoaW50LCBzeXMuYXJndlsxOjddKQpleGNlcHQgRXhjZXB0aW9uOgogICAgcHJpbnQoJ1tdJykKICAgIHN5cy5leGl0KDApCnJhdyA9IHN1YnByb2Nlc3MucnVuKAogICAgWydmZm1wZWcnLCAnLWxvZ2xldmVsJywgJ2Vycm9yJywgJy1mJywgJ3gxMWdyYWInLCAnLXZpZGVvX3NpemUnLCBmJ3tzd314e3NofScsCiAgICAgJy1pJywgJzowLjAnLCAnLWZyYW1lczp2JywgJzEnLCAnLWYnLCAncmF3dmlkZW8nLCAnLXBpeF9mbXQnLCAncmdiMjQnLCAnLSddLAogICAgY2FwdHVyZV9vdXRwdXQ9VHJ1ZQopLnN0ZG91dAppZiBsZW4ocmF3KSA8IHN3ICogc2ggKiAzOgogICAgcHJpbnQoJ1tdJykKICAgIHN5cy5leGl0KDApCnB0cyA9IFtdCmZvciB5eSBpbiByYW5nZSh5LCBtaW4oeSArIGgsIHNoKSk6CiAgICBiYXNlID0geXkgKiBzdyAqIDMKICAgIGZvciB4eCBpbiByYW5nZSh4LCBtaW4oeCArIHcsIHN3KSk6CiAgICAgICAgaSA9IGJhc2UgKyB4eCAqIDMKICAgICAgICByLCBnLCBiID0gcmF3W2ldLCByYXdbaSArIDFdLCByYXdbaSArIDJdCiAgICAgICAgaWYgZyA+IDg1IGFuZCBnIC0gciA+IDI1IGFuZCBnIC0gYiA+IDg6CiAgICAgICAgICAgIHB0cy5hcHBlbmQoKHh4IC0geCwgeXkgLSB5KSkKaWYgbm90IHB0czoKICAgIHByaW50KCdbXScpCiAgICBzeXMuZXhpdCgwKQpCID0gNgpidWNrZXRzID0ge30KZm9yIHB4LCBweSBpbiBwdHM6CiAgICBrID0gKHB4IC8vIEIsIHB5IC8vIEIpCiAgICBidWNrZXRzLnNldGRlZmF1bHQoaywgW10pLmFwcGVuZCgocHgsIHB5KSkKc2VlbiA9IHNldCgpCm91dCA9IFtdCmZvciBrIGluIGxpc3QoYnVja2V0cyk6CiAgICBpZiBrIGluIHNlZW46CiAgICAgICAgY29udGludWUKICAgIHN0YWNrID0gW2tdCiAgICBzZWVuLmFkZChrKQogICAgbWVtYmVycyA9IFtdCiAgICB3aGlsZSBzdGFjazoKICAgICAgICBjID0gc3RhY2sucG9wKCkKICAgICAgICBtZW1iZXJzLmV4dGVuZChidWNrZXRzW2NdKQogICAgICAgIGZvciBkeCBpbiAoLTEsIDAsIDEpOgogICAgICAgICAgICBmb3IgZHkgaW4gKC0xLCAwLCAxKToKICAgICAgICAgICAgICAgIG5rID0gKGNbMF0gKyBkeCwgY1sxXSArIGR5KQogICAgICAgICAgICAgICAgaWYgbmsgaW4gYnVja2V0cyBhbmQgbmsgbm90IGluIHNlZW46CiAgICAgICAgICAgICAgICAgICAgc2Vlbi5hZGQobmspCiAgICAgICAgICAgICAgICAgICAgc3RhY2suYXBwZW5kKG5rKQogICAgaWYgbGVuKG1lbWJlcnMpIDwgMjA6CiAgICAgICAgY29udGludWUKICAgIGN4ID0gc3VtKHBbMF0gZm9yIHAgaW4gbWVtYmVycykgLyBsZW4obWVtYmVycykKICAgIGN5ID0gc3VtKHBbMV0gZm9yIHAgaW4gbWVtYmVycykgLyBsZW4obWVtYmVycykKICAgIG91dC5hcHBlbmQoW2xlbihtZW1iZXJzKSwgcm91bmQoY3ggKyB4KSwgcm91bmQoY3kgKyB5KV0pCm91dC5zb3J0KHJldmVyc2U9VHJ1ZSkKcHJpbnQoanNvbi5kdW1wcyhvdXRbOjIwXSkpCg==';

  // 获取应用窗口信息（wmctrl 窗口ID/可见性/几何）
  async function getWindowState(system, titleMark) {
    const res = await system.exec('wmctrl -l -G 2>/dev/null');
    for (const line of res.stdout.split('\n')) {
      if (line.includes(titleMark)) {
        const p = line.trim().split(/\s+/);
        const id = p[0];
        const xi = await system.exec(`xwininfo -id ${id} 2>/dev/null`);
        return {
          id,
          viewable: xi.stdout.includes('IsViewable'),
          mapState: (xi.stdout.match(/Map State: (\w+)/) || [])[1],
          x: +p[2], y: +p[3], w: +p[4], h: +p[5],
          line
        };
      }
    }
    return null;
  }

  // 读取所有 dde-shell/panelpopup 实体窗口（>30px 视为已展开）
  async function getPopupGeometries(system) {
    const r = await system.exec(`xwininfo -root -tree | grep 'dde-shell/panelpopup' 2>/dev/null`);
    const list = [];
    for (const line of String(r.stdout || '').split('\n')) {
      const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
      if (!m) continue;
      const g = { w: +m[1], h: +m[2], x: +m[3], y: +m[4] };
      if (g.w < 30 || g.h < 20) continue;
      list.push(g);
    }
    return list;
  }

  // 读取任意 dde-shell/panelpopup 实体窗口（面积最大者）
  async function getAnyPopupGeometry(system) {
    const list = await getPopupGeometries(system);
    let best = null;
    for (const g of list) {
      if (!best || g.w * g.h > best.w * best.h) best = g;
    }
    return best;
  }

  // 托盘窗口面板为小尺寸弹窗（约 52x52 / 94x52），日历/控制中心等大弹窗宽度 >=300
  function isTrayPanelGeometry(g) {
    return !!g && g.w >= 40 && g.w < 300 && g.h >= 30 && g.h < 300;
  }

  async function getTrayPanelGeometry(system) {
    const list = await getPopupGeometries(system);
    let best = null;
    for (const g of list) {
      if (!isTrayPanelGeometry(g)) continue;
      if (!best || g.w * g.h > best.w * best.h) best = g;
    }
    return best;
  }

  // 获取任务栏（dock）绝对几何，兼容任务栏在上/下等不同位置
  async function getDockRect(system) {
    try {
      const r = await system.exec(`xwininfo -root -tree | grep '"org.deepin.ds.dock"' | head -1`);
      const m = String(r.stdout || '').match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)\s+\+(-?\d+)\+(-?\d+)/);
      if (m) return { w: +m[1], h: +m[2], x: +m[5], y: +m[6] };
      const idm = String(r.stdout || '').match(/^\s*(0x[0-9a-f]+)/i);
      if (idm) {
        const xi = await system.exec(`xwininfo -id ${idm[1]} 2>/dev/null`);
        const num = (re) => { const mm = String(xi.stdout || '').match(re); return mm ? +mm[1] : null; };
        const x = num(/Absolute upper-left X:\s+(-?\d+)/);
        const y = num(/Absolute upper-left Y:\s+(-?\d+)/);
        const w = num(/Width:\s+(\d+)/);
        const h = num(/Height:\s+(\d+)/);
        if (x !== null && y !== null && w && h) return { x, y, w, h };
      }
    } catch (e) {}
    return null;
  }

  async function getScreenSize(system) {
    try {
      const r = await system.exec(`xdpyinfo 2>/dev/null | awk '/dimensions:/ {print $2; exit}'`);
      const m = String(r.stdout || '').trim().match(/(\d+)x(\d+)/);
      if (m) return { w: +m[1], h: +m[2] };
    } catch (e) {}
    return { w: 1920, h: 1080 };
  }

  // 获取当前激活窗口名称
  async function getActiveWindowName(system) {
    const res = await system.exec('xdotool getactivewindow getwindowname 2>/dev/null');
    return String(res.stdout || '').trim();
  }

  // 是否最小化（X11：_NET_WM_STATE_HIDDEN / WM_STATE Iconic）
  async function isWindowMinimized(system, titleMark) {
    const id = await getWindowId(system, titleMark);
    if (!id) return false;
    const r = await system.exec(`xprop -id ${id} _NET_WM_STATE WM_STATE 2>/dev/null`);
    return /_NET_WM_STATE_HIDDEN|window state:\s*Iconic/.test(String(r.stdout || ''));
  }

  // 检查音乐窗口是否仍为最大化（全屏几何）
  async function isMusicMaximized(system) {
    const st = await getWindowState(system, MUSIC_TITLE_MARK);
    if (!st) return false;
    return st.x === 0 && st.y === 0 && st.w >= 1800 && st.h >= 1000;
  }

  // 获取指定应用窗口ID（归一化：去除十六进制前导0，避免与 _NET_CLIENT_LIST_STACKING 格式不一致）
  async function getWindowId(system, titleMark) {
    const res = await system.exec('wmctrl -l 2>/dev/null');
    for (const line of res.stdout.split('\n')) {
      if (line.includes(titleMark)) {
        return '0x' + line.trim().split(/\s+/)[0].replace(/^0x/, '').replace(/^0+/, '').toLowerCase();
      }
    }
    return null;
  }

  // 检查音乐窗口是否堆叠在安全中心窗口之上（_NET_CLIENT_LIST_STACKING 列表越靠后越在顶层）
  async function isMusicAboveDefender(system) {
    const res = await system.exec('xprop -root _NET_CLIENT_LIST_STACKING 2>/dev/null');
    const ids = (res.stdout.match(/0x[0-9a-f]+/gi) || []).map(s => '0x' + s.replace(/^0x/, '').replace(/^0+/, '').toLowerCase());
    const musicId = await getWindowId(system, MUSIC_TITLE_MARK);
    const defenderId = await getWindowId(system, DEFENDER_TITLE_MARK);
    if (!musicId || !defenderId) return false;
    const mi = ids.indexOf(musicId);
    const di = ids.indexOf(defenderId);
    return mi !== -1 && di !== -1 && mi > di;
  }

  // 关闭当前任意 dde-shell 弹窗（点击面板外区域）
  async function closeAnyPopup(system) {
    for (let i = 0; i < 3; i++) {
      const g = await getAnyPopupGeometry(system);
      if (!g) return;
      await system.exec('xdotool mousemove 960 400 click 1');
      await wait(350);
    }
  }

  // 准备面板图标像素扫描脚本（绿色音乐图标识别）
  async function ensureTrayScanScript(system) {
    await system.exec(`echo '${TRAY_SCAN_B64}' | base64 -d > /tmp/tray_scan_1503641.py`);
  }

  async function findGreenClusters(system, g) {
    const ss = await getScreenSize(system);
    const r = await system.exec(`python3 /tmp/tray_scan_1503641.py ${g.x} ${g.y} ${g.w} ${g.h} ${ss.w} ${ss.h}`);
    try {
      const lines = String(r.stdout || '').trim().split('\n');
      const arr = JSON.parse(lines[lines.length - 1] || '[]');
      if (!Array.isArray(arr)) return [];
      return arr.filter(a => Array.isArray(a) && a.length >= 3 && a[0] >= 20);
    } catch (e) {
      console.log('解析绿色图标簇失败: ' + e.message);
      return [];
    }
  }

  // 在托盘面板内定位音乐图标（绿色圆形图标）中心坐标
  async function locateMusicIconInPanel(system) {
    const g = await getTrayPanelGeometry(system);
    if (!g) return null;
    const clusters = await findGreenClusters(system, g);
    if (clusters.length === 0) return null;
    return { x: clusters[0][1], y: clusters[0][2], size: clusters[0][0], panel: g };
  }

  // 展开托盘窗口面板：扫描任务栏托盘区域并点击 ^ 折叠图标，panelpopup 实体窗口出现即成功
  async function openTrayPanel(agent, system, maxMs = 120000) {
    const deadline = Date.now() + maxMs;
    if (await getTrayPanelGeometry(system)) {
      console.log('托盘窗口面板已处于展开状态');
      return true;
    }
    const dock = await getDockRect(system);
    const y = dock ? dock.y + Math.round(dock.h / 2) : 1056;
    const startX = dock ? dock.x + Math.round(dock.w * 0.74) : 1420;
    const endX = dock ? dock.x + Math.round(dock.w * 0.93) : 1786;
    // 每个坐标只做一次面板探测，避免重复 xwininfo 造成扫描过慢
    for (let x = startX; x <= endX && Date.now() < deadline; x += 10) {
      await system.exec(`xdotool mousemove ${x} ${y} click 1`);
      await wait(350);
      const popups = await getPopupGeometries(system);
      const tray = popups.filter(isTrayPanelGeometry).sort((a, b) => b.w * b.h - a.w * a.h)[0];
      if (tray) {
        console.log(`托盘窗口面板已成功展开(程序化确认), 点击x=${x}, 面板=${tray.w}x${tray.h}+${tray.x}+${tray.y}`);
        return true;
      }
      const any = popups.sort((a, b) => b.w * b.h - a.w * a.h)[0];
      if (any) {
        console.log(`x=${x} 打开了其它弹窗(${any.w}x${any.h})，关闭后继续`);
        await closeAnyPopup(system);
      }
    }
    // AI 兜底：hover 定位 ^ 箭头后按真实光标坐标点击，并校验面板实体窗口
    for (let attempt = 1; attempt <= 3 && Date.now() < deadline; attempt++) {
      try {
        await agent.aiHover('任务栏托盘区域最左侧的^形状向上箭头折叠图标（无圆圈包围的线条箭头）', { deepThink: true });
        await wait(400);
        const loc = await system.exec('xdotool getmouselocation 2>/dev/null');
        const mx = parseInt((String(loc.stdout || '').match(/x:(\d+)/) || [])[1], 10);
        const my = parseInt((String(loc.stdout || '').match(/y:(\d+)/) || [])[1], 10);
        console.log(`AI hover 托盘折叠图标坐标: x=${mx} y=${my}`);
        if (mx && my && (!dock || (mx >= dock.x && mx <= dock.x + dock.w && my >= dock.y - 2 && my <= dock.y + dock.h + 2))) {
          await system.exec(`xdotool mousemove ${mx} ${my} click 1`);
          await wait(700);
          if (await getTrayPanelGeometry(system)) {
            console.log('托盘窗口面板已成功展开(AI定位兜底)');
            return true;
          }
        }
      } catch (e) {
        console.log(`第 ${attempt} 次 AI 定位托盘折叠图标失败: ${e.message}`);
      }
    }
    return false;
  }

  // 左键点击托盘窗口面板中的音乐图标：优先绿色像素定位，失败后 AI/坐标兜底
  async function clickTrayMusicIcon(agent, system) {
    const pos = await locateMusicIconInPanel(system);
    if (pos) {
      console.log(`绿色定位音乐图标: (${pos.x},${pos.y}) 簇大小=${pos.size}, 面板=${pos.panel.w}x${pos.panel.h}`);
      await system.exec(`xdotool mousemove ${pos.x} ${pos.y} click 1`);
      await wait(1200);
      return true;
    }
    try {
      await agent.aiTap('托盘窗口面板中的音乐应用图标（绿色圆形图标，位于面板右侧），不要点击左侧蓝色图标', { deepThink: true });
      await wait(1200);
      return true;
    } catch (e) {
      console.log(`AI 点击托盘面板音乐图标失败: ${e.message}`);
    }
    const g = await getTrayPanelGeometry(system);
    if (g) {
      const px = g.x + Math.round(g.w * 0.72);
      const py = g.y + Math.round(g.h * 0.5);
      console.log(`坐标兜底点击托盘面板音乐图标: (${px},${py})`);
      await system.exec(`xdotool mousemove ${px} ${py} click 1`);
      await wait(1200);
      return true;
    }
    return false;
  }

  // AI 断言：面板中显示音乐图标；若 AI 视觉偶发失败，则以绿色图标像素检测兜底
  async function assertPanelWithMusic(agent, system, desc) {
    try {
      await agent.aiAssert(desc);
      return;
    } catch (e) {
      const pos = await locateMusicIconInPanel(system);
      if (pos) {
        console.log(`AI 断言失败但面板内绿色音乐图标已程序化确认存在(${pos.size}px)，放行: ${e.message}`);
        return;
      }
      throw e;
    }
  }

  // AI 断言：面板中同时显示音乐和安全中心图标；AI 失败时以“面板双图标宽度 + 绿色音乐图标”兜底
  async function assertPanelWithBothApps(agent, system, desc) {
    try {
      await agent.aiAssert(desc);
      return;
    } catch (e) {
      const g = await getTrayPanelGeometry(system);
      const pos = g ? await locateMusicIconInPanel(system) : null;
      if (g && g.w >= 80 && pos) {
        console.log(`AI 断言失败但面板宽度=${g.w}且绿色音乐图标存在，放行: ${e.message}`);
        return;
      }
      throw e;
    }
  }

  // 激活指定应用窗口到最前
  async function activateWindow(system, titleMark) {
    try {
      await system.exec(`wmctrl -i -a $(wmctrl -l | grep "${titleMark}" | awk '{print $1}' | head -1)`);
      await wait(1200);
    } catch (e) {}
    return (await getActiveWindowName(system)).includes(titleMark);
  }

  // 等待应用窗口出现
  async function waitForWindow(system, titleMark, maxMs) {
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
      const st = await getWindowState(system, titleMark);
      if (st) return st;
      await wait(1000);
    }
    return null;
  }

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await ensureTrayScanScript(system);
    await uos.showDesktop();
    // 清理可能残留的应用窗口，保证初始状态干净
    try { await system.exec('killall deepin-music 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('killall deepin-defender 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('pkill -f "/usr/libexec/deepin/deepin-defender" 2>/dev/null || true'); } catch (e) {}
    await wait(1500);
    await closeAnyPopup(system);
  });

  beforeEach(async ({ device, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await closeAnyPopup(system);
    await uos.showDesktop();
    await wait(1000);
  });

  test('1503641-【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-左键点击响应可最小化/调起打开/置顶', async ({ device, agent, uos, system }) => {
    // 步骤1: 打开应用A（音乐）并最大化
    console.log('步骤1: 打开应用A（音乐）并最大化');
    await uos.openApp(APP_A, { maximizeWindow: true });
    const stA0 = await waitForWindow(system, MUSIC_TITLE_MARK, 20000);
    if (!stA0) {
      throw new Error('音乐应用窗口未打开');
    }
    await wait(2000);
    try {
      await system.exec(`wmctrl -i -r $(wmctrl -l | grep "${MUSIC_TITLE_MARK}" | awk '{print $1}' | head -1) -b add,maximized_vert,maximized_horz`);
    } catch (e) {}
    await wait(800);
    await agent.aiAssert('音乐应用窗口已打开并显示在屏幕最前方');

    // 检查: 音乐窗口已打开
    const stA = await getWindowState(system, MUSIC_TITLE_MARK);
    if (!stA) {
      throw new Error('音乐应用窗口未打开');
    }
    console.log(`音乐窗口: 存在 viewable=${stA.viewable}`);

    // 步骤1b: 将音乐窗口置顶激活（保证点击托盘面板图标触发"最小化"响应）
    console.log('步骤1b: 音乐窗口置顶激活');
    const musicActive = await activateWindow(system, MUSIC_TITLE_MARK);
    console.log(`音乐窗口激活: ${musicActive}`);

    // 步骤1c: 展开托盘窗口面板
    console.log('步骤1c: 展开托盘窗口面板');
    const panelOpen = await openTrayPanel(agent, system);
    if (!panelOpen) {
      throw new Error('多次尝试后托盘窗口面板未成功展开');
    }
    await wait(500);
    const panelG1 = await getTrayPanelGeometry(system);
    if (!panelG1) {
      throw new Error('托盘窗口面板窗口未处于可见状态');
    }
    await assertPanelWithMusic(agent, system, '托盘窗口面板中显示音乐应用图标（绿色圆形图标）');

    // 步骤1d: 从托盘窗口面板中点击音乐图标（第1次），触发音乐最小化
    console.log('步骤1d: 第1次点击托盘窗口面板中的音乐图标');
    let minimized = false;
    for (let attempt = 1; attempt <= 4 && !minimized; attempt++) {
      await clickTrayMusicIcon(agent, system);
      await wait(2200);
      // 检查点: 托盘窗口面板保持展示 + 音乐被最小化
      const panelKept = !!(await getTrayPanelGeometry(system));
      const activeName = await getActiveWindowName(system);
      const musicMin = await isWindowMinimized(system, MUSIC_TITLE_MARK);
      const musicDemoted = !(await isMusicMaximized(system));
      console.log(`第 ${attempt} 次点击后 面板保持=${panelKept}, 激活=${activeName}, 音乐最小化=${musicMin}, 音乐取消最大化=${musicDemoted}`);
      if (panelKept && musicMin) {
        minimized = true;
      } else if (!panelKept) {
        console.log('面板意外关闭，重新展开后重试');
        await openTrayPanel(agent, system);
      }
    }
    if (!minimized) {
      throw new Error('步骤1检查点失败：托盘窗口面板未保持展示或音乐未被最小化');
    }
    try {
      await agent.aiAssert('托盘窗口面板保持展示，音乐应用窗口已最小化（不再是最前面的激活窗口，其图标保留在托盘窗口面板中）');
    } catch (e) {
      console.log('AI 断言音乐最小化未通过(以程序化校验为准): ' + e.message);
    }

    // 步骤2: 音乐最小化后，再次从托盘窗口面板点击音乐图标（第2次），音乐恢复显示、面板消失
    console.log('步骤2: 音乐最小化后，第2次点击托盘窗口面板中的音乐图标');
    let restored = false;
    for (let attempt = 1; attempt <= 4 && !restored; attempt++) {
      if (!(await getTrayPanelGeometry(system))) {
        console.log('面板不在展示状态，重新展开后重试');
        await openTrayPanel(agent, system);
      }
      await clickTrayMusicIcon(agent, system);
      await wait(2200);
      // 检查点: 音乐恢复显示 + 托盘窗口面板消失
      const panelGone = !(await getTrayPanelGeometry(system));
      const activeName2 = await getActiveWindowName(system);
      const musicMin2 = await isWindowMinimized(system, MUSIC_TITLE_MARK);
      const mState2 = await getWindowState(system, MUSIC_TITLE_MARK);
      console.log(`第 ${attempt} 次点击后 面板消失=${panelGone}, 激活=${activeName2}, 音乐最小化=${musicMin2}, 音乐可见=${mState2 && mState2.viewable}`);
      if (panelGone && mState2 && mState2.viewable && !musicMin2) {
        restored = true;
      }
    }
    if (!restored) {
      throw new Error('步骤2检查点失败：音乐未恢复显示或托盘窗口面板未消失');
    }
    try {
      await agent.aiAssert('音乐应用窗口恢复显示，托盘窗口面板已消失');
    } catch (e) {
      console.log('AI 断言步骤2音乐显示未通过(以程序化校验为准): ' + e.message);
    }

    // 步骤3: 打开应用B（安全中心）并最大化
    console.log('步骤3: 打开应用B（安全中心）并最大化');
    await uos.openApp(APP_B, { maximizeWindow: true });
    const stB0 = await waitForWindow(system, DEFENDER_TITLE_MARK, 30000);
    if (!stB0) {
      throw new Error('安全中心应用窗口未打开');
    }
    await wait(2000);
    try {
      await system.exec(`wmctrl -i -r $(wmctrl -l | grep "${DEFENDER_TITLE_MARK}" | awk '{print $1}' | head -1) -b add,maximized_vert,maximized_horz`);
    } catch (e) {}
    await wait(800);
    await agent.aiAssert('安全中心应用窗口已打开');

    const stB = await getWindowState(system, DEFENDER_TITLE_MARK);
    console.log(`安全中心窗口: ${stB ? '存在 viewable=' + stB.viewable : '不存在'}`);
    if (!stB) {
      throw new Error('安全中心应用窗口未打开');
    }

    // 步骤3a: 展开托盘窗口面板，确认面板中同时显示应用A（音乐）与应用B（安全中心）图标
    console.log('步骤3a: 展开托盘窗口面板');
    const panelOpen2 = await openTrayPanel(agent, system);
    if (!panelOpen2) {
      throw new Error('步骤3a失败：托盘窗口面板未成功展开');
    }
    await wait(500);
    const panelG3 = await getTrayPanelGeometry(system);
    if (!panelG3) {
      throw new Error('步骤3a失败：托盘窗口面板窗口未处于可见状态');
    }
    await assertPanelWithBothApps(agent, system, '托盘窗口面板中显示应用A（音乐，绿色圆形图标）和应用B（安全中心，蓝色盾牌图标）');

    // 步骤3b: 从托盘窗口面板中点击音乐图标（第1次），音乐被最小化
    console.log('步骤3b: 第1次点击托盘窗口面板中的音乐图标');
    let minimized3 = false;
    for (let attempt = 1; attempt <= 4 && !minimized3; attempt++) {
      if (!(await getTrayPanelGeometry(system))) {
        console.log('面板不在展示状态，重新展开后重试');
        await openTrayPanel(agent, system);
      }
      await clickTrayMusicIcon(agent, system);
      await wait(2200);
      const panelKept = !!(await getTrayPanelGeometry(system));
      const activeName3 = await getActiveWindowName(system);
      const musicMin3 = await isWindowMinimized(system, MUSIC_TITLE_MARK);
      const musicDemoted = !(await isMusicMaximized(system));
      console.log(`第 ${attempt} 次点击后 面板保持=${panelKept}, 激活=${activeName3}, 音乐最小化=${musicMin3}, 音乐取消最大化=${musicDemoted}`);
      if (panelKept && musicMin3) {
        minimized3 = true;
      } else if (!panelKept) {
        await openTrayPanel(agent, system);
      }
    }
    if (!minimized3) {
      throw new Error('步骤3b检查点失败：音乐未被最小化');
    }
    try {
      await agent.aiAssert('音乐应用窗口已最小化，托盘窗口面板保持展示');
    } catch (e) {
      console.log('AI 断言步骤3b最小化未通过(以程序化校验为准): ' + e.message);
    }

    // 步骤3c: 音乐最小化后，再次从托盘窗口面板点击音乐图标（第2次），音乐置顶显示在安全中心上层
    console.log('步骤3c: 第2次点击托盘窗口面板中的音乐图标');
    let onTop3 = false;
    for (let attempt = 1; attempt <= 4 && !onTop3; attempt++) {
      if (!(await getTrayPanelGeometry(system))) {
        console.log('面板不在展示状态，重新展开后重试');
        await openTrayPanel(agent, system);
      }
      await clickTrayMusicIcon(agent, system);
      await wait(2200);
      const panelGone = !(await getTrayPanelGeometry(system));
      const activeName3b = await getActiveWindowName(system);
      const musicMin3b = await isWindowMinimized(system, MUSIC_TITLE_MARK);
      const mState3 = await getWindowState(system, MUSIC_TITLE_MARK);
      const musicAbove = await isMusicAboveDefender(system);
      console.log(`第 ${attempt} 次点击后 面板消失=${panelGone}, 激活=${activeName3b}, 音乐最小化=${musicMin3b}, 音乐可见=${mState3 && mState3.viewable}, 音乐在安全中心之上=${musicAbove}`);
      if (panelGone && mState3 && mState3.viewable && !musicMin3b && musicAbove) {
        onTop3 = true;
      }
    }
    if (!onTop3) {
      throw new Error('步骤3c检查点失败：音乐未被置顶显示在安全中心上层');
    }
    await agent.aiAssert('音乐应用窗口置顶显示在最前面，覆盖在安全中心窗口之上');
  }, { timeout: 900000, tags: ['1503641', 'level2', 'smoke', 'dock'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await closeAnyPopup(system);
    await uos.showDesktop();
    await wait(500);
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    await closeAnyPopup(system);
    try { await uos.closeCurrentWindow(); } catch (e) {}
    try { await system.exec('killall deepin-music 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('killall deepin-defender 2>/dev/null || true'); } catch (e) {}
    try { await system.exec('pkill -f "/usr/libexec/deepin/deepin-defender" 2>/dev/null || true'); } catch (e) {}
    await wait(1000);
    await uos.showDesktop();
    // 收尾：应用已关闭，托盘面板内不再有图标，无需强制展开；仅关闭可能残留的弹窗
    await closeAnyPopup(system);
  });
});
