/**
 * 用例 PMSID: 1964725
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】拖动应用图标标签到其它的图标标签上，可更换位置
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const CONFIG_APP = 'org.deepin.dde.shell';
const TASK_RESOURCE = 'org.deepin.ds.dock.taskmanager';
const DOCK_RESOURCE = 'org.deepin.ds.dock';
const GET_SPLIT = `dde-dconfig get -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping`;
const SET_SPLIT = `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping -v true`;
const SET_MERGE = `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping -v false`;
const GET_POSITION = `dde-dconfig get -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position`;
const SET_POSITION = `dde-dconfig set -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position -v bottom`;
const GET_HIDE_MODE = `dde-dconfig get -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Hide_Mode`;
const SET_HIDE_MODE = (mode) => `dde-dconfig set -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Hide_Mode -v ${mode}`;
const GET_WINDOW_SPLIT = `busctl --user get-property org.deepin.dde.shell /org/deepin/ds/Dock/TaskManager org.deepin.ds.Dock.TaskManager windowSplit`;
const RESTART_SHELL = `systemctl --user restart dde-shell@DDE`;
const DOCK_AREA = `python3 ${process.env.TESTCASE_DIR}midscene_dde/common/dock_app_area.py`;

const APP_PATTERNS = {
  fileManager: /dde-file-manager/i,
  browser: /org\.deepin\.browser/i,
  terminal: /deepin-terminal/i,
  controlCenter: /dde-control-center/i,
  securityCenter: /deepin-defender/i,
};

const commandOutput = (result) => {
  if (result === undefined || result === null) return '';
  if (typeof result === 'string') return result;
  if (result.stdout !== undefined) return String(result.stdout);
  if (result.output !== undefined) return String(result.output);
  return String(result);
};

const run = async (system, command) => commandOutput(await system.exec(command));

const waitFor = async (description, timeout, check, interval = 800) => {
  const start = Date.now();
  let lastError = null;
  while (Date.now() - start < timeout) {
    try {
      const result = await check();
      if (result) return result;
    } catch (error) {
      lastError = error;
    }
    await sleep(interval);
  }
  throw new Error(`等待超时: ${description}${lastError ? ` (${lastError.message})` : ''}`);
};

const withTimeout = async (promise, ms, label) => {
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`AI 调用超时(${label})`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
};

// AI 断言失败时等待后重试一次，避免 AI 视觉偶发误判导致用例失败
const aiAssertSafe = async (agent, desc) => {
  try {
    await withTimeout(agent.aiAssert(desc), 120000, desc.slice(0, 20));
  } catch (error) {
    console.log(`AI 断言失败，1.5s 后重试: ${desc.slice(0, 40)} (${error.message})`);
    await sleep(1500);
    await withTimeout(agent.aiAssert(desc), 120000, `重试:${desc.slice(0, 20)}`);
  }
};

const parseDockItems = (data) => data
  .map(item => ({ x: Number(item.x), y: Number(item.y), w: Number(item.w), h: Number(item.h) }))
  .filter(item => item.w > 0 && item.h > 0)
  .sort((a, b) => a.x - b.x);

const getDockSnapshot = async (system) => {
  const text = await run(system, `${DOCK_AREA} 2>/dev/null`);
  const lines = text.trim().split(/\r?\n/).filter(line => line.trim().startsWith('{'));
  if (!lines.length) throw new Error(`未获取到任务栏应用区域信息: ${text}`);
  const data = JSON.parse(lines[lines.length - 1]);
  if (data && data.error) throw new Error(`获取任务栏应用区域失败: ${data.error}`);
  if (!data || !data.area || !Array.isArray(data.items)) {
    throw new Error(`任务栏应用区域信息异常: ${JSON.stringify(data)}`);
  }
  return {
    area: { x: Number(data.area.x), y: Number(data.area.y), w: Number(data.area.w), h: Number(data.area.h) },
    items: parseDockItems(data.items),
  };
};

const getDockItems = async (system) => (await getDockSnapshot(system)).items;

const getWindows = async (system) => {
  const text = await run(system, `wmctrl -l -x 2>/dev/null || true`);
  return text.split('\n')
    .filter(line => /^0x[0-9a-fA-F]+\s/.test(line.trim()))
    .map(line => {
      const parts = line.trim().split(/\s+/);
      return { id: parts[0], cls: parts[2] || '', title: parts.slice(4).join(' ') };
    });
};

const countAppWindows = async (system, pattern) => (await getWindows(system)).filter(win => pattern.test(`${win.cls} ${win.title}`)).length;

const closeWindowsByPattern = async (system, pattern, keep = 0) => {
  const wins = (await getWindows(system)).filter(win => pattern.test(`${win.cls} ${win.title}`));
  const closable = wins.slice(keep);
  for (const win of closable) {
    await run(system, `wmctrl -ic ${win.id} 2>/dev/null || true`);
    await sleep(300);
  }
  return wins.length - closable.length;
};

const launchFileManagerWindow = async (system, index) => {
  const dir = `/tmp/midscene_1964725_fm_${index}`;
  await run(system, `mkdir -p '${dir}'`);
  await run(system, `setsid -f dde-file-manager -n '${dir}' >/tmp/midscene_1964725_fm_${index}.log 2>&1 < /dev/null`);
};

const launchBrowserWindow = async (system, index) => {
  const file = `/tmp/midscene_1964725_browser_window_with_long_title_${index}.html`;
  await run(system, `printf '%s' '<html><head><title>MIDSCENE_1964725_BROWSER_WINDOW_${index}_LONG_TITLE</title></head><body>1964725</body></html>' > '${file}'`);
  await run(system, `setsid -f /usr/bin/browser --new-window 'file://${file}' >/tmp/midscene_1964725_browser_${index}.log 2>&1 < /dev/null`);
};

const launchTerminalWindow = async (system) => {
  await run(system, `setsid -f deepin-terminal >/tmp/midscene_1964725_terminal.log 2>&1 < /dev/null`);
};

const launchControlCenter = async (system) => {
  await run(system, `setsid -f dde-control-center --show >/tmp/midscene_1964725_control_center.log 2>&1 < /dev/null`);
};

const launchSecurityCenter = async (system) => {
  await run(system, `setsid -f /usr/share/deepin-defender/deepin-defender.sh >/tmp/midscene_1964725_security_center.log 2>&1 < /dev/null`);
};

const ensureAppWindows = async (system, name, pattern, desired, launch, keepExtra = false, openedIds = null) => {
  let current = await countAppWindows(system, pattern);
  if (!keepExtra && current > desired) {
    console.log(`${name} 当前有 ${current} 个窗口，关闭多余窗口至 ${desired} 个`);
    await closeWindowsByPattern(system, pattern, desired);
    current = await countAppWindows(system, pattern);
  }
  let attempt = 0;
  while (current < desired) {
    attempt++;
    const before = current;
    const beforeIds = (await getWindows(system))
      .filter(win => pattern.test(`${win.cls} ${win.title}`))
      .map(win => win.id);
    console.log(`打开 ${name} 窗口（当前 ${current} 个，目标 ${desired} 个）`);
    await launch(system, attempt);
    await waitFor(`${name} 窗口数量增加到 ${before + 1}`, 30000, async () => {
      current = await countAppWindows(system, pattern);
      return current > before;
    }, 1000);
    if (openedIds) {
      const beforeSet = new Set(beforeIds);
      const afterWins = (await getWindows(system)).filter(win => pattern.test(`${win.cls} ${win.title}`));
      for (const win of afterWins) {
        if (!beforeSet.has(win.id) && openedIds.indexOf(win.id) === -1) openedIds.push(win.id);
      }
    }
    await sleep(1200);
  }
  return current;
};

const fillTaskbarWithFileManagers = async (system, openedIds = null, minWindows = 3, maxAttempts = 20) => {
  let attempt = 0;
  while (attempt < maxAttempts) {
    const snapshot = await getDockSnapshot(system);
    const areaRight = snapshot.area.x + snapshot.area.w;
    const itemRight = Math.max(...snapshot.items.map(item => item.x + item.w));
    const labelWidths = snapshot.items.filter(item => item.w > 30).map(item => item.w);
    const maxLabelWidth = labelWidths.length ? Math.max(...labelWidths) : 0;
    const currentFileManagerCount = await countAppWindows(system, APP_PATTERNS.fileManager);
    const compressed = currentFileManagerCount >= minWindows && maxLabelWidth <= 90;
    const filled = itemRight >= areaRight - 70 || (compressed && itemRight >= areaRight - 150);
    if (currentFileManagerCount >= minWindows && filled) {
      console.log(`任务栏已铺满：文件管理器 ${currentFileManagerCount} 个，图标最右边缘 ${itemRight}，应用区域右边界 ${areaRight}，最大标签宽度 ${maxLabelWidth}`);
      return currentFileManagerCount;
    }
    attempt++;
    const beforeIds = (await getWindows(system))
      .filter(win => APP_PATTERNS.fileManager.test(`${win.cls} ${win.title}`))
      .map(win => win.id);
    console.log(`继续多开文件管理器以铺满任务栏（第 ${attempt} 次，当前 ${currentFileManagerCount} 个，最右边缘 ${itemRight}/${areaRight}）`);
    await launchFileManagerWindow(system, 500 + attempt);
    await waitFor('文件管理器窗口数量增加', 30000, async () => (await countAppWindows(system, APP_PATTERNS.fileManager)) > currentFileManagerCount, 1000);
    if (openedIds) {
      const beforeSet = new Set(beforeIds);
      const afterWins = (await getWindows(system)).filter(win => APP_PATTERNS.fileManager.test(`${win.cls} ${win.title}`));
      for (const win of afterWins) {
        if (!beforeSet.has(win.id) && openedIds.indexOf(win.id) === -1) openedIds.push(win.id);
      }
    }
    await sleep(2200);
  }
  throw new Error(`多开文件管理器后任务栏仍未铺满（已尝试 ${maxAttempts} 次）`);
};

const itemCenter = (item) => ({ x: Math.round(item.x + item.w / 2), y: Math.round(item.y + item.h / 2) });

const isSameItem = (a, b) => Math.abs(a.x - b.x) <= 5 && Math.abs(a.w - b.w) <= 8;

const findDraggedItemUnder = (items, x, draggedWidth, tolerance = 16) => {
  const direct = items.find(item => x >= item.x - tolerance && x <= item.x + item.w + tolerance && Math.abs(item.w - draggedWidth) <= 12);
  if (direct) return direct;
  return items
    .filter(item => Math.abs(item.w - draggedWidth) <= 12)
    .sort((a, b) => Math.abs(a.x + a.w / 2 - x) - Math.abs(b.x + b.w / 2 - x))[0] || null;
};

const resolveTarget = (items, dragged, kind) => {
  const others = items.filter(item => !isSameItem(item, dragged));
  if (kind === 'pinned') {
    const pinned = others.filter(item => item.w <= 40).sort((a, b) => a.x - b.x);
    return pinned[0] || others[0];
  }
  if (kind === 'rightLabel') {
    const labels = others.filter(item => item.w >= 45).sort((a, b) => a.x - b.x);
    return labels[labels.length - 1] || others[others.length - 1];
  }
  if (kind === 'leftLabel') {
    const labels = others.filter(item => item.w >= 45).sort((a, b) => a.x - b.x);
    return labels[0] || others[0];
  }
  return others[0];
};

const checkBlankPlaceholder = (during, beforeCount, dragged, mouseX) => {
  if (during.length !== beforeCount - 1) {
    return { ok: false, reason: `拖动过程中图标数量异常：拖动前 ${beforeCount} 个，拖动中 ${during.length} 个` };
  }
  const covering = during.find(item => mouseX >= item.x && mouseX <= item.x + item.w);
  if (covering) {
    return { ok: false, reason: `拖动过程中鼠标位置(${mouseX})未留出空白位，仍被图标覆盖 x=${covering.x} w=${covering.w}` };
  }
  const left = during.filter(item => item.x + item.w <= mouseX).sort((a, b) => (b.x + b.w) - (a.x + a.w))[0];
  const right = during.filter(item => item.x >= mouseX).sort((a, b) => a.x - b.x)[0];
  let gap;
  if (left && right) {
    gap = right.x - (left.x + left.w);
  } else if (left) {
    gap = dragged.w;
  } else if (right) {
    gap = right.x;
  } else {
    gap = 0;
  }
  const endGapOk = !right && left && mouseX >= left.x + left.w && mouseX <= left.x + left.w + dragged.w * 1.3;
  const startGapOk = !left && right && mouseX <= right.x && mouseX >= right.x - dragged.w * 1.3;
  const ok = gap >= dragged.w * 0.6 || endGapOk || startGapOk;
  return { ok, gap, left, right, reason: ok ? '' : `鼠标位置(${mouseX})未留出足够空白位，空白宽度 ${gap}px，拖动图标宽度 ${dragged.w}px` };
};

const assertDockLayoutNormal = (items, description) => {
  if (!items.length) throw new Error(`${description}：任务栏应用区域没有图标`);
  for (let index = 1; index < items.length; index++) {
    const prev = items[index - 1];
    const curr = items[index];
    if (curr.x < prev.x + prev.w - 2) {
      throw new Error(`${description}：任务栏图标发生重叠，x=${prev.x} w=${prev.w} 与 x=${curr.x} w=${curr.w}`);
    }
    const gap = curr.x - (prev.x + prev.w);
    if (gap > 60) {
      throw new Error(`${description}：任务栏图标之间存在异常空白，间距 ${gap}px（x=${prev.x} 与 x=${curr.x}）`);
    }
  }
};

const dragDockItem = async (system, device, initialDragged, kind, label) => {
  let dragged = initialDragged;
  let lastError = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const before = await getDockItems(system);
    const actualFrom = before.find(item => isSameItem(item, dragged));
    if (!actualFrom) {
      throw new Error(`${label}：未在任务栏中找到被拖动的应用图标（x≈${dragged.x} w≈${dragged.w}）`);
    }
    const target = resolveTarget(before, actualFrom, kind);
    if (!target) throw new Error(`${label}：未找到可拖放的目标图标`);
    const start = itemCenter(actualFrom);
    const end = itemCenter(target);
    console.log(`${label}：第 ${attempt} 次拖动，起点(${start.x},${start.y}) 图标宽度 ${actualFrom.w} -> 目标(${end.x},${end.y}) 宽度 ${target.w}`);

    const pcService = device.getPCService();
    await pcService.mouse.move([{ x: start.x, y: start.y }]);
    await sleep(500);
    await pcService.mouse.pressButton(0);
    await sleep(1000);
    const steps = Math.max(24, Math.min(60, Math.round(Math.abs(end.x - start.x) / 12)));
    for (let i = 1; i <= steps; i++) {
      const x = Math.round(start.x + (end.x - start.x) * i / steps);
      await pcService.mouse.move([{ x, y: end.y }]);
      await sleep(24);
    }
    await sleep(1000);

    let during = await getDockItems(system);
    let blank = checkBlankPlaceholder(during, before.length, actualFrom, end.x);
    if (!blank.ok) {
      await sleep(600);
      during = await getDockItems(system);
      blank = checkBlankPlaceholder(during, before.length, actualFrom, end.x);
    }
    if (!blank.ok) {
      await pcService.mouse.releaseButton(0);
      await sleep(1500);
      lastError = new Error(`${label}：${blank.reason}`);
      console.log(`${lastError.message}，准备重试`);
      const afterFail = await getDockItems(system).catch(() => []);
      dragged = findDraggedItemUnder(afterFail, end.x, actualFrom.w) || actualFrom;
      continue;
    }
    console.log(`${label}：拖动过程中鼠标位置处已留出空白位，空白宽度 ${blank.gap}px`);

    await pcService.mouse.releaseButton(0);
    await sleep(1800);
    const after = await getDockItems(system);
    if (after.length !== before.length) {
      lastError = new Error(`${label}：松开鼠标后任务栏图标数量异常，拖动前 ${before.length} 个，拖动后 ${after.length} 个`);
      console.log(`${lastError.message}，准备重试`);
      dragged = findDraggedItemUnder(after, end.x, actualFrom.w) || actualFrom;
      continue;
    }
    const moved = findDraggedItemUnder(after, end.x, actualFrom.w);
    if (!moved) {
      lastError = new Error(`${label}：松开鼠标后，鼠标位置(${end.x})处未找到被拖动的应用图标`);
      console.log(`${lastError.message}，准备重试`);
      dragged = actualFrom;
      continue;
    }
    if (Math.abs(moved.x - actualFrom.x) <= 5) {
      lastError = new Error(`${label}：松开鼠标后，被拖动的应用图标未移动到鼠标位置处（仍在 x=${moved.x}）`);
      console.log(`${lastError.message}，准备重试`);
      dragged = moved;
      continue;
    }
    assertDockLayoutNormal(after, label);
    console.log(`${label}：拖动完成，被拖动的图标已移动到鼠标位置处，新位置 x=${moved.x} w=${moved.w}`);
    return { dragged: moved, items: after };
  }
  throw lastError || new Error(`${label}：拖动应用图标失败`);
};

describe('1964725-【任务栏】【应用区域】【应用图标拆分】拖动应用图标标签到其它的图标标签上，可更换位置', () => {
  let originalSplitOn = false;
  let originalPosition = 'bottom';
  let originalHideMode = 'keep-showing';
  let baselineWindowIds = [];
  let openedWindowIds = [];

  const closeTestWindowsNotInBaseline = async (system) => {
    // 关闭用例运行期间新打开的测试应用窗口：
    // 1) 优先按运行时记录的新窗口 ID 关闭（X11 窗口 ID 可能复用，不能只依赖 ID 基线）；
    // 2) 兜底关闭不在基线内的测试应用新窗口。
    const testPattern = /dde-file-manager|org\.deepin\.browser|dde-control-center|deepin-defender|deepin-terminal/i;
    const wins = await getWindows(system);
    for (const win of wins) {
      const isOpenedByTest = openedWindowIds.indexOf(win.id) !== -1;
      const isNewTestApp = baselineWindowIds.indexOf(win.id) === -1 && testPattern.test(`${win.cls} ${win.title}`);
      if (isOpenedByTest || isNewTestApp) {
        await run(system, `wmctrl -ic ${win.id} 2>/dev/null || true`);
        await sleep(300);
      }
    }
  };

  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件并设置前置条件');
    baselineWindowIds = (await getWindows(system)).map(win => win.id);
    openedWindowIds = [];
    await uos.showDesktop();
    await sleep(1000);

    const splitText = await run(system, GET_SPLIT);
    originalSplitOn = /\btrue\b/.test(splitText);
    originalPosition = (await run(system, GET_POSITION)).replace(/"/g, '').trim() || 'bottom';
    originalHideMode = (await run(system, GET_HIDE_MODE)).replace(/"/g, '').trim() || 'keep-showing';

    let needRestart = false;
    if (!originalSplitOn) {
      console.log('前置条件：关闭“合并应用图标”（开启应用图标拆分）');
      await run(system, SET_SPLIT);
      needRestart = true;
    }
    if (originalPosition !== 'bottom') {
      console.log('前置条件：任务栏位置设置为下');
      await run(system, SET_POSITION);
      needRestart = true;
    }
    if (originalHideMode !== 'keep-showing') {
      console.log('前置条件：任务栏设置为一直显示，保证拖动过程中图标可见');
      await run(system, SET_HIDE_MODE('keep-showing'));
      needRestart = true;
    }

    if (needRestart) {
      await run(system, RESTART_SHELL);
      await sleep(12000);
      await waitFor('任务栏服务重新启动', 40000, async () => (await getDockItems(system).catch(() => [])).length > 0);
    }
    await waitFor('应用图标拆分模式已生效', 30000, async () => /\btrue\b/.test(await run(system, GET_WINDOW_SPLIT)));
    await uos.showDesktop();
    await sleep(1000);
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(1000);
  });

  test('1964725-【任务栏】【应用区域】【应用图标拆分】拖动应用图标标签到其它的图标标签上，可更换位置', async ({ device, agent, uos, system }) => {
    console.log('前置条件：已打开多个应用（浏览器多开、控制中心、终端多开）');
    await ensureAppWindows(system, '浏览器', APP_PATTERNS.browser, 2, launchBrowserWindow, false, openedWindowIds);
    await ensureAppWindows(system, '终端', APP_PATTERNS.terminal, 2, launchTerminalWindow, true, openedWindowIds);
    await ensureAppWindows(system, '控制中心', APP_PATTERNS.controlCenter, 1, launchControlCenter, false, openedWindowIds);
    await sleep(2000);

    console.log('前置条件：多开文件管理器至任务栏铺满');
    await fillTaskbarWithFileManagers(system, openedWindowIds, 3);
    await sleep(1500);

    console.log('前置条件：打开安全中心，作为本次被拖动的已打开应用图标（最后打开，位于任务栏末尾）');
    await closeWindowsByPattern(system, APP_PATTERNS.securityCenter, 0);
    await sleep(1000);
    const dockCountBeforeSecurity = (await getDockItems(system)).length;
    await ensureAppWindows(system, '安全中心', APP_PATTERNS.securityCenter, 1, launchSecurityCenter, false, openedWindowIds);
    await waitFor('安全中心应用图标出现在任务栏', 20000, async () => (await getDockItems(system)).length > dockCountBeforeSecurity);
    await sleep(2000);
    await uos.showDesktop();
    await sleep(1000);

    let items = await getDockItems(system);
    assertDockLayoutNormal(items, '初始状态');
    if (items.length < 5) {
      throw new Error(`前置条件检查失败：任务栏应用图标数量过少（${items.length} 个）`);
    }
    const labelCount = items.filter(item => item.w >= 45).length;
    if (labelCount < 3) {
      throw new Error(`前置条件检查失败：任务栏中已打开应用标签数量过少（${labelCount} 个）`);
    }
    let dragged = items[items.length - 1];
    if (dragged.w < 30) {
      throw new Error(`前置条件检查失败：安全中心应用图标未正常展示（宽度 ${dragged.w}）`);
    }
    console.log(`前置条件完成：任务栏图标 ${items.length} 个，被拖动的安全中心图标 x=${dragged.x} w=${dragged.w}`);

    console.log('步骤1: 长按已打开的应用图标（安全中心）移动到其它驻留图标上，再松开鼠标');
    const step1 = await dragDockItem(system, device, dragged, 'pinned', '步骤1');
    dragged = step1.dragged;
    console.log('步骤1 检查通过：鼠标所在位置自动留出空白位，松开后拖动的图标更换到该空白位置，显示正常');
    await uos.showDesktop();
    await sleep(800);
    await aiAssertSafe(agent, '屏幕底部的任务栏正常显示，任务栏应用区域中的应用图标及其应用名称标签均正常展示、排列整齐，没有图标重叠、错位或缺失，任务栏显示正常');
    console.log('步骤1 显示检查通过：移动应用图标后，任务栏显示正常');

    console.log('步骤2: 继续拖动已打开的应用图标到其它图标标签上，再松开鼠标');
    const step2 = await dragDockItem(system, device, dragged, 'rightLabel', '步骤2');
    dragged = step2.dragged;
    console.log('步骤2 检查通过：鼠标所在位置自动留出空白位，松开后拖动的图标更换到该空白位置，显示正常');
    await uos.showDesktop();
    await sleep(800);
    await aiAssertSafe(agent, '屏幕底部的任务栏正常显示，任务栏应用区域中的应用图标及其应用名称标签均正常展示、排列整齐，没有图标重叠、错位或缺失，任务栏显示正常');
    console.log('步骤2 显示检查通过：移动应用图标后，任务栏显示正常');

    console.log('步骤3: 继续拖动已打开的应用图标到其它有省略的图标标签上，再松开鼠标');
    const step3 = await dragDockItem(system, device, dragged, 'leftLabel', '步骤3');
    dragged = step3.dragged;
    console.log('步骤3 检查通过：鼠标所在位置自动留出空白位，松开后拖动的图标更换到该空白位置，显示正常');
    await uos.showDesktop();
    await sleep(800);
    await aiAssertSafe(agent, '屏幕底部的任务栏正常显示，任务栏应用区域中的应用图标及其应用名称标签均正常展示、排列整齐，没有图标重叠、错位或缺失，任务栏显示正常');
    console.log('步骤3 显示检查通过：移动应用图标后，任务栏显示正常');

    assertDockLayoutNormal(step3.items, '步骤3结束');
    if (step3.items.length !== items.length) {
      throw new Error(`步骤3结束检查失败：任务栏图标数量发生变化，初始 ${items.length} 个，结束 ${step3.items.length} 个`);
    }
    const finalDragged = findDraggedItemUnder(step3.items, dragged.x + dragged.w / 2, dragged.w);
    if (!finalDragged) {
      throw new Error('步骤3结束检查失败：任务栏中未找到被拖动的安全中心图标');
    }
    console.log('三个步骤全部通过：已打开应用图标拖动到其它驻留图标、其它图标标签、有省略图标标签上，均可自动留出空白位并更换位置');
  }, { timeout: 600000, tags: ['1964725', 'level2', 'smoke', 'dock'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, system }) => {
    console.log('5. afterAll: 清理测试套件并恢复环境');
    try {
      await closeTestWindowsNotInBaseline(system);
      // 完全关闭安全中心：仅关闭窗口不会退出进程，其 UI 进程会驻留在托盘区域，这里结束该进程以清除托盘图标
      // 说明：使用 [d] 字符类避免 pkill 匹配到自身命令行
      console.log('完全关闭安全中心（结束其在托盘区域的驻留进程）');
      await run(system, `pkill -f 'deepin-defender --f[d]' 2>/dev/null || true`);
      await sleep(1500);
      await run(system, `rm -rf /tmp/midscene_1964725_* 2>/dev/null || true`);

      console.log('恢复“合并应用图标”开关原始状态');
      if (originalSplitOn) {
        await run(system, SET_SPLIT);
      } else {
        await run(system, SET_MERGE);
      }
      console.log(`恢复任务栏位置为原始状态: ${originalPosition}`);
      await run(system, `dde-dconfig set -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position -v ${originalPosition}`);
      console.log(`恢复任务栏隐藏模式为原始状态: ${originalHideMode}`);
      await run(system, SET_HIDE_MODE(originalHideMode));

      await sleep(1000);
      await run(system, RESTART_SHELL);
      await sleep(12000);
      await waitFor('任务栏服务重新启动', 40000, async () => (await getDockItems(system).catch(() => [])).length > 0);
    } catch (error) {
      console.log(`清理环境时出现异常: ${error.message}`);
    }
    await uos.showDesktop();
  });
});
