/**
 * 用例 PMSID: 1502701
 * 用例标题: 【任务栏】【快捷面板】快捷操作面板插件展示-音乐播放器无音乐列表时，音乐插件区域都可点击调起音乐播放器
 * 生成时间: 2026-11-06 16:40:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json
//   前置条件：系统运行正常（主要针对独立应用音乐播放器）
//   步骤：1. 打开音乐播放器，默认无音乐列表，并最小化到任务栏
//           在快捷面板中点击音乐插件非两个按钮的区域
//         2. 有音乐列表播放音乐后，再清空音乐列表，最小化到系统托盘
//           在快捷面板中点击音乐插件非两个按钮的区域
//   预期：1./2. 可以点击，并能调起或置顶音乐播放器
//
// 实现说明：
//   1) 音乐播放器是系统预装的玲珑应用 org.deepin.music，用 `/usr/bin/ll-cli run org.deepin.music` 启动，
//      无需安装任何包；启动后窗口 WM_CLASS = "deepin-music"。
//   2) 窗口标题会随播放状态变化（空闲时"音乐"、播放时变成歌曲文件路径），所以窗口一律按 WM_CLASS 定位，
//      绝不能用 `xdotool search --name 音乐`（播放中就搜不到了）。窗口内控件用「窗口几何 + 相对坐标」点击，
//      点击前先把窗口固定为 1070x680 @ (425,200) 并断言尺寸，保证相对坐标始终有效。
//   3) 音乐插件卡片位置不固定（面板高度 470 → 540 随音乐卡片是否出现而变，卡片上下位置也随其他插件变化），
//      故用像素判据定位卡片正文：抓快捷面板区域，只在面板下半区（y ≥ 0.45h，音乐卡片所在行）找
//      「绿色音符图标」的像素簇（g>120 且 g-r>40 且 g-b>40）；不在整个面板找是因为浅色/绿色主题下
//      上半区「无线网络 / 蓝牙」卡片的圆形图标同样是绿色，会和音符图标合成 194x307 的大包围盒。
//      取 bbox 中心后点「中心 + 34px」= 卡片左侧图标/歌名文字区域，也就是"非两个按钮的区域"，
//      与卡片右侧的播放、下一曲按钮严格区分开。
//   4) 「音乐列表」以播放器数据库 ~/.cache/deepin/deepin-music/mediameta.sqlite 的 musicNew 表行数为准
//      （这是"所有歌曲"列表的真实来源，比让 AI 数列表行更可靠）；开始前备份、结束后还原并用 md5 断言，
//      保证机器上的"默认无音乐列表"环境不被污染。
//   5) 步骤 2 的"清空音乐列表"= 底部「播放列表」面板右上角的"清空"按钮，清空后 MPRIS 的 xesam:title 变为空串，
//      用 MPRIS 属性做确定性断言。播放状态同样用 MPRIS PlaybackStatus（Playing/Paused/Stopped）断言。
//   6) 快捷面板（dde-shell/panelpopup）必须点桌面空白处才能关闭（Escape 无效），面板开关是
//      「时间日期左侧紧邻的那个插件簇」，用任务栏图标簇的像素聚类定位，不用 AI 找小图标。
describe('1502701-【任务栏】【快捷面板】快捷操作面板插件展示-音乐播放器无音乐列表时，音乐插件区域都可点击调起音乐播放器', () => {
  const caseDir = process.env.TESTCASE_DIR;
  // 公共方法为 ESM 形式（根 package.json type=module），不能用 require，用动态 import 加载
  const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
  let net = null;
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  // 像素聚类 / 音乐卡片定位 / 音乐库计数工具（base64 内联，避免换行与引号转义）
  const HELPER = '/tmp/midscene-1502701-helper.py';
  const HELPER_B64 = 'aW1wb3J0IHN5cwppbXBvcnQgb3MKaW1wb3J0IHNxbGl0ZTMKCgpkZWYgbG9hZChwYXRoKToKICAgIHdpdGggb3BlbihwYXRoLCAncmInKSBhcyBmaDoKICAgICAgICByZXR1cm4gZmgucmVhZCgpCgoKZGVmIGRvX2xheW91dChkYXRhLCB3LCBoLCB4b2ZmKToKICAgIGNvbHMgPSBbXQogICAgZm9yIHggaW4gcmFuZ2Uodyk6CiAgICAgICAgZGFyayA9IDAKICAgICAgICBmb3IgeSBpbiByYW5nZShoKToKICAgICAgICAgICAgaSA9ICh5ICogdyArIHgpICogMwogICAgICAgICAgICBsdW0gPSAoZGF0YVtpXSAqIDI5OSArIGRhdGFbaSArIDFdICogNTg3ICsgZGF0YVtpICsgMl0gKiAxMTQpIC8vIDEwMDAKICAgICAgICAgICAgaWYgbHVtIDwgMTcwOgogICAgICAgICAgICAgICAgZGFyayArPSAxCiAgICAgICAgY29scy5hcHBlbmQoZGFyaykKICAgIGNvdmVyZWQgPSBzZXQoKQogICAgZm9yIHggaW4gcmFuZ2Uodyk6CiAgICAgICAgaWYgY29sc1t4XSA+PSAyOgogICAgICAgICAgICBmb3IgZCBpbiByYW5nZSg1KToKICAgICAgICAgICAgICAgIGlmIHggKyBkIDwgdzoKICAgICAgICAgICAgICAgICAgICBjb3ZlcmVkLmFkZCh4ICsgZCkKICAgIHJ1bnMgPSBbXQogICAgY3VyID0gW10KICAgIHByZXYgPSAtMTAKICAgIGZvciB4IGluIHNvcnRlZChjb3ZlcmVkKToKICAgICAgICBpZiBjdXIgYW5kIHggIT0gcHJldiArIDE6CiAgICAgICAgICAgIHJ1bnMuYXBwZW5kKGN1cikKICAgICAgICAgICAgY3VyID0gW10KICAgICAgICBjdXIuYXBwZW5kKHgpCiAgICAgICAgcHJldiA9IHgKICAgIGlmIGN1cjoKICAgICAgICBydW5zLmFwcGVuZChjdXIpCiAgICBwcmludCgnICcuam9pbignJWQ6JWQnICUgKHJbMF0gKyAobGVuKHIpIC0gMSkgLy8gMiArIHhvZmYsIGxlbihyKSkgZm9yIHIgaW4gcnVucykpCgoKZGVmIGRvX2NhcmQoZGF0YSwgdywgaCwgeG9mZiwgeW9mZik6CiAgICAjIOWPquWcqOS4i+WNiuWMuuaJvue7v+iJsumfs+espuWbvuagh++8muS4iuWNiuWMuuOAjOaXoOe6v+e9kee7nCAvIOiTneeJmeOAjeWNoeeJh+Wbvuagh+WcqOmDqOWIhuS4u+mimOS4i+S5n+aYr+e7v+iJsu+8jAogICAgIyDnu5/orqHmlbTkuKrpnaLmnb/kvJrmiorlroPku6zlkozpn7PnrKblm77moIflkIjmiJDkuIDkuKrlpKfljIXlm7Tnm5LvvIjlrp7mtYsgMTk0eDMwN++8ie+8jOWvvOiHtOWwuuWvuOagoemqjOWksei0peOAggogICAgYmFuZF90b3AgPSBpbnQoaCAqIDAuNDUpCiAgICB4cyA9IFtdCiAgICB5cyA9IFtdCiAgICBmb3IgeSBpbiByYW5nZShiYW5kX3RvcCwgaCk6CiAgICAgICAgYmFzZSA9IHkgKiB3CiAgICAgICAgZm9yIHggaW4gcmFuZ2Uodyk6CiAgICAgICAgICAgIGkgPSAoYmFzZSArIHgpICogMwogICAgICAgICAgICByID0gZGF0YVtpXQogICAgICAgICAgICBnID0gZGF0YVtpICsgMV0KICAgICAgICAgICAgYiA9IGRhdGFbaSArIDJdCiAgICAgICAgICAgIGlmIGcgPiAxMjAgYW5kIGcgLSByID4gNDAgYW5kIGcgLSBiID4gNDA6CiAgICAgICAgICAgICAgICB4cy5hcHBlbmQoeCkKICAgICAgICAgICAgICAgIHlzLmFwcGVuZCh5KQogICAgaWYgbm90IHhzOgogICAgICAgIHByaW50KCdub25lJykKICAgICAgICByZXR1cm4KICAgIHByaW50KCclZCAlZCAlZCAlZCcgJSAoeG9mZiArIChtaW4oeHMpICsgbWF4KHhzKSkgLy8gMiwgeW9mZiArIChtaW4oeXMpICsgbWF4KHlzKSkgLy8gMiwKICAgICAgICAgICAgICAgICAgICAgICAgICBtYXgoeHMpIC0gbWluKHhzKSArIDEsIG1heCh5cykgLSBtaW4oeXMpICsgMSkpCgoKZGVmIGRvX2xpYmNvdW50KHBhdGgpOgogICAgaWYgbm90IG9zLnBhdGguZXhpc3RzKHBhdGgpOgogICAgICAgIHByaW50KCcwJykKICAgICAgICByZXR1cm4KICAgIHRyeToKICAgICAgICByb3dzID0gc3FsaXRlMy5jb25uZWN0KHBhdGgpLmV4ZWN1dGUoJ3NlbGVjdCBjb3VudCgqKSBmcm9tIG11c2ljTmV3JykuZmV0Y2hvbmUoKVswXQogICAgZXhjZXB0IEV4Y2VwdGlvbjoKICAgICAgICByb3dzID0gMAogICAgcHJpbnQocm93cykKCgpjbWQgPSBzeXMuYXJndlsxXQppZiBjbWQgPT0gJ2xpYmNvdW50JzoKICAgIGRvX2xpYmNvdW50KHN5cy5hcmd2WzJdKQplbHNlOgogICAgZGF0YSA9IGxvYWQoc3lzLmFyZ3ZbMl0pCiAgICB3aWR0aCA9IGludChzeXMuYXJndlszXSkKICAgIGhlaWdodCA9IGludChzeXMuYXJndls0XSkKICAgIGlmIGNtZCA9PSAnbGF5b3V0JzoKICAgICAgICBkb19sYXlvdXQoZGF0YSwgd2lkdGgsIGhlaWdodCwgaW50KHN5cy5hcmd2WzVdKSkKICAgIGVsaWYgY21kID09ICdjYXJkJzoKICAgICAgICBkb19jYXJkKGRhdGEsIHdpZHRoLCBoZWlnaHQsIGludChzeXMuYXJndls1XSksIGludChzeXMuYXJndls2XSkpCg==';
  const RAW_DOCK = '/tmp/midscene-1502701-dock.raw';
  const RAW_PANEL = '/tmp/midscene-1502701-panel.raw';

  // 音乐播放器数据（收尾还原用）：歌曲列表数据库 / 配置文件
  const DB_PATH = '/home/uos/.cache/deepin/deepin-music/mediameta.sqlite';
  const INI_PATH = '/home/uos/.config/deepin/deepin-music/config.ini';
  const DB_BAK = '/tmp/midscene-1502701-mediameta.bak';
  const INI_BAK = '/tmp/midscene-1502701-config.bak';
  const MUSIC_DIR = '/home/uos/Music';
  const MPRIS = 'org.mpris.MediaPlayer2.DeepinMusic';
  const WIN_CLASS = 'deepin-music';

  // 窗口固定几何（窗口内相对坐标以此为准）
  const WIN_W = 1070;
  const WIN_H = 680;
  const WIN_X = 425;
  const WIN_Y = 200;
  // 实测的窗口内相对坐标（客户端坐标，1070x680）
  const UI = {
    scanLink: { x: 716, y: 476 }, // 空列表页「扫描歌曲目录」文字链接
    songRow: { x: 383, y: 148 }, // 歌曲列表第一行（歌名）
    playBtn: { x: 339, y: 638 }, // 底部控制栏播放/暂停按钮
    queueBtn: { x: 1033, y: 638 }, // 底部控制栏右端「播放列表」按钮
    queueClear: { x: 1018, y: 110 }, // 播放列表面板右上角「清空」按钮
  };

  let screenSize = { w: 1920, h: 1080 };
  let musicWinId = '';
  let originChecked = [];
  // 用例开始时的环境快照（收尾逐项还原并断言）
  let origin = { dbExists: false, dbMd5: '', iniExists: false, iniMd5: '', mute: '', runningBefore: false };
  let launchedByCase = false;

  const EMPTY_LIB_ASSERT = '音乐播放器窗口当前处于"所有歌曲"列表页且列表为空：窗口中部显示空列表插画与"添加歌曲""添加歌曲目录"两个按钮，没有任何歌曲行';
  const HAS_SONG_ASSERT = '音乐播放器"所有歌曲"列表中已存在歌曲条目（至少一行歌曲，而不是空列表插画）';
  const CARD_ASSERT = '快捷面板中包含"音乐"插件卡片：卡片左侧是绿色音符图标、中间显示"音乐"文字，右侧有播放与下一曲两个按钮';
  const RAISED_ASSERT = '音乐播放器窗口已完整显示在桌面中央（窗口内可见"所有歌曲"列表区域与底部播放控制栏），没有最小化也没有隐藏';
  const QUEUE_CLEARED_ASSERT = '音乐播放器右侧的"播放列表"面板显示"0首歌曲"，面板内已没有任何歌曲条目';

  // ── 工具函数：读窗口几何 ──
  const readGeom = async (system, id) => {
    const out = String((await system.exec(`xdotool getwindowgeometry --shell ${id}`)).stdout || '');
    const values = Object.create(null); // 动态键值表：Object.create(null) 让 TS 推断为 any，同时是合法 JS（框架按 JS 执行脚本）
    out.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length === 2) {
        values[parts[0].trim()] = parts[1].trim();
      }
    });
    return {
      x: parseInt(values.X, 10),
      y: parseInt(values.Y, 10),
      w: parseInt(values.WIDTH, 10),
      h: parseInt(values.HEIGHT, 10),
    };
  };

  // ── 工具函数：读任务栏窗口几何 ──
  const readDockGeom = async (system) => {
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map(s => s.trim()).filter(Boolean);
    assertTrue(ids.length > 0, '前置条件失败：未找到任务栏窗口（org.deepin.ds.dock）');
    return readGeom(system, ids[0]);
  };

  // ── 工具函数：鼠标移到桌面空白处（避免 hover 态影响截图与像素判据）──
  const parkMouse = async (system) => {
    await system.exec('xdotool mousemove 960 300');
  };

  // ── 工具函数：抓任务栏一行并聚类出插件区图标（x=中心，w=宽度，已换算为屏幕坐标）──
  const readLayout = async (system) => {
    await parkMouse(system);
    await sleep(400);
    const geom = await readDockGeom(system);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${RAW_DOCK}`);
    const out = await system.exec(`python3 ${HELPER} layout ${RAW_DOCK} ${geom.w} ${geom.h} ${geom.x}`);
    const items = String(out.stdout || '').trim().split(/\s+/).filter(Boolean).map(token => {
      const parts = token.split(':');
      return { x: parseInt(parts[0], 10), w: parseInt(parts[1], 10) };
    }).filter(item => item.x > screenSize.w / 2);
    return { geom, items };
  };

  // ── 工具函数：用框架自带截图能力录制当前屏幕（PNG base64）──
  const captureScreen = async (device, label) => {
    let base64 = '';
    try {
      base64 = await device.screenshotBase64();
    } catch (err) {
      console.log(`  - 录制屏幕失败（${label}）：${String(err).slice(0, 100)}`);
    }
    assertTrue(typeof base64 === 'string' && base64.length > 1000,
      `屏幕录制失败：未能通过 device.screenshotBase64() 取得「${label}」的屏幕画面`);
    return base64;
  };

  // ── 工具函数：快捷面板是否打开（面板关闭时窗口为 10x10）──
  const isPanelOpen = async (system) => net.isPanelPopupOpen({ system });

  // ── 工具函数：读快捷面板几何（含位置，用于裁剪截图做像素判据）──
  const readPanelGeom = async (system) => {
    const raw = String((await system.exec('xwininfo -root -tree 2>/dev/null | grep "dde-shell/panelpopup"')).stdout || '');
    const line = raw.split('\n').map(s => s.trim()).filter(Boolean)[0] || '';
    const matched = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    assertTrue(!!matched, `无法解析快捷面板窗口几何（${line}）`);
    return {
      w: parseInt(matched[1], 10),
      h: parseInt(matched[2], 10),
      x: parseInt(matched[3], 10),
      y: parseInt(matched[4], 10),
    };
  };

  // ── 工具函数：关闭快捷面板（Escape 无效，必须点桌面空白处）──
  const closeQuickPanel = async (system) => {
    if (!(await isPanelOpen(system))) {
      return;
    }
    const x = Math.floor(screenSize.w / 3);
    const y = Math.floor(screenSize.h / 4);
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(300);
    await system.exec('xdotool click 1');
    const closed = await waitUntil(async () => !(await isPanelOpen(system)), 8000, 300);
    assertTrue(closed, '快捷面板未能关闭（点击桌面空白处后面板仍处于打开状态）');
    await parkMouse(system);
    await sleep(600);
  };

  // ── 工具函数：定位快捷面板开关（时间日期左侧紧邻的插件簇）──
  const findQuickPanelToggle = (items) => {
    const clocks = items.filter(item => item.x > screenSize.w * 0.9 && item.w >= 40);
    assertTrue(clocks.length > 0, '未能在任务栏插件区定位时间日期插件，无法打开快捷面板');
    const clockLeft = clocks[0].x - Math.floor((clocks[0].w - 1) / 2);
    const candidates = items.filter(item => item.x + Math.floor((item.w - 1) / 2) < clockLeft);
    assertTrue(candidates.length > 0, '未能在时间日期左侧定位快捷面板开关图标');
    return candidates.reduce((right, item) => (item.x > right.x ? item : right), candidates[0]);
  };

  // ── 工具函数：打开快捷面板（确定性点击 + 窗口尺寸校验，最多 3 次）──
  const openQuickPanel = async (system) => {
    for (let round = 1; round <= 3; round += 1) {
      const layout = await readLayout(system);
      const toggle = findQuickPanelToggle(layout.items);
      const clickY = layout.geom.y + Math.floor(layout.geom.h / 2);
      await system.exec(`xdotool mousemove ${toggle.x} ${clickY}`);
      await sleep(300);
      await system.exec('xdotool click 1');
      if (await waitUntil(() => isPanelOpen(system), 8000, 400)) {
        console.log(`  - 快捷面板已打开（点击 x=${toggle.x}, y=${clickY}）`);
        return;
      }
      console.log(`  - 第 ${round} 次点击快捷面板开关未弹出面板，重试`);
      await closeQuickPanel(system);
    }
    throw new Error('无法打开快捷面板（3 次点击均未弹出）');
  };

  // ── 工具函数：定位快捷面板音乐卡片的正文区域（绿色音符图标 + 歌名文字，避开右侧两个按钮）──
  const findMusicCardBody = async (system) => {
    const panel = await readPanelGeom(system);
    assertTrue(panel.w > 100 && panel.h > 100, `快捷面板未打开（${panel.w}x${panel.h}）`);
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${panel.w}x${panel.h} -i :0+${panel.x},${panel.y} -frames:v 1 -f rawvideo -pix_fmt rgb24 ${RAW_PANEL}`);
    const out = String((await system.exec(`python3 ${HELPER} card ${RAW_PANEL} ${panel.w} ${panel.h} ${panel.x} ${panel.y}`)).stdout || '').trim();
    const parts = out.split(/\s+/).filter(Boolean);
    assertEqual(parts.length, 4, `未能在快捷面板中定位音乐卡片的绿色音符图标（返回 ${out}）`);
    const cx = parseInt(parts[0], 10);
    const cy = parseInt(parts[1], 10);
    const iconW = parseInt(parts[2], 10);
    const iconH = parseInt(parts[3], 10);
    assertTrue(iconW >= 16 && iconW <= 40 && iconH >= 16 && iconH <= 40,
      `音乐卡片图标尺寸异常（${iconW}x${iconH}），可能定位到了其他图形`);
    // 图标中心右侧 34px 落在卡片上的"音乐"歌名文字处，属于非播放/下一曲按钮区域
    const bodyX = cx + 34;
    assertTrue(bodyX > panel.x && bodyX < panel.x + panel.w - 100,
      `音乐卡片正文区域坐标异常（x=${bodyX}），不在面板按钮左侧`);
    return { x: bodyX, y: cy, icon: `${cx},${cy} ${iconW}x${iconH}` };
  };

  // ── 工具函数：窗口状态 / 是否最小化 / 当前激活窗口 ──
  const readWinState = async (system, id) => String((await system.exec(`xprop -id ${id} _NET_WM_STATE`)).stdout || '').trim();
  const isMinimized = state => state.indexOf('HIDDEN') !== -1;
  const readActiveWin = async (system) => String((await system.exec('xdotool getactivewindow')).stdout || '').trim();

  // ── 工具函数：按 WM_CLASS 找音乐播放器窗口（标题会随播放状态变化，不能用标题找）──
  const getMusicWin = async (system) => {
    const out = String((await system.exec(`xdotool search --class "${WIN_CLASS}"`)).stdout || '').split('\n').map(s => s.trim()).filter(Boolean);
    return out.length > 0 ? out[0] : '';
  };

  // ── 工具函数：把音乐播放器窗口固定为已知几何（保证窗口内相对坐标有效）──
  const normalizeMusicWindow = async (system) => {
    musicWinId = await getMusicWin(system);
    assertTrue(musicWinId !== '', '音乐播放器窗口不存在（WM_CLASS=deepin-music），无法继续操作窗口内控件');
    await system.exec(`wmctrl -i -a ${musicWinId}`);
    await sleep(900);
    await system.exec(`xdotool windowsize ${musicWinId} ${WIN_W} ${WIN_H}`);
    await system.exec(`xdotool windowmove ${musicWinId} ${WIN_X} ${WIN_Y}`);
    await sleep(900);
    const geom = await readGeom(system, musicWinId);
    assertEqual(`${geom.w}x${geom.h}`, `${WIN_W}x${WIN_H}`,
      `音乐播放器窗口尺寸异常（${geom.w}x${geom.h}），窗口内相对坐标可能失效`);
    return geom;
  };

  // ── 工具函数：点击窗口内相对坐标（先读一次窗口几何，绝对坐标 = 几何 + 相对坐标）──
  const clickWindowRel = async (system, point) => {
    const geom = await readGeom(system, musicWinId);
    await system.exec(`xdotool mousemove ${geom.x + point.x} ${geom.y + point.y}`);
    await sleep(350);
    await system.exec('xdotool click 1');
    await sleep(600);
  };

  // ── 工具函数：读 MPRIS 播放状态 / 当前歌曲标题 ──
  const readPlaybackStatus = async (system) => {
    const raw = String((await system.exec(`busctl --user get-property ${MPRIS} /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2.Player PlaybackStatus`)).stdout || '').trim();
    const matched = raw.match(/"([^"]*)"/);
    return matched ? matched[1] : '';
  };
  const readMprisTitle = async (system) => {
    const raw = String((await system.exec(`busctl --user get-property ${MPRIS} /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2.Player Metadata`)).stdout || '');
    const matched = raw.match(/"xesam:title"\s+s\s+"([^"]*)"/);
    return matched ? matched[1] : '';
  };

  // ── 工具函数：音乐库歌曲数（mediameta.sqlite 的 musicNew 表行数）──
  const readLibCount = async (system) => parseInt(String((await system.exec(`python3 ${HELPER} libcount ${DB_PATH}`)).stdout || '0').trim(), 10) || 0;

  // ── 工具函数：文件是否存在 / 文件 md5 ──
  const pathExists = async (system, path) => String((await system.exec(`test -f ${path} && echo yes || echo no`)).stdout || '').trim() === 'yes';
  const fileMd5 = async (system, path) => String((await system.exec(`md5sum ${path}`)).stdout || '').trim().split(/\s+/)[0] || '';

  // ── 工具函数：轮询等待 ──
  const waitUntil = async (check, timeoutMs, intervalMs = 500) => {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      if (await check()) {
        return true;
      }
      await sleep(intervalMs);
    }
    return false;
  };

  // ── 工具函数：AI 视觉断言（失败重试一次）──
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

  // ── 工具函数：MPRIS 服务是否存在（音乐播放器是否在运行）──
  const isPlayerRunning = async (system) => {
    const out = String((await system.exec(`busctl --user list --no-legend | grep -c "${MPRIS}"`)).stdout || '0').trim();
    return (parseInt(out, 10) || 0) > 0;
  };

  // ── 工具函数：清理单实例锁残留（残留锁会让新进程误判\"已有实例在运行\"，只 Raise 后退出、不建窗口）──
  const clearInstanceLocks = async (system) => {
    await system.exec('rm -f /run/user/1000/_d_dtk_single_instance_1000_*');
  };

  // ── 工具函数：拉起音乐播放器（后台输出直接丢弃，避免 /tmp 里留下 root 属主文件）──
  const launchPlayer = async (system) => {
    await system.exec('nohup /usr/bin/ll-cli run org.deepin.music >/dev/null 2>&1 &');
  };

  // ── 工具函数：关闭音乐播放器（ll-cli kill 生效很慢，先用信号退出并逐级确认；不能用 pkill -f，会误杀自身）──
  const closePlayer = async (system, label) => {
    await system.exec('ll-cli kill org.deepin.music');
    let gone = await waitUntil(async () => (await getMusicWin(system)) === '' && !(await isPlayerRunning(system)), 15000, 1000);
    if (!gone) {
      await system.exec('pkill -x deepin-music');
      gone = await waitUntil(async () => (await getMusicWin(system)) === '' && !(await isPlayerRunning(system)), 15000, 1000);
    }
    if (!gone) {
      await system.exec('pkill -9 -x deepin-music');
      gone = await waitUntil(async () => (await getMusicWin(system)) === '' && !(await isPlayerRunning(system)), 15000, 1000);
    }
    assertTrue(gone, `${label}：音乐播放器未能关闭（窗口或 MPRIS 服务仍在）`);
    await clearInstanceLocks(system);
  };

  // ── 工具函数：启动播放器并等待窗口出现（首次未出现时清锁重试一次）──
  const startPlayer = async (system, label) => {
    await clearInstanceLocks(system);
    await launchPlayer(system);
    let appeared = await waitUntil(async () => (await getMusicWin(system)) !== '', 55000, 1500);
    if (!appeared) {
      console.log(`  - ${label}：首次启动 55s 内未出现窗口，清理残留后重新拉起一次`);
      await closePlayer(system, `${label}（重试前清理）`);
      await launchPlayer(system);
      appeared = await waitUntil(async () => (await getMusicWin(system)) !== '', 55000, 1500);
    }
    if (!appeared) {
      const ps = String((await system.exec('ll-cli ps')).stdout || '').trim();
      assertTrue(false, `${label}：通过 ll-cli 启动后未出现音乐播放器窗口（WM_CLASS=deepin-music），当前容器列表：${ps}`);
    }
  };

  // ── 工具函数：最小化播放器并断言已最小化 ──
  const minimizePlayer = async (system, stepLabel) => {
    await system.exec(`xdotool windowminimize ${musicWinId}`);
    const hidden = await waitUntil(async () => isMinimized(await readWinState(system, musicWinId)), 10000);
    assertTrue(hidden, `${stepLabel}：音乐播放器未能最小化（${await readWinState(system, musicWinId)}）`);
  };

  // ── 工具函数：点击音乐卡片非按钮区域，并断言播放器被调起/置顶 ──
  const clickCardAndAssertRaised = async ({ agent, device, system, stepLabel }) => {
    // 先挂一张当前快捷面板截图：即使后面的像素定位断言失败，HTML 报告里也能看到失败现场
    const panelBefore = await readPanelGeom(system);
    const shotBefore = await device.screenshotBase64();
    await agent.recordToReport(`${stepLabel}：点击前的快捷面板与音乐卡片`, {
      content: `${stepLabel}：快捷面板已打开（${panelBefore.w}x${panelBefore.h} @ ${panelBefore.x},${panelBefore.y}），`
        + '音乐播放器已最小化到任务栏。下方是点击前抓取的整屏画面，用于在后续像素定位失败时保留现场。',
      screenshots: [
        { base64: shotBefore, description: `${stepLabel}：点击音乐卡片前的快捷面板（含音乐插件卡片）` },
      ],
    });
    const card = await findMusicCardBody(system);
    console.log(`  - 音乐卡片正文定位：图标 ${card.icon}，点击点 (${card.x}, ${card.y})`);
    await system.exec(`xdotool mousemove ${card.x} ${card.y}`);
    await sleep(400);
    await system.exec('xdotool click 1');
    await sleep(1500);

    assertTrue(await waitUntil(async () => !(await isPanelOpen(system)), 8000),
      `${stepLabel}：点击音乐卡片非按钮区域后快捷面板未关闭`);
    const state = await readWinState(system, musicWinId);
    assertTrue(!isMinimized(state), `${stepLabel}：点击音乐卡片非按钮区域后播放器仍处于最小化（${state}）`);
    const activeId = await readActiveWin(system);
    assertEqual(activeId, musicWinId,
      `${stepLabel}：点击音乐卡片非按钮区域后播放器窗口未被置顶（当前激活窗口 ${activeId}）`);
    await aiAssertRetry(agent, RAISED_ASSERT, `${stepLabel} 播放器被调起并置顶`);
    return card;
  };

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);

    const display = await system.exec('xdotool getdisplaygeometry');
    const size = String(display.stdout || '').trim().split(/\s+/);
    assertEqual(size.length, 2, '前置条件失败：无法获取屏幕分辨率');
    screenSize = { w: parseInt(size[0], 10), h: parseInt(size[1], 10) };

    // 写入像素/数据库工具脚本（base64 内联，避免换行与引号转义）
    await system.exec(`rm -f ${HELPER} ${RAW_DOCK} ${RAW_PANEL}`);
    await system.exec(`python3 -c "import base64;open('${HELPER}','wb').write(base64.b64decode('${HELPER_B64}'))"`);
    const helperSize = parseInt(String((await system.exec(`stat -c %s ${HELPER}`)).stdout || '0').trim(), 10) || 0;
    assertTrue(helperSize > 800, `前置条件失败：工具脚本写入失败（${HELPER} 仅 ${helperSize} 字节）`);

    // 关闭可能残留的浮层，鼠标移开
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(500);
    await closeQuickPanel(system);
    await parkMouse(system);

    // 前置条件：系统已安装玲珑音乐播放器，且音乐目录下有可扫描的歌曲
    const pkg = String((await system.exec('ll-cli list 2>/dev/null | grep org.deepin.music')).stdout || '').trim();
    assertTrue(pkg.length > 0, '前置条件失败：未安装系统音乐播放器（玲珑应用 org.deepin.music）');
    const songs = String((await system.exec(`ls -1 ${MUSIC_DIR}`)).stdout || '').trim();
    assertTrue(songs.length > 0, `前置条件失败：音乐目录 ${MUSIC_DIR} 为空，无法构造"有音乐列表"场景`);

    // 环境快照：歌曲列表数据库 / 配置文件 / 音量静音状态 / 插件勾选
    origin.dbExists = await pathExists(system, DB_PATH);
    if (origin.dbExists) {
      await system.exec(`cp -f ${DB_PATH} ${DB_BAK}`);
      origin.dbMd5 = await fileMd5(system, DB_PATH);
    }
    origin.iniExists = await pathExists(system, INI_PATH);
    if (origin.iniExists) {
      await system.exec(`cp -f ${INI_PATH} ${INI_BAK}`);
      origin.iniMd5 = await fileMd5(system, INI_PATH);
    }
    origin.mute = String((await system.exec('pactl get-sink-mute @DEFAULT_SINK@')).stdout || '').trim();
    const pluginsRaw = String((await system.exec('busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 plugins')).stdout || '');
    const pattern = /"([^"]+)"\s+"[^"]*"\s+"[^"]*"\s+"[^"]*"\s+"[^"]*"\s+(true|false)/g;
    originChecked = [];
    let matchedPlugin = pattern.exec(pluginsRaw);
    while (matchedPlugin !== null) {
      if (matchedPlugin[2] === 'true') {
        originChecked.push(matchedPlugin[1]);
      }
      matchedPlugin = pattern.exec(pluginsRaw);
    }
    originChecked = originChecked.sort();

    // 若播放器已在运行，先关闭，保证用例从"默认无音乐列表"的冷启动状态开始
    origin.runningBefore = await isPlayerRunning(system);
    if (origin.runningBefore) {
      console.log('  - 检测到音乐播放器已在运行，先关闭以保证前置条件');
      await closePlayer(system, '前置条件（关闭已有实例）');
      await sleep(1500);
    }

    // 启动音乐播放器（系统预装玲珑应用）
    await startPlayer(system, '前置条件');
    launchedByCase = true;
    assertTrue(await waitUntil(() => isPlayerRunning(system), 30000, 1500),
      '前置条件失败：音乐播放器未注册 MPRIS 服务（org.mpris.MediaPlayer2.DeepinMusic）');
    await normalizeMusicWindow(system);
    await sleep(2500);

    // 前置条件：默认无音乐列表
    const libCount = await readLibCount(system);
    assertEqual(libCount, 0, `前置条件失败：音乐播放器启动后"所有歌曲"不为空（${libCount} 首）`);
    assertTrue(!(await isPanelOpen(system)), '前置条件失败：快捷面板处于打开状态');
    console.log(`  - 屏幕 ${screenSize.w}x${screenSize.h}；音乐播放器已启动（窗口 ${musicWinId}，${WIN_W}x${WIN_H}@${WIN_X},${WIN_Y}）`);
    console.log(`  - 前置条件成立：默认无音乐列表（musicNew 0 行），音乐目录 ${MUSIC_DIR} 有可扫描歌曲`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1502701-【任务栏】【快捷面板】快捷操作面板插件展示-音乐播放器无音乐列表时，音乐插件区域都可点击调起音乐播放器', async ({ agent, device, system }) => {
    console.log('========== 用例执行开始 ==========');

    // ── 步骤 1：无音乐列表时点击音乐插件非按钮区域 ──
    console.log('[步骤 1/2] 无音乐列表：最小化音乐播放器，点击快捷面板音乐插件非按钮区域');
    await normalizeMusicWindow(system);
    assertEqual(await readLibCount(system), 0, '步骤 1/2：前置不成立，音乐播放器存在音乐列表（应为默认空列表）');
    await aiAssertRetry(agent, EMPTY_LIB_ASSERT, '音乐播放器为无音乐列表状态');
    const shotEmpty = await captureScreen(device, '步骤 1：音乐播放器无音乐列表');

    await minimizePlayer(system, '步骤 1/2');
    const shotMinimized = await captureScreen(device, '步骤 1：音乐播放器已最小化到任务栏');

    await openQuickPanel(system);
    const panel1 = await readPanelGeom(system);
    assertTrue(panel1.h > 470,
      `步骤 1/2：快捷面板高度 ${panel1.h}，预期出现音乐插件后变高（>470）`);
    await aiAssertRetry(agent, CARD_ASSERT, '快捷面板存在音乐插件卡片');
    const shotCard1 = await captureScreen(device, '步骤 1：快捷面板音乐插件（无音乐列表）');

    const card1 = await clickCardAndAssertRaised({ agent, device, system, stepLabel: '步骤 1/2' });
    const shotRaised1 = await captureScreen(device, '步骤 1：点击音乐插件后播放器被调起/置顶');
    console.log(`  - 点击音乐卡片非按钮区域 (${card1.x}, ${card1.y}) 后播放器已置顶（激活窗口 ${musicWinId}），快捷面板已关闭`);
    await agent.recordToReport('步骤 1：无音乐列表时点击音乐插件非按钮区域可调起播放器', {
      content: `音乐播放器处于默认无音乐列表状态（musicNew 0 行，窗口为空列表页），最小化到任务栏后打开快捷面板`
        + `（面板高度 ${panel1.h}，含音乐插件），通过像素判据定位到卡片正文（绿色音符图标 ${card1.icon}），`
        + `点击图标右侧歌名区域 (${card1.x}, ${card1.y})（即非"播放/下一曲"两个按钮的区域）；`
        + '结果：快捷面板关闭，播放器窗口从最小化恢复并成为当前激活窗口（置顶），符合"可以点击，并能调起或置顶音乐播放器"。',
      screenshots: [
        { base64: shotEmpty, description: '步骤 1 前置：音乐播放器默认无音乐列表（所有歌曲为空）' },
        { base64: shotMinimized, description: '步骤 1：音乐播放器已最小化到任务栏' },
        { base64: shotCard1, description: '步骤 1：快捷面板中的音乐插件卡片（绿色音符图标 + "音乐"文字 + 播放/下一曲按钮）' },
        { base64: shotRaised1, description: '步骤 1：点击卡片非按钮区域后，播放器被调起并置顶，快捷面板关闭' },
      ],
    });

    // ── 步骤 2：播放音乐后清空音乐列表，再次点击音乐插件非按钮区域 ──
    console.log('[步骤 2/2] 有音乐列表播放音乐后清空列表：再次点击音乐插件非按钮区域');
    await normalizeMusicWindow(system);

    // 扫描歌曲目录导入歌曲（空列表页的「扫描歌曲目录」链接），导入失败时用 AI 点击兜底
    if ((await readLibCount(system)) === 0) {
      await clickWindowRel(system, UI.scanLink);
      let imported = await waitUntil(async () => (await readLibCount(system)) > 0, 20000);
      if (!imported) {
        console.log('  - 点击「扫描歌曲目录」未导入歌曲，改用 AI 点击兜底');
        await agent.aiTap('音乐播放器空列表页面中的"扫描歌曲目录"文字链接', { deepThink: true });
        imported = await waitUntil(async () => (await readLibCount(system)) > 0, 20000);
      }
      assertTrue(imported, '步骤 2/2：扫描歌曲目录后音乐库仍为空，无法构造"有音乐列表"场景');
    }
    const libCount = await readLibCount(system);
    await aiAssertRetry(agent, HAS_SONG_ASSERT, '音乐库已导入歌曲');
    console.log(`  - 音乐库歌曲数：${libCount} 首`);

    // 播放第一首歌曲：先选中行再点播放按钮，未进入播放则双击歌曲行兜底
    await clickWindowRel(system, UI.songRow);
    await clickWindowRel(system, UI.playBtn);
    let playing = await waitUntil(async () => (await readPlaybackStatus(system)) === 'Playing', 15000);
    if (!playing) {
      console.log('  - 点击播放按钮后未进入播放状态，改用双击歌曲行兜底');
      const geom = await readGeom(system, musicWinId);
      await system.exec(`xdotool mousemove ${geom.x + UI.songRow.x} ${geom.y + UI.songRow.y}`);
      await sleep(300);
      await system.exec('xdotool click --repeat 2 --delay 120 1');
      playing = await waitUntil(async () => (await readPlaybackStatus(system)) === 'Playing', 15000);
    }
    assertTrue(playing, '步骤 2/2：未能播放音乐（MPRIS PlaybackStatus 不是 Playing）');
    const playingTitle = await readMprisTitle(system);
    assertTrue(playingTitle.length > 0, '步骤 2/2：播放中 MPRIS 未报告当前歌曲名');
    const shotPlaying = await captureScreen(device, '步骤 2：音乐列表播放中');
    console.log(`  - 正在播放：${playingTitle}（PlaybackStatus=Playing）`);

    // 暂停后清空播放列表（播放列表面板右上角"清空"）
    await clickWindowRel(system, UI.playBtn);
    await waitUntil(async () => (['Paused', 'Stopped']).indexOf(await readPlaybackStatus(system)) !== -1, 10000);
    let cleared = false;
    for (let round = 1; round <= 2; round += 1) {
      await clickWindowRel(system, UI.queueBtn);
      await sleep(1200);
      await clickWindowRel(system, UI.queueClear);
      cleared = await waitUntil(async () => (await readMprisTitle(system)).length === 0
        && (['Paused', 'Stopped']).indexOf(await readPlaybackStatus(system)) !== -1, 10000);
      if (cleared) {
        break;
      }
      console.log(`  - 第 ${round} 次清空播放列表未生效，重试`);
    }
    assertTrue(cleared, '步骤 2/2：清空音乐列表后 MPRIS 仍报告当前歌曲');
    await aiAssertRetry(agent, QUEUE_CLEARED_ASSERT, '播放列表已清空');
    const shotCleared = await captureScreen(device, '步骤 2：播放列表已清空');
    console.log(`  - 播放列表已清空（MPRIS 当前歌曲为空，PlaybackStatus=${await readPlaybackStatus(system)}）`);

    // 收起播放列表面板 → 最小化 → 再次点击音乐插件非按钮区域
    await clickWindowRel(system, UI.queueBtn);
    await sleep(1000);
    await minimizePlayer(system, '步骤 2/2');
    const shotMinimized2 = await captureScreen(device, '步骤 2：清空列表后最小化播放器');

    await openQuickPanel(system);
    const panel2 = await readPanelGeom(system);
    assertTrue(panel2.h > 470,
      `步骤 2/2：快捷面板高度 ${panel2.h}，预期出现音乐插件后变高（>470）`);
    await aiAssertRetry(agent, CARD_ASSERT, '清空列表后快捷面板仍有音乐插件卡片');
    const shotCard2 = await captureScreen(device, '步骤 2：清空列表后的音乐插件');
    const card2 = await clickCardAndAssertRaised({ agent, device, system, stepLabel: '步骤 2/2' });
    const shotRaised2 = await captureScreen(device, '步骤 2：点击音乐插件后播放器被调起/置顶');
    console.log(`  - 清空列表后点击音乐卡片非按钮区域 (${card2.x}, ${card2.y})，播放器再次被置顶，快捷面板已关闭`);
    await agent.recordToReport('步骤 2：播放音乐并清空音乐列表后，点击音乐插件非按钮区域仍可调起播放器', {
      content: `步骤 2 先通过空列表页的「扫描歌曲目录」导入音乐库歌曲（musicNew ${libCount} 行），播放第一首歌曲`
        + `（MPRIS 正在播放 ${playingTitle}），随后暂停并在「播放列表」面板点击"清空"，MPRIS 当前歌曲变为空、`
        + `播放列表显示 0 首歌曲；再把播放器最小化，打开快捷面板（高度 ${panel2.h}，音乐插件仍在），`
        + `点击卡片正文 (${card2.x}, ${card2.y})（非"播放/下一曲"按钮区域）：快捷面板关闭，播放器窗口再次从最小化恢复并成为当前激活窗口，`
        + '符合"可以点击，并能调起或置顶音乐播放器"。',
      screenshots: [
        { base64: shotPlaying, description: '步骤 2：音乐库导入歌曲并开始播放' },
        { base64: shotCleared, description: '步骤 2：播放列表已清空（0 首歌曲）' },
        { base64: shotMinimized2, description: '步骤 2：清空列表后最小化播放器' },
        { base64: shotCard2, description: '步骤 2：清空列表后快捷面板中的音乐插件卡片' },
        { base64: shotRaised2, description: '步骤 2：点击卡片非按钮区域后播放器再次被调起并置顶' },
      ],
    });

    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1502701', 'level4'] });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');

    // 关闭可能残留的浮层，鼠标移开
    await closeQuickPanel(system);
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(500);

    // 1) 关闭本用例启动的音乐播放器
    if (launchedByCase) {
      await closePlayer(system, '环境还原');
      console.log('  - 音乐播放器已关闭（MPRIS 服务与窗口均已消失）');
    }

    // 2) 还原歌曲列表数据库
    if (origin.dbExists) {
      await system.exec(`cp -f ${DB_BAK} ${DB_PATH}`);
      assertEqual(await fileMd5(system, DB_PATH), origin.dbMd5,
        '环境还原失败：音乐库数据库未还原到用例开始前的状态');
      console.log('  - 音乐库数据库已还原（md5 与用例开始时一致）');
    } else {
      await system.exec(`rm -f ${DB_PATH}`);
      assertFalse(await pathExists(system, DB_PATH), '环境还原失败：用例新建的音乐库数据库未删除');
      console.log('  - 用例新建的音乐库数据库已删除（音乐库恢复为空）');
    }

    // 3) 还原播放器配置文件
    if (origin.iniExists) {
      await system.exec(`cp -f ${INI_BAK} ${INI_PATH}`);
      assertEqual(await fileMd5(system, INI_PATH), origin.iniMd5,
        '环境还原失败：音乐播放器配置文件未还原到用例开始前的状态');
    } else {
      await system.exec(`rm -f ${INI_PATH}`);
      assertFalse(await pathExists(system, INI_PATH), '环境还原失败：用例新建的播放器配置文件未删除');
    }
    assertEqual(await readLibCount(system), 0, '环境还原失败：音乐库未恢复为用例开始时的空列表');

    // 4) 还原音量静音状态
    const muteNow = String((await system.exec('pactl get-sink-mute @DEFAULT_SINK@')).stdout || '').trim();
    if (muteNow !== origin.mute) {
      const muteValue = origin.mute.indexOf('是') !== -1 ? 1 : 0;
      await system.exec(`pactl set-sink-mute @DEFAULT_SINK@ ${muteValue}`);
      assertEqual(String((await system.exec('pactl get-sink-mute @DEFAULT_SINK@')).stdout || '').trim(), origin.mute,
        '环境还原失败：系统音量静音状态未还原');
      console.log('  - 音量静音状态已还原');
    }

    // 5) 任务栏插件勾选状态未被改动
    const pluginsRaw = String((await system.exec('busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 plugins')).stdout || '');
    const pattern = /"([^"]+)"\s+"[^"]*"\s+"[^"]*"\s+"[^"]*"\s+"[^"]*"\s+(true|false)/g;
    const checked = [];
    let matchedPlugin = pattern.exec(pluginsRaw);
    while (matchedPlugin !== null) {
      if (matchedPlugin[2] === 'true') {
        checked.push(matchedPlugin[1]);
      }
      matchedPlugin = pattern.exec(pluginsRaw);
    }
    checked.sort();
    assertEqual(checked.join(','), originChecked.join(','),
      `环境还原失败：任务栏插件勾选状态发生变化（当前 ${checked.join(',')}，初始 ${originChecked.join(',')}）`);

    // 6) 恢复用例开始前就在运行的音乐播放器（正常情况下不会走到这里）
    if (origin.runningBefore) {
      await startPlayer(system, '环境还原');
      assertTrue(await waitUntil(() => isPlayerRunning(system), 60000, 1500),
        '环境还原失败：重新打开的音乐播放器未注册 MPRIS 服务');
      console.log('  - 已重新打开用例开始前就在运行的音乐播放器');
    }

    // 7) 清理临时文件，关闭浮层，鼠标归位
    await system.exec(`rm -f ${HELPER} ${RAW_DOCK} ${RAW_PANEL} ${DB_BAK} ${INI_BAK}`);
    const leftover = String((await system.exec(`ls ${HELPER} ${RAW_DOCK} ${RAW_PANEL} ${DB_BAK} ${INI_BAK} 2>/dev/null`)).stdout || '').trim();
    assertEqual(leftover.length, 0, `环境还原失败：临时文件未清理（${leftover}）`);
    assertTrue(!(await isPanelOpen(system)), '环境还原失败：快捷面板仍处于打开状态');
    await closeQuickPanel(system);
    await parkMouse(system);
    await sleep(500);

    console.log(`  - 环境还原校验通过：播放器已关闭、音乐库 DB 已还原（musicNew 0 行）、插件勾选 ${checked.length} 项未变化、`
      + '快捷面板已关闭、临时文件已清理');
    console.log('========== afterAll 结束 ==========');
  });
});
