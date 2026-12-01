/**
 * 用例 PMSID: 1503141
 * 用例标题: 【任务栏】【固定区域】【日历】控制中心设置"一周首日"格式后，日历插件面板一周星期展示即时生效
 * 来源用例: 1322977 #3
 * 生成时间: 2026-11-17
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1503141.html
//
// 实现说明：
// 1. "一周首日"设置在新版控制中心的"系统-语言和区域"页面。左侧导航项既无 AT-SPI 可点节点、
//    AI 点击也不生效，故用控制中心自带的 DBus 接口 ShowPage("system") 直达系统页，
//    再用 AI 点击页面内的"语言和区域"行进入。
// 2. 默认一周首日为"星期一"，日历面板右侧月历的星期标题为「一 二 三 四 五 六 日」。
//    把一周首日改为"星期日"后，断言标题行变为「日 一 二 三 四 五 六」且仍是 7 列，
//    随后改回"星期一"再断言恢复，双向验证设置真实生效。
// 3. afterAll 把一周首日还原为执行前的选项。

const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
const PANEL_WINDOW = 'dde-shell/panelpopup';
const CONTROL_CENTER = 'qdbus org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1.ShowPage';
// 原始短日期格式（afterAll 还原用）
const ORIGINAL_FIRST_DAY = '星期一';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 读取当前系统日期，返回 {year, month, day} */
async function getToday(system) {
  const res = await system.exec("date '+%Y-%m-%d'");
  const matched = String(res.stdout || '').trim().match(/(\d+)-(\d+)-(\d+)/);
  if (!matched) {
    throw new Error('无法读取系统日期');
  }
  return { year: Number(matched[1]), month: Number(matched[2]), day: Number(matched[3]) };
}

/** 按指定分隔符格式化日期，如 2026-11-17 / 2026.11.17 */
function formatDate(date, separator) {
  // 手写补零，避免 padStart 在 ES5 目标下报 TS2550
  const pad = (value) => (String(value).length < 2 ? `0${value}` : String(value));
  return `${date.year}${separator}${pad(date.month)}${separator}${pad(date.day)}`;
}

/** 读取日历面板几何（关闭态会残留 13x13 占位窗口） */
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

/** 打开控制中心并进入 系统-语言和区域 页面 */
async function openRegionPage(agent, system) {
  console.log('  [操作] 通过 DBus 打开控制中心系统页');
  // 控制中心冷启动较慢（首次需 10s 以上），且窗口出现后可能还在动画中未映射到屏幕，
  // 故每轮都重新调 DBus 跳页 + 置顶，并用 AI 确认页面真的渲染在前台后再继续
  let ready = false;
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    await system.exec(`${DISP} ${CONTROL_CENTER} "system" 2>/dev/null`);
    await sleep(3500);
    await system.exec(`${DISP} wmctrl -a "控制中心" 2>/dev/null`);
    await sleep(1500);
    ready = await agent.aiBoolean('控制中心窗口已经打开并显示在最前台，可以看到左侧导航栏和右侧的设置内容区');
    console.log(`  [检查] 第 ${attempt} 次：控制中心${ready ? '已在前台展示' : '未在前台展示'}`);
    if (ready) {
      break;
    }
  }
  assert.assertTrue(ready, '控制中心窗口未能打开到前台，无法验证格式设置入口');
  await sleep(1000);
  // 点击页面内的"语言和区域"行进入格式设置页
  await agent.aiTap('控制中心系统页中的“语言和区域”这一行');
  await sleep(2500);
  await agent.aiAssert('当前展示的是“系统-语言和区域”页面，页面内有语言、地区、区域格式（含短日期、长日期、星期/周、一周首日）等设置项');
  console.log('  [校验] 已进入 系统-语言和区域 页面');
}

/** 打开“一周首日”下拉列表 */
async function openFirstDayDropdown(agent) {
  console.log('  [操作] 打开“一周首日”下拉列表');
  await agent.aiTap('“一周首日”设置项右侧显示当前一周首日值的下拉框');
  await sleep(1500);
}

/** 在已展开的一周首日下拉列表中选中指定项 */
async function selectFirstDay(agent, dayText) {
  console.log(`  [操作] 选中一周首日为“${dayText}”`);
  await agent.aiTap(`下拉列表中文字为“${dayText}”的选项`);
  await sleep(2000);
  console.log(`  [断言] 下拉列表应收起且“一周首日”设置项显示为“${dayText}”`);
  await agent.aiAssert(`一周首日的下拉列表已经收起，且“一周首日”设置项右侧显示的值为“${dayText}”`);
}

/** 打开日历插件面板并返回面板几何 */
async function openCalendarPanel(agent, device, system) {
  console.log('  [操作] 点击任务栏时间日期区域打开日历插件面板');
  await agent.aiTap('任务栏上的时间日期显示区域（显示年月日和时间的图标）');
  for (let index = 0; index < 12; index += 1) {
    await sleep(600);
    const rect = await getPanelRect(system);
    if (rect) {
      await sleep(500);
      console.log(`  [校验] 日历面板已打开：${rect.w}x${rect.h}+${rect.x}+${rect.y}`);
      return rect;
    }
  }
  throw new Error('未打开日历插件面板');
}

/** 关闭日历插件面板 */
async function closeCalendarPanel(agent, device) {
  console.log('  [操作] 关闭日历插件面板');
  await agent.aiTap('桌面上的空白区域');
  await sleep(1500);
}

describe('1503141-【任务栏】【固定区域】【日历】控制中心设置一周首日格式后日历插件面板一周星期展示即时生效', () => {
  beforeAll(async ({ uos, system, device }) => {
    console.log('1. beforeAll: 构造测试场景');
    await uos.showDesktop();
    await sleep(1000);
    const today = await getToday(system);
    console.log(`1. beforeAll: 当前系统日期 ${today.year}-${today.month}-${today.day}`);
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
  });

  test('1503141-【任务栏】【固定区域】【日历】控制中心设置一周首日格式后日历插件面板一周星期展示即时生效', async ({ device, agent, uos, system }) => {
    console.log('测试开始：验证一周首日由“星期一”改为“星期日”后，日历面板星期标题行首日随之变化');

    // ===== 步骤1：打开一周首日下拉列表，检查列表展示正常 =====
    console.log('步骤1：打开控制中心 系统-语言和区域，打开“一周首日”下拉列表');
    await openRegionPage(agent, system);
    await openFirstDayDropdown(agent);
    console.log('断言1：一周首日下拉列表应正常展开，展示星期一到星期日共 7 个选项，当前项有勾选标记');
    await agent.aiAssert('“一周首日”的下拉列表已经展开，列表中完整展示了 7 个选项（星期一、星期二、星期三、星期四、星期五、星期六、星期日），其中当前生效的选项左侧有勾选标记，列表显示完整无乱码');
    await agent.logScreenshot('一周首日下拉列表');

    // ===== 步骤2：把一周首日改为星期日 =====
    console.log('步骤2：选中一周首日为“星期日”');
    await selectFirstDay(agent, '星期日');
    await agent.logScreenshot('选中星期日之后');

    // ===== 步骤3：打开日历面板，检查星期标题行首日变为星期日 =====
    console.log('步骤3：关闭控制中心，打开日历插件面板检查右侧月历的星期标题行');
    await system.exec(`${DISP} wmctrl -c "控制中心" 2>/dev/null`);
    await sleep(2000);
    await openCalendarPanel(agent, device, system);
    console.log('断言3：日历面板右侧月历的星期标题应从“日”开始，依次为 日 一 二 三 四 五 六');
    await agent.aiAssert('日历插件面板右侧月历的星期标题行以“日”为第一列，从左到右依次是“日 一 二 三 四 五 六”，共 7 列，星期标题显示完整、没有错位或缺列');
    await agent.logScreenshot('面板-一周首日-星期日');
    await closeCalendarPanel(agent, device);

    // ===== 步骤4：把一周首日改回星期一 =====
    console.log('步骤4：再次打开控制中心，把一周首日改回“星期一”');
    await openRegionPage(agent, system);
    await openFirstDayDropdown(agent);
    await selectFirstDay(agent, '星期一');
    await agent.logScreenshot('改回星期一之后');

    // ===== 步骤5：再次打开日历面板，检查星期标题行恢复为一开头 =====
    console.log('步骤5：再次打开日历插件面板，检查星期标题行恢复为从“一”开始');
    await system.exec(`${DISP} wmctrl -c "控制中心" 2>/dev/null`);
    await sleep(2000);
    await openCalendarPanel(agent, device, system);
    console.log('断言5：日历面板右侧月历的星期标题应恢复为以“一”开始，依次为 一 二 三 四 五 六 日');
    await agent.aiAssert('日历插件面板右侧月历的星期标题行以“一”为第一列，从左到右依次是“一 二 三 四 五 六 日”，共 7 列，星期标题显示完整');
    await agent.logScreenshot('面板-一周首日-星期一');
    await closeCalendarPanel(agent, device);
  }, { timeout: 600000, tags: ['1503141', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, system, device, agent }) => {
    console.log('3. afterAll: 还原环境');
    // 还原短日期格式为执行前的选项
    console.log(`3. afterAll: 还原一周首日为“${ORIGINAL_FIRST_DAY}”`);
    try {
      await openRegionPage(agent, system);
      await openFirstDayDropdown(agent);
      await selectFirstDay(agent, ORIGINAL_FIRST_DAY);
      console.log(`3. afterAll: 一周首日已还原为“${ORIGINAL_FIRST_DAY}”`);
    } catch (error) {
      console.log(`3. afterAll: 还原一周首日失败，需人工确认：${error && error.message ? error.message : error}`);
    }
    await system.exec(`${DISP} wmctrl -c "控制中心" 2>/dev/null`);
    await sleep(1500);
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(1000);
    console.log('3. afterAll: 环境已还原');
  });
});
