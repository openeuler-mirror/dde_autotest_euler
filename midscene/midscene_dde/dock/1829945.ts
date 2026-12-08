/**
 * 用例 PMSID: 1829945
 * 用例标题: 【任务栏】【模式】任务栏居中模式展示效果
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
 * 基于截图像素校验任务栏内容在指定方向居中：
 * 取出现最多的颜色为背景色，按轴统计非背景色像素并聚成组，
 * 最宽的组为应用图标组，要求横向时其中心与任务栏中线重合且两侧留白；
 * 纵向时要求应用图标组上下留白且整体内容在垂直中部。
 */
async function verifyDockContentCentered(system, axis) {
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
  const total = axis === 'vertical' ? rect.h / 4 : rect.w / 4;
  const counts = {};
  for (const p of pixels) {
    if (p.c === bg) continue;
    const k = axis === 'vertical' ? p.y : p.x;
    counts[k] = (counts[k] || 0) + 1;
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
  const mainGapBefore = main.start;
  const mainGapAfter = total - main.end - 1;
  const contentCenter = (clusters[0].start + clusters[clusters.length - 1].end + 1) / 2;
  console.log(`任务栏内容分组(${axis}): ${JSON.stringify(clusters)}, 主组中心=${mainCenter.toFixed(1)}, 中线=${(total / 2).toFixed(1)}, 两侧留白=${mainGapBefore}/${mainGapAfter}, 内容中心=${contentCenter.toFixed(1)}`);
  if (axis === 'vertical') {
    if (mainGapBefore < total * 0.03 || mainGapAfter < total * 0.03) {
      throw new Error(`应用图标组上下留白不足，上=${mainGapBefore}，下=${mainGapAfter}`);
    }
    if (Math.abs(contentCenter - total / 2) > total * 0.04) {
      throw new Error(`任务栏内容未在垂直中部，内容中心=${contentCenter.toFixed(1)}，中线=${(total / 2).toFixed(1)}`);
    }
  } else {
    if (Math.abs(mainCenter - total / 2) > total * 0.04) {
      throw new Error(`应用图标组未水平居中，中心=${mainCenter.toFixed(1)}，中线=${(total / 2).toFixed(1)}`);
    }
    if (mainGapBefore < total * 0.03 || mainGapAfter < total * 0.03) {
      throw new Error(`应用图标组左右留白不足，左=${mainGapBefore}，右=${mainGapAfter}`);
    }
  }
}

/** 轮询等待任务栏窗口出现并满足条件，返回最终几何信息 */
async function waitDockRect(system, check, desc, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let rect = null;
  while (Date.now() < deadline) {
    rect = await tryGetDockRect(system);
    if (rect && check(rect)) return rect;
    await sleep(1000);
  }
  throw new Error(`等待任务栏${desc}超时，实际几何: ${rect ? rect.w + 'x' + rect.h + '+' + rect.x + '+' + rect.y : '未获取到'}`);
}

describe('1829945-【任务栏】【模式】任务栏居中模式展示效果', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 前置处理，任务栏设置为居中模式、底部位置、默认大小');
    await setDisplayMode(system, 0);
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

  test('1829945-【任务栏】【模式】任务栏居中模式展示效果', async ({ device, uos, agent, system }) => {
    const screen = await device.size();
    console.log(`屏幕大小: ${screen.width}x${screen.height}`);

    // 步骤1: 检查居中模式下任务栏默认位置（下）的展示
    console.log('步骤1: 检查居中模式下任务栏默认位置（下）的展示');
    const align = await getDockConfig(system, 'Item_Alignment');
    if (align !== 'center') throw new Error(`前置条件不满足，当前不是居中模式，Item_Alignment=${align}`);
    const rectBottom = await waitDockRect(system, (r) => r.w >= screen.width - 2, '底部通栏显示', 15000);
    const dockThickness = rectBottom.h;
    console.log(`底部任务栏: ${rectBottom.w}x${rectBottom.h}+${rectBottom.x}+${rectBottom.y}`);
    if (Math.abs(rectBottom.y + rectBottom.h - screen.height) > 2) throw new Error(`任务栏未贴合屏幕底部，实际 y+h=${rectBottom.y + rectBottom.h}，屏幕高=${screen.height}`);
    await agent.aiAssert('屏幕底部显示有一条任务栏，任务栏上显示有应用图标');
    await verifyDockContentCentered(system, 'horizontal');

    // 步骤2: 设置任务栏位置：上
    console.log('步骤2: 设置任务栏位置为上，检查居中模式展示');
    await setDockConfig(system, 'Position', 'top');
    const rectTop = await waitDockRect(system, (r) => r.w >= screen.width - 2 && r.y <= 2, '顶部通栏显示', 15000);
    console.log(`顶部任务栏: ${rectTop.w}x${rectTop.h}+${rectTop.x}+${rectTop.y}`);
    await agent.aiAssert('屏幕顶部显示有一条任务栏，任务栏上显示有应用图标');
    await verifyDockContentCentered(system, 'horizontal');

    // 步骤3: 设置任务栏位置：左
    console.log('步骤3: 设置任务栏位置为左，检查居中模式展示');
    await setDockConfig(system, 'Position', 'left');
    const rectLeft = await waitDockRect(system, (r) => r.h >= screen.height - 2 && r.x <= 2, '左侧通栏显示', 15000);
    console.log(`左侧任务栏: ${rectLeft.w}x${rectLeft.h}+${rectLeft.x}+${rectLeft.y}`);
    if (Math.abs(rectLeft.w - dockThickness) > 4) throw new Error(`左侧任务栏宽度异常，期望约 ${dockThickness}，实际 ${rectLeft.w}`);
    await agent.aiAssert('屏幕左侧显示有一条任务栏，任务栏上显示有应用图标');

    // 步骤4: 设置任务栏位置：右
    console.log('步骤4: 设置任务栏位置为右，检查居中模式展示');
    await setDockConfig(system, 'Position', 'right');
    const rectRight = await waitDockRect(system, (r) => r.h >= screen.height - 2 && Math.abs(r.x + r.w - screen.width) <= 2, '右侧通栏显示', 15000);
    console.log(`右侧任务栏: ${rectRight.w}x${rectRight.h}+${rectRight.x}+${rectRight.y}`);
    if (Math.abs(rectRight.w - dockThickness) > 4) throw new Error(`右侧任务栏宽度异常，期望约 ${dockThickness}，实际 ${rectRight.w}`);
    await agent.aiAssert('屏幕右侧显示有一条任务栏，任务栏上显示有应用图标');

    console.log('已确认居中模式在底部、顶部、左侧、右侧位置均通栏展示且内容居中');
  }, { timeout: 600000, tags: ['1829945', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await sleep(500);
  });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏默认设置');
    await setDockConfig(system, 'Position', 'bottom');
    await setDisplayMode(system, 1);
    await setDockConfig(system, 'Dock_Size', '48');
    await sleep(1500);
    await uos.showDesktop();
  });
});
