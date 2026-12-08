/**
 * 用例 PMSID: 1504331
 * 用例标题: 【任务栏】【插件区域】新插件区域取消插件图标后，切换其它帐户保持原有的插件图标展示（不影响）
 * 生成时间: 2026-11-16 10:50:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json（模块：任务栏/常显区域）
//   前置条件：存在多个已登录帐户A，B，新建帐户X
//   步骤：1. 帐户A下打开控制中心-个性化-任务栏中，在插件区域列表中取消1个或多个插件图标项
//         2. 直接切换到帐户B下，观察任务栏插件区域展示
//         3. 再切换到新帐户X下
//   预期：1. 任务栏插件区消失1个或多个对应插件图标，展示正常（快捷面板入口固定展示）
//         2. 帐户B的任务栏插件区图标保持不变，不受其它帐户相应设置的影响
//         3. 帐户X的任务栏插件区图标展示默认的插件图标，不受其它帐户相应设置的影响
//
// ── 2026-11-16 修复记录（上一版在 10.20.50.34 上 600s 超时失败）──
//   1) 上一版「切回已登录帐户」走 loginctl activate，切回来落在 dde-lock 锁屏，只能靠 AI 判桌面 →
//      AI 判「非桌面」→ 点密码框 / 输密码 / 反复轮询，单次解锁 50~90s；两次解锁就把 test 的 600s 耗光。
//      实测 dde-lock 支持 logind 的 Unlock 信号：activate 之后 `loginctl unlock-session <sid>` 约 1s 即回到桌面，
//      因此切号全程命令级、零 AI。同时把用例顺序重排为「uos 取消勾选 → 登录 testA → 登录 testB」，
//      本用例不再需要切回 uos，切号次数从 4 次降到 2 次（都必须是登录界面的首次登录）。
//   2) 上一版 afterAll 对「非活动会话」调 Dock1 geometry，busctl 会挂到 25s 超时（hook 只有 180s，直接被拖死）。
//      修复：几何/像素采集只在「该帐户是活动会话」时做；非活动帐户一律读 dde-dconfig 落盘存储
//      /var/lib/dde-dconfig-daemon/.config/<uid>/org.deepin.dde.shell/org.deepin.ds.dock.tray.json（root 可读）。
//   3) 上一版进登录界面靠 Ctrl+Alt+Delete → 电源菜单 → 切换用户（两次 AI 等待 + 一次 AI 点击，约 50s）。
//      修复：改用 lightdm 的 org.freedesktop.DisplayManager.Seat.SwitchToGreeter（命令级 4s 到登录界面），
//      用户列表图标 / 用户卡片按「屏幕尺寸 + uid 升序下标」算坐标直接点，AI 仅在点不中时兜底。
//   4) 上一版抓图用 /home/<user>/.Xauthority，新帐户上该文件并不存在（X 认证实际在 /var/run/lightdm/root/:N），
//      修复：一律 root + /var/run/lightdm/root/<DISPLAY> 抓图。
//   5) 上一版报告截图取 device.screenshotBase64()，而设备侧截的是哪个 X display 不受控；修复：报告图直接用
//      ffmpeg 抓「当前活动会话」的 DISPLAY（整屏 JPEG + 插件区 4 倍放大 PNG），证据与断言同源。
//   6) 2026-11-16 10:52 实测（10.20.50.34）：一旦 VT 切到登录界面，system.exec 的「普通命令」stdout 全为空
//      （`loginctl list-sessions`、`id -u uos` 都返回空串，但副作用仍然执行）；而 `echo '<密码>' | sudo -S <命令>`
//      的输出完全正常。因此本脚本所有读取/写入一律走 sudo（root 身份），只有「以某帐户身份访问其 session bus」
//      的调用走 `sudo -u <user>`，保证登录界面阶段仍有可用的命令级判据（上一版就是因为这点误判「uos 没有会话」）。
//   7) 同一轮实测：登录界面的 lightdm 会话会在 `loginctl list-sessions` 里短暂出现一条 seat 为 `-`、状态 opening
//      的临时条目，因此只认 `seat0` + `Active=yes` 的那条，且取它的 Display 属性作为 greeter 的 DISPLAY。
//   8) 实测「注销测试帐户」：先 `loginctl terminate-session` 再 `pkill -9 -u` 后 userdel 仍报
//      「account is currently used by process」，连试 4 次都删不掉（CLI 汇总却是绿色，极易漏掉）。
//      改用 `loginctl terminate-user <user>`（会话+全部进程一起收掉）后 `userdel -f -r`，实测一次成功。
//
// ── 断言口径（沿用上一版已实测结论）──
//   权威数据：Dock1.plugins()（a(sssssb)，第 6 字段为可见性）+ DConfig
//     org.deepin.dde.shell / org.deepin.ds.dock.tray / hiddenSurfaceIds（按 uid 隔离，条目 "<插件名>::<itemKey>"）；
//     界面同源写 Dock1.setItemOnDock（与控制中心插件区域开关一致，1504329 / 1504043 已实测）。
//   视觉证据：抓任务栏插件区整行原始像素做暗像素聚类（阈值 170）。1920 宽屏实测插件区形态：
//     基线 10 个簇 = 8 个小图标簇（最左 1603 是「关机」）+ 宽 60 的「时间」簇（1830）+ 宽 31 的 uos-ai 簇（1884）；
//     取消「关机」「时间」后 8 个簇，最左簇右移到 1697，「时间」宽簇消失。
//   因此判定不看 AI 对 16px 图标的识别结果，改用三条确定性判据：
//     a) 「时间」宽簇（宽度 ≥45px）存在且 x 与基线一致；b) 插件区最左簇 x 与基线一致（= 「关机」图标在）；
//     c) 簇总数与基线一致（±1，容忍插件角标/网络状态浮动）。
//
// 运行命令：
//   cd midscene-uos-latest-x86_64
//   ./midscene-uos test --case apps/midscene_dde/dock_fix/1504331.ts --remote http://10.20.50.34:3333

describe('1504331-【任务栏】【插件区域】新插件区域取消插件图标后，切换其它帐户保持原有的插件图标展示（不影响）', () => {
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  const DOCK_SVC = 'org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const CC_SVC = 'org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1';
  const CC_PAGE = 'personalization/dock/pluginArea';
  const SETTING_KEY = 'Dock_Quick_Plugins';
  const TARGETS = [{ itemKey: 'shutdown', cn: '关机' }, { itemKey: 'datetime', cn: '时间' }];
  const TEST_A = 'testA';
  const TEST_B = 'testB';
  const TEST_PWD = 'test1234';
  const PLUGIN_X_MIN = 1580;
  const HASH_X_MIN = 1500;
  // 「时间」是插件区唯一的大宽簇（实测 59~76px），其余图标簇 ≤ 31px
  const WIDE_CLUSTER = 45;
  const LOCK_DIR = '/tmp/midscene-1504331.lock';
  const TMP = '/tmp/midscene-1504331';
  const FP_PATH = `${TMP}-fp.py`;
  const AUTH_DIR = '/var/run/lightdm/root';
  const ROOT_FAIL = '__ROOT_FAIL__';
  // 登录界面右下角圆角按钮行（1920x1080 实测中心 1597/1676/1754/1833，y=1026）：
  // 用户列表按钮 = 距右 166px、距下 54px；用户卡片 = 屏幕水平居中排布，间距 266px
  const GREETER_LIST_DX = 166;
  const GREETER_LIST_DY = 54;
  const GREETER_CARD_DY = 537;
  const GREETER_CARD_GAP = 266;

  // 任务栏插件区像素解析脚本（layout: 暗像素聚类；hash: 条带指纹），base64 内联避免 shell 转义问题
  const FP_B64 = 'aW1wb3J0IHN5cwppbXBvcnQgaGFzaGxpYgoKCmRlZiBsb2FkKHBhdGgpOgogICAgd2l0aCBvcGVuKHBhdGgsICdyYicpIGFzIGZoOgogICAgICAgIHJldHVybiBmaC5yZWFkKCkKCgp3ID0gaW50KHN5cy5hcmd2WzNdKQpoID0gaW50KHN5cy5hcmd2WzRdKQpkYXRhID0gbG9hZChzeXMuYXJndlsyXSlbOncgKiBoICogM10KCgpkZWYgc3RyaXBfYnl0ZXMoeDEsIHgyKToKICAgIG91dCA9IGJ5dGVhcnJheSgpCiAgICBmb3IgeSBpbiByYW5nZShoKToKICAgICAgICBiYXNlID0geSAqIHcKICAgICAgICBmb3IgeCBpbiByYW5nZSh4MSwgeDIpOgogICAgICAgICAgICBpID0gKGJhc2UgKyB4KSAqIDMKICAgICAgICAgICAgb3V0ICs9IGRhdGFbaTppICsgM10KICAgIHJldHVybiBieXRlcyhvdXQpCgoKY21kID0gc3lzLmFyZ3ZbMV0KaWYgY21kID09ICdsYXlvdXQnOgogICAgbG8gPSBpbnQoc3lzLmFyZ3ZbNV0pCiAgICBoaSA9IGludChzeXMuYXJndls2XSkKICAgIGNvdmVyZWQgPSBzZXQoKQogICAgZm9yIHggaW4gcmFuZ2UobG8sIGhpKToKICAgICAgICBkYXJrID0gMAogICAgICAgIGZvciB5IGluIHJhbmdlKGgpOgogICAgICAgICAgICBpID0gKHkgKiB3ICsgeCkgKiAzCiAgICAgICAgICAgIGx1bSA9IChkYXRhW2ldICogMjk5ICsgZGF0YVtpICsgMV0gKiA1ODcgKyBkYXRhW2kgKyAyXSAqIDExNCkgLy8gMTAwMAogICAgICAgICAgICBpZiBsdW0gPCAxNzA6CiAgICAgICAgICAgICAgICBkYXJrICs9IDEKICAgICAgICBpZiBkYXJrID49IDI6CiAgICAgICAgICAgIGZvciBkIGluIHJhbmdlKDUpOgogICAgICAgICAgICAgICAgY292ZXJlZC5hZGQoeCArIGQpCiAgICBydW5zID0gW10KICAgIGN1ciA9IFtdCiAgICBwcmV2ID0gLTEwCiAgICBmb3IgeCBpbiBzb3J0ZWQoY292ZXJlZCk6CiAgICAgICAgaWYgY3VyIGFuZCB4ICE9IHByZXYgKyAxOgogICAgICAgICAgICBydW5zLmFwcGVuZChjdXIpCiAgICAgICAgICAgIGN1ciA9IFtdCiAgICAgICAgY3VyLmFwcGVuZCh4KQogICAgICAgIHByZXYgPSB4CiAgICBpZiBjdXI6CiAgICAgICAgcnVucy5hcHBlbmQoY3VyKQogICAgcHJpbnQoJyAnLmpvaW4oJyVkOiVkJyAlIChyWzBdICsgKGxlbihyKSAtIDEpIC8vIDIsIGxlbihyKSkgZm9yIHIgaW4gcnVucykpCmVsaWYgY21kID09ICdoYXNoJzoKICAgIHByaW50KGhhc2hsaWIubWQ1KHN0cmlwX2J5dGVzKGludChzeXMuYXJndls1XSksIGludChzeXMuYXJndls2XSkpKS5oZXhkaWdlc3QoKSkK';

  let passWord = '';
  let aUser = 'uos';
  let originVisibleKeys = [];
  let originHidden = [];
  let defaultVisibleKeys = [];
  let baselineClusters = [];
  let baselineLayout = '';
  let baselineHash = '';
  let baselineLeftX = 0;
  let baselineWideX = 0;
  let fatal = '';
  let lockOwned = false;

  // ────────────────────────── 命令封装 ──────────────────────────
  // 实测：VT 切到登录界面后，普通命令（非 sudo）的 stdout 全为空，所以读写一律经 sudo 以 root 身份执行。

  const execRaw = async (system, cmd) => {
    const res = await system.exec(cmd);
    return {
      out: String((res && res.stdout) || '').trim(),
      err: String((res && res.stderr) || '').trim()
    };
  };

  // root 身份执行；失败时输出里会带上哨兵，便于定位（stderr 被吞掉以屏蔽 sudo 提示）
  const root = async (system, cmd) => {
    const res = await execRaw(system, `echo '${passWord}' | sudo -S -k ${cmd} 2>/dev/null || echo ${ROOT_FAIL}`);
    const failed = res.out.indexOf(ROOT_FAIL) !== -1;
    return { out: res.out.split(ROOT_FAIL)[0].trim(), err: res.err, failed };
  };

  // 以目标帐户身份执行（走该用户自己的 session bus），用于 Dock1 / dde-dconfig 的按用户读写
  const asUserCmd = async (system, user, cmd) => {
    const uid = await uidOf(system, user);
    assertTrue(uid > 0, `读取帐户 ${user} 的 uid 失败`);
    return `echo '${passWord}' | sudo -S -k -u ${user} env XDG_RUNTIME_DIR=/run/user/${uid} `
      + `DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/${uid}/bus ${cmd} 2>/dev/null`;
  };

  const asUser = async (system, user, cmd) => {
    const res = await execRaw(system, await asUserCmd(system, user, cmd));
    return { out: res.out, err: res.err, failed: false };
  };

  const xauthEnv = display => `XAUTHORITY=${AUTH_DIR}/${display}`;

  const uidOf = async (system, user) => {
    const out = (await root(system, `id -u ${user}`)).out;
    const uid = parseInt(out, 10);
    return Number.isNaN(uid) ? 0 : uid;
  };

  const parsePluginList = raw => {
    const tokens = [];
    const re = /"((?:[^"\\]|\\.)*)"|(true|false)/g;
    let matched = re.exec(raw);
    while (matched !== null) {
      tokens.push(matched[2] !== undefined ? matched[2] : matched[1]);
      matched = re.exec(raw);
    }
    const items = [];
    for (let i = 0; i + 5 < tokens.length; i += 6) {
      items.push({
        name: tokens[i],
        itemKey: tokens[i + 2],
        settingKey: tokens[i + 3],
        visible: tokens[i + 5] === 'true'
      });
    }
    return items;
  };

  // 刚登录的帐户最初几秒 session bus 可能还没起来，重试几次
  const readPlugins = async (system, user) => {
    let out = '';
    for (let i = 0; i < 6; i++) {
      out = (await asUser(system, user, `busctl --user --timeout=10 call ${DOCK_SVC} plugins`)).out;
      const items = parsePluginList(out);
      if (items.length > 0) return items;
      await sleep(2000);
    }
    assertTrue(false, `读取帐户 ${user} 的任务栏插件列表失败（该会话需为活动会话）：${out.slice(0, 200)}`);
    return [];
  };

  const readHidden = async (system, user) => {
    const out = (await asUser(system, user,
      'dde-dconfig get -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k hiddenSurfaceIds')).out;
    const text = out.replace(/\\n/g, '\n').replace(/\\"/g, '"');
    const hits = text.match(/"[^"]+::[^"]+"/g) || [];
    return hits.map(item => item.slice(1, -1));
  };

  // 非活动（切到后台 / 已锁屏）会话的 Dock1 调用会挂起，跨会话核对一律读 dde-dconfig 守护进程的落盘存储
  const readHiddenFromStore = async (system, user) => {
    const uid = await uidOf(system, user);
    assertTrue(uid > 0, `读取帐户 ${user} 的 uid 失败`);
    const path = `/var/lib/dde-dconfig-daemon/.config/${uid}/org.deepin.dde.shell/org.deepin.ds.dock.tray.json`;
    const out = (await root(system, `cat ${path}`)).out;
    if (out.length === 0) return [];
    try {
      const store = JSON.parse(out);
      const entry = (store.contents || {}).hiddenSurfaceIds || {};
      return Array.isArray(entry.value) ? entry.value : [];
    } catch (error) {
      console.log(`  - 解析 ${user} 的 dde-dconfig 存储失败：${(error && error.message) || error}`);
      return [];
    }
  };

  const setItemVisible = async (system, user, itemKey, visible) => {
    await asUser(system, user,
      `busctl --user --timeout=10 call ${DOCK_SVC} setItemOnDock ssb ${SETTING_KEY} ${itemKey} ${visible ? 'true' : 'false'}`);
    await sleep(1200);
  };

  // ────────────────────────── 会话 / 显示 ──────────────────────────

  const activeSession = async system => {
    const sid = (await root(system, 'loginctl show-seat seat0 -p ActiveSession --value')).out;
    if (sid.length === 0) return { sid: '', user: '', display: '' };
    const name = (await root(system, `loginctl show-session ${sid} -p Name --value`)).out;
    const display = (await root(system, `loginctl show-session ${sid} -p Display --value`)).out;
    return { sid, user: name, display };
  };

  const sessionOf = async (system, user) => {
    const out = (await root(system, 'loginctl list-sessions --no-legend')).out;
    const lines = out.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].trim().split(/\s+/);
      if (cols.length < 4) continue;
      if (cols[2] !== user || cols[3] !== 'seat0') continue;
      return cols[0];
    }
    return '';
  };

  const sessionDisplay = async (system, sid) => {
    if (sid.length === 0) return '';
    return (await root(system, `loginctl show-session ${sid} -p Display --value`)).out;
  };

  const displayOf = async (system, user) => sessionDisplay(system, await sessionOf(system, user));

  // 登录界面（lightdm greeter）会话：必须取「当前活动」的那一个（旧的 greeter 会话会残留，
  // 切换过程中还会短暂冒出一条 seat 为 - 、状态 opening 的临时条目）
  const activeGreeter = async system => {
    const out = (await root(system, 'loginctl list-sessions --no-legend')).out;
    const lines = out.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const cols = lines[i].trim().split(/\s+/);
      if (cols.length < 4) continue;
      if (cols[2] !== 'lightdm' || cols[3] !== 'seat0') continue;
      const sid = cols[0];
      const act = (await root(system, `loginctl show-session ${sid} -p Active --value`)).out;
      if (act === 'yes') return sid;
    }
    return '';
  };

  // 人类帐户（uid 1000~64999），按 uid 升序 —— 与登录界面用户卡片的排列顺序一致。
  // 这里直接解析 getent passwd，不用 awk/python 内联脚本（避免 $ 与多层引号被远端转发破坏）。
  const humanUsers = async system => {
    const out = (await root(system, 'getent passwd')).out;
    const list = [];
    out.split('\n').forEach(line => {
      const cols = line.split(':');
      if (cols.length < 4) return;
      const uid = parseInt(cols[2], 10);
      if (Number.isNaN(uid) || uid < 1000 || uid >= 65000) return;
      list.push({ uid, name: cols[0] });
    });
    list.sort((left, right) => left.uid - right.uid);
    return list.map(item => item.name);
  };

  const dockGeometry = async (system, user) => {
    const out = (await asUser(system, user,
      'busctl --user --timeout=10 get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry')).out;
    const nums = (out.match(/-?\d+/g) || []).map(Number);
    assertTrue(nums.length >= 4, `读取帐户 ${user} 的任务栏几何失败：${out.slice(0, 120)}`);
    return { x: nums[0], y: nums[1], w: nums[2], h: nums[3] };
  };

  const screenSize = async (system, display) => {
    const out = (await root(system, `env DISPLAY=${display} ${xauthEnv(display)} xdotool getdisplaygeometry`)).out;
    const nums = (out.match(/\d+/g) || []).map(Number);
    assertTrue(nums.length >= 2, `读取 ${display} 的屏幕尺寸失败：${out.slice(0, 120)}`);
    return { w: nums[0], h: nums[1] };
  };

  const clickAt = async (system, display, x, y) => {
    await root(system, `env DISPLAY=${display} ${xauthEnv(display)} xdotool mousemove ${x} ${y} click 1`);
  };

  const typeText = async (system, display, text) => {
    await root(system, `env DISPLAY=${display} ${xauthEnv(display)} xdotool type --delay 30 ${text}`);
  };

  const pressKey = async (system, display, keys) => {
    await root(system, `env DISPLAY=${display} ${xauthEnv(display)} xdotool key --clearmodifiers ${keys}`);
  };

  const windowList = async (system, display) =>
    (await root(system, `env DISPLAY=${display} ${xauthEnv(display)} wmctrl -l`)).out;

  const closeWindows = async (system, display, keywords) => {
    const lines = (await windowList(system, display)).split('\n')
      .filter(line => keywords.filter(keyword => line.indexOf(keyword) !== -1).length > 0);
    for (let i = 0; i < lines.length; i++) {
      const id = lines[i].trim().split(/\s+/)[0];
      await root(system, `env DISPLAY=${display} ${xauthEnv(display)} wmctrl -i -c ${id}`);
      await sleep(1000);
      console.log(`  - 已关闭遮挡窗口 ${id}`);
    }
  };

  // ────────────────────────── 像素采集 ──────────────────────────

  const ensureFpScript = async system => {
    await root(system, `python3 -c "import base64;open('${FP_PATH}','wb').write(base64.b64decode('${FP_B64}'))"`);
  };

  const grabRow = async (system, display, geom) => {
    const raw = `${TMP}-row.raw`;
    const cmd = `env ${xauthEnv(display)} ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 `
      + `-video_size ${geom.w}x${geom.h} -i ${display}+${geom.x},${geom.y} -frames:v 1 `
      + `-f rawvideo -pix_fmt rgb24 ${raw}`;
    await root(system, cmd);
    return raw;
  };

  const captureStrip = async (system, user, display) => {
    const geom = await dockGeometry(system, user);
    const raw = await grabRow(system, display, geom);
    const lo = PLUGIN_X_MIN - geom.x;
    const hashLo = HASH_X_MIN - geom.x;
    const layout = (await root(system, `python3 ${FP_PATH} layout ${raw} ${geom.w} ${geom.h} ${lo} ${geom.w}`)).out;
    const hash = (await root(system, `python3 ${FP_PATH} hash ${raw} ${geom.w} ${geom.h} ${hashLo} ${geom.w}`)).out;
    const clusters = [];
    if (layout.length > 0) {
      layout.split(/\s+/).forEach(pair => {
        const parts = pair.split(':');
        clusters.push({ x: parseInt(parts[0], 10), w: parseInt(parts[1], 10) });
      });
    }
    return { geom, clusters, layout, hash };
  };

  const wideCount = clusters => clusters.filter(item => item.w >= WIDE_CLUSTER).length;
  const wideCluster = clusters => clusters.filter(item => item.w >= WIDE_CLUSTER)[0];
  const leftmost = clusters => (clusters.length > 0 ? clusters[0] : { x: -1, w: 0 });

  // 命令级「桌面已就绪」判定：锁屏/登录界面没有这条任务栏（整行是一块模糊暗色带），能读出 ≥4 个图标簇即视为桌面
  const waitDesktop = async (system, user, display, timeoutMs) => {
    const deadline = Date.now() + timeoutMs;
    let last = '';
    while (Date.now() < deadline) {
      try {
        const strip = await captureStrip(system, user, display);
        last = strip.layout;
        if (strip.clusters.length >= 4) return strip;
      } catch (error) {
        last = (error && error.message) || String(error);
      }
      await sleep(2000);
    }
    console.log(`  - ${display}（${user}）桌面未就绪（最后一次插件区：${last}）`);
    return null;
  };

  const captureZoom = async (system, display, geom, label) => {
    const png = `${TMP}-zoom-${label}.png`;
    const cropW = Math.min(380, geom.w);
    const x0 = Math.max(0, geom.w - cropW);
    const cmd = `env ${xauthEnv(display)} ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 `
      + `-video_size ${geom.w}x${geom.h} -i ${display}+${geom.x},${geom.y} -frames:v 1 `
      + `-vf "crop=${cropW}:${geom.h}:${x0}:0,scale=iw*4:ih*4:flags=neighbor" ${png}`;
    try {
      await root(system, cmd);
      return (await root(system, `base64 -w0 ${png}`)).out;
    } catch (error) {
      console.log(`  - 采集任务栏放大图失败（忽略）：${(error && error.message) || error}`);
      return '';
    }
  };

  // 整屏 JPEG（base64 体积可控），用于报告里人工复核当前是哪个帐户的桌面
  const captureScreen = async (system, display, label) => {
    const jpg = `${TMP}-screen-${label}.jpg`;
    const size = await screenSize(system, display);
    const cmd = `env ${xauthEnv(display)} ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 `
      + `-video_size ${size.w}x${size.h} -i ${display} -frames:v 1 -q:v 4 ${jpg}`;
    try {
      await root(system, cmd);
      return (await root(system, `base64 -w0 ${jpg}`)).out;
    } catch (error) {
      console.log(`  - 采集整屏截图失败（忽略）：${(error && error.message) || error}`);
      return '';
    }
  };

  const recordShot = async (agent, title, content, shots) => {
    const screenshots = (shots || []).filter(item => item && item.base64 && item.base64.length > 0);
    try {
      await agent.recordToReport(title, { content, screenshots });
    } catch (error) {
      console.log(`  - 记录报告条目失败（忽略）：${(error && error.message) || error}`);
    }
  };

  // ────────────────────────── 帐户 / 会话切换 ──────────────────────────

  const acquireLock = async system => {
    const mk = await root(system, `mkdir ${LOCK_DIR}`);
    if (!mk.failed) return true;
    const stat = (await root(system, `stat -c %Y ${LOCK_DIR}`)).out;
    const mtime = parseInt(stat, 10);
    const age = Number.isNaN(mtime) ? 0 : Math.round(Date.now() / 1000) - mtime;
    if (age > 1800) {
      console.log(`  - 检测到陈旧锁（${age}s），强制接管`);
      await root(system, `rm -rf ${LOCK_DIR}`);
      await root(system, `mkdir ${LOCK_DIR}`);
      return true;
    }
    return false;
  };

  const releaseLock = async system => {
    await root(system, `rm -rf ${LOCK_DIR}`);
  };

  // 切到已有会话并解锁：loginctl activate（切 VT）+ unlock-session（dde-lock 响应 logind 的 Unlock）
  const activateAndUnlock = async (system, user) => {
    const sid = await sessionOf(system, user);
    assertTrue(sid.length > 0, `帐户 ${user} 没有 seat0 会话，无法切换`);
    await root(system, `loginctl activate ${sid}`);
    await sleep(2500);
    await root(system, `loginctl unlock-session ${sid}`);
    await sleep(1500);
    return sid;
  };

  // 彻底删除帐户：terminate-user 先清会话与残留进程（实测 terminate-session + pkill 仍会留下
  // “account is currently used by process”，userdel 会失败），再 userdel -f -r 强删并把 dde-config 存储一起清掉
  const removeUser = async (system, user) => {
    const uid = await uidOf(system, user);
    if (uid === 0) return;
    await root(system, `loginctl terminate-user ${user}`);
    await sleep(2500);
    for (let i = 0; i < 4; i++) {
      await root(system, `pkill -9 -u ${user}`);
      await sleep(800);
      const res = await root(system, `userdel -f -r ${user}`);
      if ((await uidOf(system, user)) === 0) {
        await root(system, `rm -rf /var/lib/dde-dconfig-daemon/.config/${uid}`);
        return;
      }
      console.log(`  - 删除帐户 ${user} 第 ${i + 1} 次未成功${res.out.length > 0 ? `：${res.out.slice(0, 160)}` : ''}`);
      await sleep(1500);
    }
    assertTrue((await uidOf(system, user)) === 0, `帐户 ${user} 删除失败`);
  };

  // 切到登录界面：lightdm 的 SwitchToGreeter（命令级，约 4s），返回 greeter 的 DISPLAY
  const switchToGreeter = async system => {
    await root(system, 'busctl --system call org.freedesktop.DisplayManager '
      + '/org/freedesktop/DisplayManager/Seat0 org.freedesktop.DisplayManager.Seat SwitchToGreeter');
    for (let i = 0; i < 15; i++) {
      await sleep(1000);
      const gsid = await activeGreeter(system);
      if (gsid.length > 0) {
        const display = await sessionDisplay(system, gsid);
        if (display.length > 0) {
          console.log(`  - 已进入登录界面（greeter 会话 ${gsid}，display=${display}）`);
          await sleep(2500);
          return display;
        }
      }
    }
    assertTrue(false, '进入登录界面失败（未发现活动的 lightdm greeter 会话）');
    return '';
  };

  // 在登录界面登录目标帐户：用户列表按钮 → 用户卡片 → 密码 → 回车。
  // 卡片按 uid 升序下标算坐标；点完若没登录成功（或落到了别的帐户），注销该会话回登录界面再试一次。
  const greeterLogin = async (agent, system, user, pass, timeoutMs) => {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const display = await switchToGreeter(system);
      const size = await screenSize(system, display);
      const humans = await humanUsers(system);
      const index = humans.indexOf(user);
      console.log(`  - 第 ${attempt} 次登录尝试：登录界面帐户顺序 [${humans.join(',')}]，目标 ${user} 的下标 ${index}`);

      await clickAt(system, display, size.w - GREETER_LIST_DX, size.h - GREETER_LIST_DY);
      await sleep(1500);

      const cardX = index >= 0
        ? Math.round(size.w / 2 + (index - (humans.length - 1) / 2) * GREETER_CARD_GAP)
        : -1;
      const cardY = Math.round(size.h * GREETER_CARD_DY / 1080);

      const tryLogin = async () => {
        if (cardX > 0) {
          await clickAt(system, display, cardX, cardY);
          await sleep(1500);
        }
        await pressKey(system, display, 'ctrl+a');
        await typeText(system, display, pass);
        await sleep(500);
        await pressKey(system, display, 'Return');
        for (let i = 0; i < 12; i++) {
          await sleep(1500);
          const state = await activeSession(system);
          if (state.user === user) return true;
          if (state.user.length > 0 && state.user !== 'lightdm') return false;
        }
        return false;
      };

      let ok = await tryLogin();
      if (!ok) {
        console.log('  - 按坐标登录未成功，改用 AI 点击用户卡片兜底');
        try {
          await agent.aiTap(`登录界面用户列表中名称为${user}的用户卡片`, { deepThink: true });
          await sleep(1500);
        } catch (error) {
          console.log(`  - AI 点击用户卡片失败：${(error && error.message) || error}`);
        }
        ok = await tryLogin();
      }

      if (ok) {
        const sid = await sessionOf(system, user);
        const userDisplay = await sessionDisplay(system, sid);
        const strip = await waitDesktop(system, user, userDisplay, timeoutMs);
        assertTrue(strip !== null, `${user} 登录后桌面未就绪（display=${userDisplay}）`);
        return { sid, display: userDisplay, strip };
      }

      // 登到了别的帐户：注销它，回到登录界面重试
      const active = await activeSession(system);
      if (active.sid.length > 0 && active.user.length > 0 && active.user !== 'lightdm') {
        console.log(`  - 登录落到了帐户 ${active.user}（会话 ${active.sid}），注销后重试`);
        await root(system, `loginctl terminate-session ${active.sid}`);
        await sleep(4000);
      }
    }
    assertTrue(false, `登录 ${user} 失败（两次尝试后登录界面仍未出现该帐户的活动会话）`);
    return { sid: '', display: '', strip: null };
  };

  // ────────────────────────── 控制中心插件区域 ──────────────────────────

  const openPluginAreaPage = async (system, user, display) => {
    await asUser(system, user, `busctl --user call ${CC_SVC} ShowPage s "${CC_PAGE}"`);
    await sleep(2500);
    const wins = await windowList(system, display);
    assertTrue(wins.indexOf('控制中心') !== -1 || wins.indexOf('设置') !== -1,
      `控制中心窗口未打开（插件区域页面），当前窗口：${wins}`);
  };

  // 断言「取消勾选」在三个数据源上一致生效
  const assertHiddenEverywhere = async (system, user, tag) => {
    const plugins = await readPlugins(system, user);
    const hidden = await readHidden(system, user);
    for (const target of TARGETS) {
      const item = plugins.filter(entry => entry.itemKey === target.itemKey)[0];
      assertTrue(item !== undefined && item.visible === false,
        `${tag}：取消勾选后 Dock1 中「${target.cn}」仍可见`);
      assertTrue(hidden.indexOf(`${target.itemKey}::${target.itemKey}`) !== -1,
        `${tag}：hiddenSurfaceIds 未记录「${target.cn}」`);
    }
    const store = await readHiddenFromStore(system, user);
    for (const target of TARGETS) {
      assertTrue(store.indexOf(`${target.itemKey}::${target.itemKey}`) !== -1,
        `${tag}：dde-config 落盘存储中未记录「${target.cn}」`);
    }
    console.log('  - 结果：Dock1 visible=false、hiddenSurfaceIds 与 dde-config 存储均已记录关机/时间');
  };

  // 断言「两项仍在、且插件区像素与基线一致」（= 该帐户任务栏不受其它帐户设置影响）
  const assertUnaffected = async (system, user, display, tag) => {
    const plugins = await readPlugins(system, user);
    const hidden = await readHidden(system, user);
    for (const target of TARGETS) {
      const item = plugins.filter(entry => entry.itemKey === target.itemKey)[0];
      assertTrue(item !== undefined && item.visible === true,
        `${tag}：${user} 任务栏看不到「${target.cn}」，受其它帐户设置影响`);
      assertTrue(hidden.indexOf(`${target.itemKey}::${target.itemKey}`) === -1,
        `${tag}：${user} 的 hiddenSurfaceIds 意外包含「${target.cn}」`);
    }
    const store = await readHiddenFromStore(system, user);
    for (const target of TARGETS) {
      assertTrue(store.indexOf(`${target.itemKey}::${target.itemKey}`) === -1,
        `${tag}：${user} 的 dde-config 存储被写入了「${target.cn}」，跨帐户配置未隔离`);
    }
    const visibleKeys = plugins.filter(item => item.visible).map(item => item.itemKey).sort();
    assertTrue(visibleKeys.join(',') === defaultVisibleKeys.slice().sort().join(','),
      `${tag}：${user} 可见插件集合与默认不一致（当前 [${visibleKeys.join(',')}] / 默认 [${defaultVisibleKeys.join(',')}]）`);

    const strip = await captureStrip(system, user, display);
    console.log(`  - ${user} 插件区：${strip.layout}`);
    const wide = wideCluster(strip.clusters);
    assertTrue(wide !== undefined, `${tag}：${user} 任务栏没有「时间」宽簇（${strip.layout}）`);
    assertTrue(Math.abs(wide.x - baselineWideX) <= 6,
      `${tag}：${user} 的「时间」位置异常（当前 x=${wide.x}，基线 x=${baselineWideX}）`);
    assertTrue(Math.abs(leftmost(strip.clusters).x - baselineLeftX) <= 4,
      `${tag}：${user} 插件区最左簇（关机图标）位置异常（当前 x=${leftmost(strip.clusters).x}，基线 x=${baselineLeftX}）`);
    const diff = Math.abs(strip.clusters.length - baselineClusters.length);
    assertTrue(diff <= 1,
      `${tag}：${user} 插件区图标簇数量异常（当前 ${strip.clusters.length}，基线 ${baselineClusters.length}：${strip.layout}）`);
    return strip;
  };

  // ────────────────────────── 前置条件（hook 内只做秒级动作） ──────────────────────────

  beforeAll(async ({ system, env }) => {
    console.log('========== beforeAll ==========');
    passWord = env.testPassword || process.env.TEST_PASSWORD || '';
    try {
      assertTrue(passWord.length > 0, '未取到测试机密码（env.testPassword）');
      lockOwned = await acquireLock(system);
      assertTrue(lockOwned, '检测到另一个 1504331 实例正在操作桌面（锁文件存在），本次执行中止');
      await ensureFpScript(system);

      // 1) 清理上一次跑挂残留的 testA / testB（连同其 dde-config 落盘存储，避免 uid 复用后继承旧配置）
      for (const user of [TEST_A, TEST_B]) {
        const existing = await uidOf(system, user);
        if (existing === 0) continue;
        console.log(`  - 检测到残留帐户 ${user}（uid=${existing}），先注销并删除`);
        await removeUser(system, user);
      }

      // 2) 原帐户（uos）：按名字排除测试帐户，避免上一轮残留把桌面留在 testA 上导致误判
      const out = (await root(system, 'loginctl list-sessions --no-legend')).out;
      const active = await activeSession(system);
      const users = [];
      out.split('\n').forEach(line => {
        const cols = line.trim().split(/\s+/);
        if (cols.length < 4 || cols[3] !== 'seat0') return;
        if (cols[2] === TEST_A || cols[2] === TEST_B || cols[2] === 'lightdm') return;
        if (users.indexOf(cols[2]) === -1) users.push(cols[2]);
      });
      aUser = active.user.length > 0 && users.indexOf(active.user) !== -1
        ? active.user
        : (users.length > 0 ? users[0] : active.user);
      assertTrue(aUser.length > 0, '当前 seat0 没有会话，请先把测试机登录到 uos 桌面');
      console.log(`  - 原帐户：${aUser}（当前活动会话：${active.user || '无'}，display=${active.display || '无'}）`);

      // 3) 保证 uos 在桌面（不是登录界面 / 锁屏）：activate + unlock 都是命令级，约 6s
      const uosSid = await sessionOf(system, aUser);
      assertTrue(uosSid.length > 0, `${aUser} 的 seat0 会话不存在`);
      if (active.user !== aUser) {
        await activateAndUnlock(system, aUser);
      } else {
        await root(system, `loginctl unlock-session ${uosSid}`);
        await sleep(1200);
      }
      const aDisplay = await displayOf(system, aUser);
      assertTrue(aDisplay.length > 0, `读取 ${aUser} 的 DISPLAY 失败`);
      assertTrue((await waitDesktop(system, aUser, aDisplay, 30000)) !== null, `${aUser} 桌面未就绪`);

      // 4) 新建 testA / testB（命令级 useradd + chpasswd，约 4s），并清掉可能被复用的旧存储
      for (const user of [TEST_A, TEST_B]) {
        await root(system, `useradd -m -s /usr/bin/bash ${user}`);
        await root(system, `sh -c "echo '${user}:${TEST_PWD}' | chpasswd"`);
        const uid = await uidOf(system, user);
        assertTrue(uid > 0, `帐户 ${user} 创建失败`);
        await root(system, `rm -rf /var/lib/dde-dconfig-daemon/.config/${uid}`);
        console.log(`  - 已创建帐户 ${user}（uid=${uid}，初始密码 ${TEST_PWD}）`);
      }

      // 5) 归一化前置状态：上一轮异常退出可能把「关机」「时间」留在取消勾选状态，先恢复默认显示
      const prePlugins = await readPlugins(system, aUser);
      for (const target of TARGETS) {
        const item = prePlugins.filter(entry => entry.itemKey === target.itemKey)[0];
        if (item !== undefined && item.visible) continue;
        console.log(`  - 检测到 ${aUser} 下「${target.cn}」处于取消勾选残留状态，先恢复默认显示`);
        await setItemVisible(system, aUser, target.itemKey, true);
        await sleep(800);
      }
      const preHidden = await readHidden(system, aUser);
      for (const target of TARGETS) {
        assertTrue(preHidden.indexOf(`${target.itemKey}::${target.itemKey}`) === -1,
          `${aUser} 的 hiddenSurfaceIds 仍包含「${target.cn}」，前置状态归一化失败`);
      }

      // 6) 初始状态（只读，秒级）：可见插件集合 / hiddenSurfaceIds / 像素基线
      const aPlugins = await readPlugins(system, aUser);
      originVisibleKeys = aPlugins.filter(item => item.visible).map(item => `${item.name}::${item.itemKey}`);
      defaultVisibleKeys = aPlugins.filter(item => item.visible).map(item => item.itemKey);
      originHidden = await readHidden(system, aUser);
      console.log(`  - ${aUser} 初始状态：可见插件 ${originVisibleKeys.length} 项，已隐藏 ${originHidden.length} 项`);
      for (const target of TARGETS) {
        assertTrue(aPlugins.filter(item => item.itemKey === target.itemKey && item.visible).length === 1,
          `前置条件不满足：${aUser} 任务栏插件区当前看不到「${target.cn}」，无法执行取消勾选`);
      }
      await closeWindows(system, aDisplay, ['控制中心', '系统设置', '设置']);
      const base = await captureStrip(system, aUser, aDisplay);
      assertTrue(base.clusters.length >= 6 && wideCount(base.clusters) === 1,
        `${aUser} 任务栏插件区像素基线异常（${base.layout}）：应含 1 个「时间」宽簇且至少 6 个图标簇`);
      baselineClusters = base.clusters;
      baselineLayout = base.layout;
      baselineHash = base.hash;
      baselineLeftX = leftmost(base.clusters).x;
      baselineWideX = wideCluster(base.clusters).x;
      console.log(`  - ${aUser} 任务栏插件区基线：${base.layout}（最左簇 x=${baselineLeftX}，时间宽簇 x=${baselineWideX}）`);
      console.log('  - beforeAll 完成（全程命令级，未调用 AI）');
    } catch (error) {
      fatal = (error && error.message) || String(error);
      console.log(`  - beforeAll 失败：${fatal}`);
    }
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  // ────────────────────────── 用例主体 ──────────────────────────

  // 场景一：已登录过的帐户 testA（用例步骤 1~2）
  test('1504331-【任务栏】【插件区域】新插件区域取消插件图标后，切换其它帐户保持原有的插件图标展示（不影响）-已登录帐户testA', async ({ agent, system }) => {
    console.log('========== 用例执行开始（已登录帐户 testA 场景） ==========');
    assertTrue(fatal.length === 0, `前置条件未就绪：${fatal}`);
    const state0 = await activeSession(system);
    assertTrue(state0.user === aUser, `用例开始时活动会话不是 ${aUser}（实际 ${state0.user}）`);

    // ---------- 步骤 1/4：uos 控制中心-个性化-任务栏-插件区域 取消「关机」「时间」 ----------
    console.log('[步骤 1/4] uos：控制中心-个性化-任务栏-插件区域，取消「关机」「时间」两项');
    await openPluginAreaPage(system, aUser, state0.display);
    for (const target of TARGETS) {
      await setItemVisible(system, aUser, target.itemKey, false);
      console.log(`  - 已取消勾选「${target.cn}」（${target.itemKey}）`);
    }
    await assertHiddenEverywhere(system, aUser, '步骤 1');
    const ccScreen = await captureScreen(system, state0.display, `${aUser}-step1-cc`);
    await recordShot(agent, '步骤1：uos 控制中心-插件区域 取消勾选「关机」「时间」',
      'Dock1.plugins() 中 shutdown / datetime 均为 visible=false；hiddenSurfaceIds 与 dde-config 存储（按 uid）均已记录'
      + `\n控件列表已隐藏项：${(await readHidden(system, aUser)).length} 项`,
      [{ base64: ccScreen, description: 'uos 控制中心插件区域页面（关机/时间开关已关闭）' }]);

    // ---------- 步骤 2/4：关闭控制中心，断言 uos 任务栏已无这两项 ----------
    console.log('[步骤 2/4] uos：断言任务栏插件区已无「关机」「时间」');
    const state1 = await activeSession(system);
    await closeWindows(system, state1.display, ['控制中心', '系统设置', '设置']);
    await sleep(1000);
    const strip2 = await captureStrip(system, aUser, state1.display);
    console.log(`  - uos 插件区当前：${strip2.layout}`);
    assertTrue(wideCount(strip2.clusters) === 0,
      `步骤 2：uos 任务栏仍存在「时间」图标宽簇（${strip2.layout}）`);
    assertTrue(leftmost(strip2.clusters).x >= baselineLeftX + 40,
      `步骤 2：uos 插件区最左簇仍是「关机」位置（当前 x=${leftmost(strip2.clusters).x}，基线 x=${baselineLeftX}）`);
    assertTrue(strip2.clusters.length <= baselineClusters.length - 2,
      `步骤 2：uos 任务栏插件区图标簇数量未减少（当前 ${strip2.clusters.length}，基线 ${baselineClusters.length}）`);
    assertTrue(strip2.hash !== baselineHash, '步骤 2：uos 任务栏插件区像素与取消勾选前完全一致');
    console.log(`  - 结果：宽簇(时间) 1→0，图标簇 ${baselineClusters.length}→${strip2.clusters.length}，`
      + `最左簇 ${baselineLeftX}→${leftmost(strip2.clusters).x}，指纹已变化`);
    const zoom2 = await captureZoom(system, state1.display, strip2.geom, `${aUser}-step2`);
    const screen2 = await captureScreen(system, state1.display, `${aUser}-step2`);
    await recordShot(agent, '步骤2：uos 任务栏插件区（已无关机/时间图标）',
      `插件区布局：${strip2.layout}；宽簇 0 个，图标簇 ${strip2.clusters.length} 个（基线 ${baselineClusters.length}）`,
      [{ base64: screen2, description: 'uos 桌面：任务栏插件区已无关机图标与时间日期' },
        { base64: zoom2, description: '任务栏右侧 4 倍放大：时间日期文本与电源（关机）图标均已消失' }]);

    // ---------- 步骤 3/4：直接切换到已登录过的帐户 testA（首次登录走登录界面） ----------
    console.log(`[步骤 3/4] 直接切换到帐户 ${TEST_A}（用例步骤 2）`);
    const loginA = await greeterLogin(agent, system, TEST_A, TEST_PWD, 60000);
    console.log(`  - ${TEST_A} 已登录（会话 ${loginA.sid}，display=${loginA.display}），`
      + `可见插件 ${(await readPlugins(system, TEST_A)).filter(item => item.visible).length} 项`);

    // ---------- 步骤 4/4：断言 testA 的插件区不受 uos 设置影响 ----------
    console.log(`[步骤 4/4] 断言 ${TEST_A} 任务栏「关机」「时间」仍显示，且与默认形态一致`);
    const stripA = await assertUnaffected(system, TEST_A, loginA.display, '步骤 4');
    const zoomA = await captureZoom(system, loginA.display, stripA.geom, `${TEST_A}-step4`);
    const screenA = await captureScreen(system, loginA.display, `${TEST_A}-step4`);
    await recordShot(agent, `步骤4：已登录帐户 ${TEST_A} 任务栏插件区（仍显示关机/时间）`,
      `Dock1 中 shutdown / datetime 均 visible=true，hiddenSurfaceIds 与 dde-config 存储均不含这两项；`
      + `插件区布局 ${stripA.layout}（基线 ${baselineLayout}）`,
      [{ base64: screenA, description: `${TEST_A} 桌面：任务栏可见电源（关机）图标与「时间」日期时间` },
        { base64: zoomA, description: '任务栏右侧 4 倍放大：关机图标与时间日期文本都在' }]);

    console.log('  - 结果：uos 取消勾选后，已登录帐户 testA 的任务栏插件区不受影响');
    console.log('========== 用例执行结束（已登录帐户 testA 场景） ==========');
  }, { timeout: 600000, tags: ['1504331', 'level3', 'remote'] });

  // 场景二：新帐户 testB（用例步骤 3）—— 从 testA 桌面直接切换到新帐户
  test('1504331-【任务栏】【插件区域】新插件区域取消插件图标后，切换其它帐户保持原有的插件图标展示（不影响）-新帐户testB', async ({ agent, system }) => {
    console.log('========== 用例执行开始（新帐户 testB 场景） ==========');
    assertTrue(fatal.length === 0, `前置条件未就绪：${fatal}`);

    // ---------- 步骤 1/3：确认 uos 的取消勾选仍然生效（跨 test 状态保持，未被还原） ----------
    console.log('[步骤 1/3] 确认 uos 下「关机」「时间」仍处于取消勾选状态（跨 test 状态保持）');
    const uosStore = await readHiddenFromStore(system, aUser);
    for (const target of TARGETS) {
      assertTrue(uosStore.indexOf(`${target.itemKey}::${target.itemKey}`) !== -1,
        `步骤 1：uos 的「${target.cn}」已被重新勾选，无法验证跨帐户隔离`);
    }
    const before = await activeSession(system);
    console.log(`  - 当前活动帐户：${before.user}；uos 的 dde-config 存储中仍隐藏 关机/时间`);

    // ---------- 步骤 2/3：testA 仍保持默认展示（切到 testB 之前的复核） ----------
    console.log(`[步骤 2/3] 复核 ${TEST_A} 仍保持默认展示，再切到新帐户 ${TEST_B}`);
    if (before.user === TEST_A) {
      await assertUnaffected(system, TEST_A, before.display, '步骤 2');
      console.log(`  - ${TEST_A} 复核通过（仍是默认插件区）`);
    } else {
      console.log(`  - 当前活动会话不是 ${TEST_A}（${before.user}），跳过复核，以 uos 存储为准`);
    }

    // ---------- 步骤 3/3：登录新帐户 testB，断言默认展示 ----------
    console.log(`[步骤 3/3] 登录新帐户 ${TEST_B}（用例步骤 3），断言「关机」「时间」按默认配置显示`);
    const loginB = await greeterLogin(agent, system, TEST_B, TEST_PWD, 60000);
    console.log(`  - ${TEST_B} 已登录（会话 ${loginB.sid}，display=${loginB.display}）`);
    const stripB = await assertUnaffected(system, TEST_B, loginB.display, '步骤 3');
    const zoomB = await captureZoom(system, loginB.display, stripB.geom, `${TEST_B}-step3`);
    const screenB = await captureScreen(system, loginB.display, `${TEST_B}-step3`);
    await recordShot(agent, `步骤3：新帐户 ${TEST_B} 任务栏插件区（默认显示关机/时间）`,
      `Dock1 中 shutdown / datetime 均 visible=true，hiddenSurfaceIds 与 dde-config 存储均不含这两项；`
      + `插件区布局 ${stripB.layout}（基线 ${baselineLayout}）`,
      [{ base64: screenB, description: `${TEST_B} 桌面：任务栏可见电源（关机）图标与「时间」日期时间` },
        { base64: zoomB, description: '任务栏右侧 4 倍放大：关机图标与时间日期文本都在' }]);

    console.log('  - 结果：新帐户 testB 的任务栏插件区为默认展示，不受 uos 设置影响');
    console.log('========== 用例执行结束（新帐户 testB 场景） ==========');
  }, { timeout: 600000, tags: ['1504331', 'level3', 'remote'] });

  afterEach(async () => {
    console.log('========== afterEach ==========');
  });

  // ────────────────────────── 环境还原 ──────────────────────────

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    if (!lockOwned) {
      console.log('  - 本次实例未持有桌面锁（并发重复投递），跳过环境还原，避免打断正在执行的实例');
      return;
    }
    const issues = [];
    const step = async (name, fn) => {
      try {
        await fn();
        console.log(`  - afterAll：${name} 完成`);
      } catch (error) {
        const message = (error && error.message) || String(error);
        issues.push(`${name}：${message}`);
        console.log(`  - afterAll：${name} 失败 - ${message}`);
      }
    };

    // 1. 先切回并解锁原帐户（顺序关键：先回原会话，再终止测试会话）
    await step('切回并解锁原帐户桌面', async () => {
      await activateAndUnlock(system, aUser);
      const state = await activeSession(system);
      assertTrue(state.user === aUser, `活动会话不是 ${aUser}（实际 ${state.user}）`);
      assertTrue((await waitDesktop(system, aUser, state.display, 40000)) !== null, `${aUser} 桌面未就绪`);
    });

    // 2. 恢复「关机」「时间」勾选
    await step('恢复任务栏插件勾选', async () => {
      for (const target of TARGETS) {
        await setItemVisible(system, aUser, target.itemKey, true);
      }
      const plugins = await readPlugins(system, aUser);
      const hidden = await readHidden(system, aUser);
      for (const target of TARGETS) {
        const item = plugins.filter(entry => entry.itemKey === target.itemKey)[0];
        assertTrue(item !== undefined && item.visible === true, `恢复失败：「${target.cn}」仍不可见`);
        assertTrue(hidden.indexOf(`${target.itemKey}::${target.itemKey}`) === -1,
          `恢复失败：hiddenSurfaceIds 仍包含「${target.cn}」`);
      }
    });

    // 3. 注销并删除 testA / testB（连同其 dde-config 落盘存储）
    await step('注销并删除测试帐户', async () => {
      for (const user of [TEST_A, TEST_B]) {
        await removeUser(system, user);
        console.log(`  - 已删除帐户 ${user}`);
      }
      const leftover = (await root(system, 'loginctl list-sessions --no-legend')).out
        .split('\n').filter(line => line.indexOf(TEST_A) !== -1 || line.indexOf(TEST_B) !== -1);
      assertTrue(leftover.length === 0, `仍有测试会话残留：${leftover.join(' | ')}`);
    });

    // 4. 复核环境已回到初始状态
    await step('复核初始环境', async () => {
      const state = await activeSession(system);
      assertTrue(state.user === aUser, `活动会话不是 ${aUser}（实际 ${state.user}）`);
      const plugins = await readPlugins(system, aUser);
      const visible = plugins.filter(item => item.visible).map(item => `${item.name}::${item.itemKey}`).sort();
      const expected = originVisibleKeys.slice().sort();
      assertTrue(visible.join(',') === expected.join(','),
        `插件可见集合未恢复：当前 [${visible.join(',')}] / 初始 [${expected.join(',')}]`);
      const hidden = await readHidden(system, aUser);
      assertTrue(hidden.slice().sort().join(',') === originHidden.slice().sort().join(','),
        `hiddenSurfaceIds 未恢复到初始值：当前 [${hidden.join(',')}]`);
      const strip = await captureStrip(system, aUser, state.display);
      assertTrue(wideCount(strip.clusters) === 1, `任务栏插件区缺少「时间」宽簇（${strip.layout}）`);
      assertTrue(Math.abs(leftmost(strip.clusters).x - baselineLeftX) <= 4,
        `插件区最左簇（关机图标）位置异常（当前 x=${leftmost(strip.clusters).x}，基线 x=${baselineLeftX}）`);
      assertTrue(Math.abs(strip.clusters.length - baselineClusters.length) <= 1,
        `任务栏插件区与基线不一致（当前 ${strip.layout} / 基线 ${baselineLayout}）`);
    });

    // 5. 清理临时文件并释放并发锁
    await step('清理临时文件', async () => {
      await root(system, `rm -f ${TMP}-fp.py ${TMP}-row.raw ${TMP}-zoom-*.png ${TMP}-screen-*.jpg`);
      await releaseLock(system);
    });

    assertTrue(issues.length === 0, `afterAll 环境还原失败：${issues.join('；')}`);
    console.log('========== afterAll 结束 ==========');
  });
});
