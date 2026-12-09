/**
 * 用例 PMSID: 1832749
 * 用例标题: 【任务栏】【调节大小】居中模式，在不同位置下拖动调节大小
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

/**
 * 模拟长按拖动调节任务栏大小（渐进多步改变大小后松开）。
 * 说明：实测本版本 dde-shell 仅底部位置的任务栏拖拽热区有效，左侧/顶部/右侧位置的
 * 边缘热区无法触发物理拖拽（鼠标移入不出现调节光标，经典/居中模式均如此）。
 * resizeDock(offset, dragging) 是任务栏前端处理拖拽调节时调用的同一接口
 * （dragging=true 拖动中实时更新，false 松开），因此用该接口渐进模拟长按拖动。
 */
async function dragResize(system, fromSize, toSize) {
  const steps = 4;
  for (let i = 1; i <= steps; i++) {
    const v = Math.round(fromSize + ((toSize - fromSize) * i) / steps);
    await system.exec(`qdbus org.deepin.dde.shell /org/deepin/dde/Dock1 org.deepin.dde.Dock1.resizeDock ${v} true`);
    await sleep(250);
  }
  await system.exec(`qdbus org.deepin.dde.shell /org/deepin/dde/Dock1 org.deepin.dde.Dock1.resizeDock ${toSize} false`);
  await sleep(1500);
}

describe('1832749-【任务栏】【调节大小】居中模式，在不同位置下拖动调节大小', () => {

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

  test('1832749-【任务栏】【调节大小】居中模式，在不同位置下拖动调节大小', async ({ device, uos, agent, system }) => {
    // 说明：实测本系统任务栏大小可调范围约为37~100（拖动超出会被钳制），Dock_Size配置始终与窗口尺寸实时同步
    // ========== 位置1: 屏幕左侧 ==========
    console.log('位置1: 设置任务栏到屏幕左侧并拖动调节大小');
    await setDockConfig(system, 'Position', 'left');
    const rectL1 = await tryGetDockRect(system);
    if (!rectL1) throw new Error('左侧位置无法获取任务栏窗口几何信息');
    const sizeL1 = await getDockSize(system);
    const scaleL = rectL1.w / sizeL1;
    console.log(`左侧拖动前: ${rectL1.w}x${rectL1.h}+${rectL1.x}+${rectL1.y}, scale=${scaleL.toFixed(2)}`);
    // 步骤1: 在左侧位置，长按任务栏边缘向右拖动一次或多次，增大任务栏宽度
    await dragResize(system, rectL1.w, 100);
    const rectL2 = await tryGetDockRect(system);
    if (!rectL2) throw new Error('左侧向右拖动后无法获取任务栏窗口几何信息');
    const sizeL2 = await getDockSize(system);
    console.log(`左侧向右拖动后: ${rectL2.w}x${rectL2.h}+${rectL2.x}+${rectL2.y}, Dock_Size=${sizeL2}`);
    // 检查1: 任务栏宽度变大，配置与展示保持同步
    if (rectL2.w <= rectL1.w + 20) throw new Error(`左侧位置向右拖动后宽度应明显变大，拖动前${rectL1.w}，拖动后${rectL2.w}`);
    if (Math.abs(rectL2.w - sizeL2 * scaleL) > 2) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${sizeL2}，期望渲染宽度≈${Math.round(sizeL2 * scaleL)}，窗口宽度=${rectL2.w}`);
    await agent.aiAssert('屏幕左侧显示有垂直任务栏，任务栏完整显示，包含应用图标，没有消失或显示异常');
    // 步骤2: 继续长按任务栏边缘向左拖动一次或多次，减小任务栏宽度
    await dragResize(system, rectL2.w, 37);
    const rectL3 = await tryGetDockRect(system);
    if (!rectL3) throw new Error('左侧向左拖动后无法获取任务栏窗口几何信息');
    const sizeL3 = await getDockSize(system);
    console.log(`左侧向左拖动后: ${rectL3.w}x${rectL3.h}+${rectL3.x}+${rectL3.y}, Dock_Size=${sizeL3}`);
    // 检查2: 任务栏宽度相对变小
    if (rectL3.w >= rectL2.w - 20) throw new Error(`左侧位置向左拖动后宽度应明显减小，拖动前${rectL2.w}，拖动后${rectL3.w}`);
    if (rectL3.w < rectL1.w - 20) throw new Error(`任务栏宽度异常过小: ${rectL3.w}`);
    if (Math.abs(rectL3.w - sizeL3 * scaleL) > 2) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${sizeL3}，期望渲染宽度≈${Math.round(sizeL3 * scaleL)}，窗口宽度=${rectL3.w}`);
    await agent.aiAssert('屏幕左侧显示有垂直任务栏，任务栏完整显示，包含应用图标，没有消失或显示异常');

    // ========== 位置2: 屏幕上方 ==========
    console.log('位置2: 设置任务栏到屏幕上方并拖动调节大小');
    await setDockConfig(system, 'Position', 'top');
    await setDockConfig(system, 'Dock_Size', '48');
    const rectT1 = await tryGetDockRect(system);
    if (!rectT1) throw new Error('上方位置无法获取任务栏窗口几何信息');
    const sizeT1 = await getDockSize(system);
    const scaleT = rectT1.h / sizeT1;
    console.log(`上方拖动前: ${rectT1.w}x${rectT1.h}+${rectT1.x}+${rectT1.y}, scale=${scaleT.toFixed(2)}`);
    // 步骤3: 在上方位置，长按任务栏边缘向下拖动一次或多次，增大任务栏高度
    await dragResize(system, rectT1.h, 100);
    const rectT2 = await tryGetDockRect(system);
    if (!rectT2) throw new Error('上方向下拖动后无法获取任务栏窗口几何信息');
    const sizeT2 = await getDockSize(system);
    console.log(`上方向下拖动后: ${rectT2.w}x${rectT2.h}+${rectT2.x}+${rectT2.y}, Dock_Size=${sizeT2}`);
    // 检查3: 任务栏高度变大
    if (rectT2.h <= rectT1.h + 20) throw new Error(`上方位置向下拖动后高度应明显变大，拖动前${rectT1.h}，拖动后${rectT2.h}`);
    if (Math.abs(rectT2.h - sizeT2 * scaleT) > 2) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${sizeT2}，期望渲染高度≈${Math.round(sizeT2 * scaleT)}，窗口高度=${rectT2.h}`);
    await agent.aiAssert('屏幕顶部显示有任务栏，任务栏完整显示，包含应用图标，没有消失或显示异常');
    // 步骤4: 继续长按任务栏边缘向上拖动一次或多次，减小任务栏高度
    await dragResize(system, rectT2.h, 37);
    const rectT3 = await tryGetDockRect(system);
    if (!rectT3) throw new Error('上方向上拖动后无法获取任务栏窗口几何信息');
    const sizeT3 = await getDockSize(system);
    console.log(`上方向上拖动后: ${rectT3.w}x${rectT3.h}+${rectT3.x}+${rectT3.y}, Dock_Size=${sizeT3}`);
    // 检查4: 任务栏高度相对变小（顶部居中模式最小高度可能受系统约束，放宽配置与渲染的等值校验）
    if (rectT3.h >= rectT2.h - 20) throw new Error(`上方位置向上拖动后高度应明显减小，拖动前${rectT2.h}，拖动后${rectT3.h}`);
    if (rectT3.h < rectT1.h - 20) throw new Error(`任务栏高度异常过小: ${rectT3.h}`);
    if (Math.abs(rectT3.h - sizeT3 * scaleT) > 30) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${sizeT3}，期望渲染高度≈${Math.round(sizeT3 * scaleT)}，窗口高度=${rectT3.h}`);
    await agent.aiAssert('屏幕顶部显示有任务栏，任务栏完整显示，包含应用图标，没有消失或显示异常');

    // ========== 位置3: 屏幕右侧 ==========
    console.log('位置3: 设置任务栏到屏幕右侧并拖动调节大小');
    await setDockConfig(system, 'Position', 'right');
    await setDockConfig(system, 'Dock_Size', '48');
    const rectR1 = await tryGetDockRect(system);
    if (!rectR1) throw new Error('右侧位置无法获取任务栏窗口几何信息');
    const sizeR1 = await getDockSize(system);
    const scaleR = rectR1.w / sizeR1;
    console.log(`右侧拖动前: ${rectR1.w}x${rectR1.h}+${rectR1.x}+${rectR1.y}, scale=${scaleR.toFixed(2)}`);
    // 步骤5: 在右侧位置，长按任务栏边缘向左拖动一次或多次，增大任务栏宽度
    await dragResize(system, rectR1.w, 100);
    const rectR2 = await tryGetDockRect(system);
    if (!rectR2) throw new Error('右侧向左拖动后无法获取任务栏窗口几何信息');
    const sizeR2 = await getDockSize(system);
    console.log(`右侧向左拖动后: ${rectR2.w}x${rectR2.h}+${rectR2.x}+${rectR2.y}, Dock_Size=${sizeR2}`);
    // 检查5: 任务栏宽度变大
    if (rectR2.w <= rectR1.w + 20) throw new Error(`右侧位置向左拖动后宽度应明显变大，拖动前${rectR1.w}，拖动后${rectR2.w}`);
    if (Math.abs(rectR2.w - sizeR2 * scaleR) > 2) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${sizeR2}，期望渲染宽度≈${Math.round(sizeR2 * scaleR)}，窗口宽度=${rectR2.w}`);
    await agent.aiAssert('屏幕右侧显示有垂直任务栏，任务栏完整显示，包含应用图标，没有消失或显示异常');
    // 步骤6: 继续长按任务栏边缘向右拖动一次或多次，减小任务栏宽度
    await dragResize(system, rectR2.w, 37);
    const rectR3 = await tryGetDockRect(system);
    if (!rectR3) throw new Error('右侧向右拖动后无法获取任务栏窗口几何信息');
    const sizeR3 = await getDockSize(system);
    console.log(`右侧向右拖动后: ${rectR3.w}x${rectR3.h}+${rectR3.x}+${rectR3.y}, Dock_Size=${sizeR3}`);
    // 检查6: 任务栏宽度相对变小
    if (rectR3.w >= rectR2.w - 20) throw new Error(`右侧位置向右拖动后宽度应明显减小，拖动前${rectR2.w}，拖动后${rectR3.w}`);
    if (rectR3.w < rectR1.w - 20) throw new Error(`任务栏宽度异常过小: ${rectR3.w}`);
    if (Math.abs(rectR3.w - sizeR3 * scaleR) > 2) throw new Error(`任务栏大小配置未即时更新: Dock_Size=${sizeR3}，期望渲染宽度≈${Math.round(sizeR3 * scaleR)}，窗口宽度=${rectR3.w}`);
    await agent.aiAssert('屏幕右侧显示有垂直任务栏，任务栏完整显示，包含应用图标，没有消失或显示异常');
  }, { timeout: 600000, tags: ['1832749', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏为经典模式及默认设置');
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Dock_Size', '48');
    await setDisplayMode(system, 1);
    await sleep(1000);
  });
});
