/**
 * 用例 PMSID: 1503779
 * 用例标题: 【任务栏】【快捷面板】快捷面板入口图标展示效果
 * 生成时间: 2026-11-04
 * 用例编写人: UT001707（陈慧）
 */

describe('1503779-【任务栏】【快捷面板】快捷面板入口图标展示效果', () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const DEFAULT_HEIGHT = 48;
  const MAX_HEIGHT = 100;
  const MIN_HEIGHT = 46;
  let originalSize = DEFAULT_HEIGHT;

  /** 读取 Dock_Size（任务栏大小）配置值 */
  const getDockSize = async (system) => {
    const r = await system.exec('dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Dock_Size');
    return parseInt(String(r.stdout || '').replace(/"/g, '').trim(), 10);
  };

  /** 设置 dock 的 dconfig 配置项 */
  const setDockConfig = async (system, key, value) => {
    await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key} -v ${value}`);
    await sleep(1500);
  };

  /** 读取任务栏窗口几何信息，返回 { w, h, x, y }，失败返回 null */
  const tryGetDockRect = async (system) => {
    const r = await system.exec('xwininfo -root -tree | grep \'"org.deepin.ds.dock"\' | head -1');
    // 树形输出行格式: "1920x48+0+0  +0+1032"（第一段为相对父窗口几何，末段为绝对位置），取宽高+绝对位置
    const m = String(r.stdout || '').match(/(\d+)x(\d+)[-+]\d+[-+]\d+\s+([-+]?\d+)[-+]([-+]?\d+)\s*$/);
    if (!m) return null;
    return { w: parseInt(m[1], 10), h: parseInt(m[2], 10), x: parseInt(m[3], 10), y: parseInt(m[4], 10) };
  };

  // 调节任务栏高度：设置 Dock_Size 并校验配置值与实际窗口高度同步变化（按初始渲染缩放比例）
  const setTaskbarHeight = async (system, height, scale) => {
    await setDockConfig(system, 'Dock_Size', height);
    const size = await getDockSize(system);
    if (size !== height) {
      throw new Error(`任务栏高度未生效，期望 ${height}，当前 Dock_Size=${size}`);
    }
    // 轮询等待任务栏窗口完成重绘（高度连续两次一致）后再做视觉断言，避免截到重绘中的旧界面
    const expected = Math.round(size * scale);
    let last = null;
    for (let i = 0; i < 12; i++) {
      const rect = await tryGetDockRect(system);
      last = rect;
      if (rect && Math.abs(rect.h - expected) <= 2) {
        await sleep(300);
        const again = await tryGetDockRect(system);
        if (again && again.h === rect.h) {
          await sleep(700);
          console.log(`任务栏高度已调整为 ${height}，实际窗口高度 ${again.h}`);
          return again;
        }
      }
      await sleep(500);
    }
    throw new Error(`任务栏高度未即时更新: Dock_Size=${size}，期望渲染高度≈${expected}，实际窗口高度=${last ? last.h : 'unknown'}`);
  };

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    // 前置条件：任务栏在屏幕底部正常展示
    await setDockConfig(system, 'Position', 'bottom');
    const size = await getDockSize(system);
    if (!Number.isNaN(size)) originalSize = size;
    console.log('原始任务栏高度 Dock_Size:', originalSize);
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503779-【任务栏】【快捷面板】快捷面板入口图标展示效果', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 计算渲染缩放比例（不同机器/屏幕缩放下，Dock_Size 与实际像素可能不一致）
    const rect0 = await tryGetDockRect(system);
    const size0 = await getDockSize(system);
    if (!rect0) {
      throw new Error('无法获取任务栏窗口几何信息');
    }
    const scale = rect0.h / size0;
    console.log(`当前任务栏: ${rect0.w}x${rect0.h}+${rect0.x}+${rect0.y}，Dock_Size=${size0}，scale=${scale.toFixed(2)}`);

    // ========== 步骤1: 检查快捷面板入口图标展示效果 ==========
    console.log('\n====== 步骤1: 检查快捷面板入口图标展示效果 ======');
    await agent.aiAssert(
      '任务栏右侧插件区中，快捷面板入口图标与相邻的插件图标（网络、音量、通知等）风格统一，图标大小一致，图标之间的间距一致，整体排列对齐',
      { timeout: 10000 }
    );
    console.log('步骤1 PASS');

    // ========== 步骤2: 调节任务栏高度，观察图标展示 ==========
    console.log('\n====== 步骤2: 调节任务栏高度，观察图标展示 ======');
    // 高度调大
    await setTaskbarHeight(system, MAX_HEIGHT, scale);
    await agent.aiAssert(
      '当前任务栏高度较大，快捷面板入口图标清晰完整、大小正常，没有被拉伸变形，图标之间间距均匀，整体排列对齐',
      { timeout: 10000 }
    );
    // 高度调小
    await setTaskbarHeight(system, MIN_HEIGHT, scale);
    await agent.aiAssert(
      '当前任务栏高度较小，快捷面板入口图标清晰完整、大小正常，没有被压缩变形，图标之间间距均匀，整体排列对齐',
      { timeout: 10000 }
    );
    // 恢复默认高度
    await setTaskbarHeight(system, originalSize, scale);
    await agent.aiAssert(
      '当前任务栏为常规默认高度，快捷面板入口图标与相邻插件图标大小一致、间距一致、整体对齐，图标展示正常',
      { timeout: 10000 }
    );
    console.log('步骤2 PASS');

  }, { timeout: 600000, tags: ['1503779', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    // 还原任务栏高度与位置
    await setDockConfig(system, 'Dock_Size', originalSize);
    await setDockConfig(system, 'Position', 'bottom');
    await sleep(1000);
    await device.releaseAllKeys();
    await uos.showDesktop();
  });
});
