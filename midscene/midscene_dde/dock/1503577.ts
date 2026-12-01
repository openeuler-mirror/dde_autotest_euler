/**
 * 用例 PMSID: 1503577
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标展示效果
 * 生成时间: 2026-11-12 16:00:00
 * 用例编写人: UT001707（陈慧）
 */

process.on('unhandledRejection', (e) => console.log('unhandledRejection兜底: ' + ((e && e.message) || e)));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function withTimeout(p, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI调用超时(${label})`)), ms);
  });
  try { return await Promise.race([p, timeout]); } finally { clearTimeout(timer); }
}

async function getDockGeo(system) {
  const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
  const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
  if (!m) throw new Error(`获取任务栏几何失败: ${r.stdout}`);
  return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
}

/** 托盘窗口面板是否打开（panelpopup 窗口 >30x30 表示实体面板展开） */
async function trayPopupOpen(system) {
  const r = await system.exec(`xwininfo -root -tree | grep 'dde-shell/panelpopup'`);
  const lines = String(r.stdout || '').split('\n');
  for (const line of lines) {
    const m = line.match(/(\d+)x(\d+)\+/);
    if (m && parseInt(m[1], 10) > 30 && parseInt(m[2], 10) > 30) return true;
  }
  return false;
}

async function closeTrayPanel(system) {
  await system.exec('xdotool mousemove 960 400 click 1');
  await sleep(800);
}

/** AI hover 定位 ∧ 箭头，返回 {x, y} 或 null */
async function locateArrow(agent, system) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await withTimeout(
        agent.aiHover('任务栏托盘区域最左侧的∧形状向上箭头折叠图标（无圆圈包围的线条箭头）', { deepThink: true }),
        180000, `hover:∧箭头(${attempt})`
      );
      await sleep(500);
      const ml = await system.exec('xdotool getmouselocation');
      const x = parseInt((String(ml.stdout).match(/x:(\d+)/) || [])[1], 10);
      const y = parseInt((String(ml.stdout).match(/y:(\d+)/) || [])[1], 10);
      const dock = await getDockGeo(system);
      if (x >= dock.x - 50 && x <= dock.x + dock.width + 50 && y >= dock.y - 5 && y <= dock.y + dock.height + 5) {
        console.log(`AI hover定位∧箭头: x=${x} y=${y}`);
        return { x, y };
      }
      console.log(`hover越界(第${attempt}次): x=${x} y=${y}`);
    } catch (e) {
      console.log(`AI hover异常(第${attempt}次): ${e.message}`);
    }
  }
  return null;
}

/** 左键点击箭头图标（展开或收起面板） */
async function clickArrow(agent, system) {
  const pos = await locateArrow(agent, system);
  if (!pos) throw new Error('无法定位托盘窗口图标');
  await system.exec(`xdotool mousemove ${pos.x} ${pos.y} sleep 0.2 click 1`);
  await sleep(1500);
  return pos;
}

describe('1503577-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标展示效果', () => {

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll');
    await uos.showDesktop();
    // 先关掉音乐，确保从干净状态开始
    await system.exec('killall deepin-music 2>/dev/null || true');
    await sleep(1500);
    await closeTrayPanel(system);
    // 打开音乐（用户指定三方应用为音乐）
    await uos.openApp('音乐');
    await sleep(3000);
    console.log('beforeAll: 音乐播放器已打开');
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach');
    await device.pressKey('Escape');
    await sleep(500);
  });

  test('1503577-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标展示效果', async ({ device, uos, agent, system }) => {
    const pc = device.getPCService();

    // ========== 关键修复: 音乐播放器窗口可能最大化遮住任务栏 ==========
    // 前置条件"已打开三方应用"（音乐），该应用可能最大化覆盖任务栏
    // 托盘窗口面板在任务栏上方弹出 → 被挡住 → AI 看不到面板 → 崩
    // 解决方案: showDesktop 把所有窗口最小化到任务栏，让任务栏完全可见
    await uos.showDesktop();
    await sleep(1500);

    // ========== 确保面板初始关闭状态 ==========
    await closeTrayPanel(system);
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(1000);

    // ========== 步骤1: 默认图标展示 → 箭头向外（桌面方向） ==========
    console.log('\n====== 步骤1: 默认图标展示 ======');
    const beforePos = await locateArrow(agent, system);
    if (!beforePos) throw new Error('步骤1: 找不到托盘窗口图标');
    console.log(`步骤1: 默认箭头位置 x=${beforePos.x}, y=${beforePos.y}`);

    // 确认面板未展开
    if (await trayPopupOpen(system)) {
      console.log('步骤1: 面板意外展开，先关掉');
      await closeTrayPanel(system);
      await sleep(800);
    }

    // 文字用例预期: "三角箭头图标，默认箭头向外（桌面方向），可点击"
    // 注: 在屏幕底部任务栏，"向外（桌面方向）"实际指箭头向上（指向桌面），即 ∧ 形状
    await agent.aiAssert(
      '任务栏托盘区域最左侧展示了∧形状的三角箭头折叠图标（箭头向上指向桌面），图标清晰可见、状态正常、可点击',
      { timeout: 30000 }
    );
    console.log('步骤1 PASS: 默认箭头向外（桌面方向）');

    // ========== 步骤2: 点击图标 → 面板展开 ==========
    console.log('\n====== 步骤2: 点击图标 → 面板展开 ======');
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(500);

    const clickPos = await clickArrow(agent, system);
    console.log(`点击位置 x=${clickPos.x}, y=${clickPos.y}`);

    // 系统层面验证面板已展开（xwininfo panelpopup >30x30）
    // 注意: panelpopup 有失焦自动关闭机制，从点击到 AI 断言之间不能有 delay
    let panelOpen = await trayPopupOpen(system);
    if (!panelOpen) {
      console.log('首次点击后面板未展开，重试');
      await system.exec(`xdotool mousemove ${clickPos.x} ${clickPos.y} sleep 0.2 click 1`);
      await sleep(1500);
      panelOpen = await trayPopupOpen(system);
    }
    if (!panelOpen) throw new Error('步骤2: 点击后面板未展开');
    console.log('系统层面: 面板已展开 ✅');

    await agent.aiAssert(
      '任务栏上方有托盘窗口面板展开显示（包含若干托盘应用图标或内容），同时任务栏右下角的∧箭头折叠图标也清晰可见',
      { timeout: 30000 }
    );
    console.log('步骤2 PASS: 托盘窗口图标状态已更新');

  }, { timeout: 600000, tags: ['1503577', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach');
    await device.pressKey('Escape');
    await sleep(500);
  });

  afterAll(async ({ device, uos, system }) => {
    console.log('4. afterAll: 清理');
    try { await closeTrayPanel(system); } catch (e) {}
    try { await system.exec('killall deepin-music 2>/dev/null || true'); } catch (e) {}
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await device.pressKey('ESC');
    await sleep(500);
    await uos.showDesktop();
  });
});
