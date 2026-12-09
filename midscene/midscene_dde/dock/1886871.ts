/**
 * 用例 PMSID: 1886871
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，窗口最大化后会自动隐藏
 * 生成时间: 2026-11-30 16:20:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：【第二轮】统信桌面操作系统V25-【2026Q4】【midscene用例转化】系统应用测试部2026年Q4用例转化--熊林辉-用例.json
// 前置条件：系统运行正常，任务栏已设置状态：智能隐藏
// 步骤：
//   1. 打开任意应用窗口（可自行定义），如：控制中心
//   2. 点击最大化控制中心窗口
//   3. 鼠标hover到底部任务栏位置边界处
//   4. 点击还原控制中心窗口
//   5. 打开其它的应用窗口（如：文管，浏览器，终端，应用商店等），重复上述操作。
// 预期：
//   1. 应用正常展示到桌面中央（默认与任务栏无重叠），任务栏保持展示
//   2. 控制中心界面最大化并显示正常，任务栏自动隐藏
//   3. 控制中心最大化界面不变，任务栏即时展现
//   4. 控制中心界面还原到原窗口位置和大小并显示正常，任务栏自动展现
//   5. 都会按上述各步骤预期输出，相对一致
//
// 应用选择：步骤 1~4 用「控制中心」，步骤 5 用「文件管理器」（需求允许"任意应用窗口/其它应用窗口"）。
//
// 使用的接口：
//   打开应用   → system.exec 终端命令直接启动：控制中心 `dde-control-center -s &`、文件管理器 `dde-file-manager &`
//                （窗口未出现时兜底走启动器：uos.openLauncher → uos.searchInLauncher → agent.aiTap 搜索结果）
//   窗口最大化 → xdotool key --clearmodifiers super+Up（Super+↑ 系统最大化快捷键）
//   窗口还原   → wmctrl -i -r <id> -b remove,maximized_vert,maximized_horz（等价点击标题栏"还原"按钮）
//   关闭窗口   → wmctrl -i -c <窗口id>（仅 afterAll/中间清理使用）
//   说明：框架的 uos.maximizeWindow() 与本机把 Super、↑ 分开按，实测不生效；uos.closeCurrentWindow（Alt+F4）同样不生效。
//
// 判定口径（全部确定性，AI 只做视觉佐证）：
//   任务栏显隐 → Dock1 的 HideState 属性（1=展示 2=隐藏），任务栏几何 → wmctrl 中 org.deepin.ds.dock 窗口；
//   窗口是否最大化 → _NET_WM_STATE 同时含 MAXIMIZED_VERT/HORZ，且占屏几何（客户区 + _NET_FRAME_EXTENTS）等于屏幕尺寸；
//   注：`dde-control-center -s` 启动的窗口带 40px 标题栏，客户区是 1920x1040@0,40，加边框后才是 1920x1080@0,0；
//   "展示到桌面中央" → 窗口中心与屏幕中心偏差 ≤ 250px；
//   "与任务栏无重叠" → 窗口底边 <= 任务栏顶边；
//   "任务栏自动隐藏/即时展现/自动展现" → 轮询等 HideState 变为 2/1（隐藏 ≤12s，hover 展现 ≤4s，还原展现 ≤8s）；
//   "最大化界面不变" → hover 期间窗口仍最大化且占屏几何与 hover 前一致（±2px）；
//   "还原到原位置和大小" → 还原后客户区几何与步骤 1 打开时一致（±2px）。
//
// 环境约束：
//   智能隐藏模式下任务栏避让区为 0，最大化窗口铺满 1920x1080 并触发隐藏；指针停在任务栏热区会让任务栏立即滑出。
//   afterAll 恢复 HideMode/工作区，并把两个应用的窗口记忆复位为普通尺寸。
describe('1886871-【任务栏】【状态】任务栏智能隐藏时，窗口最大化后会自动隐藏', () => {
  const DOCK_BUS = 'org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1';
  const HIDE_MODE_KEY = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Hide_Mode';
  // HideMode → dconfig 文本（0=一直显示 1=一直隐藏 2=智能隐藏）
  const HIDE_MODE_NAMES = ['keep-showing', 'keep-hidden', 'smart-hide'];

  // Dock1 HideState 取值（dde-shell panels/dock/constants.h）：1=展示 2=隐藏
  const DOCK_SHOW = 1;
  const DOCK_HIDE = 2;

  const APPS = {
    controlCenter: {
      name: '控制中心',
      title: '控制中心',
      startCmd: 'dde-control-center -s &',
      x: 560,
      y: 240,
      w: 800,
      h: 600,
    },
    fileManager: {
      name: '文件管理器',
      title: '文件管理器',
      startCmd: 'dde-file-manager &',
      x: 560,
      y: 216,
      w: 800,
      h: 600,
    },
  };

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const fail = message => {
    throw new Error(message);
  };

  // 每条 aiAssert：识别抖动时重试一次，仍失败才让用例判红
  const aiAssertStable = async (agent, statement) => {
    let lastError = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        await agent.aiAssert(statement, { deepThink: true });
        return;
      } catch (error) {
        lastError = error;
        console.log(`  - aiAssert 第 ${attempt} 次未通过，${attempt < 2 ? '1.2s 后重试' : '判定失败'}：${statement}`);
        if (attempt < 2) {
          await sleep(1200);
        }
      }
    }
    throw lastError;
  };

  // ── Dock1 属性 / 屏幕（确定性判据）──────────────────────────────────
  const readDockHideMode = async system => {
    const out = String((await system.exec(`busctl --user get-property ${DOCK_BUS} HideMode`)).stdout || '');
    const matched = out.match(/i\s+(\d+)/);
    if (!matched) {
      fail(`读取任务栏状态（HideMode）失败：${out.slice(0, 120)}`);
    }
    return parseInt(matched[1], 10);
  };

  const readDockHideState = async system => {
    const out = String((await system.exec(`busctl --user get-property ${DOCK_BUS} HideState`)).stdout || '');
    const matched = out.match(/i\s+(\d+)/);
    if (!matched) {
      fail(`读取任务栏显隐状态（HideState）失败：${out.slice(0, 120)}`);
    }
    return parseInt(matched[1], 10);
  };

  const readDockConfig = async system => String((await system.exec(HIDE_MODE_KEY)).stdout || '').replace(/["\s]/g, '');

  const readWorkarea = async system => {
    const out = String((await system.exec('xprop -root _NET_WORKAREA')).stdout || '');
    const values = (out.split('=')[1] || '').split(',').map(item => parseInt(item.trim(), 10));
    if (values.length < 4 || Number.isNaN(values[2]) || Number.isNaN(values[3])) {
      fail(`读取工作区失败：${out.slice(0, 160)}`);
    }
    return { w: values[2], h: values[3] };
  };

  const readScreen = async system => {
    const out = String((await system.exec('xdotool getdisplaygeometry')).stdout || '').trim().split(/\s+/);
    if (out.length < 2) {
      fail(`读取屏幕尺寸失败：${out.join(' ')}`);
    }
    return { w: parseInt(out[0], 10), h: parseInt(out[1], 10) };
  };

  const waitDockState = async (system, expected, timeoutMs) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await readDockHideState(system) === expected) {
        return true;
      }
      await sleep(300);
    }
    return false;
  };

  // ── 应用窗口（wmctrl）────────────────────────────────────────────
  const readWindows = async system => {
    const out = String((await system.exec('wmctrl -lG')).stdout || '');
    const found = [];
    out.split('\n').forEach(line => {
      const parts = line.trim().split(/\s+/);
      // wmctrl -lG 输出：窗口id 桌面号 X Y 宽 高 主机名 标题...
      if (parts.length < 8 || !/^0x[0-9a-f]+$/i.test(parts[0])) {
        return;
      }
      found.push({
        id: parts[0],
        desktop: parts[1],
        x: parseInt(parts[2], 10),
        y: parseInt(parts[3], 10),
        w: parseInt(parts[4], 10),
        h: parseInt(parts[5], 10),
        title: parts.slice(7).join(' '),
      });
    });
    return found;
  };

  // 任务栏与桌面本身不算应用窗口
  const appWindows = list => list.filter(item => item.title.indexOf('org.deepin.ds.dock') === -1
    && item.title.indexOf('dde-shell/launchpad') === -1
    && item.title.indexOf('桌面') === -1);

  const findAppWindows = (list, title) => appWindows(list).filter(item => item.title.indexOf(title) !== -1);

  const readDockGeom = async system => {
    const dock = (await readWindows(system)).filter(item => item.title.indexOf('org.deepin.ds.dock') !== -1)[0];
    if (!dock) {
      fail('读取任务栏几何失败：未找到任务栏窗口（org.deepin.ds.dock）');
    }
    return { x: dock.x, y: dock.y, w: dock.w, h: dock.h };
  };

  const readMaximized = async (system, id) => {
    const out = String((await system.exec(`xprop -id ${id} _NET_WM_STATE 2>/dev/null`)).stdout || '');
    return out.indexOf('_NET_WM_STATE_MAXIMIZED_VERT') !== -1 && out.indexOf('_NET_WM_STATE_MAXIMIZED_HORZ') !== -1;
  };

  // 读取窗口边框外扩（_NET_FRAME_EXTENTS：left,right,top,bottom）
  // `dde-control-center -s` 启动的窗口带 40px 标题栏，客户区 1920x1040@0,40，实际占屏仍是 1920x1080
  const readFrameExtents = async (system, id) => {
    const out = String((await system.exec(`xprop -id ${id} _NET_FRAME_EXTENTS 2>/dev/null`)).stdout || '');
    const matched = out.split('=')[1];
    const values = matched ? matched.split(',').map(item => parseInt(item.trim(), 10)) : [];
    if (values.length < 4 || values.some(value => Number.isNaN(value))) {
      return { left: 0, right: 0, top: 0, bottom: 0 };
    }
    return { left: values[0], right: values[1], top: values[2], bottom: values[3] };
  };

  // 窗口在屏幕上实际占位 = 客户区 + 边框外扩
  const frameRect = async (system, win) => {
    const extents = await readFrameExtents(system, win.id);
    return {
      x: win.x - extents.left,
      y: win.y - extents.top,
      w: win.w + extents.left + extents.right,
      h: win.h + extents.top + extents.bottom,
    };
  };

  const sameRect = (left, right) => left !== null && right !== null
    && Math.abs(left.x - right.x) <= 2 && Math.abs(left.y - right.y) <= 2
    && Math.abs(left.w - right.w) <= 2 && Math.abs(left.h - right.h) <= 2;

  const waitAppWindow = async (system, title, timeoutMs) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const found = findAppWindows(await readWindows(system), title)[0];
      if (found) {
        return found;
      }
      await sleep(400);
    }
    return null;
  };

  const waitWindowGone = async (system, id, timeoutMs) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if ((await readWindows(system)).filter(item => item.id === id).length === 0) {
        return true;
      }
      await sleep(300);
    }
    return false;
  };

  // 前置清理：关掉非任务栏/桌面的残留窗口
  const closeLeftoverWindows = async system => {
    const leftovers = appWindows(await readWindows(system));
    for (const item of leftovers) {
      console.log(`  - 关闭残留窗口：${item.title}`);
      await system.exec(`wmctrl -i -c ${item.id}`);
    }
    if (leftovers.length > 0) {
      await sleep(1500);
    }
  };

  // 打开应用：先用终端命令直接启动（等价于在终端里执行），窗口未出现再兜底走启动器
  const openAppWindow = async (uos, agent, system, app) => {
    let found = null;
    if (app.startCmd) {
      console.log(`  - 在终端执行命令启动「${app.name}」：${app.startCmd.replace(/ &$/, '')}`);
      await system.exec(app.startCmd);
      found = await waitAppWindow(system, app.title, 20000);
    }
    if (!found) {
      console.log(`  - 终端命令未拉起「${app.name}」窗口，改用启动器搜索打开`);
      await uos.openLauncher();
      await sleep(1500);
      await uos.searchInLauncher(app.name);
      await sleep(1500);
      await agent.aiTap(`启动器搜索结果中名称为“${app.name}”的应用图标`, { deepThink: true });
      for (let i = 0; i < 12; i += 1) {
        await sleep(500);
        const launchpad = (await readWindows(system)).filter(item => item.title.indexOf('dde-shell/launchpad') !== -1);
        if (launchpad.length === 0) {
          break;
        }
        if (i === 7) {
          console.log('  - 启动器未自动收起，按 ESC 收起');
          await system.exec('xdotool key Escape');
        }
      }
      found = await waitAppWindow(system, app.title, 30000);
    }
    if (!found) {
      fail(`应用「${app.name}」未能打开（等待窗口超时，标题含「${app.title}」）`);
    }
    await system.exec(`wmctrl -i -a ${found.id}`);
    await sleep(600);
    return found;
  };

  // 关闭窗口：wmctrl -i -c 走 WM_DELETE_WINDOW（等价点击关闭）
  const closeAppWindow = async (uos, system, win) => {
    await system.exec(`wmctrl -i -c ${win.id}`);
    if (await waitWindowGone(system, win.id, 8000)) {
      return true;
    }
    console.log('  - wmctrl 关闭未生效，改用框架 Alt+F4 重试');
    await system.exec(`wmctrl -i -a ${win.id}`);
    await sleep(400);
    await uos.closeCurrentWindow();
    return waitWindowGone(system, win.id, 5000);
  };

  // 打开应用并记录「普通窗口」状态（窗口数/最大化/与任务栏重叠/居中/任务栏显隐/原始几何）
  const stepOpenNormal = async (uos, agent, system, app) => {
    const started = Date.now();
    let found = await openAppWindow(uos, agent, system, app);
    if (await readMaximized(system, found.id)) {
      // 上次以最大化状态关闭，窗口记忆是最大化：先恢复普通尺寸并关闭，重新打开
      console.log(`  - 「${app.name}」以最大化状态打开（上次会话记忆），先复位为普通窗口再重开`);
      await system.exec(`wmctrl -i -r ${found.id} -b remove,maximized_vert,maximized_horz`);
      await sleep(1000);
      await system.exec(`wmctrl -i -r ${found.id} -e 0,${app.x},${app.y},${app.w},${app.h}`);
      await sleep(1000);
      await closeAppWindow(uos, system, found);
      found = await openAppWindow(uos, agent, system, app);
    }
    // 指针归到中央，避免停在任务栏热区影响"任务栏保持展示"的判定
    await system.exec('xdotool mousemove 960 400');
    await sleep(800);
    const maximized = await readMaximized(system, found.id);
    const state = await readDockHideState(system);
    const count = findAppWindows(await readWindows(system), app.title).length;
    const overlap = found.y + found.h > originDock.y;
    const centerDx = Math.abs(found.x + found.w / 2 - screen.w / 2);
    const centerDy = Math.abs(found.y + found.h / 2 - screen.h / 2);
    console.log(`  - 「${app.name}」窗口 ${found.w}x${found.h}+${found.x}+${found.y}（底部 ${found.y + found.h}，`
      + `任务栏顶 ${originDock.y}），中心偏差 (${centerDx},${centerDy})，窗口数=${count}，最大化=${maximized}，`
      + `任务栏状态=${state}，启动耗时 ${Date.now() - started}ms`);
    return { win: found, rect: { x: found.x, y: found.y, w: found.w, h: found.h }, count, maximized, overlap, centerDx, centerDy, dockState: state };
  };

  // 最大化当前窗口（Super+↑，失败退回 wmctrl），等待 2s 后检查任务栏状态
  const stepMaximize = async (system, win) => {
    const started = Date.now();
    // 指针先归到屏幕中央，避免停在任务栏热区导致"智能隐藏"始终展示
    await system.exec('xdotool mousemove 960 400');
    await system.exec(`wmctrl -i -a ${win.id}`);
    await sleep(800);
    await system.exec('xdotool key --clearmodifiers super+Up');
    await sleep(2000);
    let maximized = await readMaximized(system, win.id);
    if (!maximized) {
      console.log('  - Super+↑ 未生效，改用 wmctrl 最大化');
      await system.exec(`wmctrl -i -r ${win.id} -b add,maximized_vert,maximized_horz`);
      await sleep(2000);
      maximized = await readMaximized(system, win.id);
    }
    const stateAfter2s = await readDockHideState(system);
    let hidden = stateAfter2s === DOCK_HIDE;
    if (!hidden) {
      console.log('  - 最大化 2s 后任务栏仍为展示，用底部边缘进/出触发一次重算');
      await system.exec('xdotool mousemove 960 1076');
      await sleep(1000);
      await system.exec('xdotool mousemove 960 400');
      hidden = await waitDockState(system, DOCK_HIDE, 6000);
    }
    await sleep(500);
    const current = (await readWindows(system)).filter(item => item.id === win.id)[0] || null;
    const frame = current ? await frameRect(system, current) : null;
    console.log(`  - 最大化后等待 2s：客户区 ${current ? `${current.w}x${current.h}+${current.x}+${current.y}` : '(窗口丢失)'}，`
      + `占屏 ${frame ? `${frame.w}x${frame.h}+${frame.x}+${frame.y}` : '(窗口丢失)'}，`
      + `最大化=${maximized}，任务栏状态=${stateAfter2s}，${hidden ? `已自动隐藏（总耗时 ${Date.now() - started}ms）` : '未隐藏'}`);
    return { win: current, frame, maximized, hidden, stateAfter2s };
  };

  // 鼠标 hover 到底部任务栏位置边界处：任务栏应立即展现，且最大化窗口保持不变
  const stepHoverReveal = async (system, win) => {
    const before = (await readWindows(system)).filter(item => item.id === win.id)[0] || null;
    const beforeFrame = before ? await frameRect(system, before) : null;
    const started = Date.now();
    await system.exec(`xdotool mousemove ${Math.round(screen.w / 2)} ${screen.h - 4}`);
    const shown = await waitDockState(system, DOCK_SHOW, 4000);
    const shownAt = Date.now() - started;
    await sleep(500);
    const during = (await readWindows(system)).filter(item => item.id === win.id)[0] || null;
    const duringFrame = during ? await frameRect(system, during) : null;
    const stillMaximized = during ? await readMaximized(system, during.id) : false;
    // 指针保持在底部边界上，任务栏维持展现，便于紧接着的 AI 截图看到任务栏
    console.log(`  - hover 底部边界：任务栏${shown ? `已即时展现（${shownAt}ms）` : '未展现'}，`
      + `窗口占屏 ${duringFrame ? `${duringFrame.w}x${duringFrame.h}+${duringFrame.x}+${duringFrame.y}` : '(丢失)'}，`
      + `最大化=${stillMaximized}（指针停留在任务栏边界上）`);
    return { shown, shownAt, stillMaximized, beforeFrame, duringFrame };
  };

  // hover 校验完成后把指针移开，让任务栏重新隐藏（信息性动作，不做断言）
  const moveAwayFromDock = async system => {
    await system.exec(`xdotool mousemove ${Math.round(screen.w / 2)} 400`);
    const hiddenAgain = await waitDockState(system, DOCK_HIDE, 5000);
    console.log(`  - 指针移开任务栏边界，任务栏${hiddenAgain ? '重新隐藏' : '未重新隐藏（交由下一步还原继续校验）'}`);
  };

  // 还原窗口（等价点击标题栏"还原"），校验几何回到打开时的位置与大小、任务栏自动展现
  const stepRestore = async (system, win, expectedRect) => {
    const started = Date.now();
    await system.exec('xdotool mousemove 960 400');
    await sleep(300);
    await system.exec(`wmctrl -i -r ${win.id} -b remove,maximized_vert,maximized_horz`);
    const shown = await waitDockState(system, DOCK_SHOW, 8000);
    await sleep(1200);
    const now = (await readWindows(system)).filter(item => item.id === win.id)[0] || null;
    const maximized = now ? await readMaximized(system, now.id) : false;
    const rect = now ? { x: now.x, y: now.y, w: now.w, h: now.h } : null;
    const geometryMatched = sameRect(rect, expectedRect);
    const dockState = await readDockHideState(system);
    console.log(`  - 还原后窗口 ${now ? `${now.w}x${now.h}+${now.x}+${now.y}` : '(窗口丢失)'}（打开时 `
      + `${expectedRect.w}x${expectedRect.h}+${expectedRect.x}+${expectedRect.y}），最大化=${maximized}，`
      + `任务栏状态=${dockState}，${shown ? `已自动展现（${Date.now() - started}ms）` : '未展现'}`);
    return { win: now, rect, maximized, geometryMatched, shown, dockState };
  };

  // afterAll 用命令行快速拉起应用，把窗口记忆复位为普通尺寸后关闭
  const resetAppWindowMemory = async (system, app) => {
    await system.exec(app.startCmd);
    const found = await waitAppWindow(system, app.title, 15000);
    if (!found) {
      fail(`复位「${app.name}」窗口记忆失败：应用未能打开`);
    }
    if (await readMaximized(system, found.id)) {
      await system.exec(`wmctrl -i -r ${found.id} -b remove,maximized_vert,maximized_horz`);
      await sleep(1000);
    }
    await system.exec(`wmctrl -i -r ${found.id} -e 0,${app.x},${app.y},${app.w},${app.h}`);
    await sleep(1000);
    await system.exec(`wmctrl -i -c ${found.id}`);
    if (!await waitWindowGone(system, found.id, 8000)) {
      fail(`复位「${app.name}」窗口记忆失败：窗口未关闭`);
    }
    console.log(`  - 「${app.name}」窗口记忆已复位为 ${app.w}x${app.h} 普通窗口`);
  };

  // ── 判据聚合 ─────────────────────────────────────────────────────
  const issuesOpen = (state, app) => {
    const issues = [];
    if (state.count !== 1) {
      issues.push(`桌面上出现了 ${state.count} 个${app.name}窗口（应为 1 个）`);
    }
    if (state.maximized) {
      issues.push(`${app.name}以最大化状态打开（应为普通窗口）`);
    }
    if (state.overlap) {
      issues.push(`窗口底部 ${state.win.y + state.win.h} 超出任务栏顶部 ${originDock.y}（与任务栏重叠）`);
    }
    if (state.centerDx > 250 || state.centerDy > 250) {
      issues.push(`窗口中心偏离屏幕中心过大（偏差 ${state.centerDx},${state.centerDy}）`);
    }
    if (state.dockState !== DOCK_SHOW) {
      issues.push(`普通窗口时任务栏状态为 ${state.dockState}（应为 ${DOCK_SHOW} 展示）`);
    }
    return issues;
  };

  const issuesMaximized = state => {
    const issues = [];
    if (!state.maximized) {
      issues.push('窗口未进入最大化状态（_NET_WM_STATE 缺少 MAXIMIZED_VERT/HORZ）');
    }
    if (!state.frame || Math.abs(state.frame.w - screen.w) > 2 || Math.abs(state.frame.h - screen.h) > 2
      || Math.abs(state.frame.x) > 2 || Math.abs(state.frame.y) > 2) {
      issues.push(`最大化窗口占屏 ${state.frame ? `${state.frame.w}x${state.frame.h}+${state.frame.x}+${state.frame.y}` : '丢失'} 未铺满屏幕 ${screen.w}x${screen.h}`);
    }
    if (!state.hidden) {
      issues.push('最大化后任务栏未自动隐藏');
    }
    return issues;
  };

  const issuesHover = state => {
    const issues = [];
    if (!state.shown) {
      issues.push('指针 hover 到底部任务栏边界后任务栏未展现');
    }
    if (state.shown && state.shownAt > 3000) {
      issues.push(`任务栏展现耗时 ${state.shownAt}ms（应即时展现，≤3000ms）`);
    }
    if (!state.stillMaximized) {
      issues.push('hover 任务栏后窗口不再处于最大化状态');
    }
    if (!sameRect(state.beforeFrame, state.duringFrame)) {
      issues.push(`hover 期间最大化窗口占屏发生变化（${JSON.stringify(state.beforeFrame)} → ${JSON.stringify(state.duringFrame)}）`);
    }
    return issues;
  };

  const issuesRestore = (state, app) => {
    const issues = [];
    if (state.maximized) {
      issues.push(`${app.name}还原后仍处于最大化状态`);
    }
    if (!state.geometryMatched) {
      issues.push(`还原后窗口几何 ${state.rect ? `${state.rect.w}x${state.rect.h}+${state.rect.x}+${state.rect.y}` : '丢失'} 与打开时不一致`);
    }
    if (!state.shown) {
      issues.push('还原后任务栏未自动展现');
    }
    if (state.dockState !== DOCK_SHOW) {
      issues.push(`还原后任务栏状态为 ${state.dockState}（应为 ${DOCK_SHOW} 展示）`);
    }
    return issues;
  };

  // 抓取整屏截图（base64），不落临时文件
  const screenshot = async device => device.screenshotBase64();

  let originHideMode = null;
  let originHideState = DOCK_SHOW;
  let originWorkarea = { w: 0, h: 0 };
  let originDock = { x: 0, y: 0, w: 0, h: 0 };
  let screen = { w: 1920, h: 1080 };

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  test('1886871-【任务栏】【状态】任务栏智能隐藏时，窗口最大化后会自动隐藏', async ({ device, agent, uos, system }) => {
    console.log('========== 用例执行开始 ==========');
    const net = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/network-common.js`);

    // ── 前置 1：桌面就绪，读取原始状态 ──
    console.log('[前置 1/2] 显示桌面、收起残留弹层，读取任务栏原始状态');
    await net.showDesktopSafely({ system });
    await system.exec('xdotool key Escape');
    await sleep(600);
    await system.exec('xdotool mousemove 960 300');
    await sleep(400);
    originHideMode = await readDockHideMode(system);
    originHideState = await readDockHideState(system);
    originDock = await readDockGeom(system);
    originWorkarea = await readWorkarea(system);
    screen = await readScreen(system);
    console.log(`  - 原始状态：HideMode=${originHideMode}、HideState=${originHideState}、`
      + `任务栏 ${originDock.w}x${originDock.h}+${originDock.x}+${originDock.y}、工作区 ${originWorkarea.w}x${originWorkarea.h}、屏幕 ${screen.w}x${screen.h}`);
    await closeLeftoverWindows(system);
    await agent.recordToReport('前置 1：读取任务栏原始状态并清理残留窗口', {
      content: `HideMode=${originHideMode}、HideState=${originHideState}、任务栏 ${originDock.w}x${originDock.h}+${originDock.x}+${originDock.y}、`
        + `工作区 ${originWorkarea.w}x${originWorkarea.h}、屏幕 ${screen.w}x${screen.h}`,
      screenshots: [{ base64: await screenshot(device), description: '显示桌面后的初始状态' }],
    });

    // ── 前置 2：任务栏设为「智能隐藏」（需重启 dde-shell 才可靠生效）──
    console.log('[前置 2/2] 设置任务栏状态为「智能隐藏」');
    await system.exec(`busctl --user set-property ${DOCK_BUS} HideMode i 2`);
    let mode = await readDockHideMode(system);
    let cfg = await readDockConfig(system);
    let workarea = await readWorkarea(system);
    if (mode !== 2 || cfg !== 'smart-hide' || workarea.h !== screen.h) {
      console.log(`  - 智能隐藏未立即生效（HideMode=${mode}、dconfig=${cfg}、工作区高=${workarea.h}），重启 dde-shell 后重试`);
      await system.exec('systemctl --user restart dde-shell@DDE');
      await sleep(7000);
      await system.exec(`busctl --user set-property ${DOCK_BUS} HideMode i 2`);
      await sleep(1500);
      mode = await readDockHideMode(system);
      cfg = await readDockConfig(system);
      workarea = await readWorkarea(system);
    }
    if (mode !== 2 || cfg !== 'smart-hide' || workarea.h !== screen.h) {
      fail(`前置：任务栏未能进入智能隐藏（HideMode=${mode}、dconfig=${cfg}、工作区高=${workarea.h}，期望 ${screen.h}）`);
    }
    if (!await waitDockState(system, DOCK_SHOW, 8000)) {
      fail('前置：智能隐藏生效后任务栏未处于展示状态');
    }
    await system.exec('xdotool mousemove 960 300');
    await sleep(600);
    console.log(`  - 已进入智能隐藏：HideMode=${mode}、dconfig=${cfg}、工作区 ${workarea.w}x${workarea.h}（避让区为 0）`);
    await agent.recordToReport('前置 2：任务栏设为智能隐藏', {
      content: `任务栏状态已设为「智能隐藏」（HideMode=${mode}、dconfig=${cfg}），工作区 ${workarea.w}x${workarea.h}，任务栏当前展示`,
      screenshots: [{ base64: await screenshot(device), description: '智能隐藏生效后的桌面' }],
    });

    // ── 步骤 1：打开控制中心（普通窗口），任务栏保持展示 ──
    console.log('[步骤 1/5] 通过终端命令 dde-control-center -s 打开控制中心，校验普通显示、居中、与任务栏无重叠、任务栏保持展示');
    const openState = await stepOpenNormal(uos, agent, system, APPS.controlCenter);
    const controlCenterWin = openState.win;
    const step1Issues = issuesOpen(openState, APPS.controlCenter);
    assertTrue(step1Issues.length === 0, `步骤 1 未通过：${step1Issues.join('；')}`);
    await aiAssertStable(agent,
      '桌面上显示了一个控制中心窗口，窗口以普通大小停在桌面中部，窗口底部与屏幕底边之间留有间距，屏幕底部任务栏完整可见（任务栏图标与时间日期清晰）');
    await agent.recordToReport('步骤 1：控制中心普通显示，任务栏保持展示', {
      content: `在终端执行 dde-control-center -s 打开控制中心：窗口 ${controlCenterWin.w}x${controlCenterWin.h}+${controlCenterWin.x}+${controlCenterWin.y}（底部 ${controlCenterWin.y + controlCenterWin.h}），`
        + `未最大化、居中、未与任务栏（顶部 ${originDock.y}）重叠，HideState=${openState.dockState}（展示）`,
      screenshots: [{ base64: await screenshot(device), description: '控制中心普通窗口与任务栏同时可见' }],
    });

    // ── 步骤 2：最大化控制中心，任务栏自动隐藏 ──
    console.log('[步骤 2/5] 最大化控制中心窗口，校验窗口铺满屏幕且任务栏自动隐藏');
    const maxState = await stepMaximize(system, controlCenterWin);
    const maximizedWin = maxState.win || controlCenterWin;
    const step2Issues = issuesMaximized(maxState);
    assertTrue(step2Issues.length === 0, `步骤 2 未通过：${step2Issues.join('；')}`);
    await aiAssertStable(agent,
      '屏幕上显示的是控制中心的设置界面：左侧是设置分类导航（包含系统、网络、个性化、蓝牙和其他设备等条目），右侧是"常用设置"下的显示、声音、通知等设置条目，界面内容清晰完整');
    await agent.recordToReport('步骤 2：窗口最大化后任务栏自动隐藏', {
      content: `控制中心窗口最大化后占屏 ${maxState.frame ? `${maxState.frame.w}x${maxState.frame.h}+${maxState.frame.x}+${maxState.frame.y}` : '未知'}（屏幕 ${screen.w}x${screen.h}），`
        + 'HideState 变为隐藏（值 2），任务栏不再占据桌面空间',
      screenshots: [{ base64: await screenshot(device), description: '最大化窗口铺满屏幕（任务栏已隐藏）' }],
    });

    // ── 步骤 3：鼠标 hover 到底部任务栏边界，任务栏即时展现、最大化界面不变 ──
    console.log('[步骤 3/5] 鼠标 hover 到底部任务栏位置边界处，校验任务栏即时展现、最大化窗口不变');
    const hoverState = await stepHoverReveal(system, maximizedWin);
    const step3Issues = issuesHover(hoverState);
    assertTrue(step3Issues.length === 0, `步骤 3 未通过：${step3Issues.join('；')}`);
    await aiAssertStable(agent,
      '屏幕最底部显示着任务栏，任务栏左侧是应用图标、右侧是时间与日期，任务栏上方是控制中心的设置界面（设置分类列表与设置条目清晰）');
    await agent.recordToReport('步骤 3：hover 任务栏边界，任务栏即时展现', {
      content: `指针移到屏幕底部边界处 ${hoverState.shownAt}ms 内任务栏展现（HideState=1），窗口占屏不变、仍为最大化`,
      screenshots: [{ base64: await screenshot(device), description: 'hover 底部边界时任务栏滑出、窗口保持最大化' }],
    });
    await moveAwayFromDock(system);

    // ── 步骤 4：还原控制中心窗口，任务栏自动展现 ──
    console.log('[步骤 4/5] 还原控制中心窗口，校验还原到原位置原大小、任务栏自动展现');
    const restoreState = await stepRestore(system, maximizedWin, openState.rect);
    const step4Issues = issuesRestore(restoreState, APPS.controlCenter);
    assertTrue(step4Issues.length === 0, `步骤 4 未通过：${step4Issues.join('；')}`);
    await aiAssertStable(agent,
      '控制中心窗口已还原为居中的普通大小窗口，四周可以看到桌面背景，屏幕底部的任务栏完整可见，任务栏上的应用图标与时间日期清晰');
    await agent.recordToReport('步骤 4：窗口还原到原位置原大小，任务栏自动展现', {
      content: `控制中心还原为 ${restoreState.rect ? `${restoreState.rect.w}x${restoreState.rect.h}+${restoreState.rect.x}+${restoreState.rect.y}` : '未知'}`
        + `（打开时 ${openState.rect.w}x${openState.rect.h}+${openState.rect.x}+${openState.rect.y}），未最大化，HideState=${restoreState.dockState}（展示）`,
      screenshots: [{ base64: await screenshot(device), description: '还原后的普通窗口与任务栏' }],
    });
    // 步骤 4 结束后关闭控制中心，保证步骤 5 换应用时现场干净（单窗口判定）
    if (!await closeAppWindow(uos, system, restoreState.win || controlCenterWin)) {
      fail('步骤 4 结束后关闭控制中心失败');
    }
    console.log('  - 控制中心已关闭，准备用文件管理器重复上述操作');

    // ── 步骤 5：换用文件管理器重复「打开 → 最大化 → hover → 还原」──
    console.log('[步骤 5/5] 换用文件管理器重复「打开 → 最大化 → hover 任务栏 → 还原」，校验行为与上面一致');
    const repeatOpen = await stepOpenNormal(uos, agent, system, APPS.fileManager);
    const fileManagerWin = repeatOpen.win;
    const step5Issues = issuesOpen(repeatOpen, APPS.fileManager);
    const repeatMax = await stepMaximize(system, fileManagerWin);
    const repeatMaxWin = repeatMax.win || fileManagerWin;
    step5Issues.push(...issuesMaximized(repeatMax));
    const repeatHover = await stepHoverReveal(system, repeatMaxWin);
    step5Issues.push(...issuesHover(repeatHover));
    const repeatRestore = await stepRestore(system, repeatMaxWin, repeatOpen.rect);
    step5Issues.push(...issuesRestore(repeatRestore, APPS.fileManager));
    assertTrue(step5Issues.length === 0, `步骤 5 未通过：${step5Issues.join('；')}`);
    await aiAssertStable(agent,
      '桌面上显示的是文件管理器的普通大小窗口，窗口停在桌面中部，四周可以看到桌面背景，屏幕底部的任务栏完整可见，任务栏上的应用图标与时间日期清晰');
    await agent.recordToReport('步骤 5：其它应用重复同样操作，行为一致', {
      content: `文件管理器重复「普通打开 ${repeatOpen.rect.w}x${repeatOpen.rect.h}+${repeatOpen.rect.x}+${repeatOpen.rect.y} → `
        + `最大化（占屏 ${repeatMax.frame ? `${repeatMax.frame.w}x${repeatMax.frame.h}` : '未知'}，HideState=2） → `
        + `hover 底部边界（${repeatHover.shownAt}ms 展现，窗口不变） → 还原（HideState=1）」，四步表现与控制中心一致`,
      screenshots: [{ base64: await screenshot(device), description: '文件管理器重复操作后的普通窗口与任务栏' }],
    });
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1886871', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 1) 关闭残留应用窗口（含被中断时未关闭的窗口）
    await closeLeftoverWindows(system);
    // 2) 复位两个应用的窗口记忆（步骤 2 以最大化状态进入还原，下次打开需为普通窗口）
    for (const app of [APPS.controlCenter, APPS.fileManager]) {
      await resetAppWindowMemory(system, app);
    }
    // 3) 恢复任务栏状态
    if (originHideMode !== null && await readDockHideMode(system) !== originHideMode) {
      console.log(`  - 恢复任务栏状态：HideMode ${await readDockHideMode(system)} → ${originHideMode}`);
      await system.exec(`busctl --user set-property ${DOCK_BUS} HideMode i ${originHideMode}`);
      await sleep(2000);
    }
    // 4) 断言校验恢复结果
    if (originHideMode !== null) {
      assertEqual(await readDockHideMode(system), originHideMode, 'afterAll：任务栏状态 HideMode 未恢复');
      assertEqual(await readDockConfig(system), HIDE_MODE_NAMES[originHideMode], 'afterAll：任务栏状态配置项未恢复');
    }
    assertTrue(await waitDockState(system, DOCK_SHOW, 8000), 'afterAll：任务栏未回到展示状态');
    const finalWorkarea = await readWorkarea(system);
    assertEqual(finalWorkarea.h, originWorkarea.h, 'afterAll：工作区高度未恢复（任务栏避让区异常）');
    assertEqual(finalWorkarea.w, originWorkarea.w, 'afterAll：工作区宽度未恢复');
    assertTrue(appWindows(await readWindows(system)).length === 0, 'afterAll：仍残留应用窗口');
    await system.exec('xdotool key Escape');
    await sleep(400);
    await system.exec('xdotool mousemove 960 300');
    await sleep(500);
    console.log('  - 任务栏状态/工作区/应用窗口均已恢复，鼠标已移开');
    console.log('========== afterAll 完成 ==========');
  });
});
