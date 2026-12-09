/**
 * 用例 PMSID: 1832741
 * 用例标题: 【任务栏】【调节大小】居中模式，快速多次拖动调节大小即时更新展示
 * 生成时间: 2026-10-20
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
  // 树形输出行格式: "1920x48+0+0  +0+1032"（第一段为相对父窗口几何，末段为绝对位置），取宽高+绝对位置
  const m = String(r.stdout || '').match(/(\d+)x(\d+)[-+]\d+[-+]\d+\s+([-+]?\d+)[-+]([-+]?\d+)\s*$/);
  if (!m) return null;
  return { w: parseInt(m[1], 10), h: parseInt(m[2], 10), x: parseInt(m[3], 10), y: parseInt(m[4], 10) };
}

/** 读取 Dock_Size（任务栏大小）配置值 */
async function getDockSize(system) {
  const r = await system.exec('dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Dock_Size');
  return parseInt(String(r.stdout || '').replace(/"/g, '').trim(), 10);
}

/** 设置 dock 的 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key} -v ${value}`);
  await sleep(1500);
}

/**
 * 切换任务栏显示模式（1=经典模式 0=居中/时尚悬浮模式），切换后重启 dde-shell 使其生效。
 * 说明：dde-shell 2.0.x 中 DisplayMode dbus 属性已不控制任务栏视觉模式，
 * 应使用 Item_Alignment 配置：left=经典模式(全宽、图标居左)，fashion=居中/时尚悬浮模式(底部/顶部居中悬浮面板)。
 */
async function setDisplayMode(system, mode) {
  const alignment = mode === 1 ? 'left' : 'fashion';
  await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableFashionMode -v ${mode === 0 ? 'true' : 'false'}`);
  await system.exec(
    `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v ${alignment}`
  );
  await sleep(3000);
  await system.exec('systemctl --user restart dde-shell@DDE.service');
  for (let i = 0; i < 15; i++) {
    await sleep(2000);
    const rect = await tryGetDockRect(system);
    if (rect) { await sleep(3000); return; }
  }
  throw new Error('重启 dde-shell 后任务栏窗口未出现');
}

/** 快速拖拽任务栏边缘：按下后以极短间隔连续移动到目标点，模拟快速拖动 */
async function dragEdgeFast(device, startX, startY, endX, endY) {
  const pcService = device.getPCService();
  await pcService.mouse.move([{ x: startX, y: startY }]);
  await sleep(800); // 等待调节大小光标出现
  await pcService.mouse.pressButton(0);
  await sleep(200);
  const steps = 4;
  for (let i = 1; i <= steps; i++) {
    await pcService.mouse.move([
      { x: Math.round(startX + ((endX - startX) * i) / steps), y: Math.round(startY + ((endY - startY) * i) / steps) },
    ]);
    await sleep(80); // 极短间隔，模拟快速拖动
  }
  await sleep(200);
  await pcService.mouse.releaseButton(0);
  await sleep(1500);
}

describe('1832741-【任务栏】【调节大小】居中模式，快速多次拖动调节大小即时更新展示', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 前置处理，设置任务栏为居中模式、底部位置、默认大小');
    await setDisplayMode(system, 0);
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Dock_Size', '48');
    await sleep(2000);
    // 最小化所有应用窗口，避免其他窗口干扰AI视觉判断
    await hideAllWindows(system);
    await sleep(1500);
  });

  test('1832741-【任务栏】【调节大小】居中模式，快速多次拖动调节大小即时更新展示', async ({ device, uos, agent, system }) => {
    // 说明：实测本系统任务栏高度可调范围约为37~100（拖动超出会被钳制），Dock_Size配置始终与窗口高度实时同步
    // 步骤1: 第一次快速拖动 - 向上快速拖动居中任务栏上边界
    console.log('步骤1: 第一次快速拖动，向上快速拖动居中任务栏上边界');
    const rect1 = await tryGetDockRect(system);
    if (!rect1) throw new Error('无法获取任务栏窗口几何信息');
    const size1 = await getDockSize(system);
    const scale = rect1.h / size1;
    console.log(`拖动前任务栏: ${rect1.w}x${rect1.h}+${rect1.x}+${rect1.y}, scale=${scale.toFixed(2)}`);
    await dragEdgeFast(device, 960, rect1.y + 2, 960, rect1.y - 60);
    const rect2 = await tryGetDockRect(system);
    if (!rect2) throw new Error('第一次快速拖动后无法获取任务栏窗口几何信息');
    const size2 = await getDockSize(system);
    console.log(`第一次快速拖动后: ${rect2.w}x${rect2.h}+${rect2.x}+${rect2.y}, Dock_Size=${size2}`);
    // 检查1: 快速拖动后高度即时变大，配置与展示保持同步
    if (rect2.h <= rect1.h + 20) throw new Error(`第一次快速向上拖动后高度应变大，拖动前${rect1.h}，拖动后${rect2.h}`);
    if (Math.abs(rect2.h - size2 * scale) > 2) throw new Error(`快速拖动后大小配置未即时更新: Dock_Size=${size2}，期望渲染高度≈${Math.round(size2 * scale)}，窗口高度=${rect2.h}`);
    await agent.aiAssert('任务栏完整显示，包含应用图标和系统托盘，没有消失或显示异常');

    // 步骤2: 第二次快速拖动 - 紧接着向下快速拖动
    console.log('步骤2: 第二次快速拖动，向下快速拖动居中任务栏上边界');
    await dragEdgeFast(device, 960, rect2.y + 2, 960, rect2.y + 80);
    const rect3 = await tryGetDockRect(system);
    if (!rect3) throw new Error('第二次快速拖动后无法获取任务栏窗口几何信息');
    const size3 = await getDockSize(system);
    console.log(`第二次快速拖动后: ${rect3.w}x${rect3.h}+${rect3.x}+${rect3.y}, Dock_Size=${size3}`);
    // 检查2: 高度即时变小，与最后一次拖动方向一致
    if (rect3.h >= rect2.h) throw new Error(`第二次快速向下拖动后高度应减小，拖动前${rect2.h}，拖动后${rect3.h}`);
    if (rect3.h < rect1.h - 20) throw new Error(`任务栏高度异常过小: ${rect3.h}`);
    if (Math.abs(rect3.h - size3 * scale) > 2) throw new Error(`快速拖动后大小配置未即时更新: Dock_Size=${size3}，期望渲染高度≈${Math.round(size3 * scale)}，窗口高度=${rect3.h}`);
    await agent.aiAssert('任务栏完整显示，包含应用图标和系统托盘，没有消失或显示异常');

    // 步骤3: 第三次快速拖动 - 再向上快速拖动
    console.log('步骤3: 第三次快速拖动，再次向上快速拖动居中任务栏上边界');
    await dragEdgeFast(device, 960, rect3.y + 2, 960, rect3.y - 80);
    const rect4 = await tryGetDockRect(system);
    if (!rect4) throw new Error('第三次快速拖动后无法获取任务栏窗口几何信息');
    const size4 = await getDockSize(system);
    console.log(`第三次快速拖动后: ${rect4.w}x${rect4.h}+${rect4.x}+${rect4.y}, Dock_Size=${size4}`);
    // 检查3: 高度即时变大，多次快速拖动后任务栏仍正常响应
    if (rect4.h <= rect3.h) throw new Error(`第三次快速向上拖动后高度应增大，拖动前${rect3.h}，拖动后${rect4.h}`);
    if (Math.abs(rect4.h - size4 * scale) > 2) throw new Error(`快速拖动后大小配置未即时更新: Dock_Size=${size4}，期望渲染高度≈${Math.round(size4 * scale)}，窗口高度=${rect4.h}`);
    await agent.aiAssert('任务栏完整显示，包含应用图标和系统托盘，没有消失或显示异常');
  }, { timeout: 600000, tags: ['1832741', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏为经典模式及默认设置');
    await setDockConfig(system, 'Dock_Size', '48');
    await setDockConfig(system, 'Position', 'bottom');
    await setDisplayMode(system, 1);
    await sleep(1000);
  });
});
