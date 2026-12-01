/**
 * 用例 PMSID: 1503157
 * 用例标题: 【任务栏】【固定区域】【日历】日历插件面板可根据任务栏在不同位置正常展示
 * 来源用例: 1322981 #1
 * 生成时间: 2026-11-17
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1503157.html
//
// 实现说明：
// 1. 测试机 dde-shell 2.0.60 不向 AT-SPI 暴露任务栏插件节点，无法用 dogtail 点击时间插件，
//    故用 agent.aiTap 视觉定位"任务栏上的时间日期区域"来打开日历面板。
// 2. 日历面板是独立窗口 dde-shell/panelpopup，可直接用 xwininfo 读取它的真实几何位置，
//    据此做两条确定性校验：
//    a) 面板完整显示在屏幕内（不超出屏幕边界、不被裁切）；
//    b) 面板紧贴任务栏所在的那条边（任务栏在下方则面板底边贴任务栏顶边，其它方位同理）。
//    这比"看起来展示正常"更严格——面板一旦跑到屏幕外或错位就会直接失败。
// 3. 任务栏 4 个方位通过 dconfig 的 Position 切换（等价于控制中心调节任务栏位置），
//    每次切换都校验任务栏窗口几何真的变成了横条或竖条，确保切换生效后再做面板校验。

const DOCK_APP_ID = 'org.deepin.dde.shell';
const DOCK_RESOURCE = 'org.deepin.ds.dock';
const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
// 面板窗口名（日历面板）
const PANEL_WINDOW = 'dde-shell/panelpopup';
// 面板宽高等容差（像素）：布局取整允许的误差
const TOLERANCE = 6;
// 面板与任务栏之间允许的最大视觉间距（像素），实测设计留白约 12px
const MAX_PANEL_GAP = 30;
// 需要验证的任务栏方位：下方 / 上方 / 左侧 / 右侧
const POSITIONS = [
  ['bottom', '任务栏在屏幕底部'],
  ['top', '任务栏在屏幕顶部'],
  ['left', '任务栏在屏幕左侧'],
  ['right', '任务栏在屏幕右侧'],
];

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
  const text = String(res.stdout || '');
  const matched = text.match(/(\d+)x(\d+)\+\d+\+\d+\s+\+(-?\d+)\+(-?\d+)\s*$/);
  if (!matched) {
    return null;
  }
  return {
    w: Number(matched[1]),
    h: Number(matched[2]),
    x: Number(matched[3]),
    y: Number(matched[4]),
  };
}

/** 读取屏幕分辨率 */
async function screenSize(system) {
  const res = await system.exec("xdpyinfo | awk '/dimensions:/ {print $2; exit}'");
  const matched = String(res.stdout || '').trim().match(/(\d+)x(\d+)/);
  if (matched) {
    return { width: Number(matched[1]), height: Number(matched[2]) };
  }
  return { width: 2560, height: 1600 };
}

/**
 * 读取日历面板窗口几何信息。
 * 面板关闭时 dde-shell 会残留一个 13x13 的占位窗口，故按尺寸过滤掉它。
 */
async function getPanelRect(system) {
  const res = await system.exec(
    `${DISP} xwininfo -root -tree 2>/dev/null | grep '${PANEL_WINDOW}' | grep -oE '[0-9]+x[0-9]+\\+[0-9-]+\\+[0-9-]+'`,
  );
  const lines = String(res.stdout || '').split('\n').map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    const matched = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    if (!matched) {
      continue;
    }
    const rect = {
      w: Number(matched[1]),
      h: Number(matched[2]),
      x: Number(matched[3]),
      y: Number(matched[4]),
    };
    // 过滤掉关闭态残留的小窗口
    if (rect.w > 100 && rect.h > 100) {
      return rect;
    }
  }
  return null;
}

/** 把任务栏切换到指定方位，并校验窗口几何真的变成了横条（上下）或竖条（左右） */
async function setDockPositionByConfig(system, position, screen, sceneDesc) {
  console.log(`  [操作] 切换任务栏位置为 ${position}（${sceneDesc}）`);
  await setDockConfig(system, 'Position', position);
  const horizontal = position === 'bottom' || position === 'top';
  let lastRect = null;
  for (let index = 0; index < 15; index += 1) {
    const value = await getDockConfig(system, 'Position');
    const rect = await getDockRect(system);
    lastRect = rect;
    if (value === position && rect) {
      const isHorizontal = rect.w > rect.h;
      if (isHorizontal === horizontal) {
        await sleep(600);
        console.log(`  [校验] 任务栏已切换为 ${position}：${rect.w}x${rect.h}+${rect.x}+${rect.y}`);
        return rect;
      }
    }
    await sleep(500);
  }
  throw new Error(
    `任务栏位置未切换为 ${position}：实际 Position=${await getDockConfig(system, 'Position')}，`
    + `窗口=${lastRect ? `${lastRect.w}x${lastRect.h}+${lastRect.x}+${lastRect.y}` : 'unknown'}`,
  );
}

/** 确保日历面板已关闭（点击桌面空白处，避免面板处于打开态影响下次点击） */
async function closeCalendarPanel(system, device, screen) {
  const rect = await getPanelRect(system);
  if (!rect) {
    return;
  }
  console.log('  [操作] 关闭已打开的日历面板');
  await device.getPCService().mouse.click([{ x: Math.round(screen.width / 2), y: Math.round(screen.height / 2) }]);
  await sleep(1200);
}

/** 通过点击任务栏上的时间日期区域打开日历面板，并返回面板几何 */
async function openCalendarPanel(agent, device, system, screen, sceneDesc) {
  await closeCalendarPanel(system, device, screen);
  console.log(`  [操作] 点击任务栏时间日期区域打开日历面板（${sceneDesc}）`);
  await agent.aiTap('任务栏上的时间日期显示区域（显示年月日和时间的图标）');
  // 等待面板窗口出现并完成布局
  for (let index = 0; index < 15; index += 1) {
    await sleep(600);
    const rect = await getPanelRect(system);
    if (rect) {
      await sleep(600);
      console.log(`  [校验] 日历面板已打开：${rect.w}x${rect.h}+${rect.x}+${rect.y}`);
      return rect;
    }
  }
  throw new Error(`未打开日历面板（${sceneDesc}），请检查任务栏时间插件是否可点击`);
}

describe('1503157-【任务栏】【固定区域】【日历】日历插件面板可根据任务栏在不同位置正常展示', () => {
  let originalPosition = '';
  let originalHideMode = '';

  beforeAll(async ({ uos, system, device }) => {
    console.log('1. beforeAll: 构造测试场景');
    await uos.showDesktop();
    await sleep(1000);
    originalPosition = await getDockConfig(system, 'Position');
    originalHideMode = await getDockConfig(system, 'Hide_Mode');
    console.log(`1. beforeAll: 原始配置 Position=${originalPosition}、Hide_Mode=${originalHideMode}`);
    // 前置条件：任务栏一直显示，保证时间插件可稳定点击
    await setDockConfig(system, 'Hide_Mode', 'keep-showing');
    await sleep(1500);
    const screen = await screenSize(system);
    const rect = await getDockRect(system);
    console.log(`1. beforeAll: 屏幕 ${screen.width}x${screen.height}，任务栏 ${rect ? `${rect.w}x${rect.h}+${rect.x}+${rect.y}` : 'unknown'}`);
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
  });

  test('1503157-【任务栏】【固定区域】【日历】日历插件面板可根据任务栏在不同位置正常展示', async ({ device, agent, uos, system }) => {
    const screen = await screenSize(system);
    console.log(`测试开始：屏幕分辨率 ${screen.width}x${screen.height}`);

    for (let index = 0; index < POSITIONS.length; index += 1) {
      const [position, label] = POSITIONS[index];
      console.log(`===== 步骤${index + 1}：${label}，打开日历面板检查展示 =====`);
      const dockRect = await setDockPositionByConfig(system, position, screen, label);
      // 位置切换后先回到桌面，避免面板被残留窗口遮挡
      await uos.showDesktop();
      await sleep(1200);

      const panelRect = await openCalendarPanel(agent, device, system, screen, label);

      // 断言1：面板完整显示在屏幕内，没有被裁切到屏幕外
      console.log(`断言1：${label} 时日历面板应完整显示在屏幕内`);
      console.log(`  [数据] 面板=${panelRect.w}x${panelRect.h}+${panelRect.x}+${panelRect.y}，屏幕=${screen.width}x${screen.height}`);
      assert.assertTrue(panelRect.x >= 0, `${label} 时面板左边超出屏幕：x=${panelRect.x}`);
      assert.assertTrue(panelRect.y >= 0, `${label} 时面板上边超出屏幕：y=${panelRect.y}`);
      assert.assertTrue(
        panelRect.x + panelRect.w <= screen.width + TOLERANCE,
        `${label} 时面板右边超出屏幕：x+w=${panelRect.x + panelRect.w} > ${screen.width}`,
      );
      assert.assertTrue(
        panelRect.y + panelRect.h <= screen.height + TOLERANCE,
        `${label} 时面板下边超出屏幕：y+h=${panelRect.y + panelRect.h} > ${screen.height}`,
      );

      // 断言2：面板紧贴任务栏所在的那一条边（设计上留 0~30px 的视觉间距）
      console.log(`断言2：${label} 时日历面板应紧贴任务栏展示`);
      let gap = 0;
      if (position === 'bottom') {
        gap = dockRect.y - (panelRect.y + panelRect.h);
      } else if (position === 'top') {
        gap = panelRect.y - (dockRect.y + dockRect.h);
      } else if (position === 'left') {
        gap = panelRect.x - (dockRect.x + dockRect.w);
      } else {
        gap = dockRect.x - (panelRect.x + panelRect.w);
      }
      console.log(`  [数据] 面板与任务栏间距 = ${gap}px（允许 0~${MAX_PANEL_GAP}px）`);
      assert.assertTrue(
        gap >= -TOLERANCE && gap <= MAX_PANEL_GAP,
        `${label} 时面板未紧贴任务栏：间距 ${gap}px，允许范围 -${TOLERANCE}~${MAX_PANEL_GAP}px`,
      );

      // 断言3：面板内容完整展示（日期、农历、月历星期标题均可见）
      console.log(`断言3：${label} 时日历面板内容完整展示`);
      await agent.aiAssert('日历插件面板内容完整展示：左侧有大号日期和农历信息，右侧有月份标题、星期标题（一 二 三 四 五 六 日）和完整日期网格，没有内容被裁切或空白');
      await agent.logScreenshot(`${label}-日历面板展示`);
    }

    // 收尾：面板关闭，恢复默认位置
    await closeCalendarPanel(system, device, screen);
  }, { timeout: 600000, tags: ['1503157', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, system, device }) => {
    console.log('3. afterAll: 还原环境');
    if (originalPosition) {
      await setDockConfig(system, 'Position', originalPosition);
      console.log(`3. afterAll: 已还原 Position = ${originalPosition}`);
    }
    if (originalHideMode) {
      await setDockConfig(system, 'Hide_Mode', originalHideMode);
      console.log(`3. afterAll: 已还原 Hide_Mode = ${originalHideMode}`);
    }
    await sleep(2500);
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
    const rect = await getDockRect(system);
    console.log(`3. afterAll: 还原后任务栏 ${rect ? `${rect.w}x${rect.h}+${rect.x}+${rect.y}` : 'unknown'}`);
  });
});
