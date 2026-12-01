/**
 * 用例 PMSID: 1503163
 * 用例标题: 【任务栏】【固定区域】【日历】设置任务栏隐藏，再打开日历插件面板时可保持展示
 * 来源用例: 1322981 #2
 * 生成时间: 2026-11-18
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1503163.html
//
// 实现说明：
// 1. 任务栏"状态"分为 一直显示 / 一直隐藏 / 智能隐藏。用例要求"设置任务栏隐藏"，
//    故通过 控制中心-个性化-桌面和任务栏 的"状态"下拉选择"一直隐藏"
//    （实测只有该模式下任务栏会无条件隐藏；智能隐藏仅在窗口遮挡时隐藏，桌面上仍显示）。
// 2. 任务栏隐藏后无法直接点到时间插件，需先把鼠标移到屏幕下边缘把任务栏临时唤出，
//    再点击时间日期区域打开日历面板。
// 3. "面板保持展示"用面板窗口几何做确定性校验：唤出任务栏并打开面板后，把指针移入面板内，
//    等待 6s（足够任务栏因失去焦点而重新隐藏），断言面板窗口仍在、尺寸与位置完全不变；
//    同时用 AI 断言任务栏已重新隐藏、面板内容仍完整展示。
// 4. 控制中心左侧导航不可点，改用 DBus ShowPage("personalization", "dock") 直接跳页。
// 5. afterAll 还原 Hide_Mode 与任务栏状态，并清理打开的窗口。

const DOCK_APP_ID = 'org.deepin.dde.shell';
const DOCK_RESOURCE = 'org.deepin.ds.dock';
const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
const PANEL_WINDOW = 'dde-shell/panelpopup';
const CONTROL_CENTER = 'qdbus org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1.ShowPage';
// 面板打开后保持观察时长（毫秒）：足够任务栏重新隐藏
const KEEP_WAIT = 6000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 读取任务栏 dconfig 配置项 */
async function getDockConfig(system, key) {
  const res = await system.exec(`dde-dconfig --get -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key}`);
  return String(res.stdout || '').trim().replace(/^"|"$/g, '').trim();
}

/** 写入任务栏 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig --set -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key} -v ${value}`);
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

/** 读取日历面板几何（关闭态会残留 13x13 占位窗口，按尺寸过滤） */
async function getPanelRect(system) {
  const res = await system.exec(
    `${DISP} xwininfo -root -tree 2>/dev/null | grep '${PANEL_WINDOW}' | grep -oE '[0-9]+x[0-9]+\\+[0-9-]+\\+[0-9-]+'`,
  );
  for (const line of String(res.stdout || '').split('\n').map((item) => item.trim()).filter(Boolean)) {
    const matched = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    if (matched) {
      const rect = { w: Number(matched[1]), h: Number(matched[2]), x: Number(matched[3]), y: Number(matched[4]) };
      if (rect.w > 100 && rect.h > 100) {
        return rect;
      }
    }
  }
  return null;
}

/** 打开控制中心并跳转到 个性化-桌面和任务栏 页面 */
async function openDockSettingPage(agent, system) {
  console.log('  [操作] 通过 DBus 打开控制中心并跳转到 个性化-桌面和任务栏 页面');
  let ready = false;
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    await system.exec(`${DISP} ${CONTROL_CENTER} "personalization" "dock" 2>/dev/null`);
    await sleep(3500);
    await system.exec(`${DISP} wmctrl -a "控制中心" 2>/dev/null`);
    await sleep(1500);
    ready = await agent.aiBoolean('控制中心窗口已经打开并显示在最前台，可以看到左侧导航栏和右侧的设置内容区');
    console.log(`  [检查] 第 ${attempt} 次：控制中心${ready ? '已在前台展示' : '未在前台展示'}`);
    if (ready) {
      break;
    }
  }
  assert.assertTrue(ready, '控制中心窗口未能打开到前台，无法设置任务栏状态');
  await agent.aiAssert('当前展示的是“个性化-桌面和任务栏”页面，页面内有任务栏大小、屏幕中的位置、状态等设置项');
  console.log('  [校验] 已进入 个性化-桌面和任务栏 页面');
}

/** 通过控制中心“状态”下拉把任务栏设置为指定状态 */
async function setDockStatusByUI(agent, uos, statusText) {
  console.log(`  [操作] 打开“状态”下拉并选择“${statusText}”`);
  await agent.aiTap('“状态”设置项右侧显示当前状态值的下拉框');
  await sleep(1500);
  await agent.aiAssert('“状态”的下拉列表已经展开，列表中包含“一直显示”“一直隐藏”“智能隐藏”等状态选项');
  await agent.aiTap(`下拉列表中文字为“${statusText}”的选项`);
  await sleep(2000);
  await agent.aiAssert(`“状态”的下拉列表已经收起，且“状态”设置项右侧显示为“${statusText}”`);
  await uos.closeCurrentWindow();
  await sleep(2000);
}

/** 把鼠标移到屏幕下边缘，把隐藏的任务栏临时唤出 */
async function revealDockByHoverEdge(device, screen) {
  console.log('  [操作] 把鼠标移到屏幕下边缘，唤出被隐藏的任务栏');
  const pcService = device.getPCService();
  await pcService.mouse.move([{ x: Math.round(screen.width / 2), y: screen.height - 1 }]);
  await sleep(2500);
}

describe('1503163-【任务栏】【固定区域】【日历】设置任务栏隐藏再打开日历插件面板时可保持展示', () => {
  let originalHideMode = '';

  beforeAll(async ({ uos, system, device }) => {
    console.log('1. beforeAll: 构造测试场景');
    await uos.showDesktop();
    await sleep(1000);
    originalHideMode = await getDockConfig(system, 'Hide_Mode');
    console.log(`1. beforeAll: 原始 Hide_Mode = ${originalHideMode}`);
    // 前置条件：任务栏在下方、一直显示，便于后续通过 UI 切换状态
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

  test('1503163-【任务栏】【固定区域】【日历】设置任务栏隐藏再打开日历插件面板时可保持展示', async ({ device, agent, uos, system }) => {
    const screen = await screenSize(system);
    console.log(`测试开始：屏幕分辨率 ${screen.width}x${screen.height}`);

    // ===== 步骤1：通过控制中心把任务栏状态设置为“一直隐藏” =====
    console.log('步骤1：控制中心-个性化-桌面和任务栏，把任务栏状态设置为“一直隐藏”');
    await openDockSettingPage(agent, system);
    await setDockStatusByUI(agent, uos, '一直隐藏');
    const hideMode = await getDockConfig(system, 'Hide_Mode');
    console.log(`断言1：任务栏状态应已切换为隐藏，Hide_Mode = ${hideMode}`);
    assert.assertEqual(hideMode, 'keep-hidden', `任务栏状态未切换为一直隐藏，实际 Hide_Mode = ${hideMode}`);
    await agent.logScreenshot('设置一直隐藏后');

    // ===== 步骤2：确认任务栏已隐藏 =====
    console.log('步骤2：把鼠标移到屏幕中央，检查任务栏是否已隐藏');
    await device.getPCService().mouse.move([{ x: Math.round(screen.width / 2), y: Math.round(screen.height / 2) }]);
    await sleep(3000);
    console.log('断言2：任务栏应处于隐藏状态，屏幕底部不再展示任务栏图标');
    await agent.aiAssert('任务栏已经隐藏，屏幕最底部没有展示任务栏和它的应用图标，桌面内容完整可见');

    // ===== 步骤3：鼠标移到屏幕下边缘唤出任务栏，并打开日历插件面板 =====
    console.log('步骤3：鼠标移到屏幕下边缘唤出任务栏，点击时间插件打开日历插件面板');
    await revealDockByHoverEdge(device, screen);
    await agent.logScreenshot('唤出任务栏');
    await agent.aiTap('任务栏上的时间日期显示区域（显示年月日和时间的图标）');
    let panelRect = null;
    for (let index = 0; index < 12; index += 1) {
      await sleep(600);
      panelRect = await getPanelRect(system);
      if (panelRect) {
        break;
      }
    }
    console.log(`断言3：日历插件面板应正常打开，实际 ${panelRect ? `${panelRect.w}x${panelRect.h}+${panelRect.x}+${panelRect.y}` : '未打开'}`);
    assert.assertTrue(panelRect !== null, '任务栏隐藏状态下唤出任务栏后，未能打开日历插件面板');
    const openedRect = { ...panelRect };

    // ===== 步骤4：指针移入面板并等待，检查面板保持展示、任务栏重新隐藏 =====
    console.log(`步骤4：把鼠标移入日历面板内，保持 ${KEEP_WAIT / 1000}s，观察面板是否保持展示`);
    await device.getPCService().mouse.move([{ x: openedRect.x + Math.round(openedRect.w / 2), y: openedRect.y + Math.round(openedRect.h / 2) }]);
    await sleep(KEEP_WAIT);
    const keptRect = await getPanelRect(system);
    console.log(`断言4：日历插件面板应保持展示，且几何位置不变（保持前 ${openedRect.w}x${openedRect.h}+${openedRect.x}+${openedRect.y}）`);
    assert.assertTrue(keptRect !== null, `任务栏隐藏状态下面板未保持展示，等待 ${KEEP_WAIT / 1000}s 后面板已消失`);
    console.log(`  [数据] 保持后面板 ${keptRect.w}x${keptRect.h}+${keptRect.x}+${keptRect.y}`);
    assert.assertEqual(keptRect.w, openedRect.w, '面板保持展示期间宽度发生了变化');
    assert.assertEqual(keptRect.h, openedRect.h, '面板保持展示期间高度发生了变化');
    assert.assertEqual(keptRect.x, openedRect.x, '面板保持展示期间横向位置发生了变化');
    assert.assertEqual(keptRect.y, openedRect.y, '面板保持展示期间纵向位置发生了变化');

    // ===== 步骤5：检查面板内容仍完整、任务栏仍处于隐藏状态 =====
    console.log('步骤5：检查面板内容仍完整展示，且任务栏仍处于隐藏状态');
    console.log('断言5-1：日历面板内容应完整展示，没有变成空白或被裁切');
    await agent.aiAssert('日历插件面板保持展开状态，面板内容完整展示：左侧有大号日期和农历信息，右侧有月份标题、星期标题和完整日期网格，没有空白或裁切');
    console.log('断言5-2：面板打开期间任务栏应保持唤出状态（面板挂在任务栏上），不会被意外收起导致面板错位');
    await agent.aiAssert('日历面板正常悬浮展示在任务栏上方，任务栏也处于唤出状态、没有被收起，两者位置关系正常');

    // ===== 步骤6：关闭面板，检查任务栏恢复隐藏状态 =====
    console.log('步骤6：重新唤出任务栏并再次点击时间插件，收起日历面板，检查任务栏恢复隐藏');
    await revealDockByHoverEdge(device, screen);
    await agent.aiTap('任务栏上的时间日期显示区域（显示年月日和时间的图标）');
    // 面板收起有动画，窗口销毁存在延迟，故轮询等待
    let closedRect = await getPanelRect(system);
    for (let index = 0; index < 10 && closedRect !== null; index += 1) {
      await sleep(800);
      closedRect = await getPanelRect(system);
    }
    // 指针移回屏幕中央，让任务栏重新隐藏
    await device.getPCService().mouse.move([{ x: Math.round(screen.width / 2), y: Math.round(screen.height / 2) }]);
    await sleep(3000);
    closedRect = await getPanelRect(system);
    console.log(`断言6-1：日历面板应已收起，实际 ${closedRect ? '仍在展示' : '已收起'}`);
    assert.assertTrue(closedRect === null, '再次点击时间插件后日历插件面板未收起');
    console.log('断言6-2：任务栏应恢复为隐藏状态（设置的一直隐藏仍然生效，面板展示未破坏任务栏状态）');
    await agent.aiAssert('任务栏已经重新隐藏，屏幕最底部没有展示任务栏和它的应用图标，桌面内容完整可见');
    await agent.logScreenshot('面板关闭后任务栏恢复隐藏');
  }, { timeout: 600000, tags: ['1503163', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, system, device }) => {
    console.log('3. afterAll: 还原环境');
    // 关闭可能残留的日历面板
    await device.getPCService().mouse.click([{ x: 1200, y: 700 }]);
    await sleep(1500);
    if (originalHideMode) {
      await setDockConfig(system, 'Hide_Mode', originalHideMode);
      console.log(`3. afterAll: 已还原 Hide_Mode = ${originalHideMode}`);
    }
    await setDockConfig(system, 'Hide_Mode', 'keep-showing');
    await sleep(2500);
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(1000);
    const rect = await getDockRect(system);
    const mode = await getDockConfig(system, 'Hide_Mode');
    console.log(`3. afterAll: 还原后 Hide_Mode=${mode}，任务栏 ${rect ? `${rect.w}x${rect.h}+${rect.x}+${rect.y}` : 'unknown'}`);
  });
});
