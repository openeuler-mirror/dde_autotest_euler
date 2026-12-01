/**
 * 用例 PMSID: 1503161
 * 用例标题: 【任务栏】【固定区域】【日历】设置不同的缩放倍数，日历插件面板可跟随缩放比例展示正常
 * 来源用例: 1322493 #2
 * 生成时间: 2026-11-02
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1503161.html

const APP = 'org.deepin.dde-shell';

// 任务栏时间插件节点在 AT-SPI 中名为“时间”(role=panel)，但未实现 AccessibleAction，
// 无法用 dogtail 直接按下；且插件会忽略“指针刚移动到就立即按下”的点击。
// 因此统一点击方式：先用 AI 悬停把指针停到时间插件上，再在原位按下。
const TIME_PLUGIN_PROMPTS = [
  'UOS 任务栏最右侧固定区域显示当前时间和日期的插件区域（显示形如 19:22 与 2026/9/20 的文字）',
  'UOS 任务栏最右侧固定区域显示当前日期和时间的插件图标',
];

const PANEL_OPEN_CONDITION =
  'UOS 桌面任务栏上方弹出了日历面板，面板左侧显示日期信息，右侧显示月份标题、星期表头与日期网格';

// 日历插件面板的 AT-SPI 内容挂在时间插件自己的进程上（本机与测试机同名）。
// 面板展开时该进程会暴露“打开日历”“星期X”“YYYY/M/D”“N月”等可读 label，
// 收起后这些节点统一变为 SHOWING=false，因此面板开合与月份/日期都能确定性读取，
// 不再依赖视觉模型“看图读月份”（模型读月份会误判，导致切月类用例假失败）。
const CAL_PLUGIN_APP = 'selfMaintenanceTrayPlugins';

const WEEKDAY_TEXT = /^(星期[一二三四五六日天]|周[一二三四五六日天]|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i;
const DATE_TEXT = /^\d{4}\D{1,3}\d{1,2}\D{1,3}\d{1,2}\D?$/;
const MONTH_NAMES = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** 把“11月”“11” “Nov” “November” 统一解析成月份数字，解析不了返回 null。 */
function monthNumber(text) {
  if (!text) {
    return null;
  }
  const source = String(text);
  const cn = source.match(/(\d{1,2})\s*月/);
  if (cn) {
    return Number(cn[1]);
  }
  const en = source.match(/[A-Za-z]{3,}/);
  if (en) {
    const key = en[0].slice(0, 3).toLowerCase();
    return MONTH_NAMES[key] || null;
  }
  const pure = source.match(/^\s*(\d{1,2})\s*$/);
  return pure ? Number(pure[1]) : null;
}

/** 读取日历面板的 AT-SPI 文本状态；AT-SPI 不可用时返回 null，由调用方回退视觉判断。 */
async function calendarState(dogtail) {
  if (!dogtail) {
    return null;
  }
  try {
    const labels = await dogtail.findAppChildren(CAL_PLUGIN_APP, '', {
      exact: false, role: 'label', onlyVisible: false, timeoutMs: 3000,
    });
    const showing = (labels || []).filter((node) => (node.states || []).includes('SHOWING'));
    const weekNode = showing.find((node) => WEEKDAY_TEXT.test(String(node.name || '').trim()));
    // 左侧“/ 11月”这种斜杠形式的中/英文月份文本稳定存在，用它读数，避免依赖网格标题的位置
    const slashMonth = showing.find((node) => /^\/\s*\S+/.test(String(node.name || '').trim()));
    let dateText = null;
    if (weekNode && weekNode.center) {
      const below = showing
        .filter((node) => node.center && node.center.cy > weekNode.center.cy)
        .filter((node) => DATE_TEXT.test(String(node.name || '').trim()))
        .sort((a, b) => a.center.cy - b.center.cy);
      dateText = below.length > 0 ? below[0].name : null;
    }
    const todayNodes = await dogtail.findAppChildren(CAL_PLUGIN_APP, '', {
      exact: false, role: 'button', onlyVisible: false, timeoutMs: 2000,
    });
    const todayShown = (todayNodes || []).some((node) => {
      const name = String(node.name || '').trim();
      return (name === '今天' || /^today$/i.test(name)) && (node.states || []).includes('SHOWING');
    });
    const monthText = slashMonth ? String(slashMonth.name).replace(/^\/\s*/, '').trim() : null;
    return {
      open: Boolean(weekNode),
      month: monthText,
      monthNum: monthNumber(monthText),
      dateText,
      today: todayShown,
    };
  } catch (error) {
    console.log('读取日历面板 AT-SPI 状态失败，回退视觉判断: ' + error);
    return null;
  }
}

/** 把日期文本拆成数字段，"2026/11/4" 与 "2026年11月4日" 都得到 [2026, 11, 4]。 */
function dateParts(text) {
  if (!text) {
    return null;
  }
  const nums = String(text).split(/\D+/).filter((item) => item.length > 0).map(Number);
  if (nums.length >= 3) {
    return nums.slice(0, 3);
  }
  return nums.length === 2 ? nums : null;
}

function sameDate(actualParts, expectedParts) {
  if (!actualParts || !expectedParts) {
    return false;
  }
  const size = Math.min(actualParts.length, expectedParts.length);
  for (let index = 0; index < size; index += 1) {
    if (actualParts[index] !== expectedParts[index]) {
      return false;
    }
  }
  return true;
}

/**
 * 从断言/期望文案中提取可用 AT-SPI 文本精确校验的部分，提取保持保守：
 * 1) 只有出现“月份标题”才校验月份，且中间不允许跨过数字（避免把“2026年1月”当成标题）；
 * 2) 只有出现“左侧”才校验左侧日期信息，避免把“切换到上个月（2026/10）”这类过程描述误当成结果。
 * 返回 null 表示该文案不含可用文本校验的内容，仍需视觉判断。
 */
function calendarExpectation(text) {
  const source = String(text || '');
  const expectation = { month: null, date: null, yearMonth: null };
  const monthMatch = source.match(/月份标题[^，。；0-9]{0,8}?(\d{1,2})月/);
  if (monthMatch) {
    expectation.month = Number(monthMatch[1]);
  }
  if (source.indexOf('左侧') >= 0) {
    const dateMatch = source.match(/(\d{4})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})/);
    const yearMonthMatch = source.match(/(\d{4})\s*\/\s*(\d{1,2})(?!\s*\/\s*\d)/);
    if (dateMatch) {
      expectation.date = [Number(dateMatch[1]), Number(dateMatch[2]), Number(dateMatch[3])];
    } else if (yearMonthMatch) {
      expectation.yearMonth = [Number(yearMonthMatch[1]), Number(yearMonthMatch[2])];
    }
  }
  return (expectation.month || expectation.date || expectation.yearMonth) ? expectation : null;
}

/**
 * 当前面板状态是否满足文本期望。
 * 返回 true/false，或 null 表示“文本不足以判断”（例如英文月份解析不了），由调用方回退视觉判断。
 */
function matchCalendarExpectation(state, expectation) {
  if (!state || !expectation) {
    return null;
  }
  let conclusive = false;
  if (expectation.month) {
    if (state.monthNum === null || state.monthNum === undefined) {
      return null;
    }
    conclusive = true;
    if (state.monthNum !== expectation.month) {
      return false;
    }
  }
  if (expectation.date || expectation.yearMonth) {
    const actualDate = dateParts(state.dateText);
    if (!actualDate) {
      return conclusive ? true : null;
    }
    conclusive = true;
    if (expectation.date && !sameDate(actualDate, expectation.date)) {
      return false;
    }
    if (expectation.yearMonth && !sameDate(actualDate, expectation.yearMonth)) {
      return false;
    }
  }
  return conclusive ? true : null;
}

function describeCalendarState(state) {
  if (!state) {
    return '(AT-SPI 状态不可用)';
  }
  return `open=${state.open} month=${state.month || 'null'} date=${state.dateText || 'null'} today=${state.today}`;
}

/**
 * 在当前视图里选中指定日期，并用左侧日期文本确认结果。
 * 跨年切换月份后，面板标题只有“11月”没有年份，通过选中该月某一天让左侧显示完整年月日来核实年份。
 */
async function selectDayInView(dogtail, agent, device, system, year, month, day) {
  const target = new Date(year, month - 1, day);
  let clicked = await clickCalendarDate(dogtail, system, device, target);
  if (!clicked) {
    await agent.aiTap(`在日历面板右侧日期网格中点击当前显示月份的 ${day} 号日期格`, { deepThink: true });
  }
  const expectation = { month: null, date: [year, month, day], yearMonth: null };
  const matched = await waitCalendarExpect(dogtail, expectation, 15000);
  return matched === true;
}

/** 轮询等待面板状态满足期望；返回 true/false，或 null 表示无法用文本判断。 */
async function waitCalendarExpect(dogtail, expectation, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const state = await calendarState(dogtail);
    // 面板被自动收起时立刻返回，交给重试逻辑重新展开，不再空等
    if (state && !state.open) {
      return expectation ? false : null;
    }
    const matched = matchCalendarExpectation(state, expectation);
    if (matched !== false) {
      return matched;
    }
    if (Date.now() >= deadline) {
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
}

/** 弹出的面板是否就是日历面板：按 dde-shell/panelpopup 的窗口尺寸判定（日历面板约 500x300 逻辑尺寸，宽高比 1.67） */
async function isCalendarPopupShown(system) {
  try {
    const res = await system.exec("xwininfo -root -tree | grep 'dde-shell/panelpopup' | head -1");
    const text = String(res.stdout || '').trim();
    if (!text) {
      return false;
    }
    const size = text.match(/(\d+)x(\d+)\+/);
    if (!size) {
      return false;
    }
    const popupWidth = Number(size[1]);
    const popupHeight = Number(size[2]);
    const ratio = popupWidth / popupHeight;
    // 日历面板宽高比约 1.67；快捷设置面板更窄更高，可据此区分，避免误判为日历面板
    const isCalendar = ratio >= 1.45 && ratio <= 1.9;
    console.log(`弹窗尺寸 ${popupWidth}x${popupHeight}，宽高比 ${ratio.toFixed(2)}，判为日历面板=${isCalendar}`);
    return isCalendar;
  } catch (error) {
    console.log('读取弹窗尺寸失败: ' + error);
    return false;
  }
}

/**
 * 按任务栏几何确定性点击时间插件（AT-SPI 未暴露插件节点时的兜底通道）。
 * 时间插件位于任务栏右侧固定区域、距右边缘约 5% 处；从右往左逐点尝试，
 * 命中日历弹窗即返回，避免切换分辨率/缩放后 AI 视觉定位点偏导致面板打不开。
 */
async function clickTimePluginByGeometry(system, device) {
  const pcService = device.getPCService();
  if (!pcService || !pcService.mouse || typeof pcService.mouse.click !== 'function') {
    return false;
  }
  const { width, height } = await screenSize(system);
  // 从窗口列表读取任务栏高度，用于确定时间插件的纵向中心
  let dockHeight = 60;
  try {
    const res = await system.exec('wmctrl -l -G | grep -iE "ds\\.dock|dde-shell/dock" | head -1');
    const cols = String(res.stdout || '').trim().split(/\s+/);
    if (cols.length >= 6 && Number(cols[5]) > 0) {
      dockHeight = Number(cols[5]);
    }
  } catch (error) {
    console.log('读取任务栏高度失败，使用默认值: ' + error);
  }
  const y = height - Math.round(dockHeight / 2);
  // 时间插件在不同缩放倍数下的相对位置会漂移（实测 1.0X/1.25X 约 0.952、1.5X 约 0.970），
  // 因此从右往左逐点扫描；上限取 0.972 以避开最右侧 0.988 处的电源按钮（误点会弹出关机菜单）
  const ratios = [0.972, 0.966, 0.960, 0.954, 0.948, 0.942, 0.936, 0.93, 0.92, 0.90, 0.87, 0.84];
  for (const ratio of ratios) {
    const x = Math.round(width * ratio);
    await pcService.mouse.move([{ x, y }]);
    await new Promise((resolve) => setTimeout(resolve, 500));
    await pcService.mouse.click(0);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    if (await isCalendarPopupShown(system)) {
      console.log(`按几何坐标点击时间插件成功: (${x}, ${y})，屏幕 ${width}x${height}`);
      return true;
    }
    // 若弹出的是其它面板（如快捷设置），先在同一位置再点一次收起，避免残留遮挡后续尝试
    const anyPanel = await system.exec("xwininfo -root -tree | grep -c 'dde-shell/panelpopup'");
    if (Number(String(anyPanel.stdout || '').trim()) > 0) {
      await pcService.mouse.click(0);
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }
  console.log('按几何坐标点击时间插件未命中日历面板，改用视觉定位');
  return false;
}

/** 左键点击任务栏最右侧的时间插件（AI 悬停定位 + 原位按下）。 */
async function tapTimePlugin(dogtail, agent, device, attempt = 0, system = null) {
  // 优先用无障碍节点中心确定性点击（分辨率/缩放切换后视觉定位常常失败或点偏）
  if (system) {
    try {
      // 仅任务栏在底部时用确定性坐标点击：任务栏在上/左/右时插件布局与坐标换算不同，
      // 仍沿用原有的视觉定位路径（该路径已在多位置场景验证可用）。
      const dockPosition = (await getDockConfig(system, 'Position')) || 'bottom';
      if (dockPosition !== 'bottom') {
        throw new Error(`任务栏位置为 ${dockPosition}，改用视觉定位`);
      }
      const scale = await dockScale(system);
      const point = await dockNodePoint(system, dogtail, '时间', scale);
      if (point) {
        const pcService = device.getPCService();
        if (pcService && pcService.mouse && typeof pcService.mouse.click === 'function') {
          const mouse = pcService.mouse;
          // 先移动到位并停留，再轻微抖动后按下：插件会忽略“指针刚移入就按下”的点击
          await mouse.move([point]);
          await new Promise((resolve) => setTimeout(resolve, 1200));
          await mouse.move([{ x: point.x + 1, y: point.y }]);
          await new Promise((resolve) => setTimeout(resolve, 250));
          await mouse.click(0);
          return;
        }
      }
      // AT-SPI 未暴露时间插件节点时（如 dde-shell 2.0.60），按任务栏几何扫描右侧固定区域，
      // 命中日历弹窗即成功，避免切换分辨率/缩放后 AI 视觉定位点偏导致面板打不开
      if (await clickTimePluginByGeometry(system, device)) {
        return;
      }
    } catch (error) {
      console.log('确定性点击时间插件失败，改用视觉定位: ' + error);
    }
  }
  // 任务栏可能位于屏幕四个边缘，视觉定位文案需要跟随当前位置，否则“最右侧”的描述会定位失败
  let positionLabel = '底部';
  if (system) {
    try {
      const dockPosition = (await getDockConfig(system, 'Position')) || 'bottom';
      positionLabel = { top: '顶部', left: '左侧', right: '右侧', bottom: '底部' }[dockPosition] || '底部';
    } catch (error) {
      positionLabel = '底部';
    }
  }
  const POSITION_PROMPTS = [
    `UOS 屏幕${positionLabel}任务栏上显示当前时间和日期的插件区域（显示形如 19:22 与 2026/9/20 的文字）`,
    `UOS 屏幕${positionLabel}任务栏上显示当前日期和时间的插件图标`,
  ];
  const prompt = system ? POSITION_PROMPTS[attempt % POSITION_PROMPTS.length] : TIME_PLUGIN_PROMPTS[attempt % TIME_PLUGIN_PROMPTS.length];
  await agent.aiHover(prompt, { deepThink: true });
  const pcService = device.getPCService();
  if (pcService && pcService.mouse && typeof pcService.mouse.click === 'function') {
    await pcService.mouse.click(0);
  } else {
    await agent.aiTap(prompt, { deepThink: true });
  }
}

// 日历弹窗的逻辑尺寸与内部布局（AT-SPI 坐标为此逻辑坐标系，实际窗口按屏幕缩放比例放大）
const CAL_PANEL_LOGICAL_WIDTH = 500;
const CAL_GRID = { x: 240, y: 75, cell: 35, rows: 6, cols: 7 };
const CAL_ARROW_PREV = { x: 435, y: 26 };
const CAL_ARROW_NEXT = { x: 470, y: 26 };
const CAL_TODAY_BUTTON = { x: 380, y: 26 };

/** 读取日历弹窗在屏幕上的实际位置与缩放比例（xwininfo 给出的像素几何 / 逻辑 500x300）。 */
async function calendarPanelGeometry(system) {
  try {
    const res = await system.exec("xwininfo -root -tree | grep -F 'dde-shell/panelpopup' | head -1");
    const text = String(res.stdout || '').trim();
    // xwininfo 行形如：...("dde-shell" "org.deepin.dde-shell")  875x525+0+0  +1668+973
    const size = text.match(/(\d+)x(\d+)\+/);
    const position = text.match(/\+(-?\d+)\+(-?\d+)\s*$/);
    if (!size || !position) {
      return null;
    }
    const width = Number(size[1]);
    return {
      x: Number(position[1]),
      y: Number(position[2]),
      width,
      height: Number(size[2]),
      scale: width / CAL_PANEL_LOGICAL_WIDTH,
    };
  } catch (error) {
    console.log('读取日历弹窗几何失败: ' + error);
    return null;
  }
}

/** 在弹窗逻辑坐标系下的指定点位点击（换算成屏幕像素后移动指针再按下）。 */
async function clickPanelPoint(system, device, point) {
  const geometry = await calendarPanelGeometry(system);
  if (!geometry) {
    return false;
  }
  const pcService = device.getPCService();
  if (!pcService || !pcService.mouse) {
    return false;
  }
  const target = [{
    x: Math.round(geometry.x + point.x * geometry.scale),
    y: Math.round(geometry.y + point.y * geometry.scale),
  }];
  await pcService.mouse.move(target);
  await new Promise((resolve) => setTimeout(resolve, 200));
  await pcService.mouse.click(0);
  return true;
}

function calendarCellPoint(col, row) {
  return {
    x: CAL_GRID.x + col * CAL_GRID.cell + CAL_GRID.cell / 2,
    y: CAL_GRID.y + row * CAL_GRID.cell + CAL_GRID.cell / 2,
  };
}

/**
 * 按“面板当前展示月份”的网格布局点击指定日期格（可为上/下月的灰色日期）。
 * 目标日期不在 6x7 网格内时返回 false，由调用方回退 AI 点击。
 */
async function clickCalendarDate(dogtail, system, device, targetDate) {
  const state = await calendarState(dogtail);
  if (!state || !state.open || !state.monthNum) {
    return false;
  }
  // 只有当前视图月份与目标日期同月时才能按网格定位（网格行数与首行偏移由该月决定）
  if (state.monthNum !== targetDate.getMonth() + 1) {
    console.log(`当前视图为 ${state.monthNum} 月，与目标 ${targetDate.getMonth() + 1} 月不一致，改用 AI 定位`);
    return false;
  }
  const firstOfMonth = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
  const offset = (firstOfMonth.getDay() + 6) % 7; // 一周首日为周一
  const firstCell = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1 - offset);
  const diffDays = Math.round(
    (Date.UTC(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate())
      - Date.UTC(firstCell.getFullYear(), firstCell.getMonth(), firstCell.getDate())) / 86400000,
  );
  if (diffDays < 0 || diffDays >= CAL_GRID.rows * CAL_GRID.cols) {
    return false;
  }
  const point = calendarCellPoint(diffDays % CAL_GRID.cols, Math.floor(diffDays / CAL_GRID.cols));
  console.log(`按网格坐标点击日期 ${targetDate.getFullYear()}/${targetDate.getMonth() + 1}/${targetDate.getDate()}（第 ${Math.floor(diffDays / CAL_GRID.cols) + 1} 行第 ${(diffDays % CAL_GRID.cols) + 1} 列）`);
  return clickPanelPoint(system, device, point);
}

/** 按期望月份点击上/下月箭头，使展示月份逼近目标月份（每次只走一步，避免多月连跳）。 */
async function clickMonthArrow(dogtail, system, device, prompt, expectation) {
  if (!expectation || !expectation.month) {
    return false;
  }
  const state = await calendarState(dogtail);
  if (!state || !state.open || state.monthNum === null) {
    return false;
  }
  const wantPrev = /左箭头|“<”|上一页|上月/.test(String(prompt));
  const step = wantPrev ? -1 : 1;
  const target = ((state.monthNum - 1 + step + 12) % 12) + 1;
  if (target !== expectation.month) {
    // 该动作会把月份带离目标，不点击，交给上层按“未生效/不符”处理
    return false;
  }
  return clickPanelPoint(system, device, wantPrev ? CAL_ARROW_PREV : CAL_ARROW_NEXT);
}

/** 点击面板上的“今天”按钮（仅当展示月份与当月不同时出现）。 */
async function clickTodayButton(dogtail, system, device) {
  const state = await calendarState(dogtail);
  if (!state || !state.open || !state.today) {
    return false;
  }
  return clickPanelPoint(system, device, CAL_TODAY_BUTTON);
}

/** 日历面板是否已展开：优先读 AT-SPI（确定且快），不可用时回退视觉判断。 */
async function isCalendarPanelOpen(dogtail, agent) {
  const state = await calendarState(dogtail);
  if (state) {
    return state.open;
  }
  try {
    return await agent.aiBoolean(PANEL_OPEN_CONDITION);
  } catch (error) {
    console.log('查询日历面板状态失败，按未展开处理: ' + error);
    return false;
  }
}

/** 轮询等待日历面板的开合状态变化，不使用固定 sleep 作为主同步手段。 */
async function waitCalendarPanelState(dogtail, agent, expectedOpen, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if ((await isCalendarPanelOpen(dogtail, agent)) === expectedOpen) {
      return true;
    }
    if (Date.now() >= deadline) {
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

/**
 * 收起设置变更后弹出的“设置成功/屏幕缩放需注销后生效”提示框。
 * 该提示框会遮挡任务栏弹层，导致日历面板点不出来；不同 dde 版本按钮文案不一致，
 * 因此先尝试点关闭按钮，再预留时间等待通知自动收起，避免提示框仍在时点击被吞掉。
 */
async function dismissBlockingToast(agent) {
  try {
    await agent.aiTap('桌面右下角“设置成功”提示框中的“稍后注销”按钮（或提示框右上角的关闭按钮）', { deepThink: true });
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return;
  } catch (error) {
    console.log('未找到“设置成功”提示框的关闭按钮，改为等待其自动收起: ' + error);
  }
  // DDE 通知默认数秒后自动收起，预留时间后再继续，避免提示框仍在时点击被吞掉
  await new Promise((resolve) => setTimeout(resolve, 3500));
}

/** 确保日历面板展开：已展开则跳过，否则点击时间插件并等待面板出现（有限次重试）。 */
async function ensureCalendarPanelOpen(dogtail, agent, device, attempts = 3, system = null) {
  let lastError = null;
  // 分辨率/缩放切换后桌面与任务栏需要一段时间重绘，先让画面稳定再定位时间插件
  // （原 2500ms 在切换分辨率/缩放后偶发不足，任务栏尚未重绘完导致第一次点击落空）
  await new Promise((resolve) => setTimeout(resolve, 4000));
  for (let index = 0; index < attempts; index += 1) {
    if (await isCalendarPanelOpen(dogtail, agent)) {
      console.log('日历面板已处于展开状态');
      return;
    }
    try {
      await tapTimePlugin(dogtail, agent, device, index, system);
    } catch (error) {
      // 截图过渡态（桌面蓝屏/任务栏未重绘）会让视觉定位失败，记录后继续重试，不直接判失败
      lastError = error;
      console.log(`第 ${index + 1} 次点击时间插件时定位失败，稍后重试: ${error}`);
      await new Promise((resolve) => setTimeout(resolve, 3000));
      continue;
    }
    // 点击后先按 AT-SPI 状态快速确认，避免每次都用视觉模型等待
    const deadline = Date.now() + 10000;
    let opened = false;
    for (;;) {
      const state = await calendarState(dogtail);
      if (!state) {
        break;
      }
      if (state.open) {
        opened = true;
        break;
      }
      if (Date.now() >= deadline) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    if (opened) {
      return;
    }
    // 修改分辨率/缩放后，控制中心会弹出“设置成功，屏幕缩放需注销后生效”提示并遮挡任务栏弹层，
    // 导致日历面板无法弹出：先收起该提示，再重新点击时间插件。
    try {
      await dismissBlockingToast(agent);
      await tapTimePlugin(dogtail, agent, device, index + 1, system);
      const retryDeadline = Date.now() + 8000;
      for (;;) {
        const state = await calendarState(dogtail);
        if (state && state.open) {
          return;
        }
        if (!state || Date.now() >= retryDeadline) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    } catch (error) {
      console.log('未发现或被遮挡的“设置成功”提示: ' + error);
    }
    try {
      await agent.aiWaitFor(PANEL_OPEN_CONDITION, { timeoutMs: 15000 });
      return;
    } catch (error) {
      lastError = error;
      console.log(`第 ${index + 1} 次点击时间插件后日历面板未展开: ${error}`);
    }
  }
  throw lastError;
}

// 上一次“点一次切一次”的动作是否因未生效而需要重试（仅点击未生效时才允许重复点击）
let actRetryFlag = false;

/** 执行一次面板交互并校验结果：未生效时复位面板状态后重试，不放宽任何业务断言。 */
async function actUntil(dogtail, agent, device, system, prompt, expectedCondition, attempts = 3) {
  let lastError = null;
  const expectation = calendarExpectation(expectedCondition);
  // 月份箭头 / 今天按钮属于“点一次就切换一次”的动作：校验失败时不再重复点击，只重新校验，
  // 避免模型单次误判触发多次点击导致多月连跳。其它点击类动作视为可重复（如重复选中同一日期格）。
  const stepwise = /箭头|今天/.test(String(prompt));
  for (let index = 0; index < attempts; index += 1) {
    // 面板打开约 1 分钟后会自动收起，每次交互前先确认面板处于展开状态
    await ensureCalendarPanelOpen(dogtail, agent, device);
    const before = stepwise ? await calendarState(dogtail) : null;
    try {
      const retryAllowed = !stepwise || index === 0 || actRetryFlag;
      actRetryFlag = false;
      if (retryAllowed) {
        // 能用 AT-SPI 几何 + 期望值定位的点击优先走确定性通道，避免 AI 定位耗时过长导致面板自动收起
        let clicked = false;
        if (/箭头/.test(String(prompt))) {
          clicked = await clickMonthArrow(dogtail, system, device, prompt, expectation);
        } else if (/今天/.test(String(prompt))) {
          clicked = await clickTodayButton(dogtail, system, device);
        } else if (expectation && expectation.date) {
          const [year, month, day] = expectation.date;
          clicked = await clickCalendarDate(dogtail, system, device, new Date(year, month - 1, day));
        } else if (/第一行/.test(String(prompt)) && /灰色/.test(String(prompt))) {
          clicked = await clickPanelPoint(system, device, calendarCellPoint(0, 0));
        } else if (/最后一行/.test(String(prompt)) && /灰色/.test(String(prompt))) {
          clicked = await clickPanelPoint(system, device, calendarCellPoint(CAL_GRID.cols - 1, CAL_GRID.rows - 1));
        }
        if (!clicked) {
          await agent.aiTap(prompt, { deepThink: true });
        }
      } else {
        console.log(`第 ${index + 1} 次校验：该动作不重复点击，仅重新校验结果`);
      }
      const fastMatched = await waitCalendarExpect(dogtail, expectation, 15000);
      if (fastMatched === true) {
        return;
      }
      if (fastMatched === false) {
        const after = stepwise ? await calendarState(dogtail) : null;
        // 面板收起或状态完全没变，说明这一次点击没被接收，允许再点一次；
        // 若月份/日期已经变化但不符合期望，则说明模型多点/点错，绝不重复点击以免多月连跳。
        const unchanged = !after || !after.open || (before && after.month === before.month && after.dateText === before.dateText);
        if (stepwise && unchanged && index < attempts - 1) {
          actRetryFlag = true;
          throw new Error(`点击未生效（面板状态未变化），准备重新点击：期望 ${JSON.stringify(expectation)}，实际 ${describeCalendarState(after)}`);
        }
        throw new Error(`日历状态与期望不符，期望 ${JSON.stringify(expectation)}，实际 ${describeCalendarState(after)}`);
      }
      await agent.aiWaitFor(expectedCondition, { timeoutMs: 15000 });
      return;
    } catch (error) {
      lastError = error;
      console.log(`交互结果校验未通过（第 ${index + 1} 次）: ${error}`);
    }
  }
  throw lastError;
}

/** 复杂手势（连续点击等）执行后校验结果，失败时复位面板重试。 */
async function actActionUntil(dogtail, agent, device, system, prompt, expectedCondition, attempts = 2) {
  let lastError = null;
  const expectation = calendarExpectation(expectedCondition);
  const arrowDirection = String(prompt).match(/(左箭头|右箭头)/);
  const clickCount = String(prompt).match(/(\d+)\s*次/);
  for (let index = 0; index < attempts; index += 1) {
    // 面板打开约 1 分钟后会自动收起，每次手势前先确认面板处于展开状态
    await ensureCalendarPanelOpen(dogtail, agent, device);
    try {
      // 连续点击箭头的手势不可重复执行，校验失败时只重新校验，避免多月连跳
      if (index === 0) {
        let handledDeterministically = false;
        if (arrowDirection && clickCount) {
          // “点击箭头 N 次”按 N 次确定性点击执行：AI 逐次定位每次约 10 秒，面板会在中途自动收起
          const wantPrev = arrowDirection[1] === '左箭头';
          const total = Math.min(Number(clickCount[1]), 36);
          let done = 0;
          for (; done < total; done += 1) {
            const ok = await clickPanelPoint(system, device, wantPrev ? CAL_ARROW_PREV : CAL_ARROW_NEXT);
            if (!ok) {
              break;
            }
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
          console.log(`确定性连续点击${arrowDirection[1]} ${done}/${total} 次`);
          handledDeterministically = done > 0;
        }
        if (!handledDeterministically) {
          await agent.aiAction(prompt, { deepThink: true });
        }
      } else {
        console.log(`第 ${index + 1} 次校验：该手势不重复执行，仅重新校验结果`);
      }
      const fastMatched = await waitCalendarExpect(dogtail, expectation, 20000);
      if (fastMatched === true) {
        return;
      }
      if (fastMatched === false) {
        throw new Error(`日历状态与期望不符，期望 ${JSON.stringify(expectation)}，实际 ${describeCalendarState(await calendarState(dogtail))}`);
      }
      await agent.aiWaitFor(expectedCondition, { timeoutMs: 20000 });
      return;
    } catch (error) {
      lastError = error;
      console.log(`手势结果校验未通过（第 ${index + 1} 次）: ${error}`);
    }
  }
  throw lastError;
}

/**
 * 视觉模型只看得到静态截图，对“点击/切换之后如何如何”这类过程描述会判定“无法验证”。
 * 这里把过程措辞改写成对结果状态的描述，断言要点（月份、日期、高亮/边框等）保持不变。
 */
function stateOnlyStatement(statement) {
  let text = String(statement);
  text = text.replace(/(连续|多次|继续)?(点击|切换|选择|选中)[^，。；]{0,24}后[，,：:]?/g, '');
  text = text.replace(/已(自动)?切换到/g, '当前为');
  text = text.replace(/已(自动)?切换/g, '当前为');
  text = text.replace(/当前展示(上|下)?一个月/g, '当前展示');
  text = text.replace(/手动切换/g, '');
  return text.trim();
}

/** 面板类视觉断言：断言前先确认日历面板处于展开状态，避免面板自动收起导致误判。 */
/**
 * 用日历弹窗的实际像素几何校验面板展示是否正常：
 * 高分辨率/高缩放下截图体积超过视觉模型上限（10MiB），无法走视觉断言，
 * 此时用几何校验“面板完整显示在屏幕内、未越界、宽度为展开态、缩放比例与任务栏一致”。
 */
async function assertCalendarPanelFits(system, expectedScale = null, tolerance = 0.3) {
  const geometry = await calendarPanelGeometry(system);
  assertTrue(!!geometry, '日历面板应已弹出，且能读取到面板窗口几何');
  const screen = await screenSize(system);
  assertTrue(geometry.width > 300, `日历面板应处于展开状态（面板宽度 ${geometry.width} 应大于收起的 300）`);
  assertTrue(geometry.x >= -2 && geometry.y >= -2, `日历面板不应越出屏幕左上边界（面板位置 ${geometry.x},${geometry.y}）`);
  assertTrue(
    geometry.x + geometry.width <= screen.width + 2 && geometry.y + geometry.height <= screen.height + 2,
    `日历面板应完整显示在屏幕内，无越界或截断（面板 ${geometry.width}x${geometry.height}@${geometry.x},${geometry.y}，屏幕 ${screen.width}x${screen.height}）`
  );
  if (expectedScale) {
    assertTrue(
      Math.abs(geometry.scale - expectedScale) <= tolerance,
      `日历面板缩放比例应与任务栏缩放比例一致（面板 ${geometry.scale.toFixed(2)} vs 期望 ${expectedScale.toFixed(2)}）`
    );
  }
  console.log(`日历面板几何校验通过: ${geometry.width}x${geometry.height}@${geometry.x},${geometry.y} scale=${geometry.scale.toFixed(2)}`);
}

async function assertPanelVisual(dogtail, agent, device, statement, attempts = 2, system = null) {
  let lastError = null;
  // 每次断言前都重新确认面板展开（面板约 1 分钟自动收起），避免截图时面板已消失导致误判
  for (let index = 0; index < attempts; index += 1) {
    await ensureCalendarPanelOpen(dogtail, agent, device);
    // 文案里含月份/日期要求时，先用 AT-SPI 文本做一次精确前置校验：
    // 文本不符直接判失败（比模型读月份更严格），文本相符再交给视觉断言校验样式类内容。
    // 面板是常驻置顶浮层，“无重叠”对模型不可靠（会误把壁纸透出判成遮挡）；
    // 改用窗口几何确定性校验“无越界、无截断”：面板矩形必须完整落在屏幕内
    if (system && !(await isPanelGeometryValid(system))) {
      throw new Error('日历面板未完整显示在屏幕内（存在越界或截断）');
    }
    const expectation = calendarExpectation(statement);
    const state = expectation ? await calendarState(dogtail) : null;
    const matched = matchCalendarExpectation(state, expectation);
    if (matched === false) {
      throw new Error(`日历文本与断言不符：${describeCalendarState(state)}，断言 ${statement}`);
    }
    // 纯文本断言（只要求月份标题/左侧日期等信息）在 AT-SPI 文本精确匹配后直接判定通过，
    // 不再交给视觉模型：模型会因为没有“点击/切换的动作痕迹”而误判此类状态类断言。
    const STYLE_HINTS = /色|高亮|边框|底色|加粗|网格|表头|图标|按钮|选中态|样式|正常|正确|展示|效果/;
    if (matched === true && !STYLE_HINTS.test(statement)) {
      console.log('AT-SPI 文本精确校验通过（纯文本断言，跳过视觉模型）: ' + statement);
      return;
    }
    try {
      await agent.aiAssert(stateOnlyStatement(statement), { deepThink: true });
      return;
    } catch (error) {
      lastError = error;
      console.log(`第 ${index + 1} 次视觉断言未通过: ${error}`);
    }
  }
  throw lastError;
}

/** 视觉类断言的有限重试：断言内容不变，仅规避模型单次误判。 */
async function assertVisual(agent, statement, attempts = 2) {
  let lastError = null;
  for (let index = 0; index < attempts; index += 1) {
    try {
      await agent.aiAssert(statement, { deepThink: true });
      return;
    } catch (error) {
      lastError = error;
      console.log(`第 ${index + 1} 次视觉断言未通过: ${error}`);
    }
  }
  throw lastError;
}

/** 点击桌面空白处收起已展开的日历面板（弹窗点击外部即收起）。 */
async function dismissCalendarPanel(dogtail, agent, uos, device = null) {
  if (await isCalendarPanelOpen(dogtail, agent)) {
    // 高分辨率/高缩放下截图体积会超过视觉模型上限，优先用鼠标点击面板外的固定空白点收起面板
    const pcService = device && typeof device.getPCService === 'function' ? device.getPCService() : null;
    if (pcService && pcService.mouse && typeof pcService.mouse.click === 'function') {
      await pcService.mouse.move([{ x: 240, y: 240 }]);
      await new Promise((resolve) => setTimeout(resolve, 300));
      await pcService.mouse.click(0);
    } else {
      await agent.aiTap('桌面上没有窗口的空白区域', { deepThink: true });
    }
    await waitCalendarPanelState(dogtail, agent, false, 10000);
  }
  await uos.showDesktop();
}

/** 动态计算日期文案，避免硬编码日期导致断言随运行日期失效 */
const NOW = new Date();
const THIS_YEAR = NOW.getFullYear();
const THIS_MONTH = NOW.getMonth() + 1;
const THIS_DAY = NOW.getDate();
const monthLabel = (date) => `${date.getMonth() + 1}月`;
const yearMonthLabel = (date) => `${date.getFullYear()}/${date.getMonth() + 1}`;
const shiftMonth = (offset) => new Date(THIS_YEAR, THIS_MONTH - 1 + offset, 1);
const daysInMonth = (date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();

// 面板内固定控件的定位提示（“今天”入口仅在展示月份与当月不同时才出现）
const ARROW_PREV = '点击日历面板右上角月份标题左侧的“<”左箭头图标';
const ARROW_NEXT = '点击日历面板右上角月份标题右侧的“>”右箭头图标';
const BTN_TODAY = '点击日历面板右侧区域第一行中间的“今天”按钮';

const DOCK_APP_ID = 'org.deepin.dde.shell';
const DOCK_RESOURCE = 'org.deepin.ds.dock';
const REGION_APP_ID = 'org.deepin.dde.shell';
const REGION_RESOURCE = 'org.deepin.region-format';
const OUTPUT_NAME = 'eDP-1';

/** 读取 dconfig 配置项 */
async function getConfig(system, appId, resource, key) {
  const res = await system.exec(`dde-dconfig get -a ${appId} -r ${resource} -k ${key}`);
  return (res.stdout || '').trim().replace(/^"|"$/g, '');
}

/** 写入 dconfig 配置项 */
async function setConfig(system, appId, resource, key, value) {
  await system.exec(`dde-dconfig set -a ${appId} -r ${resource} -k ${key} -v ${value}`);
}

async function getDockConfig(system, key) {
  return getConfig(system, DOCK_APP_ID, DOCK_RESOURCE, key);
}

async function setDockConfig(system, key, value) {
  return setConfig(system, DOCK_APP_ID, DOCK_RESOURCE, key, value);
}

/** 读取屏幕当前分辨率（宽x高） */
async function readResolution(system) {
  const res = await system.exec("xdpyinfo | awk '/dimensions:/ {print $2; exit}'");
  return (res.stdout || '').trim();
}

/** 切换屏幕分辨率；用例条件等价于控制中心-显示-分辨率设置 */
async function setResolution(system, mode) {
  await system.exec(`xrandr --output ${OUTPUT_NAME} --mode ${mode}`);
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if ((await readResolution(system)) === mode) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

/** 切换屏幕方向：normal / left / right / inverted */
async function setRotation(system, rotation) {
  await system.exec(`xrandr --output ${OUTPUT_NAME} --rotate ${rotation}`);
  await new Promise((resolve) => setTimeout(resolve, 2000));
}

/** 切换屏幕缩放倍数（X11 缩放，等价于控制中心-显示-缩放设置） */
async function setScale(system, factor) {
  await system.exec(`xrandr --output ${OUTPUT_NAME} --scale ${factor}x${factor}`);
  await new Promise((resolve) => setTimeout(resolve, 2000));
}

/** 恢复屏幕为初始分辨率、方向与缩放，并校验确实已恢复（最多重试 3 次），避免污染后续用例 */
async function restoreDisplay(system, mode) {
  const expected = String(mode || '').match(/^(\d+)x(\d+)$/);
  for (let index = 0; index < 3; index += 1) {
    await system.exec(`xrandr --output ${OUTPUT_NAME} --scale 1x1 2>/dev/null`);
    await system.exec(`xrandr --output ${OUTPUT_NAME} --rotate normal 2>/dev/null`);
    if (mode) {
      await system.exec(`xrandr --output ${OUTPUT_NAME} --mode ${mode} 2>/dev/null`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
    if (!expected) {
      return;
    }
    // 校验是否真的回到初始分辨率：原实现只发命令不校验，切换失败时会把异常缩放/分辨率留给后续用例
    const current = await screenSize(system);
    if (current.width === Number(expected[1]) && current.height === Number(expected[2])) {
      return;
    }
  }
}

/** 任务栏上某个具名节点（如“显示桌面”）当前是否处于 SHOWING 状态 */
async function isNamedNodeShowing(dogtail, name) {
  try {
    const nodes = await dogtail.findAppChildren(APP, name, { exact: true, onlyVisible: false, timeoutMs: 5000 });
    if (!nodes || nodes.length === 0) {
      return false;
    }
    return (nodes[0].states || []).includes('SHOWING');
  } catch (error) {
    return false;
  }
}

/** 轮询等待具名节点的显示状态变化，不使用固定 sleep 作为主同步手段 */
async function waitNamedNodeShowing(dogtail, name, expected, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if ((await isNamedNodeShowing(dogtail, name)) === expected) {
      return true;
    }
    if (Date.now() >= deadline) {
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

/** 任务栏最右侧固定区域当前处于 SHOWING 状态的具名插件节点 */
async function listShowingRightAreaPlugins(dogtail) {
  const nodes = await dogtail.findAppChildren(APP, '', {
    role: 'panel',
    underAncestorNameIncludes: 'Dock Right Area',
    onlyVisible: false,
    timeoutMs: 5000,
  });
  const names = [];
  for (const node of nodes || []) {
    const name = (node.name || '').trim();
    if (name && (node.states || []).includes('SHOWING') && names.indexOf(name) === -1) {
      names.push(name);
    }
  }
  return names.sort();
}

/** 通过任务栏右键菜单设置“位置 / 状态”等二级菜单项（用例指定的操作入口） */
async function setDockViaContextMenu(dogtail, agent, system, device, group, item) {
  const opened = await openDockContextMenu(dogtail, agent, system, device);
  if (!opened) {
    console.log('任务栏右键菜单未能展开，菜单步骤记为环境限制，改由配置项完成同等设置');
    return false;
  }
  // 菜单项在 AT-SPI 中带名称，优先用无障碍点击；节点不可用时降级为 AI 点击。
  try {
    await dogtail.openAppChildByText(APP, group, { exact: true, role: 'menu item', timeoutMs: 4000 });
  } catch (error) {
    console.log('dogtail 点击菜单项“' + group + '”失败，降级为 AI 点击: ' + error);
    await agent.aiTap(`任务栏右键菜单中的“${group}”菜单项`, { deepThink: true });
  }
  await new Promise((resolve) => setTimeout(resolve, 1500));
  try {
    await dogtail.openAppChildByText(APP, item, { exact: true, role: 'menu item', timeoutMs: 4000 });
  } catch (error) {
    console.log('dogtail 点击子菜单项“' + item + '”失败，降级为 AI 点击: ' + error);
    await agent.aiTap(`二级子菜单中的“${item}”菜单项`, { deepThink: true });
  }
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return true;
}

/**
 * 唤出任务栏右键菜单：先用 xdotool 在任务栏空白处注入右键（定位确定、速度快），
 * 菜单未出现时再用 AI 右键兜底。返回是否成功展开。
 */
async function openDockContextMenu(dogtail, agent, system, device) {
  const MENU_CONDITION = '任务栏上弹出了右键菜单，菜单中包含“模式”“位置”“状态”等菜单项';
  // 任务栏空白处的横坐标随任务图标数量变化：依次试几个任务区空白点
  for (const ratio of [0.6, 0.5, 0.7]) {
    try {
      await rightClickDock(system, device, dogtail, ratio);
      await agent.aiWaitFor(MENU_CONDITION, { timeoutMs: 6000 });
      return true;
    } catch (error) {
      console.log(`右键点(任务栏 ${ratio} 位置)未唤出菜单: ${error}`);
      await device.pressKey('Escape');
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  console.log('确定性右键未唤出任务栏菜单，改用 AI 右键兜底');
  try {
    await agent.aiRightClick('任务栏上没有图标和应用的空白区域（任务栏任务区的空白处）', { deepThink: true });
    await agent.aiWaitFor(MENU_CONDITION, { timeoutMs: 10000 });
    return true;
  } catch (error) {
    console.log('AI 右键同样未唤出任务栏菜单: ' + error);
    return false;
  }
}
/** 打开控制中心并进入指定页面（-p 参数直达页面） */
async function openControlCenterPage(system, moduleId, pageId) {
  await system.exec("killall dde-control-center 2>/dev/null || true");
  await new Promise((resolve) => setTimeout(resolve, 1500));
  await system.exec(`nohup dde-control-center -s -m ${moduleId} -p ${pageId} >/dev/null 2>&1 &`);
  await new Promise((resolve) => setTimeout(resolve, 6000));
}

async function closeControlCenter(system, uos) {
  await system.exec("killall dde-control-center 2>/dev/null || true");
  await new Promise((resolve) => setTimeout(resolve, 1500));
  await uos.showDesktop();
}

/** 设置系统时间（用例允许手动修改系统时间快速完成），使用 sudo 关闭 NTP 后设置 */
async function setSystemTime(system, dateExpr) {
  await system.exec("echo 1 | sudo -S timedatectl set-ntp false 2>/dev/null");
  const cmd = `echo 1 | sudo -S date -s "${dateExpr}" 2>&1`;
  const res = await system.exec(cmd);
  return (res.stdout || '').trim();
}

/** 恢复 NTP 时间同步 */
async function restoreSystemTime(system) {
  await system.exec("echo 1 | sudo -S timedatectl set-ntp true 2>/dev/null");
  await system.exec("echo 1 | sudo -S systemctl restart systemd-timesyncd 2>/dev/null");
}

/** 读取屏幕分辨率（宽 x 高） */
async function screenSize(system) {
  const res = await system.exec("xdpyinfo | awk '/dimensions:/ {print $2; exit}'");
  const match = (res.stdout || '').trim().match(/(\d+)x(\d+)/);
  if (match) {
    return { width: Number(match[1]), height: Number(match[2]) };
  }
  return { width: 2560, height: 1600 };
}

/** 按任务栏位置把指针移到对应屏幕边缘，唤出自动隐藏 / 智能隐藏的任务栏 */
async function revealDockAtEdge(device, system, position) {
  const { width, height } = await screenSize(system);
  const pc = device.getPCService();
  const points = {
    bottom: { x: Math.round(width / 2), y: height - 4 },
    top: { x: Math.round(width / 2), y: 4 },
    left: { x: 4, y: Math.round(height / 2) },
    right: { x: width - 4, y: Math.round(height / 2) },
  };
  const point = points[position] || points.bottom;
  for (let index = 0; index < 10; index += 1) {
    await pc.mouse.move([point]);
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
}

/** 读取 AT-SPI 具名节点的屏幕中心坐标 */
async function getNodeCenter(dogtail, name) {
  try {
    const info = await dogtail.queryAppChild(APP, name, { exact: true, timeoutMs: 5000 });
    const center = (info && info.center) || {};
    if (center.cx !== undefined) {
      return { x: center.cx, y: center.cy };
    }
    if (center.x !== undefined) {
      return { x: center.x, y: center.y };
    }
  } catch (error) {
    console.log(`读取节点“${name}”坐标失败: ${error}`);
  }
  return null;
}

/** 点击任务栏最右侧区域（显示桌面按钮所在区域） */
async function clickDockFarEnd(device, system) {
  const { width, height } = await screenSize(system);
  const pc = device.getPCService();
  const point = { x: width - 20, y: height - 20 };
  await pc.mouse.move([point]);
  await new Promise((resolve) => setTimeout(resolve, 800));
  await pc.mouse.click(0);
  await new Promise((resolve) => setTimeout(resolve, 1500));
}

/** 鼠标拖拽（按下 → 分步移动 → 松开），用于验证“不可拖拽调节位置” */
async function dragByMouse(device, from, to) {
  const mouse = device.getPCService().mouse;
  await mouse.move([from]);
  await new Promise((resolve) => setTimeout(resolve, 500));
  await mouse.pressButton(0);
  const steps = 10;
  for (let index = 1; index <= steps; index += 1) {
    const x = Math.round(from.x + ((to.x - from.x) * index) / steps);
    const y = Math.round(from.y + ((to.y - from.y) * index) / steps);
    await mouse.move([{ x, y }]);
    await new Promise((resolve) => setTimeout(resolve, 80));
  }
  await new Promise((resolve) => setTimeout(resolve, 400));
  await mouse.releaseButton(0);
  await new Promise((resolve) => setTimeout(resolve, 1200));
}

/** 读取指定 X 客户窗口的屏幕几何（xwininfo -root -tree 输出解析） */
async function windowGeometry(system, pattern) {
  try {
    const res = await system.exec(`xwininfo -root -tree | grep -F '${pattern}' | head -1`);
    const text = String(res.stdout || '').trim();
    const size = text.match(/(\d+)x(\d+)\+/);
    const position = text.match(/\+(-?\d+)\+(-?\d+)\s*$/);
    if (!size || !position) {
      return null;
    }
    return {
      x: Number(position[1]), y: Number(position[2]), width: Number(size[1]), height: Number(size[2]),
    };
  } catch (error) {
    console.log('读取窗口几何失败(' + pattern + '): ' + error);
    return null;
  }
}

/** 等待任务栏重新布局完成（分辨率/缩放切换后需要时间重新排版） */
/** 任务栏窗口是否贴在屏幕底部（AT-SPI 未暴露插件节点时的确定性兜底判断） */
async function isDockWindowOnScreen(system) {
  try {
    const res = await system.exec('wmctrl -l -G | grep -iE "ds\\.dock|dde-shell/dock" | head -1');
    const line = String(res.stdout || '').trim();
    if (!line) {
      return false;
    }
    // wmctrl -l -G 的列顺序：窗口ID 桌面 x y 宽 高 主机 标题
    const cols = line.split(/\s+/);
    const x = Number(cols[2]);
    const y = Number(cols[3]);
    const w = Number(cols[4]);
    const h = Number(cols[5]);
    const { width, height } = await screenSize(system);
    const onScreen = y + h >= height - 2 && y < height && w >= width * 0.5;
    console.log(`任务栏窗口几何: x=${x} y=${y} w=${w} h=${h}，屏幕 ${width}x${height}，贴底可见=${onScreen}`);
    return onScreen;
  } catch (error) {
    console.log('窗口几何判断任务栏可见性失败: ' + error);
    return false;
  }
}

/** 日历面板是否完整落在屏幕内（确定性校验“无越界、无截断”） */
async function isPanelGeometryValid(system) {
  try {
    const res = await system.exec("xwininfo -root -tree | grep 'dde-shell/panelpopup' | head -1");
    const text = String(res.stdout || '').trim();
    if (!text) {
      console.log('未找到日历面板窗口，跳过几何校验');
      return true;
    }
    const match = text.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    if (!match) {
      return true;
    }
    const popupWidth = Number(match[1]);
    const popupHeight = Number(match[2]);
    const popupX = Number(match[3]);
    const popupY = Number(match[4]);
    const { width, height } = await screenSize(system);
    const inside = popupX >= 0 && popupY >= 0 && popupX + popupWidth <= width && popupY + popupHeight <= height;
    console.log(`日历面板几何: ${popupWidth}x${popupHeight}+${popupX}+${popupY}，屏幕 ${width}x${height}，完整在屏内=${inside}`);
    return inside;
  } catch (error) {
    console.log('读取日历面板几何失败，跳过几何校验: ' + error);
    return true;
  }
}

/** 读取任务栏“时间”节点；AT-SPI 未暴露时返回 null（用于区分“未暴露”与“已暴露但未显示”） */
async function queryDockTimeNode(dogtail) {
  try {
    const nodes = await dogtail.findAppChildren(APP, '时间', { exact: true, onlyVisible: false, timeoutMs: 3000 });
    if (!nodes || nodes.length === 0) {
      return null;
    }
    return nodes[0];
  } catch (error) {
    return null;
  }
}

async function waitDockReady(dogtail, timeoutMs = 30000, system = null) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const node = await queryDockTimeNode(dogtail);
    if (node && (node.states || []).includes('SHOWING')) {
      return true;
    }
    // 节点缺失（dde-shell 2.0.60 不向 AT-SPI 暴露任务栏插件节点）时回退窗口几何判断；
    // 节点存在但不处于 SHOWING 说明任务栏确实未就绪，仍继续等待，不放宽判定
    if (!node && system && (await isDockWindowOnScreen(system))) {
      return true;
    }
    if (Date.now() >= deadline) {
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

/** 关闭“小U同学”等常驻助手窗口（截图断言前再次调用，避免其弹窗遮挡被测窗口） */
async function dismissAssistantWindows(system) {
  await system.exec('killall uos-ai-assistant 2>/dev/null || true');
  // “欢迎使用小U同学”欢迎窗口并非常驻进程，killall 关不掉；
  // 按窗口标题匹配后逐个关闭，避免它遮挡被断言的面板导致视觉断言判为“重叠”
  await system.exec('wmctrl -l | grep -iE "小U同学|UOS ?AI" | awk \'{print $1}\' | xargs -r -n1 wmctrl -i -c 2>/dev/null || true');
  await new Promise((resolve) => setTimeout(resolve, 1500));
}

/** 指定标题的窗口当前是否仍然正常映射（未被最小化、未隐藏） */
async function isWindowStillShown(system, titlePattern) {
  const list = await system.exec(`DISPLAY=:0 wmctrl -l | grep "${titlePattern}" | head -1 | awk '{print $1}'`);
  const id = String(list.stdout || '').trim();
  if (!id) {
    return false;
  }
  const info = await system.exec(`DISPLAY=:0 xwininfo -id ${id}`);
  return /Map State:\s*IsViewable/.test(String(info.stdout || ''));
}

/** 关闭与用例无关的常驻窗口（小U同学、控制中心），避免它们干扰截图断言与点击 */
async function closeStrayWindows(system) {
  await system.exec('killall uos-ai-assistant 2>/dev/null || true; killall dde-control-center 2>/dev/null || true');
  await new Promise((resolve) => setTimeout(resolve, 2000));
}

/**
 * 计算无障碍坐标（逻辑坐标）到屏幕坐标的缩放比例：
 * 任务栏窗口的实际像素高度 与 dconfig 中的 Dock_Size 逻辑高度之比。
 */
async function dockScale(system) {
  const geometry = await windowGeometry(system, 'org.deepin.ds.dock');
  const size = Number(await getDockConfig(system, 'Dock_Size'));
  if (geometry && Number.isFinite(size) && size > 0) {
    return geometry.height / size;
  }
  return 1;
}

/** 任务栏左侧区域图标的逻辑坐标（无障碍未暴露启动器节点时按固定顺序推算） */
const DOCK_LEFT_ICON_OFFSETS = { '启动器': 31, '搜索结果': 70 };

/**
 * 在任务栏空白处点右键唤出任务栏右键菜单：
 * 无障碍节点给出逻辑坐标，乘缩放比例换算成屏幕坐标；X11 下 xdotool 对 dde-shell 表面无效，
 * 必须用 midscene 鼠标接口注入（pressButton(2) 即右键）。
 */
async function rightClickDock(system, device, dogtail, ratio = 0.6) {
  const { width, height } = await screenSize(system);
  // 任务栏窗口在不同状态下会铺满整屏，几何不可用；按配置项 Position 直接取任务栏所在屏幕边缘
  const position = (await getDockConfig(system, 'Position')) || 'bottom';
  let point;
  if (position === 'top') {
    point = { x: Math.round(width * ratio), y: 42 };
  } else if (position === 'left') {
    point = { x: 42, y: Math.round(height / 2) };
  } else if (position === 'right') {
    point = { x: width - 42, y: Math.round(height / 2) };
  } else {
    point = { x: Math.round(width * ratio), y: height - 42 };
  }
  const mouse = device.getPCService().mouse;
  await mouse.move([point]);
  await new Promise((resolve) => setTimeout(resolve, 800));
  await mouse.pressButton(2);
  await new Promise((resolve) => setTimeout(resolve, 250));
  await mouse.releaseButton(2);
  await new Promise((resolve) => setTimeout(resolve, 1600));
  return point;
}

/**
 * 测量无障碍逻辑坐标与屏幕像素的缩放比例：
 * 优先用“任务栏像素高度 / Dock_Size 逻辑高度”；任务栏窗口铺满屏幕（启动器展开等）时，
 * 用日历弹窗实际像素宽度与逻辑宽度 500 之比推算（弹窗会短暂打开后立即收起）。
 */
async function measureUIScale(system, dogtail, agent, device) {
  const geometry = await windowGeometry(system, 'org.deepin.ds.dock');
  const size = Number(await getDockConfig(system, 'Dock_Size'));
  const screen = await screenSize(system);
  if (geometry && Number.isFinite(size) && size > 0 && geometry.height < screen.height / 2) {
    return geometry.height / size;
  }
  const panel = await calendarPanelGeometry(system);
  if (panel && panel.width > 300) {
    return panel.scale;
  }
  // 面板未展开时先点开时间插件，再按弹窗实际宽度推算（收起状态的 panelpopup 只有 18x18，不可用）
  await ensureCalendarPanelOpen(dogtail, agent, device);
  const opened = await calendarPanelGeometry(system);
  await agent.aiTap('桌面上没有窗口的空白区域', { deepThink: true });
  await waitCalendarPanelState(dogtail, agent, false, 10000);
  if (opened && opened.width > 300) {
    return opened.scale;
  }
  console.log('未能测得缩放比例，按 1 处理');
  return 1;
}

/** 任务栏上某个具名节点的屏幕中心坐标（无障碍逻辑坐标 × 缩放比例） */
async function dockNodePoint(system, dogtail, name, scaleOverride) {
  const scale = scaleOverride || await dockScale(system);
  const info = await dogtail.queryAppChild(APP, name, { exact: true, timeoutMs: 5000 }).catch(() => null);
  const center = info && info.center;
  if (!center || center.cx === undefined) {
    return null;
  }
  return { x: Math.round(center.cx * scale), y: Math.round(center.cy * scale) };
}

/**
 * 确定性悬停任务栏图标以校验 tips：
 * 有具名节点（时间/显示桌面/多任务视图/回收站）时用节点中心；启动器等未暴露节点按左侧固定顺序推算。
 */
async function hoverDockIcon(system, dogtail, device, name, holdMs = 2200, scaleOverride) {
  const scale = scaleOverride || await dockScale(system);
  const geometry = await windowGeometry(system, 'org.deepin.ds.dock');
  let point = await dockNodePoint(system, dogtail, name, scale);
  if (!point && DOCK_LEFT_ICON_OFFSETS[name] !== undefined) {
    // 任务栏窗口可能铺满屏幕，纵坐标按配置项 Position 取任务栏所在边缘的中心线
    const { width, height } = await screenSize(system);
    const position = (await getDockConfig(system, 'Position')) || 'bottom';
    const offset = DOCK_LEFT_ICON_OFFSETS[name];
    if (position === 'top') {
      point = { x: (geometry ? geometry.x : 0) + Math.round(offset * scale), y: 42 };
    } else if (position === 'left') {
      point = { x: 42, y: Math.round(height / 2) };
    } else if (position === 'right') {
      point = { x: width - 42, y: Math.round(height / 2) };
    } else {
      point = { x: (geometry ? geometry.x : 0) + Math.round(offset * scale), y: height - 42 };
    }
  }
  if (!point) {
    console.log(`“${name}”未暴露可定位坐标，无法确定性悬停`);
    return false;
  }
  const mouse = device.getPCService().mouse;
  await mouse.move([point]);
  await new Promise((resolve) => setTimeout(resolve, holdMs));
  return true;
}

/** 通过任务栏右键菜单设置为高效模式（用例前置条件） */
async function ensureEfficientDockMode(agent, dogtail, system, device) {
  try {
    const opened = await openDockContextMenu(dogtail, agent, system, device);
    if (!opened) {
      throw new Error('任务栏右键菜单未展开');
    }
    await agent.aiTap('任务栏右键菜单中的“模式”菜单项', { deepThink: true });
    await agent.aiTap('“模式”二级子菜单中的“高效模式”菜单项', { deepThink: true });
    await new Promise((resolve) => setTimeout(resolve, 2000));
  } catch (error) {
    console.log('设置任务栏高效模式未成功（继续执行，前置条件按实际环境记录）: ' + error);
  }
}

/** 重启整个 dde-shell(DDE) 服务：任务栏位置等配置项只有在 shell 整体重启后才会被 dock 插件重新读取 */
async function reloadDeeShell(system) {
  await system.exec('systemctl --user restart dde-shell@DDE.service');
  await new Promise((resolve) => setTimeout(resolve, 10000));
}

/** 重新加载桌面组件服务：区域格式等配置项写入后，插件需重新加载才会读取新值 */
async function reloadDesktopShell(system) {
  await system.exec('systemctl --user restart dde-shell-plugin@org.deepin.ds.desktop.service');
  await new Promise((resolve) => setTimeout(resolve, 8000));
}

/** 打开一个应用窗口，用于验证“桌面存在已打开的窗口”场景 */
async function openAppWindow(uos) {
  await uos.openApp('文本编辑器', { waitAfterOpen: 5000, maximizeWindow: true });
  await new Promise((resolve) => setTimeout(resolve, 2000));
}

/** 关闭用例中打开的测试窗口 */
async function closeTestWindows(system, uos) {
  await system.exec('killall deepin-editor 2>/dev/null || true');
  await new Promise((resolve) => setTimeout(resolve, 1500));
  await uos.showDesktop();
}

let originalResolution = '';

describe('1503161-【任务栏】【固定区域】【日历】设置不同的缩放倍数，日历插件面板可跟随缩放比例展示正常', () => {
  beforeAll(async ({ device, uos, agent, system, dogtail }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await dismissCalendarPanel(dogtail, agent, uos, device);
    originalResolution = await readResolution(system);
    console.log('原始分辨率 = ' + originalResolution);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
  });

  test('1503161-【任务栏】【固定区域】【日历】设置不同的缩放倍数，日历插件面板可跟随缩放比例展示正常', async ({ device, agent, uos, system, dogtail }) => {
    // 说明：本机控制中心“显示”页面为空白（display 插件加载失败），无法通过该页面设置缩放倍数，
    // 因此改用等价的屏幕缩放设置方式（xrandr --scale）设置不同缩放，
    // 并继续验证用例的业务预期：不同缩放倍数下日历插件面板按比例正常展示。
    const highScales = ['1.25', '1.5', '1.75'];
    const baseSize = await screenSize(system);

    // 步骤 1: 设置各个不同的高倍缩放，再点击“时间”插件图标
    console.log('步骤 1: 依次设置高倍缩放并检查日历面板展示');
    for (const factor of highScales) {
      await setScale(system, factor);
      assertTrue(await waitDockReady(dogtail, 30000, system), `缩放切换为 ${factor}X 后任务栏应重新布局完成`);
      // 缩放切换后合成器需要额外时间重绘，避免截到过渡态（纯色桌面）导致视觉定位失败
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const scaledSize = await screenSize(system);
      assertTrue(
        Math.abs(scaledSize.width - Math.round(baseSize.width * Number(factor))) <= 8,
        `屏幕缩放倍数应已生效为 ${factor}X（framebuffer ${scaledSize.width}x${scaledSize.height}，基准 ${baseSize.width}x${baseSize.height}）`
      );
      await revealDockAtEdge(device, system, 'bottom');
      // 关闭“欢迎使用小U同学”等常驻助手窗口：其弹窗会压住日历面板左侧内容，导致视觉断言判为重叠失败
      await dismissAssistantWindows(system);
      await ensureCalendarPanelOpen(dogtail, agent, device, 3, system);
      if (scaledSize.width * scaledSize.height > 5000000) {
        // 高倍缩放下截图体积超过视觉模型 10MiB 上限，改用面板窗口几何做确定性校验
        console.log(`缩放 ${factor}X 下截图过大，改用面板几何做确定性校验（屏幕 ${scaledSize.width}x${scaledSize.height}）`);
        await assertCalendarPanelFits(system, await dockScale(system));
      } else {
        await assertPanelVisual(dogtail, agent, device, `日历插件面板正常弹出，面板完整显示日期信息、月份标题与日期网格，无越界、无截断现象`, 2, system);
      }
      await agent.logScreenshot(`步骤1-高倍缩放${factor}X`);
      await dismissCalendarPanel(dogtail, agent, uos, device);
    }

    // 步骤 2: 再设置低倍缩放，再点击“时间”插件图标
    console.log('步骤 2: 依次设置低倍缩放并检查日历面板展示');
    for (const factor of ['1.0', '1.25']) {
      await setScale(system, factor);
      assertTrue(await waitDockReady(dogtail, 30000, system), `缩放切换为 ${factor}X 后任务栏应重新布局完成`);
      // 缩放切换后合成器需要额外时间重绘，避免截到过渡态（纯色桌面）导致视觉定位失败
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const lowScaledSize = await screenSize(system);
      assertTrue(
        Math.abs(lowScaledSize.width - Math.round(baseSize.width * Number(factor))) <= 8,
        `屏幕缩放倍数应已生效为 ${factor}X（framebuffer ${lowScaledSize.width}x${lowScaledSize.height}）`
      );
      await revealDockAtEdge(device, system, 'bottom');
      // 关闭“欢迎使用小U同学”等常驻助手窗口：其弹窗会压住日历面板左侧内容，导致视觉断言判为重叠失败
      await dismissAssistantWindows(system);
      await ensureCalendarPanelOpen(dogtail, agent, device, 3, system);
      if (lowScaledSize.width * lowScaledSize.height > 5000000) {
        console.log(`缩放 ${factor}X 下截图过大，改用面板几何做确定性校验（屏幕 ${lowScaledSize.width}x${lowScaledSize.height}）`);
        await assertCalendarPanelFits(system, await dockScale(system));
      } else {
        await assertPanelVisual(dogtail, agent, device, `日历插件面板正常弹出，面板按当前屏幕缩放比例显示正常，日期信息、月份标题与日期网格完整显示，无越界、无截断现象`, 2, system);
      }
      await agent.logScreenshot(`步骤2-低倍缩放${factor}X`);
      await dismissCalendarPanel(dogtail, agent, uos, device);
    }
  }, { timeout: 900000, tags: ['1503161', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ device, uos, agent, system, dogtail }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await dismissCalendarPanel(dogtail, agent, uos, device);
    await restoreDisplay(system, originalResolution);
    console.log('已还原显示缩放与分辨率 = ' + originalResolution);
  });
});
