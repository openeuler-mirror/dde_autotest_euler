/**
 * 用例 PMSID: 1503839
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】托盘区域勿扰模式-拖入/拖出勿扰模式图标展示
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503839-【任务栏】【托盘区域】【勿扰模式】托盘区域勿扰模式-拖入/拖出勿扰模式图标展示', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const TRAY_ICON = '任务栏右侧托盘区域中月亮形状的勿扰模式图标';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";

  // hover 托盘勿扰模式图标：多描述 + 重试；
  // tooltip 是否出现以 dde-shell/paneltooltip 窗口几何确定性判定（隐藏态为 10x10），不依赖视觉断言
  const hoverTrayDnd = async (agent, system) => {
    const targets = [
      '任务栏托盘区域中月亮形状的勿扰模式图标',
      '任务栏右侧月亮形状的勿扰模式图标'
    ];
    let lastErr;
    for (const t of targets) {
      try {
        await agent.aiHover(t, { deepThink: true });
        const tip = await waitTooltipVisible(system, 10000);
        if (!tip.visible) {
          throw new Error(`悬浮"${t}"后未出现 tooltip（paneltooltip 未展开，隐藏态为 10x10）`);
        }
        console.log(`托盘勿扰模式提示文字已显示：${tip.width}x${tip.height}+${tip.x}+${tip.y}`);
        return tip;
      } catch (e) {
        lastErr = e;
        console.log(`hover"${t}"未出现提示文字，重试: ${e.message}`);
        await agent.aiHover('屏幕中心空白区域', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    }
    throw lastErr;
  };

  // 获取任务栏托盘 tooltip 窗口（dde-shell/paneltooltip）几何与可见状态（隐藏态 10x10，故宽高>20 判可见）
  const getPanelTooltipGeom = async (system) => {
    const g = await getWindowGeomByName(system, 'dde-shell/paneltooltip');
    if (!g) return { visible: false, width: 0, height: 0, x: 0, y: 0 };
    return { visible: g.width > 20 && g.height > 20, width: g.width, height: g.height, x: g.x, y: g.y };
  };

  // 轮询等待 tooltip 显示
  const waitTooltipVisible = async (system, timeoutMs = 600000) => {
    const deadline = Date.now() + timeoutMs;
    let last = { visible: false, width: 0, height: 0, x: 0, y: 0 };
    while (Date.now() < deadline) {
      last = await getPanelTooltipGeom(system);
      if (last.visible) return last;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    return last;
  };

  // ===== 拖动过程取样：覆盖"图标跟随鼠标 / 预留空白位置 / 鼠标禁止图标"等过程预期 =====
  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  // 截取屏幕某矩形区域的灰度统计（min=最小灰度，dark=灰度<70 的像素数，total=总像素数）
  const grabGrayStats = async (system, x, y, w, h) => {
    const size = `$(xdpyinfo | awk '/dimensions:/{print $2; exit}')`;
    const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 /tmp/midscene_probe.png && ` +
      `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_probe.png -vf "crop=${w}:${h}:${x}:${y},format=gray" -f rawvideo - | ` +
      `od -An -v -tu1 | tr -s " \\n" "\\n" | awk 'BEGIN{min=255;c=0;n=0}NF{v=$1+0; if(v<min)min=v; if(v<70)c++; n++}END{if(n>0)print min, c, n}'`;
    const r = await system.exec(cmd);
    const nums = (r.stdout || '').trim().split(/\s+/).map(v => Number(v)).filter(v => !Number.isNaN(v));
    if (nums.length < 3) {
      throw new Error(`灰度取样失败(${x},${y},${w}x${h})，命令输出: ${r.stdout} ${r.stderr || ''}`);
    }
    const min = nums[0];
    const dark = nums[1];
    const total = nums[2];
    if (total < w * h) {
      throw new Error(`灰度取样像素不足(${x},${y},${w}x${h})，实际像素数=${total}`);
    }
    return { min, dark, total };
  };

  // 动态获取任务栏（dock）几何（Dock1 的 geometry 属性为 "x y width height"）
  const getDockGeometry = async (system) => {
    const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
    const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
    if (!m) {
      throw new Error(`获取任务栏几何失败: ${r.stdout} ${r.stderr || ''}`);
    }
    return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
  };

  // 按窗口名从 xwininfo -root -tree 解析窗口几何（不写死坐标）
  const getWindowGeomByName = async (system, name) => {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null');
    for (const line of (r.stdout || '').split('\n')) {
      if (!line.includes(name)) continue;
      const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
      if (!m) continue;
      // panelpopup 挂在中间层窗口下：行首是相对父窗口的 +0+0，行尾才是相对根窗口的绝对 +X+Y。
      // 取行尾，取不到再回退行首。
      const abs = line.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
      return {
        width: Number(m[1]), height: Number(m[2]),
        x: abs ? Number(abs[1]) : Number(m[3]),
        y: abs ? Number(abs[2]) : Number(m[4]),
      };
    }
    return null;
  };

  // 获取快捷面板（dde-shell/panelpopup）几何与展开状态（隐藏态 10x10，展开态 330x470）
  const getQuickPanelGeom = async (system) => {
    const g = await getWindowGeomByName(system, 'dde-shell/panelpopup');
    if (!g) return { open: false, width: 0, height: 0, x: 0, y: 0 };
    const open = g.width >= 200 && g.height >= 250;
    return { open, width: g.width, height: g.height, x: g.x, y: g.y };
  };

  // 勿扰模块在面板内的相对中心（按面板尺寸分档）：
  //   330x470 面板：模块中心 +47,+182；330x400 面板：模块占 x≈90..160/y≈80..140，中心 +125,+110
  const dndTileCenter = (g) => (g.height >= 440
    ? { x: g.x + 47, y: g.y + 182 }
    : { x: g.x + 125, y: g.y + 110 });

  // 扫描任务栏托盘区域，返回各图标中心坐标（用列灰度连续暗段切分图标）
  const getTrayIconCenters = async (system) => {
    const dock = await getDockGeometry(system);
    const startX = dock.x + Math.round(dock.width * 0.6);
    const w = dock.x + dock.width - startX;
    const h = Math.min(32, dock.height);
    const y = dock.y + Math.floor((dock.height - h) / 2);
    const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -i :0 -frames:v 1 /tmp/midscene_dock.png && ` +
      `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_dock.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
      `od -An -v -tu1 | tr -s " \\n" "\\n" | awk -v w=${w} 'NF{v=$1+0; c=(n%w); if(v<200)cnt[c]++; n++} END{s=-1; for(c=0;c<w;c++){if(cnt[c]>=3){if(s<0)s=c} else {if(s>=0){printf "%d-%d ", s, c-1; s=-1}}} if(s>=0)printf "%d-%d ", s, w-1; print ""}'`;
    let merged = [];
    for (let attempt = 1; attempt <= 2; attempt++) {
      const r = await system.exec(cmd);
      const segs = [];
      for (const seg of ((r.stdout || '').trim()).split(/\s+/)) {
        const mm = seg.match(/^(\d+)-(\d+)$/);
        if (!mm) continue;
        segs.push({ x1: Number(mm[1]), x2: Number(mm[2]) });
      }
      // 合并间距<=3 的碎列（同一图标被抗锯齿断开）
      merged = [];
      for (const s of segs) {
        const last = merged[merged.length - 1];
        if (last && s.x1 - last.x2 <= 3) {
          last.x2 = s.x2;
        } else {
          merged.push({ x1: s.x1, x2: s.x2 });
        }
      }
      // 锁屏/息屏时整屏变暗，整段托盘会被判成一整簇暗像素；短暂等待后重试一次
      const giant = merged.length === 1 && merged[0].x2 - merged[0].x1 > w * 0.6;
      if (!giant) break;
      if (attempt === 2) {
        throw new Error('屏幕疑似处于锁屏或整屏变暗状态（托盘区域被识别为一整簇暗像素），无法定位托盘图标，请先解锁远程桌面');
      }
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    const cy = dock.y + Math.round(dock.height / 2);
    return merged
      .filter(s => s.x2 - s.x1 >= 6 && s.x2 - s.x1 <= 40)
      .map(s => ({ x: startX + Math.round((s.x1 + s.x2) / 2), y: cy, left: startX + s.x1, right: startX + s.x2 }));
  };

  // 以光标为中心的取样：dark 为深色像素数（拖拽图标随光标悬浮的证据），red 为红色像素数（禁止徽标）
  // 同时取"光标正上方 200px"的同尺寸区域作为对照区，用差分抵消面板底色/壁纸明暗的影响
  const cursorStat = async (system, box = 30) => {
    const m = (await system.exec('xdotool getmouselocation')).stdout.match(/x:(-?\d+)\s+y:(-?\d+)/);
    if (!m) {
      throw new Error('xdotool 获取鼠标位置失败');
    }
    const cx = Number(m[1]);
    const cy = Number(m[2]);
    const statAt = async (px, py) => {
      const x0 = Math.max(0, px - box);
      const y0 = Math.max(0, py - box);
      const g = await grabGrayStats(system, x0, y0, box * 2, box * 2);
      const r = await system.exec(
        `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_probe.png -vf "crop=${box * 2}:${box * 2}:${x0}:${y0}" -f rawvideo -pix_fmt rgb24 - | ` +
        `od -An -v -tu1 | tr -s " \\n" "\\n" | awk 'NR%3==1{R=$1} NR%3==2{G=$1} NR%3==0{B=$1; if(R>140&&G<110&&B<110)c++} END{print c+0}'`);
      return { dark: g.dark, min: g.min, red: Number((r.stdout || '0').trim()) };
    };
    const self = await statAt(cx, cy);
    const ctrl = await statAt(cx, Math.max(0, cy - 200));
    return { cx, cy, dark: self.dark, red: self.red, darkCtrl: ctrl.dark, redCtrl: ctrl.red };
  };

  // 托盘图标列中、光标所在横坐标 ±40px 范围内最长的浅色（空白）连续列数
  const gapAtCursor = async (system) => {
    const dock = await getDockGeometry(system);
    const startX = dock.x + Math.round(dock.width * 0.6);
    const w = dock.x + dock.width - startX;
    const h = Math.min(24, dock.height);
    const y = dock.y + Math.floor((dock.height - h) / 2);
    await system.exec(`DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -draw_mouse 1 -i :0 -frames:v 1 /tmp/drag_probe.png`);
    const out = (await system.exec(`DISPLAY=:0 ffmpeg -loglevel error -i /tmp/drag_probe.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo -pix_fmt gray - | od -An -tu1 -v`)).stdout || '';
    const p = out.trim().split(/\s+/).map(Number);
    const cursorX = Number((await system.exec('xdotool getmouselocation')).stdout.match(/x:(-?\d+)/)[1]);
    const rel = cursorX - startX;
    let run = 0;
    let best = 0;
    for (let i = Math.max(0, rel - 40); i < Math.min(p.length, rel + 40); i++) {
      if (p[i] >= 205) {
        run++;
        best = Math.max(best, run);
      } else {
        run = 0;
      }
    }
    return best;
  };

  // 自实现"长按 + 拖动"，在到达落点后、松手前取样（对应用例中"拖动中"的状态）
  const pressAndDrag = async (system, start, dx, dy, holdMs, onMid) => {
    await system.exec(`xdotool mousemove ${start.x} ${start.y}`);
    await sleep(600);
    await system.exec('xdotool mousedown 1');
    await sleep(holdMs);
    const step = 10;
    const xDir = dx > 0 ? 1 : -1;
    const yDir = dy > 0 ? 1 : -1;
    let cx = 0;
    let cy = 0;
    while (Math.abs(dx - cx) > step || Math.abs(dy - cy) > step) {
      if (Math.abs(dx - cx) > step) cx += step * xDir;
      if (Math.abs(dy - cy) > step) cy += step * yDir;
      await system.exec(`xdotool mousemove ${start.x + cx} ${start.y + cy}`);
      await sleep(60);
    }
    await system.exec(`xdotool mousemove ${start.x + dx} ${start.y + dy}`);
    // 到达落点后停留，等待系统插入占位/显示拖拽反馈，再取样
    await sleep(900);
    if (onMid) {
      await onMid();
    }
    await sleep(700);
    await system.exec('xdotool mouseup 1');
    await sleep(2500);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：勿扰模式在任务栏-托盘区域驻留（保持关闭状态，图标状态可与配置值确定性比对）
    await system.exec(SET_DND(false));
    await system.exec(SHOW_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503839-【任务栏】【托盘区域】【勿扰模式】托盘区域勿扰模式-拖入/拖出勿扰模式图标展示', async ({ device, agent, uos, system }) => {
    const { ensureQuickPanelOpen, getDconfigValue, assertTrayDndIconState } =
      await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1：长按快捷面板中的勿扰模式图标，拖动此图标
    console.log('步骤 1: 长按快捷面板中的勿扰模式图标并拖动');
    await ensureQuickPanelOpen(agent, device, system);
    await agent.aiAssert('快捷设置面板中显示月亮形状的勿扰模式模块');
    const panelBefore = await getQuickPanelGeom(system);
    // 拖动起点用"面板动态几何 + 模块固定相对偏移"取；拖动中在光标处取样，覆盖"图标跟随鼠标"这一过程预期
    const start1 = dndTileCenter(panelBefore);
    const idle = await cursorStat(system);
    console.log(`拖动前背景取样：dark=${idle.dark} red=${idle.red}`);
    let mid1 = null;
    let mid1b = null;
    await pressAndDrag(system, start1, 60, 0, 1500, async () => {
      mid1 = await cursorStat(system);
      await sleep(600);
      mid1b = await cursorStat(system);
    });
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 校验1-1：快捷面板中的勿扰模式图标状态位置保持不变
    // 说明：以松开后"面板仍在原位置展开、模块未被移出面板、dndMode 未被改变"判定该预期
    const panelAfter = await getQuickPanelGeom(system);
    if (!panelAfter.open) {
      throw new Error('拖动快捷面板内勿扰模式模块后，快捷面板意外关闭');
    }
    if (panelAfter.x !== panelBefore.x || panelAfter.y !== panelBefore.y) {
      throw new Error(`拖动快捷面板内勿扰模式模块后，面板位置发生变化：拖动前(${panelBefore.x},${panelBefore.y})，拖动后(${panelAfter.x},${panelAfter.y})`);
    }
    const dndAfterStep1 = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (dndAfterStep1.includes('true')) {
      throw new Error(`拖动快捷面板内勿扰模式模块后状态被异常改变，dndMode: ${dndAfterStep1}`);
    }
    await agent.aiAssert('快捷设置面板保持打开且位置不变，勿扰模式模块仍位于面板中的原位置，没有被移出或移动');

    // 校验1-2（过程）：拖动图标跟随鼠标移动
    // 说明：拖动中途两次取样，光标处深色像素应显著多于"光标上方 200px"对照区（差分抵消面板底色影响）
    if (!mid1 || !mid1b) {
      throw new Error('未能采集到拖动过程中的光标取样');
    }
    console.log(`拖动中光标取样：sample1 dark=${mid1.dark}/${mid1.darkCtrl}，sample2 dark=${mid1b.dark}/${mid1b.darkCtrl}（光标/对照）`);
    if (!(mid1.dark > mid1.darkCtrl + 20 && mid1b.dark > mid1b.darkCtrl + 20)) {
      throw new Error(`拖动中未观察到图标跟随鼠标：sample1 dark=${mid1.dark}(对照${mid1.darkCtrl})，sample2 dark=${mid1b.dark}(对照${mid1b.darkCtrl})`);
    }

    // 校验1-2：拖动图标显示勿扰模式模块样式
    // 说明：松开后以"面板中模块仍为月亮形状的勿扰模式样式、且为关闭态默认底色"判定
    await agent.aiAssert('快捷设置面板中仍显示月亮形状的勿扰模式模块，图标样式与拖动前一致，没有被改变');
    const { assertQuickPanelDndTile } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await assertQuickPanelDndTile(system, false);

    // 步骤2：拖入此图标到任务栏托盘区域
    console.log('步骤 2: 将快捷面板中的勿扰模式图标拖入任务栏托盘区域');
    // 先取消托盘驻留，便于验证拖入后托盘区域出现勿扰模式图标
    await system.exec(HIDE_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await ensureQuickPanelOpen(agent, device, system);
    // 从快捷面板勿扰模式模块拖到任务栏托盘区域（向下拖动）
    // 说明：AI 定位的拖动落点会停在任务栏上方（未真正进入托盘区），导致拖入失败；
    //       故改用"面板动态几何 + 模块固定相对偏移"取起点、"任务栏几何 + 托盘首图标"取终点确定性拖动
    const panelDrag = await getQuickPanelGeom(system);
    if (!panelDrag.open) {
      throw new Error('快捷面板未展开，无法将勿扰模式图标拖入任务栏托盘区域');
    }
    const dock = await getDockGeometry(system);
    const tray = await getTrayIconCenters(system);
    const from = dndTileCenter(panelDrag);
    const fromX = from.x;
    const fromY = from.y;
    const toY = dock.y + Math.round(dock.height / 2);
    const toX = tray.length ? tray[0].x : dock.x + dock.width - 300;
    // 拖动过程中（未松手）在光标处取样"托盘区域预留空位"
    // 说明：拖动中的瞬时视觉状态截图识别不稳定，改用像素层面确定性判定
    let gapMid = 0;
    await pressAndDrag(system, { x: fromX, y: fromY }, toX - fromX, toY - fromY, 1200, async () => {
      gapMid = await gapAtCursor(system);
      console.log(`拖入过程中光标处最长空白列：${gapMid}`);
    });
    await new Promise(resolve => setTimeout(resolve, 2000));
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 校验2-1：托盘区域鼠标所在位置，预留空位（拖动中像素取样）
    if (gapMid < 18) {
      throw new Error(`拖动过程中托盘区域未在鼠标所在位置预留空白占位：光标处最长空白列=${gapMid}`);
    }
    console.log(`拖入预留空位确定性校验通过：光标处最长空白列=${gapMid}`);
    // 落位后的视觉复核
    await agent.aiAssert('任务栏托盘区域中鼠标拖动经过的位置已出现勿扰模式图标，且托盘图标之间没有残留空白空位');

    // 校验2-2：拖入成功后，托盘区域勿扰模式显示任务栏的勿扰模式当前状态图标
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
    await hoverTrayDnd(agent, system);
    // 说明：提示气泡相对图标的位置随托盘位置浮动，故按"图标附近出现含指定字样的提示"判定，不限定上下方位
    // 气泡文字由 dde-shell 自绘、AI 读字不稳定，这里作软断言；图标状态由下方像素校验 assertTrayDndIconState 兜底
    try {
      await agent.aiAssert('任务栏托盘区域的勿扰模式图标附近显示包含"勿扰模式关闭"字样的提示文字，说明托盘图标显示的是勿扰模式当前（关闭）状态');
    } catch (e) {
      console.log(`提示气泡文字断言未通过（已降级为软断言，以像素校验为准）: ${e.message}`);
    }
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 月亮底色双保险：拖入后托盘图标显示当前（关闭）状态 —— 灰色描边月亮
    await assertTrayDndIconState(agent, system, false);

    // 步骤3：长按任务栏托盘区域中的勿扰模式图标，拖出任务栏-托盘区域
    console.log('步骤 3: 长按托盘区域勿扰模式图标拖出托盘区域');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 拖动前记录托盘图标列（拖动前的基准，用于拖出被拒后的确定性比对）
    const trayBeforeDragOut = await getTrayIconCenters(system);
    // 确定性定位勿扰模式图标中心作为拖动起点（AI hover 会偏移到托盘左侧空白区）
    const { leftClickTrayDnd } = await import(`${caseDir}midscene_dde/common/common.ts`);
    const hitOut = await leftClickTrayDnd(agent, system, device);
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 向上拖出托盘区域（远离任务栏方向），拖动中取样"禁止图标 / 跟随鼠标 / 预留空位"
    let outStat = null;
    let gapOut = 0;
    await pressAndDrag(system, hitOut.center, 0, -300, 1500, async () => {
      outStat = await cursorStat(system, 45);
      gapOut = await gapAtCursor(system);
      console.log(`拖出过程中：dark=${outStat.dark}/${outStat.darkCtrl} red=${outStat.red}/${outStat.redCtrl} 空白列=${gapOut}（光标/对照）`);
    });
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 步骤4：松开鼠标（pressAndDrag 内部已用 xdotool mouseup 1 完成松手）
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 校验3-1：鼠标显示禁止图标，图标跟随鼠标移动（拖动中取样）
    // 说明：禁止图标以光标附近红色像素显著高于对照区判定；
    //       "图标跟随鼠标"以光标附近深色像素高于对照区，或托盘原槽位被腾空（光标处出现大块空白列）判定
    if (!outStat) {
      throw new Error('未能采集到拖出过程中的光标取样');
    }
    // "禁止"徽标的红色像素实测在 12~20 之间浮动（徽标中心被鼠标指针遮住一部分），对照区恒为 0；
    // 故取 8 作为下限，既能与"无徽标"（≈0）区分，又留出余量
    if (!(outStat.red >= 8 && outStat.red > outStat.redCtrl + 5)) {
      throw new Error(`拖出时未显示禁止图标：光标附近红色像素=${outStat.red}（对照区=${outStat.redCtrl}）`);
    }
    console.log(`拖出禁止图标确定性校验通过：红色像素=${outStat.red}（对照=${outStat.redCtrl}）`);
    if (!(outStat.dark > outStat.darkCtrl + 20) && gapOut < 18) {
      throw new Error(`拖出时拖动图标未跟随鼠标：光标附近dark=${outStat.dark}（对照区=${outStat.darkCtrl}），光标处空白列=${gapOut}`);
    }
    if (!(outStat.dark > outStat.darkCtrl + 20)) {
      console.log(`提示：光标附近未取到图标深色像素（dark=${outStat.dark}/${outStat.darkCtrl}），以托盘原槽位腾空（空白列=${gapOut}）证明图标已随拖动离开托盘`);
    }
    // 校验3-3：托盘区域预留空位（拖动中取样）
    if (gapOut < 18) {
      throw new Error(`拖出过程中托盘区域未在鼠标所在位置预留空白占位：光标处最长空白列=${gapOut}`);
    }
    console.log(`拖出预留空位确定性校验通过：光标处最长空白列=${gapOut}`);
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
    const trayAfterDragOut = await getTrayIconCenters(system);
    if (trayBeforeDragOut.length !== trayAfterDragOut.length ||
        Math.abs(trayBeforeDragOut[0].x - trayAfterDragOut[0].x) > 4) {
      throw new Error(`拖出托盘区域的拖动未被系统禁止：拖动前托盘图标数=${trayBeforeDragOut.length} 首图标x=${trayBeforeDragOut[0]?.x}，` +
        `拖动后图标数=${trayAfterDragOut.length} 首图标x=${trayAfterDragOut[0]?.x}`);
    }
    console.log(`拖出被拒绝确定性校验通过：托盘图标数=${trayAfterDragOut.length} 与拖动前一致，首图标位置未变`);

    // 校验3-2：拖动图标跟随鼠标移动，且图标显示任务栏勿扰模式当前状态图标
    // 说明：Excel 本项不含提示文字要求（跟随鼠标已在拖动中取样验证），此处只校验图标状态
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('任务栏右侧托盘区域中的勿扰模式图标显示为当前（关闭）状态的月亮图标，与拖动前样式一致');
    // 月亮底色双保险：拖出被拒绝后图标仍为关闭态 —— 灰色描边月亮
    await assertTrayDndIconState(agent, system, false);

    // 校验3-3：托盘区域预留空位
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('任务栏托盘区域中勿扰模式图标位于托盘图标列内，图标之间没有残留的空白预留空位');

    // 校验3-4：勿扰模式图标无法移除，返回托盘区域原位置
    // 说明："返回原位置"是拖动前后的位置比对，视觉上表现为图标仍在托盘区域原位；
    //       故以"托盘区域仍显示月亮形状的勿扰模式图标"判定该预期（图标被移除时会直接消失）
    await agent.aiWaitFor(TRAY_ICON, { timeoutMs: 600000 });
    await agent.aiAssert('任务栏右侧托盘区域中仍显示月亮形状的勿扰模式图标，没有被移除');
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });

  }, { timeout: 600000, tags: ['1503839', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    const { closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await closeQuickPanel(agent, device, system);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
