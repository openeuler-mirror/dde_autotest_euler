/**
 * 用例 PMSID: 1503255
 * 用例标题: 【任务栏】【插件区域】【声音】声音插件右键菜单选择声音设置
 * 生成时间: 2026-11-10
 * 用例编写人: UT002485（卢燕）
 */

process.on('unhandledRejection', (e) => console.log('unhandledRejection兜底: ' + ((e && e.message) || e)));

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

/** AI断言失败间隔1.5s重试1次（视觉断言偶发flaky兜底） */
async function aiAssertRetry(agent, desc, ms, label) {
  try {
    return await withTimeout(agent.aiAssert(desc), ms, label);
  } catch (e) {
    console.log(`断言首次失败准备重试(${label}): ${e.message}`);
    await sleep(1500);
    return await withTimeout(agent.aiAssert(desc), ms, label + '-retry');
  }
}

/** AI hover到目标上后读取真实光标坐标（屏幕像素），并做范围校验 */
async function getPosByHover(agent, system, prompt, ymin, ymax, xmin, xmax) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    await withTimeout(agent.aiHover(prompt, { deepThink: true }), 180000, `hover:${prompt.slice(0, 20)}`);
    await sleep(400);
    const mouseLoc = await system.exec('xdotool getmouselocation');
    const x = parseInt((String(mouseLoc.stdout).match(/x:(\d+)/) || [])[1], 10);
    const y = parseInt((String(mouseLoc.stdout).match(/y:(\d+)/) || [])[1], 10);
    if (x && y && y >= ymin && y <= ymax && x >= xmin && x <= xmax) {
      console.log(`hover定位坐标: x=${x} y=${y} (${prompt})`);
      return { x, y };
    }
    console.log(`hover定位越界(第${attempt}次): x=${x} y=${y}，重试 (${prompt})`);
  }
  throw new Error(`hover定位目标失败(越界): ${prompt}`);
}

/** 右键点击任务栏托盘图标：AI hover落点后读真实坐标再 xdotool click 3（防AI右键坐标漂移） */
async function rightClickTrayIcon(agent, system, prompt, ymin, ymax, xmin, xmax) {
  const pos = await getPosByHover(agent, system, prompt, ymin, ymax, xmin, xmax);
  await system.exec(`xdotool mousemove ${pos.x} ${pos.y} sleep 0.2 click 3`);
  await sleep(1500);
  return pos;
}

/** 最小化除桌面/任务栏外的所有窗口 */
async function minimizeAll(system) {
  const r = await system.exec('wmctrl -l');
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
    if (!m) continue;
    if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
    await system.exec('xdotool windowminimize ' + m[1]);
  }
  await sleep(1000);
}

describe('1503255-【任务栏】【插件区域】【声音】声音插件右键菜单选择声音设置', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 初始化——关闭控制中心残留，最小化窗口');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await sleep(800);
    await uos.showDesktop();
    await minimizeAll(system);
  });

  test('1503255-【任务栏】【插件区域】【声音】声音插件右键菜单选择声音设置', async ({ device, uos, agent, system }) => {

    // 步骤1: 右键任务栏上的音量图标，弹出声音右键菜单
    console.log('步骤1: 右键任务栏托盘区的音量小喇叭图标');
    await rightClickTrayIcon(agent, system, '任务栏托盘区域的小喇叭形状音量图标', 1040, 1075, 1450, 1810);
    await aiAssertRetry(agent, '屏幕上弹出了任务栏声音插件的右键菜单，菜单中包含"声音设置"选项', 120000, '断言右键菜单弹出');

    // 步骤2: 点击右键菜单中的"声音设置"
    console.log('步骤2: 点击右键菜单中的"声音设置"选项');
    await agent.aiTap('声音插件右键菜单中的"声音设置"选项', { deepThink: true });
    await sleep(3000);

    // 预期: 跳转至控制中心-声音界面
    console.log('预期检查: 控制中心已打开并显示声音设置界面');
    await aiAssertRetry(agent, '控制中心窗口已打开，显示声音设置界面，界面中有音量调节滑块或输出设备相关设置项', 120000, '断言控制中心声音界面');
  }, { timeout: 600000, tags: ['1503255', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复环境——关闭控制中心，鼠标移开');
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await device.pressKey('ESC');
    await sleep(500);
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
  });
});
