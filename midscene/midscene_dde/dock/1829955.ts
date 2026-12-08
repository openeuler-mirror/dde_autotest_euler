/**
 * 用例 PMSID: 1829955
 * 用例标题: 【任务栏】【模式】任务栏右键菜单中，设置与当前相同的模式“经典模式”时无反馈
 * 生成时间: 2026-10-22
 * 用例编写人: UT002485（卢燕）
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 最小化所有应用窗口（排除桌面壁纸窗口和任务栏自身），避免窗口遮挡任务栏 */
async function hideAllWindows(system) {
  const r = await system.exec('wmctrl -l');
  const lines = String(r.stdout || '').split('\n');
  for (const line of lines) {
    const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
    if (!m) continue;
    const title = m[2] || '';
    if (title === '桌面' || title.indexOf('org.deepin.ds.dock') >= 0) continue;
    await system.exec('xdotool windowminimize ' + m[1]);
  }
  await sleep(800);
}

/** 读取任务栏窗口几何信息，返回 { w, h, x, y }，失败返回 null */
async function tryGetDockRect(system) {
  const r = await system.exec('xwininfo -root -tree | grep \'"org.deepin.ds.dock"\' | head -1');
  const m = String(r.stdout || '').match(/(\d+)x(\d+)[-+]\d+[-+]\d+\s+([-+]?\d+)[-+]([-+]?\d+)\s*$/);
  if (!m) return null;
  return { w: parseInt(m[1], 10), h: parseInt(m[2], 10), x: parseInt(m[3], 10), y: parseInt(m[4], 10) };
}

/** 列出 dde-shell 的弹出窗口（菜单等），返回 { w, h, x, y } 数组 */
async function listShellWindows(system) {
  const r = await system.exec('xwininfo -root -tree | grep \'"org.deepin.dde-shell"\'');
  const list = [];
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/(\d+)x(\d+)[-+]\d+[-+]\d+\s+([-+]?\d+)[-+]([-+]?\d+)\s*$/);
    if (!m) continue;
    list.push({ w: parseInt(m[1], 10), h: parseInt(m[2], 10), x: parseInt(m[3], 10), y: parseInt(m[4], 10) });
  }
  return list;
}

/** 读取 dock 的 dconfig 配置项 */
async function getDockConfig(system, key) {
  const r = await system.exec(`dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key}`);
  return String(r.stdout || '').replace(/"/g, '').trim();
}

/** 设置 dock 的 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key} -v ${value}`);
  await sleep(1500);
}

/**
 * 切换任务栏显示模式（1=经典/高效模式 0=居中模式），切换后重启 dde-shell 使其生效。
 * 实测：Item_Alignment=left 为经典模式，Item_Alignment=center 为居中模式。
 */
async function setDisplayMode(system, mode) {
  const alignment = mode === 1 ? 'left' : 'center';
  await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v ${alignment}`);
  await sleep(3000);
  await system.exec('systemctl --user restart dde-shell@DDE.service');
  for (let i = 0; i < 15; i++) {
    await sleep(2000);
    const rect = await tryGetDockRect(system);
    if (rect) { await sleep(3000); return; }
  }
  throw new Error('重启 dde-shell 后任务栏窗口未出现');
}

/** 查找以 (clickX, clickY) 为锚点弹出的任务栏右键菜单窗口 */
async function findDockMenuWindow(system, clickX, clickY) {
  const wins = await listShellWindows(system);
  return wins.find((w) =>
    Math.abs(w.x - clickX) <= 12 &&
    Math.abs(w.y + w.h - clickY) <= 15 &&
    w.w >= 80 && w.w <= 400 && w.h >= 60 && w.h <= 400
  ) || null;
}

/**
 * 通过任务栏右键菜单“模式”子菜单切换模式，modeName 为“经典模式”或“居中模式”。
 * 菜单弹出位置以任务栏顶部中央为锚点：一级菜单左下角与点击点对齐，二级菜单出现在一级菜单右侧。
 */
async function switchModeByMenu(device, system, modeName) {
  await hideAllWindows(system);
  const rect = await tryGetDockRect(system);
  if (!rect) throw new Error('无法获取任务栏窗口几何信息');
  const pcService = device.getPCService();
  // 经典模式应用图标从左侧开始排列，居中模式应用图标集中在中间，
  // 因此选择不同的空白处作为右键锚点，避免右键落到应用图标上
  const align = await getDockConfig(system, 'Item_Alignment');
  const clickX = Math.round(rect.x + rect.w * (align === 'center' ? 0.25 : 0.62));
  const clickY = rect.y + 3;

  await pcService.mouse.move([{ x: clickX, y: clickY }]);
  await sleep(500);
  await pcService.mouse.pressButton(2);
  await sleep(150);
  await pcService.mouse.releaseButton(2);
  await sleep(1500);

  const main = await findDockMenuWindow(system, clickX, clickY);
  if (!main) throw new Error('任务栏右键菜单未弹出');

  await pcService.mouse.move([{ x: main.x + Math.round(main.w / 2), y: main.y + Math.round(main.h / 10) }]);
  await sleep(1200);

  const wins = await listShellWindows(system);
  const sub = wins.find((w) =>
    w.x >= main.x + main.w - 5 && w.x <= main.x + main.w + 30 &&
    Math.abs(w.y - main.y) <= 40 &&
    w.w >= 80 && w.w <= 400 && w.h >= 40 && w.h <= 300
  );
  if (!sub) throw new Error('“模式”子菜单未弹出');

  const rowIndex = modeName === '经典模式' ? 0 : 1;
  const targetY = sub.y + Math.round(sub.h * (rowIndex === 0 ? 0.25 : 0.75));
  const targetX = sub.x + Math.round(sub.w / 2);
  await pcService.mouse.move([{ x: targetX, y: targetY }]);
  await sleep(400);
  await pcService.mouse.pressButton(0);
  await sleep(150);
  await pcService.mouse.releaseButton(0);
  await sleep(2500);

  const stillOpen = await findDockMenuWindow(system, clickX, clickY);
  if (stillOpen) throw new Error('选择模式后任务栏右键菜单未消失');
}

/** 截图并解析任务栏区域像素（缩放到25%），返回 { x, y, c } 列表 */
async function analyzeDockPixels(system, rect) {
  const file = '/tmp/1021_dock_shot.png';
  await system.exec(`import -window root ${file}`);
  const out = String((await system.exec(`convert ${file} -crop ${rect.w}x${rect.h}+${rect.x}+${rect.y} +repage -resize 25% txt:-`)).stdout || '');
  const pixels = [];
  for (const line of out.split('\n')) {
    const m = line.match(/^(\d+),(\d+):.*#([0-9A-Fa-f]{6})/);
    if (m) pixels.push({ x: parseInt(m[1], 10), y: parseInt(m[2], 10), c: m[3].toUpperCase() });
  }
  return pixels;
}

/**
 * 基于截图像素校验居中模式下任务栏应用图标组水平居中：
 * 取出现最多的颜色为背景色，按列统计非背景色像素并聚成组，
 * 最宽的组为应用图标组，要求其中心与任务栏中线重合且左右两侧留白。
 */
async function verifyDockContentCentered(system) {
  const rect = await tryGetDockRect(system);
  if (!rect) throw new Error('无法获取任务栏窗口几何信息');
  const pixels = await analyzeDockPixels(system, rect);
  if (pixels.length === 0) throw new Error('任务栏截图解析失败');
  const freq = {};
  for (const p of pixels) freq[p.c] = (freq[p.c] || 0) + 1;
  let bg = '';
  let bgCount = -1;
  for (const k in freq) {
    if (freq[k] > bgCount) { bgCount = freq[k]; bg = k; }
  }
  const total = rect.w / 4;
  const counts = {};
  for (const p of pixels) {
    if (p.c === bg) continue;
    counts[p.x] = (counts[p.x] || 0) + 1;
  }
  const keys = Object.keys(counts).map(Number).sort((a, b) => a - b);
  const clusters = [];
  let cur = [];
  let prev = null;
  for (const k of keys) {
    if (prev !== null && k - prev > 6) {
      if (cur.length) clusters.push({ start: cur[0], end: cur[cur.length - 1], width: cur.length });
      cur = [];
    }
    cur.push(k);
    prev = k;
  }
  if (cur.length) clusters.push({ start: cur[0], end: cur[cur.length - 1], width: cur.length });
  if (clusters.length < 3) throw new Error(`任务栏内容分组异常，仅识别到 ${clusters.length} 组: ${JSON.stringify(clusters)}`);
  let main = clusters[0];
  for (const c of clusters) if (c.width > main.width) main = c;
  const mainCenter = (main.start + main.end + 1) / 2;
  const gapBefore = main.start;
  const gapAfter = total - main.end - 1;
  console.log(`任务栏内容分组: ${JSON.stringify(clusters)}, 应用图标组中心=${mainCenter.toFixed(1)}, 中线=${(total / 2).toFixed(1)}, 两侧留白=${gapBefore}/${gapAfter}`);
  if (Math.abs(mainCenter - total / 2) > total * 0.04) {
    throw new Error(`应用图标组未水平居中，中心=${mainCenter.toFixed(1)}，中线=${(total / 2).toFixed(1)}`);
  }
  if (gapBefore < total * 0.03 || gapAfter < total * 0.03) {
    throw new Error(`应用图标组左右留白不足，左=${gapBefore}，右=${gapAfter}`);
  }
}

/** 轮询等待 dconfig 配置项变为期望值 */
async function waitDockConfig(system, key, expected, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let actual = '';
  while (Date.now() < deadline) {
    actual = await getDockConfig(system, key);
    if (actual === expected) return actual;
    await sleep(1000);
  }
  throw new Error(`配置 ${key} 未按预期变化：期望 ${expected}，实际 ${actual}`);
}

/** 判断两次任务栏几何是否一致 */
function sameRect(a, b) {
  return Math.abs(a.w - b.w) <= 2 && Math.abs(a.h - b.h) <= 2 && Math.abs(a.x - b.x) <= 2 && Math.abs(a.y - b.y) <= 2;
}

describe('1829955-【任务栏】【模式】任务栏右键菜单中，设置与当前相同的模式“经典模式”时无反馈', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 前置处理，任务栏设置为经典模式、底部位置、默认大小');
    await setDisplayMode(system, 1);
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Dock_Size', '48');
    await sleep(2000);
    await hideAllWindows(system);
    await sleep(1500);
  });

  beforeEach(async ({ device }) => {
    console.log('beforeEach: 每个测试前的准备');
    await device.pressKey('esc');
    await sleep(800);
  });

  test('1829955-【任务栏】【模式】任务栏右键菜单中，设置与当前相同的模式“经典模式”时无反馈', async ({ device, uos, agent, system }) => {
    // 步骤1: 任务栏空白处右键菜单中，再次选择“模式”-“经典模式”
    console.log('步骤1: 经典模式下再次通过右键菜单选择“经典模式”');
    const rectBefore = await tryGetDockRect(system);
    if (!rectBefore) throw new Error('无法获取任务栏窗口几何信息');
    const alignBefore = await getDockConfig(system, 'Item_Alignment');
    console.log(`操作前任务栏: ${rectBefore.w}x${rectBefore.h}+${rectBefore.x}+${rectBefore.y}, Item_Alignment=${alignBefore}`);
    if (alignBefore !== 'left') throw new Error(`前置条件不满足，当前不是经典模式，Item_Alignment=${alignBefore}`);

    await switchModeByMenu(device, system, '经典模式');

    // 检查1: 无反馈，任务栏无更新，右键菜单即时消失
    const rectAfter = await tryGetDockRect(system);
    if (!rectAfter) throw new Error('操作后无法获取任务栏窗口几何信息');
    const alignAfter = await getDockConfig(system, 'Item_Alignment');
    console.log(`操作后任务栏: ${rectAfter.w}x${rectAfter.h}+${rectAfter.x}+${rectAfter.y}, Item_Alignment=${alignAfter}`);
    if (!sameRect(rectBefore, rectAfter)) {
      throw new Error(`选择与当前相同的经典模式后任务栏不应更新，操作前 ${rectBefore.w}x${rectBefore.h}+${rectBefore.x}+${rectBefore.y}，操作后 ${rectAfter.w}x${rectAfter.h}+${rectAfter.x}+${rectAfter.y}`);
    }
    if (alignAfter !== 'left') throw new Error(`经典模式不应发生变化，Item_Alignment=${alignAfter}`);
    await agent.aiAssert('屏幕上没有显示任务栏右键菜单，右键菜单已经消失');
    await agent.aiAssert('屏幕底部显示有一条任务栏，任务栏上显示有应用图标');

    // 步骤2: 更改为其它模式后再切回“经典模式”，再次选择“模式”-“经典模式”
    console.log('步骤2: 先切换为居中模式，再切回经典模式，随后再次选择“经典模式”');
    await switchModeByMenu(device, system, '居中模式');
    await waitDockConfig(system, 'Item_Alignment', 'center', 15000);
    await verifyDockContentCentered(system);

    await switchModeByMenu(device, system, '经典模式');
    await waitDockConfig(system, 'Item_Alignment', 'left', 15000);

    const rectBack = await tryGetDockRect(system);
    if (!rectBack) throw new Error('切回经典模式后无法获取任务栏窗口几何信息');
    const alignBack = await getDockConfig(system, 'Item_Alignment');
    console.log(`切回经典模式后任务栏: ${rectBack.w}x${rectBack.h}+${rectBack.x}+${rectBack.y}, Item_Alignment=${alignBack}`);

    await switchModeByMenu(device, system, '经典模式');

    // 检查2: 再次设置相同模式仍无反馈，任务栏无更新，右键菜单即时消失
    const rectBackAfter = await tryGetDockRect(system);
    if (!rectBackAfter) throw new Error('二次操作后无法获取任务栏窗口几何信息');
    const alignBackAfter = await getDockConfig(system, 'Item_Alignment');
    if (!sameRect(rectBack, rectBackAfter)) {
      throw new Error(`再次选择相同经典模式后任务栏不应更新，操作前 ${rectBack.w}x${rectBack.h}+${rectBack.x}+${rectBack.y}，操作后 ${rectBackAfter.w}x${rectBackAfter.h}+${rectBackAfter.x}+${rectBackAfter.y}`);
    }
    if (alignBackAfter !== 'left') throw new Error(`再次选择相同经典模式后模式不应变化，Item_Alignment=${alignBackAfter}`);
    await agent.aiAssert('屏幕上没有显示任务栏右键菜单，右键菜单已经消失');
    await agent.aiAssert('屏幕底部显示有一条任务栏，任务栏上显示有应用图标');
    console.log('已确认设置与当前相同的经典模式时无反馈、任务栏无更新且右键菜单即时消失');
  }, { timeout: 600000, tags: ['1829955', 'level4'] });

  afterEach(async ({ device }) => {
    console.log('afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await sleep(500);
  });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏默认设置');
    await setDisplayMode(system, 1);
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Dock_Size', '48');
    await sleep(1500);
    await uos.showDesktop();
  });
});
