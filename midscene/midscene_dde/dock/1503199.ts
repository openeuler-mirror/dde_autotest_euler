/**
 * 用例 PMSID: 1503199
 * 用例标题: 【任务栏】【插件区域】【截图】点击插件图标直接打开截图或录屏界面
 * 生成时间: 2026-11-06 13:40:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：前置用 Dock1 setItemOnDock 勾选「截图」「录屏」两个插件，再用「勾选前后任务栏像素差分 + 时钟左侧最右变化列」定位两个新图标（不写死坐标）；
// 点击后用全屏窗口「截图录屏」+ 进程参数（截图 --dbus / 录屏 --screenRecord）区分界面，并用截图录屏应用日志校验「框选后生成工具条」（截图模式无 record 事件、
// 录屏模式出现 changeShotToolEvent "record"），最后用「遮罩期间点时间日期不弹面板、退出后同位置能弹面板」做模态对照。该界面是 ARGB 覆盖窗口，X11 抓屏取不到内容。

describe('1503199-【任务栏】【插件区域】【截图】点击插件图标直接打开截图或录屏界面', () => {
  const DOCK_BUS = 'org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const SHOT_PLUGIN = 'shot-start-plugin';
  const REC_PLUGIN = 'shot-start-record-plugin';
  const RECORDER_WINDOW = '截图录屏';
  const PANEL_WINDOW = 'dde-shell/panelpopup';
  const MENU_WINDOW = 'dde-shell/panelmenu';
  const TOOLTIP_WINDOW = 'dde-shell/paneltooltip';

  const PX_SCRIPT = '/tmp/midscene-1503199-px.py';
  const RAW_ROW = '/tmp/midscene-1503199-row.raw';
  const RAW_ROW_OFF = '/tmp/midscene-1503199-row-off.raw';
  const RAW_ROW_ON = '/tmp/midscene-1503199-row-on.raw';
  // 截图录屏应用日志：框选区域后才会创建工具条（ToolBarWidget），录屏模式另有一条 changeShotToolEvent "record"
  const RECORDER_LOG = '/home/uos/.cache/deepin/deepin-screen-recorder/deepin-screen-recorder.log';
  const PX_SCRIPT_B64 = 'aW1wb3J0IHN5cwoKCmRlZiBsb2FkKHBhdGgpOgogICAgd2l0aCBvcGVuKHBhdGgsICdyYicpIGFzIGZoOgogICAgICAgIHJldHVybiBmaC5yZWFkKCkKCgpkZWYgZG9fY2x1c3RlcnMoZGF0YSwgdywgaCwgeG9mZik6CiAgICBjb2xzID0gW10KICAgIGZvciB4IGluIHJhbmdlKHcpOgogICAgICAgIGRhcmsgPSAwCiAgICAgICAgZm9yIHkgaW4gcmFuZ2UoaCk6CiAgICAgICAgICAgIGkgPSAoeSAqIHcgKyB4KSAqIDMKICAgICAgICAgICAgbHVtID0gKGRhdGFbaV0gKiAyOTkgKyBkYXRhW2kgKyAxXSAqIDU4NyArIGRhdGFbaSArIDJdICogMTE0KSAvLyAxMDAwCiAgICAgICAgICAgIGlmIGx1bSA8IDE3MDoKICAgICAgICAgICAgICAgIGRhcmsgKz0gMQogICAgICAgIGNvbHMuYXBwZW5kKGRhcmspCiAgICBjb3ZlcmVkID0gc2V0KCkKICAgIGZvciB4IGluIHJhbmdlKHcpOgogICAgICAgIGlmIGNvbHNbeF0gPj0gMjoKICAgICAgICAgICAgZm9yIGQgaW4gcmFuZ2UoNSk6CiAgICAgICAgICAgICAgICBpZiB4ICsgZCA8IHc6CiAgICAgICAgICAgICAgICAgICAgY292ZXJlZC5hZGQoeCArIGQpCiAgICBydW5zID0gW10KICAgIGN1ciA9IFtdCiAgICBwcmV2ID0gLTEwCiAgICBmb3IgeCBpbiBzb3J0ZWQoY292ZXJlZCk6CiAgICAgICAgaWYgY3VyIGFuZCB4ICE9IHByZXYgKyAxOgogICAgICAgICAgICBydW5zLmFwcGVuZChjdXIpCiAgICAgICAgICAgIGN1ciA9IFtdCiAgICAgICAgY3VyLmFwcGVuZCh4KQogICAgICAgIHByZXYgPSB4CiAgICBpZiBjdXI6CiAgICAgICAgcnVucy5hcHBlbmQoY3VyKQogICAgcHJpbnQoJyAnLmpvaW4oc3RyKHJbMF0gKyAobGVuKHIpIC0gMSkgLy8gMiArIHhvZmYpIGZvciByIGluIHJ1bnMpKQoKCmRlZiBkb19ibG9iKGRhdGEsIHcsIGgsIGNvbG9yLCB4MCwgeTAsIHgxLCB5MSk6CiAgICBuID0gMAogICAgc3ggPSAwCiAgICBzeSA9IDAKICAgIG1pbnggPSAxMDAwMDAKICAgIG1heHggPSAtMQogICAgbWlueSA9IDEwMDAwMAogICAgbWF4eSA9IC0xCiAgICBmb3IgeSBpbiByYW5nZSh5MCwgeTEgKyAxKToKICAgICAgICBiYXNlID0geSAqIHcKICAgICAgICBmb3IgeCBpbiByYW5nZSh4MCwgeDEgKyAxKToKICAgICAgICAgICAgaSA9IChiYXNlICsgeCkgKiAzCiAgICAgICAgICAgIHIgPSBkYXRhW2ldCiAgICAgICAgICAgIGcgPSBkYXRhW2kgKyAxXQogICAgICAgICAgICBiID0gZGF0YVtpICsgMl0KICAgICAgICAgICAgaWYgY29sb3IgPT0gJ3JlZCc6CiAgICAgICAgICAgICAgICBvayA9IHIgPiAxMTAgYW5kIHIgLSBnID4gNDUgYW5kIHIgLSBiID4gNDUKICAgICAgICAgICAgZWxpZiBjb2xvciA9PSAnZ3JlZW4nOgogICAgICAgICAgICAgICAgb2sgPSBnID4gMTAwIGFuZCBnIC0gciA+IDQwIGFuZCBnIC0gYiA+IDI1CiAgICAgICAgICAgIGVsaWYgY29sb3IgPT0gJ2JhbnJlZCc6CiAgICAgICAgICAgICAgICBvayA9IHIgPj0gMjQwIGFuZCBnIDw9IDQ1IGFuZCBiIDw9IDQ1CiAgICAgICAgICAgIGVsc2U6CiAgICAgICAgICAgICAgICBvayA9IEZhbHNlCiAgICAgICAgICAgIGlmIG9rOgogICAgICAgICAgICAgICAgbiArPSAxCiAgICAgICAgICAgICAgICBzeCArPSB4CiAgICAgICAgICAgICAgICBzeSArPSB5CiAgICAgICAgICAgICAgICBpZiB4IDwgbWlueDoKICAgICAgICAgICAgICAgICAgICBtaW54ID0geAogICAgICAgICAgICAgICAgaWYgeCA+IG1heHg6CiAgICAgICAgICAgICAgICAgICAgbWF4eCA9IHgKICAgICAgICAgICAgICAgIGlmIHkgPCBtaW55OgogICAgICAgICAgICAgICAgICAgIG1pbnkgPSB5CiAgICAgICAgICAgICAgICBpZiB5ID4gbWF4eToKICAgICAgICAgICAgICAgICAgICBtYXh5ID0geQogICAgaWYgbiA9PSAwOgogICAgICAgIHByaW50KCdub25lJykKICAgIGVsc2U6CiAgICAgICAgcHJpbnQoJyVkICVkICVkICVkICVkICVkICVkJyAlIChuLCBzeCAvLyBuLCBzeSAvLyBuLCBtaW54LCBtYXh4LCBtaW55LCBtYXh5KSkKCgpkZWYgZG9fY2x1c3RlcmluZm8oZGF0YSwgdywgaCwgeG9mZik6CiAgICBjb2xzID0gW10KICAgIGZvciB4IGluIHJhbmdlKHcpOgogICAgICAgIGRhcmsgPSAwCiAgICAgICAgZm9yIHkgaW4gcmFuZ2UoaCk6CiAgICAgICAgICAgIGkgPSAoeSAqIHcgKyB4KSAqIDMKICAgICAgICAgICAgbHVtID0gKGRhdGFbaV0gKiAyOTkgKyBkYXRhW2kgKyAxXSAqIDU4NyArIGRhdGFbaSArIDJdICogMTE0KSAvLyAxMDAwCiAgICAgICAgICAgIGlmIGx1bSA8IDE3MDoKICAgICAgICAgICAgICAgIGRhcmsgKz0gMQogICAgICAgIGNvbHMuYXBwZW5kKGRhcmspCiAgICBjb3ZlcmVkID0gc2V0KCkKICAgIGZvciB4IGluIHJhbmdlKHcpOgogICAgICAgIGlmIGNvbHNbeF0gPj0gMjoKICAgICAgICAgICAgZm9yIGQgaW4gcmFuZ2UoNSk6CiAgICAgICAgICAgICAgICBpZiB4ICsgZCA8IHc6CiAgICAgICAgICAgICAgICAgICAgY292ZXJlZC5hZGQoeCArIGQpCiAgICBydW5zID0gW10KICAgIGN1ciA9IFtdCiAgICBwcmV2ID0gLTEwCiAgICBmb3IgeCBpbiBzb3J0ZWQoY292ZXJlZCk6CiAgICAgICAgaWYgY3VyIGFuZCB4ICE9IHByZXYgKyAxOgogICAgICAgICAgICBydW5zLmFwcGVuZChjdXIpCiAgICAgICAgICAgIGN1ciA9IFtdCiAgICAgICAgY3VyLmFwcGVuZCh4KQogICAgICAgIHByZXYgPSB4CiAgICBpZiBjdXI6CiAgICAgICAgcnVucy5hcHBlbmQoY3VyKQogICAgcHJpbnQoJyAnLmpvaW4oJyVkOiVkJyAlIChyWzBdICsgKGxlbihyKSAtIDEpIC8vIDIgKyB4b2ZmLCBsZW4ocikpIGZvciByIGluIHJ1bnMpKQoKCmRlZiBkb19yaWdodGRpZmYoYSwgYiwgdywgaCwgeG1pbiwgeG1heCwgdG9sPTEyKToKICAgIGQxID0gbG9hZChhKQogICAgZDIgPSBsb2FkKGIpCiAgICBuID0gbWluKGxlbihkMSksIGxlbihkMikpCiAgICB4ID0gbWluKHhtYXgsIHcgLSAxKQogICAgeG1pbiA9IG1heCgwLCB4bWluKQogICAgd2hpbGUgeCA+PSB4bWluOgogICAgICAgIGhpdCA9IEZhbHNlCiAgICAgICAgZm9yIHkgaW4gcmFuZ2UoaCk6CiAgICAgICAgICAgIGkgPSAoeSAqIHcgKyB4KSAqIDMKICAgICAgICAgICAgaWYgaSArIDIgPj0gbjoKICAgICAgICAgICAgICAgIGJyZWFrCiAgICAgICAgICAgIGlmIChhYnMoZDFbaV0gLSBkMltpXSkgPiB0b2wgb3IgYWJzKGQxW2kgKyAxXSAtIGQyW2kgKyAxXSkgPiB0b2wKICAgICAgICAgICAgICAgICAgICBvciBhYnMoZDFbaSArIDJdIC0gZDJbaSArIDJdKSA+IHRvbCk6CiAgICAgICAgICAgICAgICBoaXQgPSBUcnVlCiAgICAgICAgICAgICAgICBicmVhawogICAgICAgIGlmIGhpdDoKICAgICAgICAgICAgcHJpbnQoeCkKICAgICAgICAgICAgcmV0dXJuCiAgICAgICAgeCAtPSAxCiAgICBwcmludCgtMSkKCgpkZWYgbWFpbigpOgogICAgbW9kZSA9IHN5cy5hcmd2WzFdCiAgICBpZiBtb2RlID09ICdyaWdodGRpZmYnOgogICAgICAgIHcgPSBpbnQoc3lzLmFyZ3ZbNF0pCiAgICAgICAgaCA9IGludChzeXMuYXJndls1XSkKICAgICAgICB4bWluID0gaW50KHN5cy5hcmd2WzZdKSBpZiBsZW4oc3lzLmFyZ3YpID4gNiBlbHNlIDAKICAgICAgICB4bWF4ID0gaW50KHN5cy5hcmd2WzddKSBpZiBsZW4oc3lzLmFyZ3YpID4gNyBlbHNlIHcgLSAxCiAgICAgICAgZG9fcmlnaHRkaWZmKHN5cy5hcmd2WzJdLCBzeXMuYXJndlszXSwgdywgaCwgeG1pbiwgeG1heCkKICAgICAgICByZXR1cm4KICAgIGRhdGEgPSBsb2FkKHN5cy5hcmd2WzJdKQogICAgdyA9IGludChzeXMuYXJndlszXSkKICAgIGggPSBpbnQoc3lzLmFyZ3ZbNF0pCiAgICBpZiBtb2RlID09ICdjbHVzdGVycyc6CiAgICAgICAgZG9fY2x1c3RlcnMoZGF0YSwgdywgaCwgaW50KHN5cy5hcmd2WzVdKSkKICAgICAgICByZXR1cm4KICAgIGlmIG1vZGUgPT0gJ2NsdXN0ZXJpbmZvJzoKICAgICAgICBkb19jbHVzdGVyaW5mbyhkYXRhLCB3LCBoLCBpbnQoc3lzLmFyZ3ZbNV0pKQogICAgICAgIHJldHVybgogICAgeDAgPSBpbnQoc3lzLmFyZ3ZbNV0pIGlmIGxlbihzeXMuYXJndikgPiA1IGVsc2UgMAogICAgeTAgPSBpbnQoc3lzLmFyZ3ZbNl0pIGlmIGxlbihzeXMuYXJndikgPiA2IGVsc2UgMAogICAgeDEgPSBpbnQoc3lzLmFyZ3ZbN10pIGlmIGxlbihzeXMuYXJndikgPiA3IGVsc2UgdyAtIDEKICAgIHkxID0gaW50KHN5cy5hcmd2WzhdKSBpZiBsZW4oc3lzLmFyZ3YpID4gOCBlbHNlIGggLSAxCiAgICBkb19ibG9iKGRhdGEsIHcsIGgsIG1vZGUsIHgwLCB5MCwgeDEsIHkxKQoKCm1haW4oKQo=';

  let screenSize = { w: 0, h: 0 };
  let originShot = false;
  let originRec = false;
  let baselineCount = 0;
  let shotX = 0;
  let recX = 0;
  let clockX = 0;
  let dockY = 0;

  const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

  const pressEscape = async (device, waitMs = 700) => {
    await device.pressKey('Escape');
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    await system.exec('xdotool mousemove 960 300');
  };

  // ── 工具函数：窗口几何 / 查找窗口 ──
  const readGeom = async (system, id) => {
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    return { id, x: read('X'), y: read('Y'), w: read('WIDTH'), h: read('HEIGHT') };
  };

  const findWindows = async (system, name) => {
    const found = await system.exec(`xdotool search --onlyvisible --name "${name}" 2>/dev/null`);
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const wins = [];
    for (const id of ids) {
      wins.push(await readGeom(system, id));
    }
    return wins;
  };

  const readDockGeom = async (system) => {
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      throw new Error('未找到任务栏窗口（org.deepin.ds.dock），环境异常');
    }
    return readGeom(system, ids[0]);
  };

  // ── 工具函数：抓任务栏一行，按暗色像素聚类出图标位置（阈值 170，与既有用例基线一致）──
  const readDockClusters = async (system, rawPath = RAW_ROW) => {
    const geom = await readDockGeom(system);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${rawPath}`);
    const result = await system.exec(`python3 ${PX_SCRIPT} clusters ${rawPath} ${geom.w} ${geom.h} ${geom.x}`);
    const centers = String(result.stdout || '').trim().split(/\s+/).filter(Boolean)
      .map((s) => parseInt(s, 10)).filter((n) => n > screenSize.w / 2);
    return { geom, centers };
  };

  // ── 工具函数：输出每个图标的中心与宽度（时间日期插件是插件区最宽的簇，用它当锚点）──
  const readDockClusterInfo = async (system, rawPath = RAW_ROW) => {
    const geom = await readDockGeom(system);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${rawPath}`);
    const result = await system.exec(`python3 ${PX_SCRIPT} clusterinfo ${rawPath} ${geom.w} ${geom.h} ${geom.x}`);
    const tokens = String(result.stdout || '').trim().split(/\s+/).filter(Boolean);
    return tokens.map((token) => {
      const parts = token.split(':');
      return { x: parseInt(parts[0], 10), w: parseInt(parts[1], 10) };
    });
  };

  // ── 工具函数：两张任务栏截图里 [0,xMax] 范围内最右侧发生变化的列（不同机型图标数/间距不同，用它定位新插入的图标）──
  const rightmostDiffColumn = async (system, geom, rawA, rawB, xMax) => {
    const result = await system.exec(`python3 ${PX_SCRIPT} rightdiff ${rawA} ${rawB} ${geom.w} ${geom.h} 0 ${xMax}`);
    return parseInt(String(result.stdout || '-1').trim(), 10);
  };

  // ── 工具函数：截图录屏应用日志（字节偏移 + 增量），用于校验「框选区域后才展示工具条」──
  const readLogSize = async (system) => {
    const result = await system.exec(`stat -c %s ${RECORDER_LOG} 2>/dev/null || echo 0`);
    return parseInt(String(result.stdout || '0').trim(), 10) || 0;
  };

  const readLogDelta = async (system, from) => {
    const result = await system.exec(`tail -c +${from + 1} ${RECORDER_LOG} 2>/dev/null || true`);
    return String(result.stdout || '');
  };

  // ── 工具函数：插件勾选状态（Dock1 plugins 每项为 id/名称/key/分类/图标/bool）──
  const readPluginChecked = async (system, pluginId) => {
    const raw = String((await system.exec(`busctl --user call ${DOCK_BUS} plugins`)).stdout || '');
    const pattern = new RegExp(`"${pluginId}"\\s+"[^"]*"\\s+"[^"]*"\\s+"[^"]*"\\s+"[^"]*"\\s+(true|false)`);
    const matched = raw.match(pattern);
    return matched ? matched[1] === 'true' : null;
  };

  const setItemOnDock = async (system, pluginId, on) => {
    await system.exec(`busctl --user call ${DOCK_BUS} setItemOnDock ssb 'Dock_Quick_Plugins' '${pluginId}' ${on ? 1 : 0}`);
  };

  // ── 工具函数：截图/录屏进程（截图模式 --dbus，录屏模式 --screenRecord）──
  const readRecorderProc = async (system) => {
    const result = await system.exec("pgrep -af 'deepin-screen-recorder' | grep -v pgrep");
    return String(result.stdout || '').trim();
  };

  const killRecorder = async (system) => {
    await system.exec("pkill -f '[d]eepin-screen-recorder --dbus'");
    await system.exec("pkill -f '[d]eepin-screen-recorder --screenRecord'");
  };

  const waitRecorder = async (system, stage, timeoutMs = 15000) => {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      const wins = await findWindows(system, RECORDER_WINDOW);
      if (wins.length > 0) {
        console.log(`  - ${stage}：全屏界面已调出（${wins[0].w}x${wins[0].h}+${wins[0].x}+${wins[0].y}，${Date.now() - start}ms）`);
        return wins[0];
      }
      await sleep(200);
    }
    return null;
  };

  const waitRecorderGone = async (system, stage, timeoutMs = 8000) => {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      const wins = await findWindows(system, RECORDER_WINDOW);
      if (wins.length === 0) {
        console.log(`  - ${stage}：界面已退出（${Date.now() - start}ms）`);
        return true;
      }
      await sleep(200);
    }
    return false;
  };

  const waitClusterCount = async (system, expected, stage, timeoutMs = 10000) => {
    const start = Date.now();
    let centers = [];
    while (Date.now() - start <= timeoutMs) {
      const layout = await readDockClusters(system);
      centers = layout.centers;
      if (centers.length === expected) {
        console.log(`  - ${stage}：任务栏插件区图标 ${centers.length} 个（${centers.join('/')}）`);
        return centers;
      }
      await sleep(300);
    }
    return centers;
  };

  const clickDock = async (system, x) => {
    await system.exec(`xdotool mousemove ${x} ${dockY}`);
    await sleep(500);
    await system.exec('xdotool click 1');
  };

  // 在截图/录屏界面上框选区域（按下-插值拖动-松开）
  const dragSelectRegion = async (system, x1, y1, x2, y2) => {
    await system.exec(`xdotool mousemove ${x1} ${y1}`);
    await sleep(400);
    await system.exec('xdotool mousedown 1');
    await sleep(400);
    const steps = 20;
    for (let i = 1; i <= steps; i += 1) {
      const x = x1 + Math.round((x2 - x1) * i / steps);
      const y = y1 + Math.round((y2 - y1) * i / steps);
      await system.exec(`xdotool mousemove ${x} ${y}`);
      await sleep(40);
    }
    await sleep(300);
    await system.exec('xdotool mouseup 1');
  };

  // 框选截图/录屏区域，并用应用日志校验「框选后展示工具条」（界面是 ARGB 覆盖窗口，抓屏看不到，日志是唯一确定性证据）。
  // 界面刚弹出时首次拖动可能被初始化吞掉，因此失败重试一次。
  const selectRegionAndAssertToolbar = async (system, logStart, label, expectRecord, region) => {
    await sleep(1200);
    let delta = '';
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      await dragSelectRegion(system, region.x1, region.y1, region.x2, region.y2);
      await sleep(attempt === 1 ? 2000 : 2500);
      delta = await readLogDelta(system, logStart);
      if (delta.indexOf('ToolBarWidget::ToolBarWidget') !== -1) {
        break;
      }
      console.log(`  - ${label}：第 ${attempt} 次框选后日志无工具条记录，重试`);
    }
    assertTrue(delta.indexOf('ToolBarWidget::ToolBarWidget') !== -1,
      `${label}：框选区域后未展示工具条界面（应用日志中没有工具条创建记录）`);
    assertTrue(delta.indexOf('hideToolBar false') !== -1, `${label}：框选区域后工具条未显示`);
    if (expectRecord) {
      assertTrue(delta.indexOf('"record"') !== -1, `${label}：录屏模式框选后未切换到录屏工具条`);
    } else {
      assertTrue(delta.indexOf('"record"') === -1, `${label}：截图模式框选后出现了录屏工具条事件`);
    }
    return delta;
  };

  const closePopups = async (device, system) => {
    await pressEscape(device, 500);
    await pressEscape(device, 500);
    await system.exec('xdotool mousemove 960 300 click 1');
    await sleep(600);
    await parkMouse(system);
  };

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
    assertEqual(size.length, 2, '前置条件失败：无法获取屏幕分辨率');
    screenSize = { w: parseInt(size[0], 10), h: parseInt(size[1], 10) };

    // 写入像素分析脚本（base64 内联，避免换行/引号转义问题）
    await system.exec(`rm -f ${RAW_ROW} ${RAW_ROW_OFF} ${RAW_ROW_ON} ${PX_SCRIPT}`);
    await system.exec(`python3 -c "import base64;open('${PX_SCRIPT}','wb').write(base64.b64decode('${PX_SCRIPT_B64}'))"`);
    const pxSize = parseInt(String((await system.exec(`stat -c %s ${PX_SCRIPT}`)).stdout || '0').trim(), 10) || 0;
    assertTrue(pxSize > 2000, `前置条件失败：像素分析脚本写入失败（${PX_SCRIPT} 仅 ${pxSize} 字节）`);

    // 前置：截图/录屏界面与弹层均未打开
    await closePopups(device, system);
    await parkMouse(system);
    await sleep(400);
    const opening = await findWindows(system, RECORDER_WINDOW);
    assertEqual(opening.length, 0, '前置条件失败：系统已存在截图/录屏界面');

    const dockGeom = await readDockGeom(system);
    dockY = dockGeom.y + Math.floor(dockGeom.h / 2);

    // 记录两个插件的初始勾选状态（本机默认未勾选），统一置为未勾选以获得稳定基线
    originShot = await readPluginChecked(system, SHOT_PLUGIN);
    originRec = await readPluginChecked(system, REC_PLUGIN);
    assertTrue(originShot !== null && originRec !== null, '前置条件失败：Dock1 plugins 中未找到截图/录屏插件项');
    if (originShot) {
      await setItemOnDock(system, SHOT_PLUGIN, 0);
    }
    if (originRec) {
      await setItemOnDock(system, REC_PLUGIN, 0);
    }
    await sleep(1500);
    await parkMouse(system);
    await sleep(500);
    const base = await readDockClusters(system, RAW_ROW_OFF);
    baselineCount = base.centers.length;
    assertTrue(baselineCount > 0, '前置条件失败：任务栏托盘区没有识别到任何图标');
    console.log(`  - 屏幕 ${screenSize.w}x${screenSize.h}，任务栏 ${dockGeom.w}x${dockGeom.h}+${dockGeom.x}+${dockGeom.y}，`
      + `插件区图标基线 ${baselineCount} 个（${base.centers.join('/')}）；截图插件初始勾选 ${originShot}，录屏插件初始勾选 ${originRec}`);

    // 前置：个性化-任务栏插件区已勾选「截图」「录屏」
    await setItemOnDock(system, SHOT_PLUGIN, 1);
    const afterShot = await waitClusterCount(system, baselineCount + 1, '勾选截图插件');
    assertEqual(afterShot.length, baselineCount + 1,
      `前置条件失败：勾选截图插件后任务栏未出现新图标（${afterShot.length} 个，预期 ${baselineCount + 1}）`);
    await setItemOnDock(system, REC_PLUGIN, 1);
    const afterRec = await waitClusterCount(system, baselineCount + 2, '勾选录屏插件');
    assertEqual(afterRec.length, baselineCount + 2,
      `前置条件失败：勾选录屏插件后任务栏未出现新图标（${afterRec.length} 个，预期 ${baselineCount + 2}）`);
    const onLayout = await readDockClusters(system, RAW_ROW_ON);

    // 定位两个新插入的图标：勾选前后任务栏像素差分的「最右变化列」正好是音量图标左边界，
    // 它左侧紧邻的两个图标就是录屏、截图（不同机型插件数量/插入位置不同，不能用固定偏移）
    const clock = (await readDockClusterInfo(system, RAW_ROW_ON))
      .filter((item) => item.x > screenSize.w * 0.9 && item.w >= 40)
      .sort((a, b) => b.w - a.w)[0];
    assertTrue(clock !== undefined, '前置条件失败：未能在任务栏插件区定位时间日期插件');
    clockX = clock.x;
    const clockLeft = Math.round(clock.x - clock.w / 2);
    const lastChanged = await rightmostDiffColumn(system, base.geom, RAW_ROW_OFF, RAW_ROW_ON, clockLeft - 4);
    assertTrue(lastChanged > 0,
      `前置条件失败：勾选截图/录屏插件后任务栏图标未发生变化（最右变化列 ${lastChanged}）`);
    const inserted = onLayout.centers.filter((center) => center < lastChanged).sort((a, b) => a - b);
    assertTrue(inserted.length >= 2,
      `前置条件失败：未定位到新插入的截图/录屏图标（最右变化列 ${lastChanged}，图标 ${onLayout.centers.join('/')}）`);
    recX = inserted[inserted.length - 1];
    shotX = inserted[inserted.length - 2];
    assertTrue(recX - shotX >= 18 && recX - shotX <= 34,
      `前置条件失败：截图/录屏图标间距异常（截图 ${shotX}、录屏 ${recX}）`);
    console.log(`  - 时间日期插件 x=${clockX}（宽 ${clock.w}），勾选前后最右变化列 ${lastChanged}：`
      + `截图图标 x=${shotX}、录屏图标 x=${recX}、时间日期 x=${clockX}（用于模态对照）`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503199-【任务栏】【插件区域】【截图】点击插件图标直接打开截图或录屏界面', async ({ agent, device, system }) => {
    console.log('========== 用例执行开始 ==========');

    // ── 步骤 1：鼠标点击任务栏上的截图图标 ──
    console.log('[步骤 1/3] 点击任务栏插件区的截图图标，校验即时调出截图界面');
    await parkMouse(system);
    await sleep(400);
    await clickDock(system, shotX);
    const shotWin = await waitRecorder(system, '步骤 1/3');
    assertTrue(shotWin !== null, '步骤 1/3：点击截图图标后未即时调出截图界面');
    assertEqual(shotWin.w, screenSize.w, `步骤 1/3：截图界面宽度 ${shotWin.w}，预期全屏 ${screenSize.w}`);
    assertEqual(shotWin.h, screenSize.h, `步骤 1/3：截图界面高度 ${shotWin.h}，预期全屏 ${screenSize.h}`);
    const shotProc = await readRecorderProc(system);
    assertTrue(shotProc.indexOf('--dbus') !== -1, `步骤 1/3：截图模式进程参数异常（${shotProc}）`);
    assertTrue(shotProc.indexOf('--screenRecord') === -1, `步骤 1/3：点击截图图标却进入了录屏模式（${shotProc}）`);

    // 在截图界面上框选区域：可鼠标选定截图录屏区域，框选后展示工具条
    const x1 = Math.round(screenSize.w * 0.30);
    const y1 = Math.round(screenSize.h * 0.32);
    const x2 = Math.round(screenSize.w * 0.62);
    const y2 = Math.round(screenSize.h * 0.60);
    // 以应用日志为证据：未框选时还没有工具条，框选后日志里出现工具条创建记录（界面本身是 ARGB 覆盖窗口，抓屏看不到）
    const shotLogStart = await readLogSize(system);
    const shotLogBefore = await readLogDelta(system, shotLogStart);
    assertTrue(shotLogBefore.indexOf('ToolBarWidget::ToolBarWidget') === -1,
      '步骤 1/3：尚未框选区域就已展示工具条界面');
    await selectRegionAndAssertToolbar(system, shotLogStart, '步骤 1/3', false, { x1, y1, x2, y2 });
    const afterSelect = await findWindows(system, RECORDER_WINDOW);
    assertTrue(afterSelect.length > 0, '步骤 1/3：框选区域后截图界面消失，未进入工具条状态');
    assertTrue((await readRecorderProc(system)).indexOf('--dbus') !== -1, '步骤 1/3：框选区域后截图进程异常退出');
    console.log(`  - 截图界面全屏展示，框选前无工具条；框选 (${x1},${y1})-(${x2},${y2}) 后日志出现工具条创建记录、界面保持，`
      + '进程参数 --dbus（截图模式）');
    await agent.recordToReport('步骤 1：点击截图插件图标即时调出截图界面并框选区域', {
      content: `点击任务栏插件区的截图图标后即时调出全屏截图界面（${shotWin.w}x${shotWin.h}+${shotWin.x}+${shotWin.y}，`
        + `进程 deepin-screen-recorder --dbus），点击前应用日志无工具条记录；用鼠标从 (${x1},${y1}) 拖动到 (${x2},${y2}) 选定截图区域后，`
        + '应用日志出现 ToolBarWidget 工具条创建记录（hideToolBar false），说明选定的区域生效并切换到工具条界面。'
        + '该界面为 ARGB 覆盖窗口，X11 抓屏取不到其内容，故以窗口、进程与应用日志为证据。',
    });

    await pressEscape(device, 1500);
    assertTrue(await waitRecorderGone(system, '步骤 1/3 退出'), '步骤 1/3：按 Esc 后截图界面未关闭');
    assertEqual((await readRecorderProc(system)).length, 0, '步骤 1/3：退出截图界面后进程仍残留');
    await parkMouse(system);
    await sleep(500);
    console.log('  - 按 Esc 退出截图界面，窗口与进程均已退出');

    // ── 步骤 2：鼠标点击任务栏上的录屏图标 ──
    console.log('[步骤 2/3] 点击任务栏插件区的录屏图标，校验即时调出录屏界面');
    await clickDock(system, recX);
    const recWin = await waitRecorder(system, '步骤 2/3');
    assertTrue(recWin !== null, '步骤 2/3：点击录屏图标后未即时调出录屏界面');
    assertEqual(recWin.w, screenSize.w, `步骤 2/3：录屏界面宽度 ${recWin.w}，预期全屏 ${screenSize.w}`);
    assertEqual(recWin.h, screenSize.h, `步骤 2/3：录屏界面高度 ${recWin.h}，预期全屏 ${screenSize.h}`);
    const recProc = await readRecorderProc(system);
    assertTrue(recProc.indexOf('--screenRecord') !== -1, `步骤 2/3：录屏模式进程参数异常（${recProc}）`);
    assertTrue(recProc.indexOf('--dbus') === -1, `步骤 2/3：点击录屏图标却进入了截图模式（${recProc}）`);

    // 录屏界面同样需要「鼠标可选定录屏区域，之后展示工具条」
    const recLogStart = await readLogSize(system);
    const recLogBefore = await readLogDelta(system, recLogStart);
    assertTrue(recLogBefore.indexOf('ToolBarWidget::ToolBarWidget') === -1,
      '步骤 2/3：尚未框选区域就已展示工具条界面');
    await selectRegionAndAssertToolbar(system, recLogStart, '步骤 2/3', true, { x1, y1, x2, y2 });
    const recAfterSelect = await findWindows(system, RECORDER_WINDOW);
    assertTrue(recAfterSelect.length > 0, '步骤 2/3：框选区域后录屏界面消失，未进入工具条状态');
    assertTrue((await readRecorderProc(system)).indexOf('--screenRecord') !== -1, '步骤 2/3：框选区域后录屏进程异常退出');
    console.log(`  - 录屏界面全屏展示，框选前无工具条；框选 (${x1},${y1})-(${x2},${y2}) 后日志出现工具条创建记录与录屏工具条事件，`
      + '界面保持，进程参数 --screenRecord（录屏模式）');
    await agent.recordToReport('步骤 2：点击录屏插件图标即时调出录屏界面并框选区域', {
      content: `点击任务栏插件区的录屏图标后即时调出全屏录屏界面（${recWin.w}x${recWin.h}+${recWin.x}+${recWin.y}，`
        + `进程 deepin-screen-recorder --screenRecord），点击前应用日志无工具条记录；用鼠标从 (${x1},${y1}) 拖动到 (${x2},${y2}) 选定录屏区域后，`
        + '应用日志出现 ToolBarWidget 工具条创建记录并切换到录屏工具条（changeShotToolEvent "record"），说明选定的录屏区域生效。',
    });

    // ── 步骤 3：截图/录屏状态下只能操作相关设置，点击其它图标无响应 ──
    console.log('[步骤 3/3] 录屏状态下点击任务栏其它插件图标，校验不响应');
    await clickDock(system, clockX);
    await sleep(1500);
    const panelsInOverlay = await findWindows(system, PANEL_WINDOW);
    assertEqual(panelsInOverlay.length, 0,
      `步骤 3/3：录屏状态下点击时间日期图标仍弹出了面板（${panelsInOverlay.length} 个）`);
    assertTrue((await findWindows(system, RECORDER_WINDOW)).length > 0, '步骤 3/3：点击其它图标后录屏界面消失');
    assertTrue((await readRecorderProc(system)).indexOf('--screenRecord') !== -1, '步骤 3/3：点击其它图标后录屏进程异常');
    console.log('  - 录屏界面展示期间点击时间日期图标：无任何面板弹出、界面保持，说明只能操作截图/录屏相关设置');
    await agent.recordToReport('步骤 3：截图/录屏状态下点击其它插件图标无响应', {
      content: '录屏界面全屏展示期间，点击任务栏的时间日期插件图标：没有弹出面板、录屏界面保持不变、录屏进程仍为 --screenRecord，'
        + '说明截图/录屏状态下只能选择截图或录屏的相关设置，不能响应其它图标。',
    });

    await pressEscape(device, 1500);
    assertTrue(await waitRecorderGone(system, '步骤 3/3 退出'), '步骤 3/3：按 Esc 后录屏界面未关闭');
    assertEqual((await readRecorderProc(system)).length, 0, '步骤 3/3：退出录屏界面后进程仍残留');

    // 对照校验：退出后同一坐标点击时间日期图标应能正常弹出面板
    await clickDock(system, clockX);
    await sleep(1500);
    const panelsControl = await findWindows(system, PANEL_WINDOW);
    assertTrue(panelsControl.length > 0, '步骤 3/3：对照校验失败，退出截图/录屏后点击同一位置未弹出时间日期面板');
    console.log(`  - 对照校验：退出后在同一坐标点击时间日期图标可正常弹出面板（${panelsControl[0].w}x${panelsControl[0].h}）`);
    await pressEscape(device, 800);
    await parkMouse(system);
    await sleep(600);

    // 收尾：整体视觉确认
    await closePopups(device, system);
    await sleep(800);
    const recLeft = await findWindows(system, RECORDER_WINDOW);
    assertEqual(recLeft.length, 0, `步骤 3/3：用例结束时截图/录屏界面未关闭（残留 ${recLeft.length} 个）`);
    const popLeft = await findWindows(system, PANEL_WINDOW);
    assertEqual(popLeft.length, 0, `步骤 3/3：用例结束时仍有面板未关闭（残留 ${popLeft.length} 个）`);
    await aiAssertRetry(agent,
      '桌面显示正常，任务栏正常显示，屏幕上没有截图或录屏的全屏界面，也没有弹出的面板或菜单',
      '最终界面状态');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503199', 'level3'] });

  afterAll(async ({ device, system, env }) => {
    console.log('========== afterAll ==========');
    const passWord = env.testPassword || process.env.TEST_PASSWORD || '';

    // 关闭截图/录屏界面与弹层
    await pressEscape(device, 800);
    await closePopups(device, system);
    await parkMouse(system);
    if ((await findWindows(system, RECORDER_WINDOW)).length > 0) {
      console.log('  - 截图/录屏界面未响应 Esc，结束进程后继续还原');
      await killRecorder(system);
      await sleep(1500);
    }
    assertEqual((await findWindows(system, RECORDER_WINDOW)).length, 0, '环境还原失败：截图/录屏界面仍然存在');
    assertEqual((await readRecorderProc(system)).length, 0, '环境还原失败：截图/录屏进程仍残留');

    // 还原插件勾选状态
    await setItemOnDock(system, REC_PLUGIN, originRec ? 1 : 0);
    await setItemOnDock(system, SHOT_PLUGIN, originShot ? 1 : 0);
    await sleep(2000);
    await parkMouse(system);
    await sleep(500);
    const restored = await readDockClusters(system);
    assertEqual(restored.centers.length, baselineCount,
      `环境还原失败：任务栏插件区图标 ${restored.centers.length} 个，基线 ${baselineCount} 个（${restored.centers.join('/')}）`);
    assertEqual(await readPluginChecked(system, SHOT_PLUGIN), originShot, '环境还原失败：截图插件勾选状态未还原');
    assertEqual(await readPluginChecked(system, REC_PLUGIN), originRec, '环境还原失败：录屏插件勾选状态未还原');

    // 弹层与临时文件
    const panels = await findWindows(system, PANEL_WINDOW);
    const menus = await findWindows(system, MENU_WINDOW);
    const tooltips = await findWindows(system, TOOLTIP_WINDOW);
    assertEqual(panels.length, 0, `环境还原失败：仍有快捷面板未关闭（${panels.length} 个）`);
    assertEqual(menus.length, 0, `环境还原失败：仍有右键菜单未关闭（${menus.length} 个）`);
    assertEqual(tooltips.length, 0, `环境还原失败：仍有提示框未关闭（${tooltips.length} 个）`);

    await system.exec(`rm -f ${RAW_ROW} ${RAW_ROW_OFF} ${RAW_ROW_ON} ${PX_SCRIPT}`);
    await system.exec(`echo '${passWord}' | sudo -S rm -f /tmp/midscene-1503199-* 2>/dev/null`);
    const leftover = String((await system.exec('ls /tmp/midscene-1503199-* 2>/dev/null')).stdout || '').trim();
    assertEqual(leftover.length, 0, `环境还原失败：临时文件未清理（${leftover}）`);
    assertEqual((await readRecorderProc(system)).length, 0, '环境还原失败：截图/录屏进程仍残留');

    console.log(`  - 环境还原校验：插件区图标 ${restored.centers.length} 个（${restored.centers.join('/')}）；`
      + `截图/录屏插件勾选 ${originShot}/${originRec}；截图录屏界面 0 个、进程 0 个；面板/菜单/提示均 0 个；临时文件 已清理`);
    console.log('========== afterAll 结束 ==========');
  });
});
