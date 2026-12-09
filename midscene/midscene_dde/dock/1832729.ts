/**
 * 用例 PMSID: 1832729
 * 用例标题: 【任务栏】【调节大小】经典模式时默认大小（高度）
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

describe('1832729-【任务栏】【调节大小】经典模式时默认大小（高度）', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 前置处理，确保任务栏处于经典模式、底部位置、默认大小');
    // 前置1: 任务栏为经典模式（首次进入系统默认经典模式）
    await setDisplayMode(system, 1);
    console.log('已确保任务栏处于经典模式');
    // 前置2: 任务栏位置为底部（系统默认）
    await setDockConfig(system, 'Position', 'bottom');
    // 前置3: 任务栏大小恢复默认值48
    await setDockConfig(system, 'Dock_Size', '48');
    await sleep(2000);
    // 最小化所有应用窗口，避免其他窗口干扰AI视觉判断
    await hideAllWindows(system);
    await sleep(1500);
  });

  test('1832729-【任务栏】【调节大小】经典模式时默认大小（高度）', async ({ device, uos, agent, system }) => {
    // 步骤1: 观察任务栏默认大小（高度）
    console.log('步骤1: 观察经典模式底部位置下任务栏的默认大小（高度）');
    const rect = await tryGetDockRect(system);
    if (!rect) throw new Error('无法获取任务栏窗口几何信息');
    const size = await getDockSize(system);
    console.log(`任务栏窗口: ${rect.w}x${rect.h}+${rect.x}+${rect.y}, Dock_Size=${size}`);
    // 检查1: Dock_Size配置为默认值48；实际渲染高度可能因屏幕缩放不同，记录为基准厚度
    if (size !== 48) throw new Error(`Dock_Size配置应为默认值48，实际为${size}`);
    const baseThickness = rect.h;
    await agent.aiAssert('屏幕底部的任务栏高度为系统默认的较小高度，没有被手动调节变大，任务栏显示正常无异常');

    // 步骤2: 设置任务栏位置为左侧
    console.log('步骤2: 设置任务栏位置为屏幕左侧');
    await setDockConfig(system, 'Position', 'left');
    const rectLeft = await tryGetDockRect(system);
    if (!rectLeft) throw new Error('切换左侧后无法获取任务栏窗口几何信息');
    const sizeLeft = await getDockSize(system);
    console.log(`左侧任务栏窗口: ${rectLeft.w}x${rectLeft.h}+${rectLeft.x}+${rectLeft.y}, Dock_Size=${sizeLeft}`);
    // 检查2: 位置改变后任务栏厚度（渲染尺寸）保持一致，Dock_Size配置保持48
    if (Math.abs(rectLeft.w - baseThickness) > 10) throw new Error(`任务栏切换到左侧后厚度应与底部一致(${baseThickness})，实际为${rectLeft.w}`);
    if (sizeLeft !== 48) throw new Error(`切换位置后Dock_Size应保持48，实际为${sizeLeft}`);
    await agent.aiAssert('任务栏位于屏幕左侧，显示正常，包含应用图标和系统托盘，没有消失或显示异常');

    // 步骤3: 设置任务栏位置为上方
    console.log('步骤3: 设置任务栏位置为屏幕上方');
    await setDockConfig(system, 'Position', 'top');
    const rectTop = await tryGetDockRect(system);
    if (!rectTop) throw new Error('切换上方后无法获取任务栏窗口几何信息');
    const sizeTop = await getDockSize(system);
    console.log(`上方任务栏窗口: ${rectTop.w}x${rectTop.h}+${rectTop.x}+${rectTop.y}, Dock_Size=${sizeTop}`);
    // 检查3: 位置改变后任务栏大小不变
    if (Math.abs(rectTop.h - baseThickness) > 10) throw new Error(`任务栏切换到上方后高度应与底部一致(${baseThickness})，实际为${rectTop.h}`);
    if (sizeTop !== 48) throw new Error(`切换位置后Dock_Size应保持48，实际为${sizeTop}`);
    await agent.aiAssert('屏幕顶部边缘显示着系统任务栏，任务栏中有启动器图标、应用图标和系统托盘，任务栏完整显示，没有消失或显示异常');

    // 步骤4: 设置任务栏位置为右侧
    console.log('步骤4: 设置任务栏位置为屏幕右侧');
    await setDockConfig(system, 'Position', 'right');
    const rectRight = await tryGetDockRect(system);
    if (!rectRight) throw new Error('切换右侧后无法获取任务栏窗口几何信息');
    const sizeRight = await getDockSize(system);
    console.log(`右侧任务栏窗口: ${rectRight.w}x${rectRight.h}+${rectRight.x}+${rectRight.y}, Dock_Size=${sizeRight}`);
    // 检查4: 位置改变后任务栏大小不变
    if (Math.abs(rectRight.w - baseThickness) > 10) throw new Error(`任务栏切换到右侧后厚度应与底部一致(${baseThickness})，实际为${rectRight.w}`);
    if (sizeRight !== 48) throw new Error(`切换位置后Dock_Size应保持48，实际为${sizeRight}`);
    await agent.aiAssert('任务栏位于屏幕右侧，显示正常，包含应用图标和系统托盘，没有消失或显示异常');
  }, { timeout: 600000, tags: ['1832729', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复任务栏默认设置');
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Dock_Size', '48');
    await sleep(1000);
  });
});
