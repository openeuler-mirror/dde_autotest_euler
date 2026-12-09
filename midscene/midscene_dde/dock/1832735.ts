/**
 * 用例 PMSID: 1832735
 * 用例标题: 【任务栏】【调节大小】经典模式，拖动调节大小即时更新展示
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

/** 物理拖拽任务栏边缘：从(startX,startY)按下左键分步拖动到(endX,endY)后松开 */
async function dragEdge(device, startX, startY, endX, endY) {
  const pcService = device.getPCService();
  await pcService.mouse.move([{ x: startX, y: startY }]);
  await sleep(1000); // 等待调节大小光标出现
  await pcService.mouse.pressButton(0);
  await sleep(400);
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    await pcService.mouse.move([
      { x: Math.round(startX + ((endX - startX) * i) / steps), y: Math.round(startY + ((endY - startY) * i) / steps) },
    ]);
    await sleep(150);
  }
  await sleep(400);
  await pcService.mouse.releaseButton(0);
  await sleep(1500);
}

describe('1832735-【任务栏】【调节大小】经典模式，拖动调节大小即时更新展示', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 前置处理，确保任务栏处于经典模式、底部位置、默认大小');
    await setDisplayMode(system, 1);
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Dock_Size', '48');
    await sleep(2000);
    // 最小化所有应用窗口，避免其他窗口干扰AI视觉判断
    await hideAllWindows(system);
    await sleep(1500);
  });

  test('1832735-【任务栏】【调节大小】经典模式，拖动调节大小即时更新展示', async ({ device, uos, agent, system }) => {
    // 说明：实测本系统任务栏高度可调范围约为46~100（拖动超出会被钳制），Dock_Size配置始终与窗口高度实时同步
    // 步骤1: 将鼠标放置到任务栏上边界处，待光标变成上下可调节状态，按住鼠标左键向上拖动任务栏上边界
    console.log('步骤1: 向上拖动任务栏上边界，调节任务栏大小');
    const rect1 = await tryGetDockRect(system);
    if (!rect1) throw new Error('无法获取任务栏窗口几何信息');
    const size1 = await getDockSize(system);
    // 计算渲染缩放比例（不同机器/屏幕缩放下，Dock_Size 与实际像素可能不一致）
    const scale = rect1.h / size1;
    console.log(`拖动前任务栏: ${rect1.w}x${rect1.h}+${rect1.x}+${rect1.y}, scale=${scale.toFixed(2)}`);
    await dragEdge(device, 960, rect1.y + 2, 960, rect1.y - 60);
    const rect2 = await tryGetDockRect(system);
    if (!rect2) throw new Error('拖动后无法获取任务栏窗口几何信息');
    const size2 = await getDockSize(system);
    console.log(`向上拖动60px后任务栏: ${rect2.w}x${rect2.h}+${rect2.x}+${rect2.y}, Dock_Size=${size2}`);
    // 检查1: 任务栏高度即时变大，且配置与实际展示保持同步（按初始缩放比例）
    if (rect2.h <= rect1.h + 20) throw new Error(`向上拖动后任务栏高度应明显变大，拖动前${rect1.h}，拖动后${rect2.h}`);
    if (Math.abs(rect2.h - size2 * scale) > 2) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${size2}，期望渲染高度≈${Math.round(size2 * scale)}，实际窗口高度=${rect2.h}`);
    await agent.aiAssert('任务栏完整显示，包含应用图标和系统托盘，没有消失或显示异常');

    // 步骤2: 继续按住上边界向屏幕顶部方向拖动，将任务栏调节到最大高度
    console.log('步骤2: 继续向上拖动任务栏上边界到较大高度');
    await dragEdge(device, 960, rect2.y + 2, 960, rect2.y - 400);
    const rect3 = await tryGetDockRect(system);
    if (!rect3) throw new Error('二次拖动后无法获取任务栏窗口几何信息');
    const size3 = await getDockSize(system);
    console.log(`再次向上拖动后任务栏: ${rect3.w}x${rect3.h}+${rect3.x}+${rect3.y}, Dock_Size=${size3}`);
    // 检查2: 任务栏达到较大高度且即时更新
    if (rect3.h <= rect2.h + 5) throw new Error(`继续向上拖动后高度应达到较大值，拖动前${rect2.h}，拖动后${rect3.h}`);
    if (Math.abs(rect3.h - size3 * scale) > 2) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${size3}，期望渲染高度≈${Math.round(size3 * scale)}，实际窗口高度=${rect3.h}`);
    await agent.aiAssert('任务栏完整显示，包含应用图标和系统托盘，没有消失或显示异常');

    // 步骤3: 按住任务栏上边界向下拖动，减小任务栏高度
    console.log('步骤3: 向下拖动任务栏上边界，减小任务栏高度');
    await dragEdge(device, 960, rect3.y + 2, 960, rect3.y + 80);
    const rect4 = await tryGetDockRect(system);
    if (!rect4) throw new Error('向下拖动后无法获取任务栏窗口几何信息');
    const size4 = await getDockSize(system);
    console.log(`向下拖动后任务栏: ${rect4.w}x${rect4.h}+${rect4.x}+${rect4.y}, Dock_Size=${size4}`);
    // 检查3: 任务栏高度即时减小
    if (rect4.h >= rect3.h - 20) throw new Error(`向下拖动后任务栏高度应明显减小，拖动前${rect3.h}，拖动后${rect4.h}`);
    if (Math.abs(rect4.h - size4 * scale) > 2) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${size4}，期望渲染高度≈${Math.round(size4 * scale)}，实际窗口高度=${rect4.h}`);
    await agent.aiAssert('任务栏完整显示，包含应用图标和系统托盘，没有消失或显示异常');

    // 步骤4: 向下拖动任务栏上边界到最小，观察最小高度展示
    console.log('步骤4: 向下拖动任务栏上边界到最小值');
    await dragEdge(device, 960, rect4.y + 2, 960, 1078);
    const rect5 = await tryGetDockRect(system);
    if (!rect5) throw new Error('拖到最小后无法获取任务栏窗口几何信息');
    const size5 = await getDockSize(system);
    console.log(`拖到最小后任务栏: ${rect5.w}x${rect5.h}+${rect5.x}+${rect5.y}, Dock_Size=${size5}`);
    // 检查4: 任务栏高度减小到最小值且展示正常
    if (rect5.h > rect4.h + 2) throw new Error(`拖到最小后高度不应大于之前高度${rect4.h}，实际为${rect5.h}`);
    if (rect5.h < rect1.h - 20) throw new Error(`任务栏最小高度异常过小: ${rect5.h}`);
    if (Math.abs(rect5.h - size5 * scale) > 2) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${size5}，期望渲染高度≈${Math.round(size5 * scale)}，实际窗口高度=${rect5.h}`);
    await agent.aiAssert('任务栏完整显示，包含应用图标和系统托盘，没有消失或显示异常');
  }, { timeout: 600000, tags: ['1832735', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏默认设置');
    await setDockConfig(system, 'Dock_Size', '48');
    await setDockConfig(system, 'Position', 'bottom');
    await sleep(1000);
  });
});
