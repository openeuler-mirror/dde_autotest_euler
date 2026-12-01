/**
 * 用例 PMSID: 1502447
 * 用例标题: 【任务栏】【固定区域】【显示桌面区域】调节任务栏高度后，保持不展示显示桌面区域
 * 来源用例: 1262983 #1
 * 生成时间: 2026-11-17
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1502447.html
//
// 实现说明：
// 1. 测试机 dde-shell 2.0.60 不向 AT-SPI 暴露任务栏插件节点（整棵无障碍树只有 5 个空节点），
//    因此"显示桌面"按钮是否存在无法用 dogtail 节点判定。
// 2. 显示桌面按钮是一条几乎没有图标的窄条（位于任务栏最右端、小U同学图标右侧的竖线之后），
//    宽度仅十余像素，视觉断言无法可靠判定；改用悬停任务栏最右下角读取提示文字：
//    按钮存在时该位置提示"显示桌面"，按钮移除后该位置归属小U同学、提示"小U同学"。
// 3. 任务栏高度通过 dconfig 的 Dock_Size 调节（与在控制中心"任务栏大小"里调节等效），
//    每档都同时校验配置值与任务栏窗口的真实渲染高度，确保高度确实变化后再做视觉断言，
//    避免"高度没变但断言通过"的假通过。
// 4. 实测有效范围 40（渲染 50px）~100（渲染 125px），超出该范围会被任务栏钳制。

const DOCK_APP_ID = 'org.deepin.dde.shell';
const DOCK_RESOURCE = 'org.deepin.ds.dock';
// xdotool / xwininfo 需要的显示环境前缀
const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
// 控制中心"任务栏大小"的最大 / 最小档位
const DOCK_SIZE_MAX = 100;
const DOCK_SIZE_MIN = 40;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 读取任务栏 dconfig 配置项（返回值已去掉引号与空白） */
async function getDockConfig(system, key) {
  const res = await system.exec(`dde-dconfig --get -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key}`);
  return String(res.stdout || '').trim().replace(/^"|"$/g, '').trim();
}

/** 写入任务栏 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig set -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key} -v ${value}`);
  await sleep(500);
}

/**
 * 读取任务栏窗口在屏幕上的实际几何信息。
 * xwininfo 行形如：0x3200014 "org.deepin.ds.dock": (...)  2560x60+0+0  +0+1540
 */
async function getDockRect(system) {
  const res = await system.exec(`${DISP} xwininfo -root -tree 2>/dev/null | grep '"org.deepin.ds.dock"' | head -1`);
  const text = String(res.stdout || '');
  const size = text.match(/(\d+)x(\d+)\+/);
  const pos = text.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
  if (!size || !pos) {
    return null;
  }
  return { w: Number(size[1]), h: Number(size[2]), x: Number(pos[1]), y: Number(pos[2]) };
}

/** 读取屏幕当前分辨率 */
async function screenSize(system) {
  const res = await system.exec("xdpyinfo | awk '/dimensions:/ {print $2; exit}'");
  const matched = String(res.stdout || '').trim().match(/(\d+)x(\d+)/);
  if (matched) {
    return { width: Number(matched[1]), height: Number(matched[2]) };
  }
  return { width: 2560, height: 1600 };
}

/**
 * 把任务栏高度调到指定档位，并校验高度真实生效。
 * 同时校验 dconfig 配置值与任务栏窗口的实际渲染高度，两者都到位才算成功。
 */
async function setDockHeight(system, size, scale, sceneDesc) {
  console.log(`  [操作] 调节任务栏大小为 ${size}（${sceneDesc}）`);
  await setDockConfig(system, 'Dock_Size', size);
  const expected = Math.round(size * scale);
  let lastRect = null;
  // 任务栏重绘有延迟，轮询等待配置值与窗口高度同时到位
  for (let index = 0; index < 15; index += 1) {
    const value = await getDockConfig(system, 'Dock_Size');
    const rect = await getDockRect(system);
    lastRect = rect;
    if (value === String(size) && rect && Math.abs(rect.h - expected) <= 2) {
      await sleep(600);
      console.log(`  [校验] 任务栏大小已生效：Dock_Size=${value}，窗口高度 ${rect.h}px（期望 ${expected}px，缩放 ${scale.toFixed(2)}）`);
      return rect;
    }
    await sleep(500);
  }
  const nowValue = await getDockConfig(system, 'Dock_Size');
  throw new Error(
    `任务栏高度未生效：期望 Dock_Size=${size}、窗口高度≈${expected}px，`
    + `实际 Dock_Size=${nowValue}、窗口高度=${lastRect ? lastRect.h : 'unknown'}px`,
  );
}

/**
 * 把指针停在任务栏最右下角并等待悬停提示弹出。
 * 显示桌面按钮是一条几乎没有图标的窄条，只能靠提示文字判断它是否存在。
 */
async function hoverDockRightEnd(device, system) {
  const { width, height } = await screenSize(system);
  const pcService = device.getPCService();
  if (!pcService || !pcService.mouse) {
    throw new Error('无法获取鼠标控制能力，无法悬停任务栏右下角');
  }
  // 多次微移触发插件悬停态，最后一次停住等待提示框弹出
  for (let index = 0; index < 5; index += 1) {
    await pcService.mouse.move([{ x: width - 8, y: height - 8 }]);
    await sleep(400);
  }
  await sleep(1800);
  console.log('  [操作] 已悬停在任务栏最右下角，等待提示文字');
}

/**
 * 断言任务栏最右侧不存在"显示桌面"按钮区域。
 * 判据：悬停最右下角弹出的提示文字是"小U同学"（按钮存在时该位置提示"显示桌面"）。
 */
async function assertNoShowDesktopArea(agent, device, system, sceneDesc) {
  await hoverDockRightEnd(device, system);
  console.log(`  [断言] ${sceneDesc}：任务栏最右侧不应存在显示桌面按钮区域`);
  await agent.aiAssert('任务栏最右下角悬停弹出的提示文字是“小U同学”，不是“显示桌面”，说明最右侧已不是显示桌面按钮区域');
  await agent.logScreenshot(`${sceneDesc}-任务栏最右侧无显示桌面区域`);
}

describe('1502447-【任务栏】【固定区域】【显示桌面区域】调节任务栏高度后，保持不展示显示桌面区域', () => {
  let originalSize = '';
  let originalShowDesktop = '';
  let originalHideMode = '';
  let scale = 1.25;

  beforeAll(async ({ uos, system, device }) => {
    console.log('1. beforeAll: 构造测试场景');
    await uos.showDesktop();
    await sleep(1000);
    // 记录原始配置，供 afterAll 还原
    originalSize = await getDockConfig(system, 'Dock_Size');
    originalShowDesktop = await getDockConfig(system, 'enableShowDesktop');
    originalHideMode = await getDockConfig(system, 'Hide_Mode');
    console.log(`1. beforeAll: 原始配置 Dock_Size=${originalSize}、enableShowDesktop=${originalShowDesktop}、Hide_Mode=${originalHideMode}`);
    // 前置条件：任务栏在屏幕底部且一直显示，保证后续悬停能稳定触发
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Hide_Mode', 'keep-showing');
    await sleep(1500);
    // 计算实际渲染缩放比例（Dock_Size 与窗口像素高度之间可能存在缩放）
    const rect = await getDockRect(system);
    if (!rect) {
      throw new Error('无法获取任务栏窗口几何信息，测试环境异常');
    }
    const size = Number(originalSize);
    if (size > 0) {
      scale = rect.h / size;
    }
    console.log(`1. beforeAll: 任务栏窗口 ${rect.w}x${rect.h}+${rect.x}+${rect.y}，渲染缩放比例 ${scale.toFixed(2)}`);
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
  });

  test('1502447-【任务栏】【固定区域】【显示桌面区域】调节任务栏高度后，保持不展示显示桌面区域', async ({ device, agent, uos, system }) => {
    // 前置条件：桌面存在已打开的窗口（显示桌面按钮的作用对象）
    console.log('前置条件：打开文件管理器窗口，使桌面上存在已打开窗口');
    await uos.openApp('文件管理器');
    await sleep(3000);
    await agent.aiAssert('文件管理器窗口已打开，桌面上存在已打开的窗口');

    // ========== 步骤1：关闭 enableShowDesktop 开关，任务栏最右侧的显示桌面按钮即时消失 ==========
    console.log('步骤1：设置 enableShowDesktop=false，检查任务栏最右侧显示桌面按钮即时消失');
    await setDockConfig(system, 'enableShowDesktop', false);
    const showDesktopValue = await getDockConfig(system, 'enableShowDesktop');
    console.log(`步骤1：关闭后 enableShowDesktop = ${showDesktopValue}`);
    assert.assertTrue(showDesktopValue.includes('false'), `enableShowDesktop 应已置为 false，实际为 ${showDesktopValue}`);
    console.log('断言1：任务栏最右侧的显示桌面按钮区域已消失');
    await assertNoShowDesktopArea(agent, device, system, '断言1-关闭开关后');

    // ========== 步骤2：调节任务栏大小为最大，任务栏保持不显示显示桌面按钮 ==========
    console.log('步骤2：调节任务栏大小为最大');
    const baseRect = await getDockRect(system);
    const baseHeight = baseRect ? baseRect.h : 0;
    const maxRect = await setDockHeight(system, DOCK_SIZE_MAX, scale, '最大');
    // 像素级校验任务栏高度确实变大（比"看起来变大"更严格，避免视觉误判）
    console.log(`步骤2：任务栏高度 ${baseHeight}px → ${maxRect.h}px`);
    assert.assertTrue(maxRect.h > baseHeight, `任务栏为最大档时高度应变大，实际 ${baseHeight}px → ${maxRect.h}px`);
    await agent.aiAssert('任务栏完整显示在屏幕底部，未被截断，任务栏上的图标显示正常');
    console.log(`断言2：任务栏为最大高度（${maxRect.h}px）时仍不显示显示桌面按钮`);
    await assertNoShowDesktopArea(agent, device, system, '断言2-任务栏最大');

    // ========== 步骤3：调节任务栏大小为最小，任务栏保持不显示显示桌面按钮 ==========
    console.log('步骤3：调节任务栏大小为最小');
    const minRect = await setDockHeight(system, DOCK_SIZE_MIN, scale, '最小');
    // 像素级校验任务栏高度确实变小
    console.log(`步骤3：任务栏高度 ${maxRect.h}px → ${minRect.h}px`);
    assert.assertTrue(minRect.h < maxRect.h, `任务栏为最小档时高度应变小，实际 ${maxRect.h}px → ${minRect.h}px`);
    await agent.aiAssert('任务栏完整显示在屏幕底部，未被截断，任务栏上的图标显示正常');
    console.log(`断言3：任务栏为最小高度（${minRect.h}px）时仍不显示显示桌面按钮`);
    await assertNoShowDesktopArea(agent, device, system, '断言3-任务栏最小');

    // ========== 步骤4：反复多次调节任务栏大小，任务栏始终保持不显示显示桌面按钮 ==========
    console.log('步骤4：反复多次调节任务栏大小（最大→最小→最大→最小）');
    const repeatedPlan = [
      [DOCK_SIZE_MAX, '最大'],
      [DOCK_SIZE_MIN, '最小'],
      [DOCK_SIZE_MAX, '最大'],
      [DOCK_SIZE_MIN, '最小'],
    ];
    for (let index = 0; index < repeatedPlan.length; index += 1) {
      const [size, label] = repeatedPlan[index];
      const rect = await setDockHeight(system, size, scale, `第 ${index + 1} 次反复调节-${label}`);
      console.log(`断言4-${index + 1}：第 ${index + 1} 次反复调节后任务栏高 ${rect.h}px，仍不显示显示桌面按钮`);
      await assertNoShowDesktopArea(agent, device, system, `断言4-${index + 1}次调节后`);
    }

    // 收尾：关闭前置打开的窗口，避免影响后续用例
    await device.pressKey('Alt', 'F4');
    await sleep(1500);
  }, { timeout: 600000, tags: ['1502447', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, system, device }) => {
    console.log('3. afterAll: 还原环境');
    // 还原任务栏大小、显示桌面开关与隐藏模式
    if (originalSize) {
      await setDockConfig(system, 'Dock_Size', originalSize);
      console.log(`3. afterAll: 已还原 Dock_Size = ${originalSize}`);
    }
    if (originalShowDesktop) {
      await setDockConfig(system, 'enableShowDesktop', originalShowDesktop);
      console.log(`3. afterAll: 已还原 enableShowDesktop = ${originalShowDesktop}`);
    }
    if (originalHideMode) {
      await setDockConfig(system, 'Hide_Mode', originalHideMode);
      console.log(`3. afterAll: 已还原 Hide_Mode = ${originalHideMode}`);
    }
    await sleep(2000);
    // 关闭可能残留的窗口并回到桌面
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
    const rect = await getDockRect(system);
    console.log(`3. afterAll: 还原后任务栏窗口 ${rect ? `${rect.w}x${rect.h}+${rect.x}+${rect.y}` : 'unknown'}`);
  });
});
