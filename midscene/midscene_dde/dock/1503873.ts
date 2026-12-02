/**
 * 用例 PMSID: 1503873
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-托盘内移动图标
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503873-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-托盘内移动图标', () => {
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";
  // 从 Dock1 插件列表解析"勿扰模式"当前是否在托盘区域驻留（true/false）
  const GET_TRAY_VISIBLE = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 plugins | grep -oP '\"dnd-mode-key\".*?\\.svg\"\\s+\\K(true|false)'";

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  // 轮询等待托盘区域"勿扰模式"驻留状态达到期望值
  const waitTrayVisible = async (system, expected, timeoutMs = 600000) => {
    const start = Date.now();
    let last = null;
    while (Date.now() - start < timeoutMs) {
      const out = (await system.exec(GET_TRAY_VISIBLE)).stdout || '';
      last = out.trim();
      if (last === String(expected)) return;
      await sleep(1000);
    }
    throw new Error(`任务栏托盘勿扰模式驻留状态校验超时，期望 visible=${expected}，实际=${last}`);
  };

  // 通过 wmctrl 取任务栏窗口几何，托盘区 = dock 最右 20% 的条带（适配任意分辨率与 dock 位置）
  const getTrayRect = async (system) => {
    const out = (await system.exec('wmctrl -lG')).stdout || '';
    const line = out.split('\n').find(item => item.includes('org.deepin.ds.dock'));
    if (!line) throw new Error(`未找到任务栏窗口: ${out}`);
    const p = line.trim().split(/\s+/);
    const dockX = parseInt(p[2], 10);
    const dockY = parseInt(p[3], 10);
    const dockW = parseInt(p[4], 10);
    const dockH = parseInt(p[5], 10);
    return { x: Math.round(dockX + dockW * 0.78), y: Math.round(dockY + dockH * 0.25), w: Math.round(dockW * 0.15), h: Math.round(dockH * 0.5) };
  };

  // 截取任务栏右侧托盘图标区域的列灰度剖面。
  // moveAway=true 时先把鼠标移到屏幕左上角 (0,0)，避免悬停高亮/提示气泡影响取样；拖动过程中必须传 false（保持按住状态）
  const captureTrayProfile = async (system, moveAway = true) => {
    const rect = await getTrayRect(system);
    // 先抓整屏再 crop，ffmpeg 的 -video_size 必须等于屏幕实际分辨率
    const dim = (await system.exec('xdpyinfo | awk \'/dimensions:/{print $2;exit}\'')).stdout.trim();
    if (moveAway) {
      await system.exec('xdotool mousemove 0 0');
      await sleep(500);
    }
    await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${dim} -i :0 -frames:v 1 /tmp/tray_probe.png`);
    const out = (await system.exec(`ffmpeg -loglevel error -i /tmp/tray_probe.png -vf "crop=${rect.w}:${rect.h}:${rect.x}:${rect.y},scale=${rect.w}:1,format=gray" -f rawvideo -pix_fmt gray - | od -An -tu1 -v`)).stdout || '';
    return out.trim().split(/\s+/).map(Number);
  };

  // 统计托盘图标带：深色列数（图标像素量）、图标带内最大空白列数（用于判定"预留空白位置/残留空白"）
  const trayStats = (profile) => {
    let dark = 0;
    let first = 0;
    let last = 0;
    let maxGap = 0;
    let run = 0;
    for (let i = 0; i < profile.length; i++) {
      if (profile[i] < 205) {
        dark++;
        if (first === 0) first = i + 1;
        last = i + 1;
        if (run > maxGap) maxGap = run;
        run = 0;
      } else if (first > 0) {
        run++;
      }
    }
    return { dark, first, last, maxGap };
  };

  // 窗口数量：用于判定"是否弹出了图标面板/菜单等新窗口"
  const getWindowCount = async (system) => {
    const out = (await system.exec('wmctrl -l | wc -l')).stdout || '0';
    return Number(out.trim());
  };

  // 自实现"长按 + 拖动"，便于在拖动过程中（松手前）截屏校验"预留空白位置"
  // 起点由托盘图标扫描结果传入（不用 AI 定位：AI hover 会偏移到托盘左侧空白区，实测鼠标落到了屏幕左上角）
  // onMid 会在位移 60% 处触发一次，用于采集"拖动中"托盘剖面
  // dx 由调用方按"一个槽位宽"传入，避免硬编码像素
  const pressAndDrag = async (start, dx, dy, holdMs, system, onMid) => {
    const sx = start.x;
    const sy = start.y;
    await system.exec(`xdotool mousemove ${sx} ${sy}`);
    await sleep(600);
    await system.exec('xdotool mousedown 1');
    await sleep(holdMs);
    const step = Math.max(6, Math.round(Math.abs(dx) / 10)); // 步长取位移的 1/10，至少 6px
    const total = Math.max(Math.abs(dx), Math.abs(dy));
    const xDir = dx > 0 ? 1 : -1;
    const yDir = dy > 0 ? 1 : -1;
    let cx = 0;
    let cy = 0;
    let midDone = false;
    while (Math.abs(dx - cx) > step || Math.abs(dy - cy) > step) {
      if (Math.abs(dx - cx) > step) cx += step * xDir;
      if (Math.abs(dy - cy) > step) cy += step * yDir;
      await system.exec(`xdotool mousemove ${sx + cx} ${sy + cy}`);
      await sleep(60);
      if (!midDone && onMid && Math.abs(cx) >= total * 0.6) {
        midDone = true;
        await onMid();
      }
    }
    await system.exec(`xdotool mousemove ${sx + dx} ${sy + dy}`);
    await sleep(300);
    if (!midDone && onMid) {
      midDone = true;
      await onMid();
    }
    await system.exec('xdotool mouseup 1');
    await sleep(2500);
    return { sx, sy };
  };

  // 校验托盘残留面板是否已折叠：panelpopup 隐藏态为 10x10，展开态约 330x98
  const waitPanelPopupClosed = async (system, timeoutMs = 600000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const out = (await system.exec('xwininfo -root -tree | grep "panelpopup"')).stdout || '';
      const m = out.match(/(\d+)x(\d+)\+/);
      if (m) {
        const w = parseInt(m[1], 10);
        const h = parseInt(m[2], 10);
        if (w <= 10 && h <= 10) return;
      }
      await sleep(500);
    }
  };

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：勿扰模式在任务栏插件区域（托盘区域）驻留
    await system.exec(SET_DND(false));
    // 先移除再驻留，强制托盘重新展开（若已是驻留态，仅 set 1 不会触发托盘展开，月亮图标会藏在展开箭头内）
    await system.exec(HIDE_TRAY);
    await sleep(1500);
    await system.exec(SHOW_TRAY);
    await sleep(3000);
    await waitTrayVisible(system, true);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await sleep(500);
  });

  test('1503873-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-托盘内移动图标', async ({ agent, uos, system, device }) => {
    const { getDconfigValue, leftClickTrayDnd } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);

    // 前置校验：任务栏托盘区域已存在勿扰模式插件图标
    await uos.showDesktop();
    await sleep(1000);
    // 确定性定位勿扰模式图标：扫描托盘图标列 + 逐个左键点击，以"迷你面板弹出且含'勿扰模式设置'"确认命中。
    // 前置重试：托盘偶发未及时展开（实测在 setItemOnDock 1 已生效后托盘 UI 仍可能保持收起态 10 秒以上），
    // 若 leftClickTrayDnd 两轮未命中则强制重新驻留一次再重试。
    let hit;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        hit = await leftClickTrayDnd(agent, system, device);
        break;
      } catch (e) {
        console.log(`第 ${attempt + 1} 次定位勿扰模式图标失败：${e.message}，强制重新驻留后重试`);
        await system.exec(HIDE_TRAY);
        await sleep(2000);
        await system.exec(SHOW_TRAY);
        await sleep(4000);
        await waitTrayVisible(system, true);
      }
    }
    if (!hit) {
      throw new Error('多次定位托盘勿扰模式图标失败');
    }
    const start = hit.center;
    await device.pressKey('Escape');
    await sleep(1500);
    console.log(`勿扰模式图标定位成功: (${start.x},${start.y})，面板尺寸 ${hit.geom.width}x${hit.geom.height}`);
    // 拖动距离：一个槽位宽 ≈ 面板宽的 1/5，避免硬编码像素
    const slotDx = Math.max(20, Math.round(hit.geom.width / 5));

    // 采集拖动前托盘剖面（鼠标保持在托盘内，避免托盘回落到收起态）
    const beforeProfile = await captureTrayProfile(system, false);
    const beforeStats = trayStats(beforeProfile);
    const beforeWindows = await getWindowCount(system);
    console.log(`拖动前托盘状态: ${JSON.stringify(beforeStats)}, 窗口数=${beforeWindows}, 勿扰模式图标中心=(${start.x},${start.y})`);

    // 步骤1：长按托盘区域勿扰模式图标，移动此图标
    // 说明：DDE 托盘内拖动只允许"与相邻插件交换槽位"；勿扰模式图标是插件区最左侧一个，
    //       向左拖会离开可停靠区域（拖动中鼠标旁出现红色禁止徽标、松手后图标回到原位），
    //       故向右拖动约 2 个槽位（实测可换位且不弹面板）
    console.log('步骤 1: 长按勿扰模式图标并向右移动');
    let midProfile = null;
    await pressAndDrag(start, slotDx, 0, 1200, system, async () => {
      // 拖动过程中（未松手）截屏：此时托盘区域应为图标预留空白占位
      midProfile = await captureTrayProfile(system, false);
      const midStats = trayStats(midProfile);
      console.log(`拖动中托盘状态: ${JSON.stringify(midStats)}`);
    });
    if (!midProfile) throw new Error('未能采集到拖动过程中的托盘画面');
    const midStats = trayStats(midProfile);

    // 校验1-1：移动时，托盘区域预留空白位置
    // 说明：图标被"拎起"跟手悬浮后不再占据原槽位，托盘图标带的空白随之变大；
    //       同时悬浮图标与占位阴影叠加会让暗像素总量增加。二者任一成立即视为已预留空白位置。
    //       阈值取相对变化（maxGap 增 30% 或 dark 增 8%），避免硬编码像素阈值。
    const gapGrow = beforeStats.maxGap === 0 ? midStats.maxGap >= 2 : midStats.maxGap >= Math.ceil(beforeStats.maxGap * 1.3);
    const darkGrow = midStats.dark >= Math.ceil(beforeStats.dark * 1.08);
    if (!(gapGrow || darkGrow)) {
      throw new Error(`拖动时托盘区域未预留空白位置：拖动中=${JSON.stringify(midStats)}，拖动前=${JSON.stringify(beforeStats)}`);
    }

    // 步骤2：松开鼠标（pressAndDrag 内部以 xdotool mouseup 完成松手）
    console.log('步骤 2: 松开鼠标');
    await sleep(1500);
    // 松手后鼠标仍停在托盘内，采集落位后的托盘剖面
    const afterProfile = await captureTrayProfile(system, false);
    const afterStats = trayStats(afterProfile);
    const afterWindows = await getWindowCount(system);
    console.log(`松开后托盘状态: ${JSON.stringify(afterStats)}, 窗口数=${afterWindows}`);

    // 校验1-2：不显示图标面板（松开后没有弹出快捷面板/菜单等新窗口）
    // 说明：用例原文"移动时…不显示图标面板"，实测在拖动中（按住未松手）与松手后均无新窗口；
    //       窗口数判定放在松手后，因为按住时截图会占用额外窗口句柄，造成计数干扰。
    if (afterWindows !== beforeWindows) {
      throw new Error(`拖动图标后弹出了额外窗口面板：拖动前窗口数=${beforeWindows}，拖动后窗口数=${afterWindows}`);
    }

    // 校验1-3 / 校验2：位置随图标移动改变，勿扰模式图标移动到预留出的空白位置
    // 说明：松手后托盘仍处于展开态，重新用"左键逐个点击 + 迷你面板文案确认"定位勿扰模式图标，
    //       比对其中心横坐标是否发生显著变化（已换到新槽位），此为确定性校验，不受图标外观相似影响。
    //       位移阈值取槽位宽的一半，避免硬编码像素。
    const afterHit = await leftClickTrayDnd(agent, system, device);
    const afterCenter = afterHit.center;
    await device.pressKey('Escape');
    await sleep(1200);
    console.log(`拖动后勿扰模式图标中心: (${afterCenter.x},${afterCenter.y})，拖动前中心: (${start.x},${start.y})`);
    const minShift = Math.max(5, Math.round(slotDx * 0.4));
    if (Math.abs(afterCenter.x - start.x) < minShift) {
      throw new Error(`拖动后勿扰模式图标位置未改变: 拖动前中心x=${start.x}，拖动后中心x=${afterCenter.x}，最小位移阈值=${minShift}`);
    }

    const stillVisible = ((await system.exec(GET_TRAY_VISIBLE)).stdout || '').trim();
    if (stillVisible !== 'true') {
      throw new Error(`拖动后勿扰模式图标未保留在托盘区域，驻留状态=${stillVisible}`);
    }
    if (afterStats.dark < Math.ceil(beforeStats.dark * 0.9)) {
      throw new Error(`拖动后托盘图标像素量明显减少，图标可能被隐藏: 拖动前=${beforeStats.dark}，拖动后=${afterStats.dark}`);
    }
    if (afterStats.maxGap > Math.ceil(beforeStats.maxGap * 1.5)) {
      throw new Error(`拖动后托盘区域残留空白占位: 拖动前最大空白列=${beforeStats.maxGap}，拖动后最大空白列=${afterStats.maxGap}`);
    }

    // 补充校验：托盘内移动图标不会改变勿扰模式状态（dndMode 仍为 false）
    const dndValue = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (dndValue.includes('true')) {
      throw new Error(`托盘内移动勿扰模式图标后状态被异常改变，当前配置值: ${dndValue}`);
    }

  }, { timeout: 600000, tags: ['1503873', 'level4'] });

  afterEach(async ({ device, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    // 确定性关闭托盘残留面板：panelpopup 折叠为 10x10 才算收起，最多等 5 秒
    for (let i = 0; i < 3; i++) {
      await device.pressKey('Escape');
      await sleep(800);
      await system.exec('xdotool mousemove 0 0');
      await waitPanelPopupClosed(system, 3000);
      const out = (await system.exec('xwininfo -root -tree | grep "panelpopup"')).stdout || '';
      const m = out.match(/(\d+)x(\d+)\+/);
      if (m && parseInt(m[1], 10) <= 10) return;
    }
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await sleep(2000);
    await uos.showDesktop();
  });
});
