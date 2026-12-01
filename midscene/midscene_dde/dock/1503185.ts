/**
 * 用例 PMSID: 1503185
 * 用例标题: 【任务栏】【固定区域】hover插件图标即时展示tips
 * 来源用例: 1322985 #1
 * 生成时间: 2026-11-17
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1503185.html
//
// 实现说明：
// 1. 测试机 dde-shell 2.0.60 不向 AT-SPI 暴露任务栏插件节点，无法用 dogtail 悬停，
//    改用 device.getPCService().mouse.move 直接驱动鼠标悬停。
// 2. 提示框是独立窗口 dde-shell/paneltooltip：未悬停时残留一个 13x13 的占位窗口，
//    悬停插件后变成正常尺寸。因此"提示是否即时弹出"可以用该窗口的真实尺寸做确定性判定，
//    再叠加 AI 读取提示文字，避免只靠视觉判断"看起来有提示"。
// 3. 插件图标的精确 x 坐标由主题缩放决定，故对每个待测图标在 ±24px 范围内小步扫描，
//    扫到提示框即认为命中该图标；扫描不到则判定该图标未弹出提示（失败）。

const DOCK_APP_ID = 'org.deepin.dde.shell';
const DOCK_RESOURCE = 'org.deepin.ds.dock';
const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
// 提示框窗口名
const TOOLTIP_WINDOW = 'dde-shell/paneltooltip';
// 待验证的固定区域插件：相对任务栏右端的偏移量（像素）与名称
const PLUGIN_OFFSETS = [
  { offset: 40, label: '最右端插件（小U同学）' },
  { offset: 110, label: '时间日期插件' },
  { offset: 180, label: '音量/声音插件' },
  { offset: 250, label: '网络/蓝牙类插件' },
];
// 悬停命中扫描范围与步长（像素）
const SCAN_RANGE = 24;
const SCAN_STEP = 8;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 读取任务栏 dconfig 配置项 */
async function getDockConfig(system, key) {
  const res = await system.exec(`dde-dconfig --get -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key}`);
  return String(res.stdout || '').trim().replace(/^"|"$/g, '').trim();
}

/** 写入任务栏 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig set -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key} -v ${value}`);
  await sleep(500);
}

/** 读取任务栏窗口几何信息 */
async function getDockRect(system) {
  const res = await system.exec(`${DISP} xwininfo -root -tree 2>/dev/null | grep '"org.deepin.ds.dock"' | head -1`);
  const matched = String(res.stdout || '').match(/(\d+)x(\d+)\+\d+\+\d+\s+\+(-?\d+)\+(-?\d+)\s*$/);
  if (!matched) {
    return null;
  }
  return { w: Number(matched[1]), h: Number(matched[2]), x: Number(matched[3]), y: Number(matched[4]) };
}

/** 读取屏幕分辨率 */
async function screenSize(system) {
  const res = await system.exec("xdpyinfo | awk '/dimensions:/ {print $2; exit}'");
  const matched = String(res.stdout || '').trim().match(/(\d+)x(\d+)/);
  return matched ? { width: Number(matched[1]), height: Number(matched[2]) } : { width: 2560, height: 1600 };
}

/**
 * 读取提示框窗口几何信息。
 * 未悬停时存在 13x13 的占位窗口，故只有尺寸大于 20px 才认为提示框已弹出。
 */
async function getTooltipRect(system) {
  const res = await system.exec(
    `${DISP} xwininfo -root -tree 2>/dev/null | grep '${TOOLTIP_WINDOW}' | grep -oE '[0-9]+x[0-9]+\\+[0-9-]+\\+[0-9-]+'`,
  );
  const lines = String(res.stdout || '').split('\n').map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    const matched = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    if (!matched) {
      continue;
    }
    const rect = { w: Number(matched[1]), h: Number(matched[2]), x: Number(matched[3]), y: Number(matched[4]) };
    if (rect.w > 20 && rect.h > 10) {
      return rect;
    }
  }
  return null;
}

/** 把指针移开并等待提示框消失，保证下一次悬停是"从无到有"的即时展示 */
async function resetHover(system, device, screen) {
  const pcService = device.getPCService();
  await pcService.mouse.move([{ x: Math.round(screen.width / 2), y: Math.round(screen.height / 2) }]);
  for (let index = 0; index < 10; index += 1) {
    await sleep(300);
    if (!(await getTooltipRect(system))) {
      return;
    }
  }
}

/**
 * 在指定 x 附近小步扫描悬停，直到提示框弹出。
 * 返回命中的坐标与提示框几何；未弹出返回 null。
 */
async function hoverUntilTooltip(system, device, screen, centerX, y) {
  await resetHover(system, device, screen);
  const pcService = device.getPCService();
  for (let offset = -SCAN_RANGE; offset <= SCAN_RANGE; offset += SCAN_STEP) {
    const x = centerX + offset;
    await pcService.mouse.move([{ x, y }]);
    // 悬停提示有约 1s 的延迟，逐点等待后再判断
    for (let wait = 0; wait < 3; wait += 1) {
      await sleep(400);
      const rect = await getTooltipRect(system);
      if (rect) {
        console.log(`  [命中] x=${x}、y=${y} 处弹出提示框 ${rect.w}x${rect.h}+${rect.x}+${rect.y}`);
        return { x, y, rect };
      }
    }
  }
  return null;
}

describe('1503185-【任务栏】【固定区域】hover插件图标即时展示tips', () => {
  let originalHideMode = '';

  beforeAll(async ({ uos, system, device }) => {
    console.log('1. beforeAll: 构造测试场景');
    await uos.showDesktop();
    await sleep(1000);
    originalHideMode = await getDockConfig(system, 'Hide_Mode');
    console.log(`1. beforeAll: 原始 Hide_Mode = ${originalHideMode}`);
    // 前置条件：任务栏在底部且一直显示，保证图标可稳定悬停
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Hide_Mode', 'keep-showing');
    await sleep(1500);
    const screen = await screenSize(system);
    const rect = await getDockRect(system);
    if (!rect) {
      throw new Error('无法获取任务栏窗口几何信息，测试环境异常');
    }
    console.log(`1. beforeAll: 屏幕 ${screen.width}x${screen.height}，任务栏 ${rect.w}x${rect.h}+${rect.x}+${rect.y}`);
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
  });

  test('1503185-【任务栏】【固定区域】hover插件图标即时展示tips', async ({ device, agent, uos, system }) => {
    const screen = await screenSize(system);
    // 先回到桌面并等提示框消失，避免上一次用例残留的提示干扰判定
    await uos.showDesktop();
    await sleep(1500);
    await resetHover(system, device, screen);

    const initialTooltip = await getTooltipRect(system);
    assert.assertTrue(initialTooltip === null, '未悬停任何插件时不应展示提示框');
    console.log('前置校验：未悬停时没有提示框，符合预期');

    for (let index = 0; index < PLUGIN_OFFSETS.length; index += 1) {
      const plugin = PLUGIN_OFFSETS[index];
      const offset = plugin.offset;
      const label = plugin.label;
      const dockRect = await getDockRect(system);
      if (!dockRect) {
        throw new Error('无法获取任务栏窗口几何信息，测试环境异常');
      }
      const centerX = dockRect.x + dockRect.w - offset;
      const centerY = dockRect.y + Math.round(dockRect.h / 2);
      console.log(`===== 步骤${index + 1}：悬停 ${label}（x≈${centerX}，y=${centerY}），检查即时展示 tips =====`);

      const hit = await hoverUntilTooltip(system, device, screen, centerX, centerY);
      // 断言1：悬停插件图标后提示框即时弹出（提示框窗口由 13x13 占位变为正常尺寸）
      console.log(`断言1：${label} 悬停后提示框应即时弹出`);
      assert.assertTrue(hit !== null, `悬停 ${label}（x=${centerX}±${SCAN_RANGE}）后未弹出提示框`);
      assert.assertTrue(hit.rect.w > 20 && hit.rect.h > 10, `${label} 提示框尺寸异常：${hit.rect.w}x${hit.rect.h}`);

      // 断言2：提示框出现在指针附近（不会跑到屏幕另一侧）
      console.log(`断言2：${label} 的提示框应展示在指针附近`);
      const offsetX = Math.abs(hit.rect.x + Math.round(hit.rect.w / 2) - hit.x);
      const offsetY = Math.abs(hit.rect.y + Math.round(hit.rect.h / 2) - hit.y);
      console.log(`  [数据] 提示框中心与指针水平距离 ${offsetX}px、垂直距离 ${offsetY}px`);
      assert.assertTrue(offsetX <= 400, `${label} 提示框水平方向偏离指针过远：${offsetX}px`);
      assert.assertTrue(offsetY <= 300, `${label} 提示框垂直方向偏离指针过远：${offsetY}px`);

      // 断言3：提示文字内容正常展示（非空白）
      // 提示框有自动消失计时，AI 截图有延迟，故先微移指针重新触发悬停，再立即做视觉断言
      console.log(`断言3：${label} 的提示文字应正常展示`);
      await device.getPCService().mouse.move([{ x: hit.x + 3, y: hit.y }]);
      await sleep(200);
      await device.getPCService().mouse.move([{ x: hit.x, y: hit.y }]);
      await sleep(600);
      await agent.aiAssert('鼠标指针附近出现了一个提示框，提示框内有清晰可读的文字（插件名称或时间日期信息均可），文字完整、不是空白也没有乱码');
      await agent.logScreenshot(`${label}-悬停提示`);
    }

    // 收尾：把指针移开，确认悬停结束后提示框自动消失
    console.log('步骤5：移开指针，检查提示框自动消失');
    await resetHover(system, device, screen);
    const finalTooltip = await getTooltipRect(system);
    assert.assertTrue(finalTooltip === null, '指针移开后提示框应自动消失');
    console.log('断言5：指针移开后提示框已自动消失');
  }, { timeout: 600000, tags: ['1503185', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, system, device }) => {
    console.log('3. afterAll: 还原环境');
    if (originalHideMode) {
      await setDockConfig(system, 'Hide_Mode', originalHideMode);
      console.log(`3. afterAll: 已还原 Hide_Mode = ${originalHideMode}`);
    }
    await sleep(1500);
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
  });
});
