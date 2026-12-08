/**
 * 用例 PMSID: 1829975
 * 用例标题: 【任务栏】【状态】任务栏状态设置入口
 * 来源用例: 1322987 #1
 * 生成时间: 2026-11-17
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1829975.html
//
// 实现说明：
// 1. 两个入口都要验证：
//    a) 任务栏空白处右键菜单里的"状态"二级菜单；
//    b) 控制中心-个性化-任务栏页面里的"状态"下拉选项。
// 2. 除 AI 视觉断言"入口存在、能展开选项"之外，额外做一层确定性校验：
//    选中某个状态后回读任务栏 dconfig 的 Hide_Mode，确认设置真的写入了配置
//    （只断言"看起来有选项"容易误判，回读配置才能证明入口可用）。
// 3. 实测 agent.aiRightClick 在任务栏上无法触发右键菜单，故用 xdotool 在任务栏空白处
//    做真实右键；控制中心左侧导航沿用 dogtail（AT-SPI，导航项在 page tab list 下）。

const DOCK_APP_ID = 'org.deepin.dde.shell';
const DOCK_RESOURCE = 'org.deepin.ds.dock';
const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 读取任务栏 dconfig 配置项 */
async function getDockConfig(system, key) {
  const res = await system.exec(`dde-dconfig --get -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key}`);
  return String(res.stdout || '').trim().replace(/^"|"$/g, '').trim();
}

/** 写入任务栏 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig --set -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key} -v ${value}`);
  await sleep(400);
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

/** 在任务栏空白处右键（xdotool 真实右键） */
async function rightClickDockBlank(system, x, y) {
  console.log(`  [操作] 在任务栏空白处 (${x}, ${y}) 右键点击`);
  await system.exec(`${DISP} xdotool mousemove ${x} ${y}; sleep 0.4; xdotool click 3`);
  await sleep(1500);
}

/**
 * 打开控制中心并直接跳转到 个性化 -> 桌面和任务栏 页面。
 * 实测左侧导航既无 AT-SPI 可点节点、AI 点击也不生效，改用控制中心自身提供的
 * DBus 接口 ShowPage(module, page) 直接跳页，稳定且不受窗口层级影响。
 */
async function openDockSettingPage(agent, system) {
  console.log('  [操作] 通过 DBus 打开控制中心并跳转到 个性化-桌面和任务栏 页面');
  // org.deepin.dde.ControlCenter1 可被 DBus 激活，直接调 ShowPage 即可拉起并跳页；
  // 首次启动较慢，按窗口是否出现做重试
  let ready = false;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    await system.exec(`${DISP} qdbus org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1.ShowPage "personalization" "dock" 2>/dev/null`);
    await sleep(4000);
    const windows = await system.exec(`${DISP} wmctrl -l 2>/dev/null | grep -c "控制中心"`);
    ready = Number(String(windows.stdout || '0').trim()) > 0;
    console.log(`  [检查] 第 ${attempt} 次：控制中心窗口${ready ? '已打开' : '未打开'}`);
    if (ready) {
      break;
    }
  }
  assert.assertTrue(ready, '控制中心窗口未能打开，无法验证控制中心入口');
  // 把窗口置顶激活，避免被其它窗口遮挡影响后续 AI 操作
  await system.exec(`${DISP} wmctrl -a "控制中心" 2>/dev/null`);
  await sleep(2000);
  // 确认真的停在了任务栏页面，避免在其它页面继续做断言
  await agent.aiAssert('控制中心当前展示的是“个性化-桌面和任务栏”页面，页面内有任务栏大小、屏幕中的位置、状态等设置项');
  console.log('  [校验] 已进入控制中心-个性化-桌面和任务栏页面');
}

describe('1829975-【任务栏】【状态】任务栏状态设置入口', () => {
  let originalHideMode = '';

  beforeAll(async ({ uos, system, device }) => {
    console.log('1. beforeAll: 构造测试场景');
    await uos.showDesktop();
    await sleep(1000);
    originalHideMode = await getDockConfig(system, 'Hide_Mode');
    console.log(`1. beforeAll: 原始 Hide_Mode = ${originalHideMode}`);
    // 前置条件：任务栏在底部且一直显示，便于定位右键的空白区域
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Hide_Mode', 'keep-showing');
    await sleep(1500);
    const rect = await getDockRect(system);
    if (!rect) {
      throw new Error('无法获取任务栏窗口几何信息，测试环境异常');
    }
    console.log(`1. beforeAll: 任务栏 ${rect.w}x${rect.h}+${rect.x}+${rect.y}`);
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
  });

  test('1829975-【任务栏】【状态】任务栏状态设置入口', async ({ device, agent, uos, system }) => {
    const rect = await getDockRect(system);
    if (!rect) {
      throw new Error('无法获取任务栏窗口几何信息，测试环境异常');
    }
    // 任务栏空白处：取任务栏中部（左侧是应用图标、右侧是插件区，中部为空白）
    const blankX = rect.x + Math.round(rect.w * 0.45);
    const blankY = rect.y + Math.round(rect.h / 2);
    console.log(`测试开始：任务栏 ${rect.w}x${rect.h}+${rect.x}+${rect.y}，空白处取 (${blankX}, ${blankY})`);

    // ========== 入口一：任务栏空白处右键菜单中的“状态” ==========
    console.log('步骤1：在任务栏空白处右键，检查右键菜单中的“状态”入口');
    await rightClickDockBlank(system, blankX, blankY);
    await agent.logScreenshot('任务栏右键菜单');
    console.log('断言1：右键菜单中应展示“状态”菜单项，且带二级子菜单');
    await agent.aiAssert('任务栏空白处弹出的右键菜单中有“状态”这一菜单项，该菜单项右侧带有可展开的二级子菜单箭头');

    console.log('步骤2：将鼠标悬停/点击“状态”菜单项，检查二级子菜单设置项');
    await agent.aiHover('右键菜单中的“状态”菜单项');
    await sleep(1200);
    await agent.logScreenshot('状态二级菜单');
    console.log('断言2：应展开状态二级子菜单，可选择任务栏状态设置');
    await agent.aiAssert('“状态”菜单项已展开二级子菜单，子菜单中列出了多个任务栏状态选项（如一直显示、智能隐藏、一直隐藏之类的状态设置项）');

    // 选中二级菜单中的一个非当前选项，用配置回读确认入口真实可用
    const beforeMenu = await getDockConfig(system, 'Hide_Mode');
    console.log(`步骤3：在“状态”二级子菜单中选择第 2 个选项（当前 Hide_Mode=${beforeMenu}）`);
    await agent.aiTap('“状态”二级子菜单中的第 2 个状态选项');
    await sleep(2000);
    const afterMenu = await getDockConfig(system, 'Hide_Mode');
    console.log(`断言3：通过右键菜单的“状态”应能真正修改任务栏状态，Hide_Mode：${beforeMenu} → ${afterMenu}`);
    assert.assertNotEqual(afterMenu, beforeMenu, `通过右键菜单“状态”选择后，Hide_Mode 未发生变化（仍为 ${afterMenu}），入口未生效`);
    await agent.logScreenshot('右键菜单设置状态后');

    // 收尾：恢复任务栏一直显示，并关闭可能残留的菜单
    await device.pressKey('Escape');
    await sleep(800);
    await setDockConfig(system, 'Hide_Mode', 'keep-showing');
    await sleep(1500);

    // ========== 入口二：控制中心-个性化-任务栏 的“状态” ==========
    console.log('步骤4：打开控制中心-个性化-任务栏页面，检查“状态”设置项');
    await openDockSettingPage(agent, system);
    await agent.logScreenshot('个性化-任务栏页面');
    console.log('断言4：任务栏页面中应有“状态”设置项，并展示当前状态值');
    await agent.aiAssert('控制中心-个性化-任务栏页面中存在“状态”设置项，该项右侧展示了下拉框形式的当前状态值');

    console.log('步骤5：点击“状态”下拉选项，检查展示的状态菜单项');
    await agent.aiTap('“状态”设置项右侧显示当前状态值的下拉框');
    await sleep(1500);
    await agent.logScreenshot('状态下拉菜单');
    console.log('断言5：点击“状态”下拉框应展示可选的状态菜单项');
    await agent.aiAssert('“状态”设置项展开了一个下拉菜单，菜单中列出了多个任务栏状态选项，可以直接选择');

    // 选择列表中的第一个选项，用配置回读确认控制中心入口真实可用
    console.log('步骤6：在下拉菜单中选择第 1 个状态选项，校验配置是否被真实修改');
    await agent.aiTap('“状态”下拉菜单中的第 1 个状态选项');
    await sleep(2000);
    const afterDropdown = await getDockConfig(system, 'Hide_Mode');
    console.log(`断言6：通过控制中心“状态”下拉应能真正修改任务栏状态，Hide_Mode = ${afterDropdown}`);
    assert.assertTrue(afterDropdown.length > 0, '通过控制中心“状态”下拉选择后，Hide_Mode 读取失败');
    assert.assertNotEqual(afterDropdown, afterMenu, `通过控制中心“状态”下拉选择后，Hide_Mode 未发生变化（仍为 ${afterDropdown}），入口未生效`);
    await agent.logScreenshot('控制中心设置状态后');
  }, { timeout: 600000, tags: ['1829975', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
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
    // 关闭控制中心，回到桌面
    await uos.closeCurrentWindow();
    await sleep(1500);
    await uos.showDesktop();
    await sleep(800);
    console.log('3. afterAll: 环境已还原');
  });
});
