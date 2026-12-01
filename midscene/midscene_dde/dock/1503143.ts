/**
 * 用例 PMSID: 1503143
 * 用例标题: 【任务栏】【固定区域】【日历】日历面板中可手动选中不同月的日期
 * 来源用例: 1322455 #1
 * 生成时间: 2026-11-02
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1503143.html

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
    // 面板未展开时 dde-shell 仍会残留 13x13 的 panelpopup 占位窗口，
    // 直接取首行可能拿到占位窗口导致点击坐标整体偏移，因此取所有同名窗口中最宽的一个。
    const res = await system.exec("xwininfo -root -tree | grep -F 'dde-shell/panelpopup'");
    const lines = String(res.stdout || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    let best = null;
    for (const text of lines) {
      const size = text.match(/(\d+)x(\d+)\+/);
      const position = text.match(/\+(-?\d+)\+(-?\d+)\s*$/);
      if (!size || !position) {
        continue;
      }
      const width = Number(size[1]);
      if (!best || width > best.width) {
        best = { width, height: Number(size[2]), x: Number(position[1]), y: Number(position[2]) };
      }
    }
    if (!best) {
      return null;
    }
    // 13x13 是占位窗口而非真实面板，视为未展开
    if (best.width < CAL_PANEL_LOGICAL_WIDTH * 0.5) {
      console.log(`未找到展开的日历面板（最大同名窗口宽 ${best.width}px）`);
      return null;
    }
    return {
      x: best.x,
      y: best.y,
      width: best.width,
      height: best.height,
      scale: best.width / CAL_PANEL_LOGICAL_WIDTH,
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
  // 日历面板的日期格会忽略“指针刚移入就按下”的点击（只留下悬停高亮、选中态不变），
  // 与任务栏插件的表现一致：先停留让悬停态生效，再轻微抖动后按下
  await new Promise((resolve) => setTimeout(resolve, 700));
  await pcService.mouse.move([{ x: target[0].x + 1, y: target[0].y }]);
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
  const targetMonth = targetDate.getMonth() + 1;
  if (state && state.open && state.monthNum) {
    // 只有当前视图月份与目标日期同月时才能按网格定位（网格行数与首行偏移由该月决定）
    if (state.monthNum !== targetMonth) {
      console.log(`当前视图为 ${state.monthNum} 月，与目标 ${targetMonth} 月不一致，改用 AI 定位`);
      return false;
    }
  } else {
    // 部分 dde-shell 版本不向 AT-SPI 暴露任务栏插件节点，读不到面板文本时，
    // 按“面板刚打开即展示系统当月”的规则继续用几何网格定位；
    // 目标非当月时仍交回 AI，避免在未知月份的面板上点错格子
    const now = new Date();
    if (now.getFullYear() !== targetDate.getFullYear() || now.getMonth() + 1 !== targetMonth) {
      console.log(`未读到面板月份且目标 ${targetDate.getFullYear()}/${targetMonth} 非当月，改用 AI 定位`);
      return false;
    }
    console.log(`未读到面板月份，按系统当月 ${targetDate.getFullYear()}/${targetMonth} 的网格定位`);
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
  // 计算从面板当前月份沿指定方向到达期望月份所需的点击次数（1~11 次）。
  // 原实现只在"点一次正好到达"时才点击，一旦面板月份漂移到目标前 2 个月以外就永远不点，
  // 只能靠 AI 兜底定位进而超时（曾出现面板停在 9 月、期望 11 月而卡死的现场）。
  let clicks = 0;
  let month = state.monthNum;
  for (let index = 1; index <= 11; index += 1) {
    month = ((month - 1 + step + 12) % 12) + 1;
    if (month === expectation.month) {
      clicks = index;
      break;
    }
  }
  if (clicks === 0) {
    // 期望月份不可达（理论上不会发生），交给上层按“未生效/不符”处理
    return false;
  }
  console.log(`月份箭头: 面板当前 ${state.monthNum} 月 → 期望 ${expectation.month} 月，需点击 ${clicks} 次`);
  // 按需要的次数逐次点击并逐次校验月份确实推进，既避免坐标点偏时空点，也避免一次点多次
  for (let index = 0; index < clicks; index += 1) {
    const beforeState = await calendarState(dogtail);
    const beforeMonth = beforeState ? beforeState.monthNum : null;
    const clicked = await clickPanelPoint(system, device, wantPrev ? CAL_ARROW_PREV : CAL_ARROW_NEXT);
    if (!clicked) {
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
    const afterState = await calendarState(dogtail);
    const afterMonth = afterState ? afterState.monthNum : null;
    if (beforeMonth !== null && afterMonth !== null && beforeMonth === afterMonth) {
      // 确定性坐标点击未生效（分辨率/缩放变化后弹窗几何会变），交给上层用 AI 定位兜底
      console.log(`月份箭头第 ${index + 1} 次确定性点击未生效（面板仍为 ${beforeMonth} 月），改用 AI 定位`);
      return false;
    }
  }
  return true;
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

/** 确保日历面板展开：已展开则跳过，否则点击时间插件并等待面板出现（有限次重试）。 */
async function ensureCalendarPanelOpen(dogtail, agent, device, attempts = 3, system = null) {
  let lastError = null;
  // 分辨率/缩放切换后桌面与任务栏需要一段时间重绘，先让画面稳定再定位时间插件
  await new Promise((resolve) => setTimeout(resolve, 2500));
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
    // 导致日历面板无法弹出：先关掉该提示，再重新点击时间插件。
    try {
      await agent.aiTap('桌面右下角“设置成功”提示框中的“稍后注销”按钮（或提示框上的关闭按钮）', { deepThink: true });
      await new Promise((resolve) => setTimeout(resolve, 1500));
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

async function assertPanelVisual(dogtail, agent, device, statement, attempts = 2) {
  let lastError = null;
  // 每次断言前都重新确认面板展开（面板约 1 分钟自动收起），避免截图时面板已消失导致误判
  for (let index = 0; index < attempts; index += 1) {
    await ensureCalendarPanelOpen(dogtail, agent, device);
    // 文案里含月份/日期要求时，先用 AT-SPI 文本做一次精确前置校验：
    // 文本不符直接判失败（比模型读月份更严格），文本相符再交给视觉断言校验样式类内容。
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



describe('1503143-【任务栏】【固定区域】【日历】日历面板中可手动选中不同月的日期', () => {
  beforeAll(async ({ device, uos, agent, system, dogtail }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await dismissCalendarPanel(dogtail, agent, uos, device);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
  });

  test('1503143-【任务栏】【固定区域】【日历】日历面板中可手动选中不同月的日期', async ({ device, agent, uos, system, dogtail }) => {
    const targetDay = THIS_DAY === 15 ? 16 : 15;

    // 步骤 1: 左键点击“时间”插件图标，检查界面展示
    console.log('步骤 1: 左键点击时间插件，检查日历面板弹出');
    await ensureCalendarPanelOpen(dogtail, agent, device);
    await assertPanelVisual(dogtail, agent, device, '日历面板已正常弹出：面板左侧显示当天日期信息，右侧显示当前月份的日历网格（含月份标题、一到日的星期表头、完整日期网格）');
    await agent.logScreenshot('步骤1-日历面板弹出');

    // 步骤 2: 在当前月中，任意选中其它日期项
    console.log(`步骤 2: 在当前月（${THIS_MONTH}月）选中其它日期 ${targetDay} 号`);
    await actUntil(
      dogtail, agent, device, system,
      `在日历面板右侧日期网格中，点击本月（${THIS_MONTH}月）网格里的深色数字 ${targetDay} 所在的日期格`,
      `日历面板左侧的日期信息显示为 ${THIS_YEAR}/${THIS_MONTH}/${targetDay}`
    );
    await assertPanelVisual(dogtail, agent, device, `日历面板右侧日期网格中，被选中的 ${targetDay} 号日期格四周带蓝色活动色的圆角描边边框，处于选中态`);
    await assertPanelVisual(dogtail, agent, device, `日历面板右侧日期网格中，今天（${THIS_DAY} 号）的日期格仍然是深蓝色实心底色、白色数字的“当天”高亮样式，未因选中其它日期项而消失`);
    await agent.logScreenshot('步骤2-当前月选中其它日期项');

    // 步骤 3: 在当前月中，任意选中上一个月的日期项（最前行的灰色日期项）
    console.log('步骤 3: 选中第一行的灰色日期项（上一个月），检查月份自动切换');
    const prevMonth = shiftMonth(-1);
    await actUntil(
      dogtail, agent, device, system,
      '在日历面板右侧日期网格中，点击第一行里灰色显示的日期数字（属于上一个月的日期）',
      `日历面板的月份标题显示为 ${monthLabel(prevMonth)}，左侧日期信息显示的年月为 ${yearMonthLabel(prevMonth)}`
    );
    await assertPanelVisual(dogtail, agent, device, `日历面板月份标题显示 ${monthLabel(prevMonth)}`);
    await assertPanelVisual(dogtail, agent, device, '日历面板右侧日期网格中，被选中的日期格四周带蓝色活动色的圆角描边边框，处于选中态');
    await agent.logScreenshot('步骤3-选中上一个月日期');

    // 步骤 4: 在当前月中，任意选中下一个月的日期项（最后行的灰色日期项）
    console.log('步骤 4: 回到当前月，选中最后一行的灰色日期项（下一个月），检查月份自动切换');
    const currentMonth = shiftMonth(0);
    const nextMonth = shiftMonth(1);
    await actUntil(dogtail, agent, device, system, ARROW_NEXT, `日历面板的月份标题显示为 ${monthLabel(currentMonth)}`);
    await actUntil(
      dogtail, agent, device, system,
      '在日历面板右侧日期网格中，点击最后一行里灰色显示的日期数字（属于下一个月的日期）',
      `日历面板的月份标题显示为 ${monthLabel(nextMonth)}，左侧日期信息显示的年月为 ${yearMonthLabel(nextMonth)}`
    );
    await assertPanelVisual(dogtail, agent, device, `日历面板月份标题显示 ${monthLabel(nextMonth)}`);
    await assertPanelVisual(dogtail, agent, device, '日历面板右侧日期网格中，被选中的日期格四周带蓝色活动色的圆角描边边框，处于选中态');
    await agent.logScreenshot('步骤4-选中下一个月日期');

    // 步骤 5: 先点击 < 或 > 手动切换不同月后，再选中其月份的任意日期项
    console.log('步骤 5: 用箭头手动切换到更后面的月份，再选中该月日期');
    const afterNextMonth = shiftMonth(2);
    await actUntil(dogtail, agent, device, system, ARROW_NEXT, `日历面板的月份标题显示为 ${monthLabel(afterNextMonth)}`);
    await actUntil(
      dogtail, agent, device, system,
      `在日历面板右侧日期网格中，点击当前显示月份（${monthLabel(afterNextMonth)}）里的任意一个深色日期数字`,
      `日历面板左侧日期信息显示的年月为 ${yearMonthLabel(afterNextMonth)}`
    );
    await assertPanelVisual(dogtail, agent, device, `日历面板左侧日期信息显示的年月为 ${yearMonthLabel(afterNextMonth)}，说明手动切换月份后仍可正常选中该月日期`);
    await assertPanelVisual(dogtail, agent, device, '日历面板右侧日期网格中，被选中的日期格四周带蓝色活动色的圆角描边边框，处于选中态');
    await agent.logScreenshot('步骤5-手动切换月份后选中日期');
  }, { timeout: 1800000, tags: ['1503143', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ device, uos, agent, system, dogtail }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await dismissCalendarPanel(dogtail, agent, uos, device);
  });
});
