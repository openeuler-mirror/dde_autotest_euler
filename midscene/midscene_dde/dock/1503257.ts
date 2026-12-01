/**
 * 用例 PMSID: 1503257
 * 用例标题: 【任务栏】【插件区域】【声音】有输出设备，声音右键菜单选择静音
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

/** 检查当前是否显示了气泡tips（tooltip约4秒自动消失，检查时机要快） */
async function checkTips(agent, textDesc) {
  try {
    return await withTimeout(agent.aiBoolean(`屏幕底部任务栏的图标附近（正上方或旁边）是否显示了一个白色小气泡提示框，气泡内有一行文字，文字内容为"${textDesc}"？是则回答true。注意：只判断任务栏托盘图标附近紧邻的白色小气泡，忽略屏幕其它区域的任何弹窗。`), 90000, `检查tips:${textDesc}`);
  } catch (e) {
    console.log(`checkTips异常按false处理: ${e.message}`);
    return false;
  }
}

/** hover托盘图标并验证tips展示（tooltip仅aiHover可稳定触发；每次尝试前先把鼠标移开） */
async function hoverAndCheckTips(device, agent, system, prompt, textDesc) {
  const pc = device.getPCService();
  for (let attempt = 1; attempt <= 2; attempt++) {
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(700);
    try {
      await withTimeout(agent.aiHover(prompt, { deepThink: true }), 90000, `aiHover:${textDesc}`);
    } catch (e) {
      console.log(`AI hover异常(第${attempt}次): ${e.message}`);
    }
    await sleep(1200);
    if (await checkTips(agent, textDesc)) return true;
    await sleep(1500);
    if (await checkTips(agent, textDesc)) return true;
    console.log(`tips未展示(第${attempt}次尝试)，重试`);
  }
  return false;
}

// device实例引用（在beforeAll赋值，仅供内部辅助逻辑使用）
let deviceRef = null;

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

/** 查询系统默认输出设备静音状态（pactl，本机中文环境输出"Mute: 是/否"），返回true=已静音 */
async function isSinkMuted(system) {
  const r = await system.exec('pactl get-sink-mute @DEFAULT_SINK@ 2>/dev/null');
  const out = String(r.stdout || '');
  console.log(`pactl静音状态: ${out.trim()}`);
  return /Mute:\s*(yes|是)/i.test(out);
}

const VOL_PROMPT = '任务栏托盘区域的小喇叭形状音量图标';
const VOL_RANGE: [number, number, number, number] = [1040, 1075, 1450, 1810];

describe('1503257-【任务栏】【插件区域】【声音】有输出设备，声音右键菜单选择静音', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 初始化——确保有输出设备且未静音');
    deviceRef = device;
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await sleep(800);
    await uos.showDesktop();
    // 前置条件：有输出设备（默认sink存在）且未静音
    const sinks = await system.exec('pactl list short sinks 2>/dev/null');
    if (!String(sinks.stdout || '').trim()) throw new Error('系统没有可用输出设备(sink)，用例前置条件不满足');
    await system.exec('pactl set-sink-mute @DEFAULT_SINK@ 0');
    await sleep(1000);
    if (await isSinkMuted(system)) throw new Error('取消静音失败，前置条件不满足');
    await minimizeAll(system);
  });

  test('1503257-【任务栏】【插件区域】【声音】有输出设备，声音右键菜单选择静音', async ({ device, uos, agent, system }) => {

    // 步骤1: 右键任务栏上的音量图标，点击右键菜单中的"静音"
    console.log('步骤1: 右键音量图标并点击"静音"');
    await rightClickTrayIcon(agent, system, VOL_PROMPT, ...VOL_RANGE);
    await aiAssertRetry(agent, '屏幕上弹出了任务栏声音插件的右键菜单，菜单中包含"静音"选项', 120000, '断言右键菜单含静音');
    await agent.aiTap('声音插件右键菜单中的"静音"选项', { deepThink: true });
    await sleep(2000);

    // 步骤2(预期1): 设置成功——系统静音状态生效 + 任务栏音量图标变为静音状态
    console.log('预期1: 静音设置成功');
    if (!(await isSinkMuted(system))) throw new Error('pactl显示系统未静音，静音设置未生效');
    console.log('pactl确认已静音，继续视觉断言图标状态');
    await aiAssertRetry(agent, '任务栏托盘区域的音量小喇叭图标已变为静音状态：小喇叭图案的右侧带有一个小小的×形叉号标记，且喇叭旁没有声波纹线条（正常发声时喇叭右侧是声波纹而没有×号）', 120000, '断言图标静音状态');

    // 步骤3(预期2): hover音量图标，tips提示为"静音"
    console.log('预期2: hover音量图标展示tips"静音"');
    const tipsOk = await hoverAndCheckTips(device, agent, system, VOL_PROMPT, '静音');
    if (!tipsOk) throw new Error('hover音量图标未展示"静音"tips');
    console.log('tips"静音"展示通过');

    // 步骤4(预期3): 再次右键音量图标，菜单显示"取消静音"设置项
    console.log('预期3: 右键菜单显示"取消静音"设置项');
    await system.exec('xdotool mousemove 960 400');
    await sleep(600);
    await rightClickTrayIcon(agent, system, VOL_PROMPT, ...VOL_RANGE);
    await aiAssertRetry(agent, '屏幕上弹出了任务栏声音插件的右键菜单，菜单中显示"取消静音"选项（音量已处于静音状态）', 120000, '断言菜单含取消静音');
  }, { timeout: 600000, tags: ['1503257', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复环境——取消静音，关闭菜单和控制中心');
    try {
      await system.exec('pactl set-sink-mute @DEFAULT_SINK@ 0');
      await sleep(500);
      await isSinkMuted(system);
    } catch (e) {}
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await device.pressKey('ESC');
    await sleep(500);
    await device.pressKey('ESC');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
  });
});
