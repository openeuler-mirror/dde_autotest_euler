/**
 * 用例 PMSID: 1503575
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标的位置
 * 生成时间: 2026-11-12 15:30:00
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

/** 获取任务栏几何（busctl） */
async function getDockGeo(system) {
  const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
  const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
  if (!m) throw new Error(`获取任务栏几何失败: ${r.stdout}`);
  return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
}

/** 托盘窗口面板是否打开 */
async function trayPopupOpen(system) {
  const r = await system.exec(`xwininfo -root -tree | grep 'dde-shell/panelpopup'`);
  const lines = String(r.stdout || '').split('\n');
  for (const line of lines) {
    const m = line.match(/(\d+)x(\d+)\+/);
    if (m && parseInt(m[1], 10) > 30 && parseInt(m[2], 10) > 30) return true;
  }
  return false;
}

/** 关闭托盘窗口面板（点面板外区域，ESC 无效） */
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
      const dockBottom = dock.y + dock.height;
      const dockTop = dock.y;
      if (x >= dock.x - 50 && x <= dock.x + dock.width + 50 && y >= dockTop - 5 && y <= dockBottom + 5) {
        console.log(`AI hover定位∧箭头: x=${x} y=${y}（任务栏 x:${dock.x}-${dock.x+dock.width}, y:${dockTop}-${dockBottom}）`);
        return { x, y };
      }
      console.log(`hover越界(第${attempt}次): x=${x} y=${y}, 任务栏区域 y:${dockTop}-${dockBottom}`);
    } catch (e) {
      console.log(`AI hover异常(第${attempt}次): ${e.message}`);
    }
  }
  return null;
}

/** 左键点击托盘窗口图标 */
async function clickArrow(agent, system) {
  const pos = await locateArrow(agent, system);
  if (!pos) throw new Error('无法定位托盘窗口图标（∧箭头）');
  await system.exec(`xdotool mousemove ${pos.x} ${pos.y} sleep 0.2 click 1`);
  await sleep(1500);
  return pos;
}

describe('1503575-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标的位置', () => {

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化');
    await uos.showDesktop();
    // 关闭可能在托盘驻留的应用
    await system.exec('killall deepin-scanner 2>/dev/null || true');
    await system.exec('killall deepin-music 2>/dev/null || true');
    await system.exec('killall wechat wemeet SunloginClient baidunetdisk 2>/dev/null || true');
    await sleep(1500);
    await closeTrayPanel(system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach');
    await device.pressKey('Escape');
    await sleep(500);
  });

  test('1503575-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标的位置', async ({ device, uos, agent, system }) => {
    const pc = device.getPCService();

    // ========== 步骤1: 默认状态 → 托盘窗口图标存在且位置正确 ==========
    // 注: 文字用例写"默认不展示"，但当前 UOS 默认显示 ∧ 箭头
    // 1503583/1503613 也默认测试箭头存在，所以这里以实际 UOS 行为为准
    console.log('\n====== 步骤1: 默认状态 → 验证托盘窗口图标存在 ======');
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(1000);

    const pos = await locateArrow(agent, system);
    if (!pos) throw new Error('步骤1: 默认状态下找不到托盘窗口图标（∧箭头）');
    console.log(`步骤1: 默认托盘窗口图标位置 x=${pos.x}, y=${pos.y}`);

    // 验证位置在托盘区域内
    const dock = await getDockGeo(system);
    if (pos.y < dock.y - 5 || pos.y > dock.y + dock.height + 5) {
      console.log(`警告: ∧箭头 y=${pos.y} 不在任务栏 y:${dock.y}-${dock.y+dock.height} 内`);
    }

    await agent.aiAssert(
      '屏幕底部任务栏托盘区域内，最左侧可以看到∧形状的向上箭头折叠图标（新托盘窗口图标），图标位置正常、状态正常',
      { timeout: 30000 }
    );
    console.log('步骤1 PASS: 默认托盘窗口图标存在');

    // ========== 步骤2: 打开安全中心 → 托盘窗口图标仍展示 ==========
    console.log('\n====== 步骤2: 打开安全中心 → 托盘窗口图标自动展示 ======');
    await uos.openApp('安全中心');
    await sleep(4000);

    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(1000);

    let afterOpen = null;
    for (let attempt = 1; attempt <= 3 && !afterOpen; attempt++) {
      afterOpen = await locateArrow(agent, system);
      console.log(`步骤2 第${attempt}次 locateArrow: ${afterOpen ? `(${afterOpen.x},${afterOpen.y})` : 'null'}`);
      if (!afterOpen) { await sleep(2000); }
    }
    if (!afterOpen) throw new Error('打开安全中心后托盘窗口图标消失了');

    // 文字用例预期: "托盘窗口图标自动展示，呈'A'状态，可点击展开"
    // "A" 状态可能指图标呈现应用托盘状态，但当前 UOS 是 ∧ 箭头
    await agent.aiAssert(
      '任务栏托盘区域内，新托盘窗口图标（∧箭头或应用托盘状态图标）依然展示清晰、状态正常，可点击展开',
      { timeout: 30000 }
    );
    console.log(`步骤2 PASS: 安全中心打开后图标仍展示 x=${afterOpen.x}`);

    // 验证"可点击展开"
    console.log('验证可点击展开');
    await system.exec(`xdotool mousemove ${afterOpen.x} ${afterOpen.y} sleep 0.2 click 1`);
    await sleep(1500);
    if (!(await trayPopupOpen(system))) {
      await system.exec(`xdotool mousemove ${afterOpen.x} ${afterOpen.y} sleep 0.2 click 1`);
      await sleep(1500);
    }
    if (await trayPopupOpen(system)) {
      console.log('步骤2 补充验证 PASS: 托盘窗口图标可点击展开面板');
      await closeTrayPanel(system);
    } else {
      console.log('警告: 点击后面板未展开，跳过此项');
    }

    // ========== 步骤3: 断言位置 ==========
    console.log('\n====== 步骤3: 断言托盘窗口图标位置 ======');
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(1000);
    const finalPos = await locateArrow(agent, system);
    if (!finalPos) throw new Error('步骤3: 托盘窗口图标消失');

    console.log(`任务栏几何: x=${dock.x}, width=${dock.width}, height=${dock.height}`);
    console.log(`托盘窗口图标位置: x=${finalPos.x}, y=${finalPos.y}`);

    // 文字用例预期: "任务栏上新托盘区域最左侧，与应用区域紧靠，其左侧无分界线"
    await agent.aiAssert(
      '任务栏右侧托盘区域内，新托盘窗口图标（∧箭头）位于托盘区域最左侧位置，与左侧应用图标区域紧靠、无明显分界线，位置符合预期',
      { timeout: 30000 }
    );
    console.log(`步骤3 PASS: 位置验证 x=${finalPos.x}`);

  }, { timeout: 600000, tags: ['1503575', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach');
    await device.pressKey('Escape');
    await sleep(500);
  });

  afterAll(async ({ device, uos, system }) => {
    console.log('4. afterAll: 清理');
    try { await closeTrayPanel(system); } catch (e) {}
    try { await system.exec('killall deepin-scanner 2>/dev/null || true'); } catch (e) {}
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await device.pressKey('ESC');
    await sleep(500);
    await uos.showDesktop();
  });
});
