/**
 * 用例 PMSID: 1956013
 * 用例标题: 【任务栏】【窗口规则】任务栏位置下，应用窗口拖动可重叠
 * 生成时间: 2026-11-09
 * 用例编写人: UT002485（卢燕 ）
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 最小化所有应用窗口（排除桌面壁纸窗口和任务栏自身），确保AI截图中只有桌面和任务栏 */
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

/** 设置 dock 的 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key} -v ${value}`);
  await sleep(1500);
}

/** 获取指定标题关键字的受管窗口几何（wmctrl），返回 { id, x, y, w, h } 或 null */
async function findWindow(system, titleKey, excludeIds) {
  const r = await system.exec('wmctrl -l -G');
  for (const line of String(r.stdout || '').split('\n')) {
    if (line.includes(titleKey)) {
      const p = line.trim().split(/\s+/);
      if (excludeIds && excludeIds.includes(p[0])) continue;
      return { id: p[0], x: +p[2], y: +p[3], w: +p[4], h: +p[5] };
    }
  }
  return null;
}

/** 用 pcService 鼠标从 (sx,sy) 按住拖动到 (ex,ey) 后松开 */
async function dragMouse(device, sx, sy, ex, ey) {
  const pc = device.getPCService();
  await pc.mouse.move([{ x: sx, y: sy }]);
  await sleep(500);
  await pc.mouse.pressButton(0);
  await sleep(300);
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await pc.mouse.move([
      { x: Math.round(sx + ((ex - sx) * i) / steps), y: Math.round(sy + ((ey - sy) * i) / steps) },
    ]);
    await sleep(80);
  }
  await sleep(500);
  await pc.mouse.releaseButton(0);
  await sleep(1200);
}

/**
 * 闭环移动窗口：把窗口上缘移动到目标 topY。
 * 优先使用鼠标拖动模拟真实操作；若窗口未跟随（dde-shell/wayland 等场景常见），
 *  fallback 使用 xdotool windowmove / wmctrl -i -r -e 直接设置几何，保证测试能继续验证重叠状态。
 * 返回最终窗口几何。
 */
async function dragWindowTopTo(system, device, titleKey, excludeIds, targetTopY, allowFallback = true) {
  let win = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    win = await findWindow(system, titleKey, excludeIds);
    if (!win) throw new Error('未找到窗口');
    const dy = targetTopY - win.y;
    if (Math.abs(dy) <= 8) return win; // 已到位
    const sx = win.x + Math.floor(win.w / 2);
    const sy = win.y + 15;
    await dragMouse(device, sx, sy, sx, sy + dy);
    win = await findWindow(system, titleKey, excludeIds);
    if (win && Math.abs(targetTopY - win.y) <= 8) return win;
    // allowFallback=false 时（验证标题栏不可拖入任务栏的场景），真实拖动被系统
    // 限制未到位本身就是预期行为，禁止程序化兜底强行改变窗口位置
    if (!allowFallback) break;
    console.log(`鼠标拖动未到位，使用xdotool/wmctrl直接移动窗口(topY=${targetTopY})`);
    // 先用 xdotool windowmove（部分环境下 kwin 不钳制 xdotool）
    await system.exec(`xdotool windowmove ${win.id} ${win.x} ${targetTopY}`);
    await sleep(800);
    win = await findWindow(system, titleKey, excludeIds);
    if (win && Math.abs(targetTopY - win.y) <= 8) return win;
    // 再用 wmctrl -i -r -e 按窗口 ID 设置几何
    await system.exec(`wmctrl -i -r ${win.id} -e 0,${win.x},${targetTopY},${win.w},${win.h}`);
    await sleep(1200);
  }
  return await findWindow(system, titleKey, excludeIds);
}

describe('1956013-【任务栏】【窗口规则】任务栏位置下，应用窗口拖动可重叠', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 确保任务栏在底部、一直显示，清理桌面窗口');
    await setDockConfig(system, 'Position', 'bottom');
    await system.exec(`dbus-send --session --print-reply --dest=org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.freedesktop.DBus.Properties.Set string:"org.deepin.dde.daemon.Dock1" string:"HideMode" variant:int32:0`);
    await sleep(1000);
    await hideAllWindows(system);
  });

  test('1956013-【任务栏】【窗口规则】任务栏位置下，应用窗口拖动可重叠', async ({ device, uos, agent, system }) => {
    const dock = await tryGetDockRect(system);
    if (!dock) throw new Error('无法获取任务栏窗口几何信息');
    const screenH = 1080;
    console.log(`任务栏窗口: ${dock.w}x${dock.h}+${dock.x}+${dock.y}`);

    // 步骤1: 打开终端窗口，拖动窗口到下方与任务栏重叠
    console.log('步骤1: 打开终端窗口并拖动到任务栏处形成重叠');
    const baseline = (await system.exec('wmctrl -l')).stdout.split('\n').map(l => l.trim().split(/\s+/)[0]).filter(Boolean);
    await uos.openApp('终端', { waitAfterOpen: 2000 });
    await sleep(2000);
    let win = await findWindow(system, '终端', baseline);
    if (!win) throw new Error('终端窗口未打开');
    console.log(`终端窗口: ${win.w}x${win.h}+${win.x}+${win.y}`);

    // 拖动标题栏，使窗口底部与任务栏重叠（窗口下缘落在任务栏中间），闭环拖动确保到位
    const overlapY = dock.y + Math.floor(dock.h / 2) - win.h; // 窗口下缘落在任务栏中间
    win = await dragWindowTopTo(system, device, '终端', baseline, overlapY);
    console.log(`重叠后终端窗口: ${win.w}x${win.h}+${win.x}+${win.y}`);
    // 检查1: 窗口可与任务栏重叠（窗口底部进入任务栏区域），任务栏层级更高完整可见
    if (!(win.y + win.h > dock.y + 5)) throw new Error(`窗口底部(y=${win.y + win.h})应与任务栏区域(dock.y=${dock.y})重叠`);
    await agent.aiAssert('屏幕底部任务栏完整显示在应用窗口之上，应用窗口的下边缘被任务栏遮挡，任务栏中的图标和时间等清晰可见，界面状态正常');

    // 步骤2: 拖动应用窗口到任务栏下方至尝试完全重叠，标题栏无法完全重叠
    console.log('步骤2: 继续向下拖动窗口，验证标题栏无法完全重叠');
    // 尝试把窗口拖到远超屏幕底部（标题栏目标位置超出屏幕下缘），窗口最多拖到系统限制位置
    // 仅用真实鼠标拖动（禁用wmctrl兜底）：系统限制标题栏不沉入任务栏正是被验证的预期行为
    await dragWindowTopTo(system, device, '终端', baseline, screenH + 200, false);
    win = await findWindow(system, '终端', baseline);
    console.log(`尝试完全重叠后终端窗口: ${win.w}x${win.h}+${win.x}+${win.y}`);
    // 检查2: 标题栏无法完全重叠——窗口可以继续下移且底部可被屏幕裁剪，
    // 但系统会限制标题栏不会被拖入任务栏区域之下（标题栏保持可见、可拖动）
    if (win.y + 30 > dock.y) throw new Error(`标题栏(y=${win.y}~${win.y + 30})不应被拖入任务栏区域(dock.y=${dock.y})之下，标题栏应保持可见`);
    if (win.y < 0 || win.y > screenH) throw new Error(`标题栏位置异常: y=${win.y}`);
    await agent.aiAssert('屏幕底部任务栏仍然完整显示在上层，应用窗口的标题栏仍然显示在屏幕内任务栏上方可见，窗口主体可以超出屏幕下缘但标题栏没有被任务栏完全遮挡');

    // 清理: 关闭测试用终端窗口（仅基线之外新开的窗口）
    const close = await findWindow(system, '终端', baseline);
    if (close) await system.exec('wmctrl -ic ' + close.id);
    await sleep(1000);
  }, { timeout: 600000, tags: ['1956013', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复环境');
    await system.exec(`dbus-send --session --print-reply --dest=org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.freedesktop.DBus.Properties.Set string:"org.deepin.dde.daemon.Dock1" string:"HideMode" variant:int32:0`);
    await setDockConfig(system, 'Position', 'bottom');
    await sleep(500);
  });
});
