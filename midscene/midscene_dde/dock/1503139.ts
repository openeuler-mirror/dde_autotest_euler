/**
 * 用例 PMSID: 1503139
 * 用例标题: 【任务栏】【固定区域】【日历】控制中心设置"星期/周"格式后，日历插件面板"星期"展示即时生效
 * 来源用例: 1322977 #2
 * 生成时间: 2026-11-17
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1503139.html
//
// 实现说明：
// 1. "星期/周"设置在新版控制中心的"系统-语言和区域"页面。左侧导航项既无 AT-SPI 可点节点、
//    AI 点击也不生效，故用控制中心自带的 DBus 接口 ShowPage("system") 直达系统页，
//    再用 AI 点击页面内的"语言和区域"行进入。
// 2. 该下拉只有两个选项：长格式"星期一"与短格式"周一"。用例要求"选中任意格式项后面板即时生效"，
//    故做双向验证：选长格式断言面板左侧星期为"星期X"，选短格式断言为"周X"，
//    两次显示必然不同，可排除"面板只是没刷新"的误判。
// 3. 星期的期望值由测试机当前日期动态推算，不写死。
// 4. afterAll 把"星期/周"还原为执行前的选项。

const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
const PANEL_WINDOW = 'dde-shell/panelpopup';
const CONTROL_CENTER = 'qdbus org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1.ShowPage';
// 原始短日期格式（afterAll 还原用）
const ORIGINAL_WEEK_FORMAT = '周一';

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

/** 读取今天的中文星期，返回 {long: '星期二', short: '周二'} */
async function getWeekdayText(system) {
  const res = await system.exec("date '+%u'");
  const index = Number(String(res.stdout || '').trim());
  const names = ['一', '二', '三', '四', '五', '六', '日'];
  if (!index || index < 1 || index > 7) {
    throw new Error('无法读取系统星期');
  }
  const day = names[index - 1];
  return { long: `星期${day}`, short: `周${day}` };
}

/** 打开“星期/周”下拉列表 */
async function openWeekFormatDropdown(agent) {
  console.log('  [操作] 打开“星期/周”下拉列表');
  await agent.aiTap('“星期/周”设置项右侧显示当前星期格式值的下拉框');
  await sleep(1500);
}

/** 在已展开的星期/周下拉列表中选中指定项 */
async function selectWeekFormat(agent, formatText) {
  console.log(`  [操作] 选中星期/周格式为“${formatText}”`);
  await agent.aiTap(`下拉列表中文字为“${formatText}”的选项`);
  await sleep(2000);
  console.log(`  [断言] 下拉列表应收起且“星期/周”设置项显示为“${formatText}”`);
  await agent.aiAssert(`星期/周的下拉列表已经收起，且“星期/周”设置项右侧显示的格式值已经变为“${formatText}”`);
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

describe('1503139-【任务栏】【固定区域】【日历】控制中心设置星期/周格式后日历插件面板星期展示即时生效', () => {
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

  test('1503139-【任务栏】【固定区域】【日历】控制中心设置星期/周格式后日历插件面板星期展示即时生效', async ({ device, agent, uos, system }) => {
    const weekday = await getWeekdayText(system);
    console.log(`测试开始：今天的中文星期为 长格式“${weekday.long}”、短格式“${weekday.short}”`);

    // ===== 步骤1：打开“星期/周”下拉列表，检查列表展示正常 =====
    console.log('步骤1：打开控制中心 系统-语言和区域，打开“星期/周”下拉列表');
    await openRegionPage(agent, system);
    await openWeekFormatDropdown(agent);
    console.log('断言1：星期/周下拉列表应正常展开，展示长格式与短格式两个选项，当前项有勾选标记');
    await agent.aiAssert('“星期/周”的下拉列表已经展开，列表中展示了两个选项，一个是“星期一”这样的长格式，一个是“周一”这样的短格式，其中当前生效的选项左侧有勾选标记，列表显示完整无乱码');
    await agent.logScreenshot('星期/周下拉列表');

    // ===== 步骤2：选中长格式“星期一” =====
    console.log('步骤2：选中星期/周格式为长格式“星期一”');
    await selectWeekFormat(agent, '星期一');
    await agent.logScreenshot('选中长格式后');

    // ===== 步骤3：打开日历面板，检查星期按长格式展示 =====
    console.log('步骤3：关闭控制中心，打开日历插件面板检查左侧星期展示');
    await system.exec(`${DISP} wmctrl -c "控制中心" 2>/dev/null`);
    await sleep(2000);
    await openCalendarPanel(agent, device, system);
    console.log(`断言3：日历面板左侧星期应按长格式展示为“${weekday.long}”`);
    await agent.aiAssert(`日历插件面板左侧区域中的星期按长格式展示，文字形如“${weekday.long}”，即以“星期”开头，显示完整清晰`);
    await agent.logScreenshot(`面板-星期-长格式-${weekday.long}`);
    await closeCalendarPanel(agent, device);

    // ===== 步骤4：选中短格式“周一” =====
    console.log('步骤4：再次打开控制中心，选中星期/周格式为短格式“周一”');
    await openRegionPage(agent, system);
    await openWeekFormatDropdown(agent);
    await selectWeekFormat(agent, '周一');
    await agent.logScreenshot('选中短格式后');

    // ===== 步骤5：再次打开日历面板，检查星期按短格式展示 =====
    console.log('步骤5：再次打开日历插件面板，检查星期按短格式展示');
    await system.exec(`${DISP} wmctrl -c "控制中心" 2>/dev/null`);
    await sleep(2000);
    await openCalendarPanel(agent, device, system);
    console.log(`断言5：日历面板左侧星期应按短格式展示为“${weekday.short}”`);
    await agent.aiAssert(`日历插件面板左侧区域中的星期按短格式展示，文字形如“${weekday.short}”，即以“周”开头而不是“星期”开头，显示完整清晰`);
    await agent.logScreenshot(`面板-星期-短格式-${weekday.short}`);
    await closeCalendarPanel(agent, device);
  }, { timeout: 600000, tags: ['1503139', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, system, device, agent }) => {
    console.log('3. afterAll: 还原环境');
    // 还原短日期格式为执行前的选项
    console.log(`3. afterAll: 还原星期/周格式为“${ORIGINAL_WEEK_FORMAT}”`);
    try {
      await openRegionPage(agent, system);
      await openWeekFormatDropdown(agent);
      await selectWeekFormat(agent, ORIGINAL_WEEK_FORMAT);
      console.log(`3. afterAll: 星期/周格式已还原为“${ORIGINAL_WEEK_FORMAT}”`);
    } catch (error) {
      console.log(`3. afterAll: 还原星期/周格式失败，需人工确认：${error && error.message ? error.message : error}`);
    }
    await system.exec(`${DISP} wmctrl -c "控制中心" 2>/dev/null`);
    await sleep(1500);
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(1000);
    console.log('3. afterAll: 环境已还原');
  });
});
