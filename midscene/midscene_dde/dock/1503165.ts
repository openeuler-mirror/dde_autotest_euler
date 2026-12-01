/**
 * 用例 PMSID: 1503165
 * 用例标题: 【任务栏】【固定区域】【日历】打开日历插件面板一直等到下一天后，可自动更新日历时间展示
 * 来源用例: 1322985 #3
 * 生成时间: 2026-11-17
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1503165.html
//
// 实现说明：
// 1. 用例前置条件明确写了"可以手动修改系统时间来快速执行完成"，故把系统时间调到 23:59:15，
//    等面板自然跨过 0 点（真实时间流逝，不伪造信号），验证面板不关闭且自动更新到第二天。
// 2. 三个测试点分别覆盖：月中跨天（月不变）、月末跨天（月变化）、年末跨天（年月都变化）。
//    目标日期基于测试机当前真实日期动态计算，不写死，避免脚本过期。
// 3. "面板保持展示"用面板窗口几何做确定性校验（跨天前后窗口必须仍在、尺寸不变），
//    "自动更新"用 AI 读取大号日期与月份文案做校验，两者结合避免只断言"面板还在"。
// 4. 环境恢复：afterAll 把系统时间调回执行前的真实时间，并重新打开时间同步。

const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
// 面板窗口名
const PANEL_WINDOW = 'dde-shell/panelpopup';
// 跨天等待时长（毫秒）：从 23:59:15 起等待 60s 足够跨过 0 点
const ROLLOVER_WAIT = 60000;
// 每个测试点的准备时间（毫秒）：23:59:15 距离 0 点
const SECONDS_BEFORE_MIDNIGHT = 15;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 读取面板窗口几何信息（关闭态会残留 13x13 占位窗口，按尺寸过滤） */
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
    const rect = { w: Number(matched[1]), h: Number(matched[2]), x: Number(matched[3]), y: Number(matched[4]) };
    if (rect.w > 100 && rect.h > 100) {
      return rect;
    }
  }
  return null;
}

/** 读取屏幕分辨率 */
async function screenSize(system) {
  const res = await system.exec("xdpyinfo | awk '/dimensions:/ {print $2; exit}'");
  const matched = String(res.stdout || '').trim().match(/(\d+)x(\d+)/);
  return matched ? { width: Number(matched[1]), height: Number(matched[2]) } : { width: 2560, height: 1600 };
}

/** 读取系统当前日期时间字符串（yyyy-MM-dd HH:mm:ss） */
async function getSystemDateTime(system) {
  const res = await system.exec("date '+%Y-%m-%d %H:%M:%S'");
  return String(res.stdout || '').trim();
}

/** 设置系统时间（用例允许手动修改系统时间，需先关闭时间同步） */
async function setSystemDateTime(system, dateTime) {
  console.log(`  [操作] 设置系统时间为 ${dateTime}`);
  await system.exec('echo 1 | sudo -S timedatectl set-ntp false 2>/dev/null');
  await system.exec(`echo 1 | sudo -S date -s "${dateTime}" 2>&1`);
  await sleep(1000);
  const current = await getSystemDateTime(system);
  console.log(`  [校验] 设置后系统时间为 ${current}`);
  return current;
}

/** 把 yyyy-MM-dd 格式化成 "yyyy年M月d日" 的中文日期（仅用于日志） */
function formatCnDate(year, month, day) {
  return `${year}年${month}月${day}日`;
}

/** 计算某年某月的天数 */
function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

/** 补零 */
function pad2(value) {
  // 手写补零，避免 padStart 在 ES5 目标下报 TS2550
  const text = String(value);
  return text.length < 2 ? `0${text}` : text;
}

/** 打开日历插件面板（点击任务栏时间日期区域）并返回面板几何 */
async function openCalendarPanel(agent, device, system, screen) {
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

/**
 * 执行一个"跨天自动更新"测试点。
 * @param targetDate 跨天前的目标日期 {year, month, day}
 * @param expectDate 跨天后的预期日期 {year, month, day}
 */
async function runRolloverCase(agent, device, system, screen, targetDate, expectDate, caseName) {
  console.log(`---- ${caseName}：${formatCnDate(targetDate.year, targetDate.month, targetDate.day)} 跨到 ${formatCnDate(expectDate.year, expectDate.month, expectDate.day)} ----`);
  // 1. 把系统时间调到目标日期的 23:59:15
  const beforeTime = `${targetDate.year}-${pad2(targetDate.month)}-${pad2(targetDate.day)} 23:59:${pad2(SECONDS_BEFORE_MIDNIGHT)}`;
  await setSystemDateTime(system, beforeTime);

  // 2. 打开日历插件面板，确认展示的是目标日期
  const panelBefore = await openCalendarPanel(agent, device, system, screen);
  console.log(`  [校验] 跨天前面板展示 ${panelBefore.w}x${panelBefore.h}+${panelBefore.x}+${panelBefore.y}`);
  await agent.aiAssert(
    `日历插件面板左侧的大号日期显示为“${targetDate.day}”，月份显示为“${targetDate.month}月”，与当前系统日期 ${formatCnDate(targetDate.year, targetDate.month, targetDate.day)} 一致`,
  );
  await agent.logScreenshot(`${caseName}-跨天前`);

  // 3. 等待真实时间跨过 0 点（面板期间保持打开，不做任何点击）
  console.log(`  [等待] 面板保持打开，等待 ${ROLLOVER_WAIT / 1000}s 让系统时间跨过 0 点`);
  await sleep(ROLLOVER_WAIT);

  // 4. 断言1：面板仍然展示（窗口仍在且几何未变）
  const panelAfter = await getPanelRect(system);
  console.log(`断言1：${caseName} 跨天后日历面板应保持展示`);
  assert.assertTrue(panelAfter !== null, `${caseName} 跨天后日历面板被关闭了`);
  console.log(`  [数据] 跨天后面板 ${panelAfter.w}x${panelAfter.h}+${panelAfter.x}+${panelAfter.y}`);
  assert.assertEqual(panelAfter.w, panelBefore.w, `${caseName} 跨天后日历面板宽度发生了变化`);
  assert.assertEqual(panelAfter.h, panelBefore.h, `${caseName} 跨天后日历面板高度发生了变化`);
  assert.assertEqual(panelAfter.x, panelBefore.x, `${caseName} 跨天后日历面板位置发生了变化`);
  assert.assertEqual(panelAfter.y, panelBefore.y, `${caseName} 跨天后日历面板位置发生了变化`);

  // 5. 断言2：面板内容自动更新到第二天
  console.log(`断言2：${caseName} 跨天后日历面板应自动更新为 ${formatCnDate(expectDate.year, expectDate.month, expectDate.day)}`);
  await agent.logScreenshot(`${caseName}-跨天后`);
  await agent.aiAssert(
    `日历插件面板保持展开状态，左侧大号日期已更新为“${expectDate.day}”，月份显示为“${expectDate.month}月”，时间信息也已更新到新的一天（时间显示为 00 点多的凌晨时间）`,
  );

  // 6. 关闭面板，便于下一个测试点重新打开
  await agent.aiTap('桌面上的空白区域');
  await sleep(1500);
  const closed = await getPanelRect(system);
  console.log(`  [清理] 关闭面板后残留检查：${closed ? '仍展示' : '已关闭'}`);
}

describe('1503165-【任务栏】【固定区域】【日历】打开日历面板一直等到下一天后可自动更新日历时间展示', () => {
  let originalDateTime = '';

  beforeAll(async ({ uos, system, device }) => {
    console.log('1. beforeAll: 构造测试场景');
    await uos.showDesktop();
    await sleep(1000);
    // 记录执行前的真实系统时间，afterAll 必须还原
    originalDateTime = await getSystemDateTime(system);
    console.log(`1. beforeAll: 执行前系统时间 ${originalDateTime}（afterAll 将还原到该时间）`);
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
  });

  test('1503165-【任务栏】【固定区域】【日历】打开日历面板一直等到下一天后可自动更新日历时间展示', async ({ device, agent, uos, system }) => {
    // 基于测试机当前真实时间计算三个测试点，避免脚本写死日期后过期
    const current = await getSystemDateTime(system);
    const [datePart] = current.split(' ');
    const [nowYear, nowMonth] = datePart.split('-').map((item) => Number(item));
    console.log(`测试开始：当前系统日期 ${datePart}，据此计算三个跨天测试点`);

    // ===== 测试点1：月中某天跨天，月份不变 =====
    // 取当月 15 号（月中，不会碰到月末）
    const midMonth = { year: nowYear, month: nowMonth, day: 15 };
    const afterMidMonth = { year: nowYear, month: nowMonth, day: 16 };
    console.log(`步骤1：${formatCnDate(midMonth.year, midMonth.month, midMonth.day)} 打开面板等待到第二天，月份不变`);
    await runRolloverCase(agent, device, system, await screenSize(system), midMonth, afterMidMonth, '步骤1-月中跨天');

    // ===== 测试点2：当月最后一天跨天，月份变化到下月 =====
    const lastDay = daysInMonth(nowYear, nowMonth);
    const monthEnd = { year: nowYear, month: nowMonth, day: lastDay };
    const nextMonthYear = nowMonth === 12 ? nowYear + 1 : nowYear;
    const nextMonth = nowMonth === 12 ? 1 : nowMonth + 1;
    const afterMonthEnd = { year: nextMonthYear, month: nextMonth, day: 1 };
    console.log(`步骤2：${formatCnDate(monthEnd.year, monthEnd.month, monthEnd.day)} 打开面板等待到第二天，月份变化到下月`);
    await runRolloverCase(agent, device, system, await screenSize(system), monthEnd, afterMonthEnd, '步骤2-月末跨天');

    // ===== 测试点3：当年最后一天跨天，年月都变化 =====
    const yearEnd = { year: nowYear, month: 12, day: 31 };
    const afterYearEnd = { year: nowYear + 1, month: 1, day: 1 };
    console.log(`步骤3：${formatCnDate(yearEnd.year, yearEnd.month, yearEnd.day)} 打开面板等待到第二天，年月都变化`);
    await runRolloverCase(agent, device, system, await screenSize(system), yearEnd, afterYearEnd, '步骤3-年末跨天');
  }, { timeout: 600000, tags: ['1503165', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, system, device }) => {
    console.log('3. afterAll: 还原环境');
    if (originalDateTime) {
      await system.exec('echo 1 | sudo -S timedatectl set-ntp false 2>/dev/null');
      await system.exec(`echo 1 | sudo -S date -s "${originalDateTime}" >/dev/null 2>&1`);
      const restored = await getSystemDateTime(system);
      console.log(`3. afterAll: 已把系统时间还原为 ${restored}（原值 ${originalDateTime}）`);
    }
    // 重新开启时间同步并重启同步服务
    await system.exec('echo 1 | sudo -S timedatectl set-ntp true 2>/dev/null');
    await system.exec('echo 1 | sudo -S systemctl restart systemd-timesyncd 2>/dev/null');
    const ntp = await system.exec('timedatectl show -p NTP --value 2>/dev/null');
    console.log(`3. afterAll: 时间同步状态 NTP=${String(ntp.stdout || '').trim()}`);
    await sleep(1000);
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
    console.log('3. afterAll: 环境已还原');
  });
});
