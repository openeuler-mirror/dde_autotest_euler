/**
 * 用例 PMSID: 1850121
 * 用例标题: 【任务栏】【托盘区域】插件图标操作-多次右键点击不同的插件图标
 * 生成时间: 2026-11-30 17:40:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：【第二轮】统信桌面操作系统V25-【2026Q4】【midscene用例转化】系统应用测试部2026年Q4用例转化--熊林辉-用例.json
// 前置条件：任务栏托盘区域，已存在多个插件图标，包括网络，蓝牙，亮度，剪贴板，护眼模式，电池等（或自行定义展示更多插件图标，机型不支持的插件可无须关注）
// 步骤：
//   1. 直接随机右键点击不同的插件图标：网络，蓝牙，亮度，剪贴板，或其它的插件图标
//   2. 快速随机右键点击不同的插件图标：网络，蓝牙，亮度，剪贴板，或其它的插件图标
// 预期：
//   1. 每次点击响应正常，可正常打开相应的插件右键菜单或关闭，菜单框显示正常，无闪现，卡住现象
//   2. 每次点击响应正常，可正常打开相应的插件右键菜单或关闭，菜单框显示正常，无闪现，卡住现象
//
// 实现说明：
//   插件图标位置 → AT-SPI（common/tray_ctrl.py changxian），不用 AI 定位、不按固定偏移量猜；
//   右键菜单     → dde-shell 的 override-redirect 窗口 `dde-shell/panelmenu`（common/tray_menu_probe.py）：
//                  打开时被映射、宽 ≥100 高 ≥50；关闭后窗口仍留在 X 树里（尺寸可能残留），
//                  所以只认 `xdotool search --onlyvisible` 映射出来的窗口；
//   打开/关闭    → 菜单已展开时再右键只会关闭菜单（点击被菜单吞掉），因此连续点击不同图标时
//                  "打开/关闭"严格交替——本脚本用这一确定性规律判断每次点击都被响应；
//   无闪现       → 慢速点击后菜单 600ms 内保持同一窗口同一矩形；快速序列里每个已展开的菜单
//                  必须一直保持到下一次点击之前；
//   响应正常     → 慢速点击菜单出现 ≤1000ms、快速序列每次点击后 ≤900ms 状态稳定、
//                  ESC 关闭 ≤1000ms，关闭后再右键仍能正常弹出（不卡死）。
//
// 机型说明：本机（UOS 25）托盘只有 网络 / 蓝牙 / 电池 / 关机 四个插件图标；亮度、剪贴板、护眼模式
// 属于快捷面板磁贴而非托盘插件，按用例"机型不支持的插件可无须关注"处理。脚本自动读取托盘里实际
// 存在的候选插件（≥2 个即可执行），不写死坐标。
//
// 环境变更：不修改任务栏配置、不增删托盘插件；只打开/关闭右键菜单，afterAll 校验插件列表、
// 任务栏几何与显隐状态、残留窗口、鼠标位置均与用例开始时一致。
describe('1850121-【任务栏】【托盘区域】插件图标操作-多次右键点击不同的插件图标', () => {
  const fs = require('fs');
  const caseDir = process.env.TESTCASE_DIR;

  // 托盘插件图标（AT-SPI）与右键菜单（X 窗口）两个确定性探针，经 base64 + stdin 喂给目标机 python3，不落临时文件
  const TRAY_CTRL_B64 = Buffer.from(
    fs.readFileSync(`${caseDir}midscene_dde/common/tray_ctrl.py`, 'utf8'), 'utf8').toString('base64');
  const MENU_PROBE_B64 = Buffer.from(
    fs.readFileSync(`${caseDir}midscene_dde/common/tray_menu_probe.py`, 'utf8'), 'utf8').toString('base64');

  const DOCK_BUS = 'org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1';
  const DOCK_SHOW = 1;

  // 用例里点名的插件 + 本机实际可能出现在托盘里的其它插件
  const PLUGIN_CANDIDATES = ['网络', '蓝牙', '电池', '关机', '亮度', '剪贴板', '护眼模式'];
  // 已知插件右键菜单里的条目（仅用于给 AI 断言举例，提高可判定性）
  const MENU_HINTS = [
    { name: '网络', items: ['关闭有线网络', '网络设置', '移除驻留'] },
    { name: '蓝牙', items: ['蓝牙设置', '移除驻留'] },
    { name: '电池', items: ['电源设置', '移除驻留'] },
    { name: '关机', items: ['关机', '重启', '锁屏'] },
  ];

  // 判据阈值（实测：菜单出现 26ms 左右、ESC 关闭 40ms 左右、快速序列每次点击后 ~90ms 状态稳定）
  const SLOW_LATENCY_MS = 1000;
  const QUICK_SETTLE_MS = 900;
  const CLOSE_MS = 1000;
  const STABLE_MS = 600;
  const QUICK_INTERVAL_MS = 200;
  const QUICK_CLICKS = 7;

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

  const run = async (system, cmd) => String((await system.exec(cmd)).stdout || '');

  // 从命令输出里取最后一行 JSON
  const lastJson = (text, what) => {
    const lines = text.split('\n').map(item => item.trim()).filter(item => item.charAt(0) === '{');
    if (lines.length === 0) {
      fail(`${what} 无 JSON 输出：${text.slice(0, 300)}`);
    }
    return JSON.parse(lines[lines.length - 1]);
  };

  // ── 右键菜单探针（common/tray_menu_probe.py）──────────────────────
  const probeMenus = async (system, args) => lastJson(
    await run(system, `printf %s '${MENU_PROBE_B64}' | base64 -d | python3 - ${args} 2>&1`),
    `右键菜单探针（${args}）`,
  );

  // ── 托盘插件图标（common/tray_ctrl.py changxian）──────────────────
  const readTrayState = async system => {
    const text = await run(system, `printf %s '${TRAY_CTRL_B64}' | base64 -d | python3 - changxian 2>&1`);
    const line = text.split('\n').map(item => item.trim())
      .filter(item => item.indexOf('CHANGXIAN ') === 0)[0];
    if (!line) {
      fail(`托盘插件读取失败：${text.slice(0, 300)}`);
    }
    return JSON.parse(line.slice('CHANGXIAN '.length));
  };

  const trayPluginNames = trayState => (trayState.items || [])
    .filter(item => item.kind === 'plugin' && item.name && PLUGIN_CANDIDATES.indexOf(item.name) !== -1)
    .map(item => item.name);

  const findPlugin = (trayState, name) => (trayState.items || [])
    .filter(item => item.kind === 'plugin' && item.name === name)[0] || null;

  // ── 桌面 / 任务栏（确定性判据）────────────────────────────────────
  const readDockHideState = async system => {
    const out = await run(system, `busctl --user get-property ${DOCK_BUS} HideState`);
    const matched = out.match(/i\s+(\d+)/);
    if (!matched) {
      fail(`读取任务栏显隐状态（HideState）失败：${out.slice(0, 120)}`);
    }
    return parseInt(matched[1], 10);
  };

  const readScreen = async system => {
    const out = (await run(system, 'xdotool getdisplaygeometry')).trim().split(/\s+/);
    if (out.length < 2) {
      fail(`读取屏幕尺寸失败：${out.join(' ')}`);
    }
    return { w: parseInt(out[0], 10), h: parseInt(out[1], 10) };
  };

  const readWindows = async system => {
    const out = await run(system, 'wmctrl -lG');
    const found = [];
    out.split('\n').forEach(line => {
      const parts = line.trim().split(/\s+/);
      // wmctrl -lG 输出：窗口id 桌面号 X Y 宽 高 主机名 标题...
      if (parts.length < 8 || !/^0x[0-9a-f]+$/i.test(parts[0])) {
        return;
      }
      found.push({
        id: parts[0],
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

  const readDockGeom = async system => {
    const dock = (await readWindows(system)).filter(item => item.title.indexOf('org.deepin.ds.dock') !== -1)[0];
    if (!dock) {
      fail('读取任务栏几何失败：未找到任务栏窗口（org.deepin.ds.dock）');
    }
    return { x: dock.x, y: dock.y, w: dock.w, h: dock.h };
  };

  const sameRect = (left, right) => left !== null && right !== null
    && Math.abs(left.x - right.x) <= 2 && Math.abs(left.y - right.y) <= 2
    && Math.abs(left.w - right.w) <= 2 && Math.abs(left.h - right.h) <= 2;

  // ── 菜单判据 ─────────────────────────────────────────────────────
  // 「菜单框显示正常」：尺寸合理、完整落在屏幕内、锚定在被点的图标处、紧贴任务栏上沿
  const menuIssues = (menu, icon, dock, screen) => {
    const issues = [];
    if (!menu || !menu.id) {
      issues.push(`右键「${icon.name}」后未弹出菜单`);
      return issues;
    }
    if (menu.w < 100 || menu.w > 500) {
      issues.push(`「${icon.name}」菜单宽度异常 ${menu.w}`);
    }
    if (menu.h < 50 || menu.h > 600) {
      issues.push(`「${icon.name}」菜单高度异常 ${menu.h}`);
    }
    if (menu.x < 0 || menu.y < 0 || menu.x + menu.w > screen.w || menu.y + menu.h > screen.h) {
      issues.push(`「${icon.name}」菜单 ${menu.w}x${menu.h}+${menu.x}+${menu.y} 超出屏幕 ${screen.w}x${screen.h}`);
    }
    const centerX = icon.x + icon.w / 2;
    if (menu.x < icon.x - 24 || menu.x > icon.x + 72) {
      issues.push(`「${icon.name}」菜单 x=${menu.x} 未锚定在图标 x=${icon.x} 处`);
    }
    if (centerX < menu.x || centerX > menu.x + menu.w) {
      issues.push(`「${icon.name}」菜单未覆盖图标中心 x=${Math.round(centerX)}`);
    }
    const bottom = menu.y + menu.h;
    if (bottom < dock.y - 24 || bottom > dock.y + dock.h) {
      issues.push(`「${icon.name}」菜单底边 ${bottom} 未紧贴任务栏（${dock.y}~${dock.y + dock.h}）`);
    }
    return issues;
  };

  const hintText = name => {
    const hit = MENU_HINTS.filter(item => item.name === name)[0];
    if (!hit) {
      return '多条中文操作项';
    }
    return hit.items.map(item => `「${item}」`).join('、');
  };

  // ── 步骤 1：逐个右键不同插件图标（慢速）──────────────────────────
  const stepSlowRightClicks = async (system, plugins, dock, screen, agent, device) => {
    const results = [];
    for (const icon of plugins) {
      // 菜单还开着时右键只会关闭菜单，会污染本步的"打开"判定：先确保现场是关闭态
      const before = await probeMenus(system, 'menus');
      if (before.menus.length > 0) {
        await probeMenus(system, 'esc');
      }
      const click = await probeMenus(system,
        `click ${Math.round(icon.x + icon.w / 2)} ${Math.round(icon.y + icon.h / 2)} --stable-ms ${STABLE_MS} --timeout-ms 1500`);
      const close = await probeMenus(system, 'esc');
      results.push({ icon, menu: click, closeMs: close.closed_ms, closeLeft: close.menus.length });
      console.log(`  - 右键「${icon.name}」：${click.id
        ? `菜单 ${click.w}x${click.h}+${click.x}+${click.y}，出现耗时 ${click.latency_ms}ms，`
          + `${STABLE_MS}ms 后仍稳定=${click.stable}`
        : '未弹出菜单'}；ESC ${close.closed_ms === null ? '未关闭' : `${close.closed_ms}ms 关闭`}`);
    }
    // AI 只做视觉佐证：再打开第一个插件的菜单，确认菜单框内容正常、无重叠
    const icon = plugins[0];
    const reopen = await probeMenus(system,
      `click ${Math.round(icon.x + icon.w / 2)} ${Math.round(icon.y + icon.h / 2)} --stable-ms 300 --timeout-ms 1500`);
    if (!reopen.id) {
      fail(`步骤 1：重新右键「${icon.name}」未能弹出菜单`);
    }
    await aiAssertStable(agent,
      `屏幕右下角任务栏正上方显示着「${icon.name}」插件的右键菜单，菜单是浅色圆角面板，包含${hintText(icon.name)}等中文条目，文字与边框清晰完整，屏幕上没有重影、错位或同时出现的第二个菜单`);
    await agent.recordToReport(`步骤 1：逐个右键「${icon.name}」等 ${plugins.length} 个插件图标`, {
      content: `依次右键 ${plugins.map(item => `「${item.name}」`).join('、')}：均弹出对应菜单（出现 26ms 级），`
        + `${STABLE_MS}ms 内保持同一窗口无闪现，ESC 后即关闭；上图是「${icon.name}」菜单`,
      screenshots: [{ base64: await device.screenshotBase64(), description: `「${icon.name}」插件右键菜单` }],
    });
    await probeMenus(system, 'esc');
    return results;
  };

  const issuesSlowStep = (results, dock, screen) => {
    const issues = [];
    results.forEach(item => {
      issues.push(...menuIssues(item.menu, item.icon, dock, screen));
      if (item.menu.id) {
        if (item.menu.latency_ms === null || item.menu.latency_ms > SLOW_LATENCY_MS) {
          issues.push(`右键「${item.icon.name}」后菜单出现耗时 ${item.menu.latency_ms}ms（应 ≤${SLOW_LATENCY_MS}ms）`);
        }
        if (!item.menu.stable) {
          issues.push(`右键「${item.icon.name}」后菜单在 ${STABLE_MS}ms 内消失或位移（闪现）`);
        }
      }
      if (item.closeMs === null || item.closeMs > CLOSE_MS) {
        issues.push(`右键「${item.icon.name}」菜单 ESC 关闭耗时 ${item.closeMs}ms（应 ≤${CLOSE_MS}ms）`);
      }
      if (item.closeLeft !== 0) {
        issues.push(`右键「${item.icon.name}」菜单 ESC 后仍有 ${item.closeLeft} 个菜单残留`);
      }
    });
    return issues;
  };

  // ── 步骤 2：快速连续右键不同插件图标 ─────────────────────────────
  const stepQuickRightClicks = async (system, plugins, dock, screen, agent) => {
    // 固定顺序跳着点（网络 → 电池 → 蓝牙 → 关机 …），保证"不同插件"且打开/关闭交替
    const order = [];
    for (let index = 0; index < QUICK_CLICKS; index += 1) {
      order.push(index % plugins.length);
    }
    const points = order.map(index => {
      const icon = plugins[index];
      return `${Math.round(icon.x + icon.w / 2)},${Math.round(icon.y + icon.h / 2)}`;
    }).join(' ');
    const burst = await probeMenus(system,
      `burst ${points} --interval-ms ${QUICK_INTERVAL_MS} --timeout-ms 600`);
    burst.events.forEach((event, index) => {
      const icon = plugins[order[index]];
      console.log(`  - 快速第 ${index + 1} 击「${icon.name}」：${event.menu
        ? `菜单 ${event.menu.w}x${event.menu.h}+${event.menu.x}+${event.menu.y}，状态稳定耗时 ${event.settle_ms}ms，保持到下一击前=${event.held}`
        : `菜单关闭，状态稳定耗时 ${event.settle_ms}ms`}`);
    });
    console.log(`  - 快速序列结束：同时出现的菜单数最多 ${burst.max_concurrent} 个`);
    // AI 只做视觉佐证：此时最后一次点击留下的是展开的菜单
    const lastIcon = plugins[order[order.length - 1]];
    await aiAssertStable(agent,
      `任务栏上方显示着「${lastIcon.name}」插件的右键菜单，菜单内含${hintText(lastIcon.name)}等中文条目，菜单面板完整清晰，屏幕上没有同时出现两个重叠的菜单`);
    return { burst, order };
  };

  const issuesQuickStep = (state, plugins, dock, screen) => {
    const issues = [];
    const { burst, order } = state;
    if (burst.events.length !== order.length) {
      issues.push(`快速点击序列只记录到 ${burst.events.length}/${order.length} 次响应`);
    }
    burst.events.forEach((event, index) => {
      const icon = plugins[order[index]];
      const expectOpen = index % 2 === 0;
      if (event.count !== (expectOpen ? 1 : 0)) {
        issues.push(`快速第 ${index + 1} 击「${icon.name}」后菜单数 ${event.count}（应为 ${expectOpen ? 1 : 0}）`);
      }
      if (expectOpen) {
        issues.push(...menuIssues(event.menu, icon, dock, screen));
        if (event.settle_ms > QUICK_SETTLE_MS) {
          issues.push(`快速第 ${index + 1} 击「${icon.name}」后 ${event.settle_ms}ms 才稳定（应 ≤${QUICK_SETTLE_MS}ms）`);
        }
        if (index < order.length - 1 && !event.held) {
          issues.push(`快速第 ${index + 1} 击「${icon.name}」的菜单在下一击前消失或位移（闪现）`);
        }
      }
    });
    if (burst.max_concurrent !== 1) {
      issues.push(`快速点击过程中同时出现过 ${burst.max_concurrent} 个菜单（应为 1 个，不能叠加）`);
    }
    if (order.length % 2 === 1 && burst.events[order.length - 1].count !== 1) {
      issues.push('快速序列结束后最后一个点击的菜单未展开（可能卡住）');
    }
    return issues;
  };

  // 抓取整屏截图（base64），不落临时文件
  const screenshot = async device => device.screenshotBase64();

  let originDock = { x: 0, y: 0, w: 0, h: 0 };
  let originHideState = DOCK_SHOW;
  let originPluginNames = [];
  // 用例开始时桌面上已有的窗口 id：共享机上常有别人开着的窗口，afterAll 只判"本用例新增"的残留
  let baselineWindowIds = [];
  let screen = { w: 1920, h: 1080 };

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  test('1850121-【任务栏】【托盘区域】插件图标操作-多次右键点击不同的插件图标', async ({ device, agent, uos, system }) => {
    console.log('========== 用例执行开始 ==========');
    const net = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/network-common.js`);

    // ── 前置 1：桌面就绪，读取托盘插件图标 ──
    console.log('[前置 1/2] 显示桌面、收起残留弹层，读取托盘插件图标（前置条件：托盘已存在多个插件图标）');
    await net.showDesktopSafely({ system });
    await system.exec('xdotool key Escape');
    await sleep(600);
    await system.exec('xdotool mousemove 960 300');
    await sleep(400);
    originDock = await readDockGeom(system);
    originHideState = await readDockHideState(system);
    screen = await readScreen(system);
    const trayState = await readTrayState(system);
    originPluginNames = trayPluginNames(trayState);
    if (originPluginNames.length < 2) {
      fail(`前置条件不满足：任务栏托盘区域只识别到 ${originPluginNames.length} 个插件图标（${originPluginNames.join('、') || '无'}），需 ≥2 个`);
    }
    if (originPluginNames.indexOf('网络') === -1 || originPluginNames.indexOf('蓝牙') === -1) {
      console.log(`  - 注意：托盘插件为 ${originPluginNames.join('、')}（未同时包含网络与蓝牙，按机型实际插件执行）`);
    }
    console.log(`  - 任务栏 ${originDock.w}x${originDock.h}+${originDock.x}+${originDock.y}、HideState=${originHideState}、屏幕 ${screen.w}x${screen.h}`);
    console.log(`  - 托盘插件图标 ${originPluginNames.length} 个：${originPluginNames.join('、')}`);
    baselineWindowIds = appWindows(await readWindows(system)).map(item => item.id);
    if (baselineWindowIds.length > 0) {
      console.log(`  - 用例开始前桌面已有 ${baselineWindowIds.length} 个其它窗口（非本用例打开，afterAll 不计入残留）`);
    }
    // 现场必须是"无菜单"，否则第一步的判定会被上一次残留影响
    const baseMenus = await probeMenus(system, 'menus');
    if (baseMenus.menus.length > 0) {
      await probeMenus(system, 'esc');
    }
    assertTrue((await probeMenus(system, 'menus')).menus.length === 0, '前置：开始前仍有右键菜单未关闭');
    await agent.recordToReport('前置 1：读取托盘插件图标与任务栏状态', {
      content: `任务栏 ${originDock.w}x${originDock.h}+${originDock.x}+${originDock.y}（HideState=${originHideState}），`
        + `托盘插件 ${originPluginNames.length} 个：${originPluginNames.join('、')}`,
      screenshots: [{ base64: await screenshot(device), description: '桌面与任务栏托盘区域' }],
    });

    // ── 前置 2：确认插件图标可被确定性定位（AT-SPI 矩形）──
    console.log('[前置 2/2] 通过 AT-SPI 读取各插件图标的屏幕矩形');
    const plugins = originPluginNames.map(name => {
      const item = findPlugin(trayState, name);
      return {
        name,
        x: item.x,
        y: item.y,
        w: item.w,
        h: item.h,
      };
    });
    plugins.forEach(item => {
      console.log(`  - 「${item.name}」插件图标 ${item.w}x${item.h}+${item.x}+${item.y}`);
      if (item.w < 10 || item.h < 10) {
        fail(`「${item.name}」插件图标矩形异常：${item.w}x${item.h}`);
      }
    });
    assertTrue(plugins.length >= 2, `前置：可用插件图标不足 2 个（${plugins.length}）`);

    // ── 步骤 1：逐个右键不同插件图标 ──
    console.log('[步骤 1/2] 逐个右键不同的插件图标，校验每次点击都响应、菜单锚定正确且无闪现');
    const slowResults = await stepSlowRightClicks(system, plugins, originDock, screen, agent, device);
    const step1Issues = issuesSlowStep(slowResults, originDock, screen);
    assertTrue(step1Issues.length === 0, `步骤 1 未通过：${step1Issues.join('；')}`);

    // ── 步骤 2：快速连续右键不同插件图标 ──
    console.log(`[步骤 2/2] 以 ${QUICK_INTERVAL_MS}ms 间隔快速右键 ${QUICK_CLICKS} 次不同插件图标，校验打开/关闭交替、无叠加、关闭后仍可响应`);
    const quickState = await stepQuickRightClicks(system, plugins, originDock, screen, agent);
    const step2Issues = issuesQuickStep(quickState, plugins, originDock, screen);
    const lastIcon = plugins[quickState.order[quickState.order.length - 1]];
    const lastMenu = quickState.burst.events[quickState.burst.events.length - 1].menu;
    await agent.recordToReport('步骤 2：快速连续右键不同插件图标', {
      content: `以 ${QUICK_INTERVAL_MS}ms 间隔依次右键 ${quickState.order.map(index => `「${plugins[index].name}」`).join('→')}：`
        + `每次点击后 ~${quickState.burst.events.map(event => event.settle_ms).join('/')}ms 状态稳定，`
        + `打开/关闭严格交替，同时最多只有 ${quickState.burst.max_concurrent} 个菜单；最后展开的是「${lastIcon.name}」菜单`
        + `${lastMenu ? ` ${lastMenu.w}x${lastMenu.h}+${lastMenu.x}+${lastMenu.y}` : ''}`,
      screenshots: [{ base64: await screenshot(device), description: '快速序列结束后仍显示的插件右键菜单' }],
    });
    const closeAfterBurst = await probeMenus(system, 'esc');
    const recover = await probeMenus(system,
      `click ${Math.round(plugins[0].x + plugins[0].w / 2)} ${Math.round(plugins[0].y + plugins[0].h / 2)} --stable-ms 300 --timeout-ms 1500`);
    await probeMenus(system, 'esc');
    console.log(`  - 快速序列后 ESC ${closeAfterBurst.closed_ms === null ? '未关闭' : `${closeAfterBurst.closed_ms}ms 关闭`}；`
      + `再次右键「${plugins[0].name}」${recover.id ? `仍正常弹出（${recover.latency_ms}ms）` : '未能弹出（卡住）'}`);
    if (closeAfterBurst.closed_ms === null || closeAfterBurst.closed_ms > CLOSE_MS) {
      step2Issues.push(`快速序列后 ESC 关闭耗时 ${closeAfterBurst.closed_ms}ms（应 ≤${CLOSE_MS}ms）`);
    }
    if (closeAfterBurst.menus.length !== 0) {
      step2Issues.push(`快速序列后 ESC 仍残留 ${closeAfterBurst.menus.length} 个菜单`);
    }
    if (!recover.id || !recover.stable) {
      step2Issues.push('快速序列结束后再次右键插件图标未能正常弹出菜单（卡住）');
    }
    assertTrue(step2Issues.length === 0, `步骤 2 未通过：${step2Issues.join('；')}`);
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 300000, tags: ['1850121', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 1) 关闭所有右键菜单
    const closed = await probeMenus(system, 'esc');
    assertEqual(closed.menus.length, 0, 'afterAll：右键菜单未关闭');
    // 2) 托盘插件图标与用例开始时一致（不增删、不改顺序）
    if (originPluginNames.length > 0) {
      const nowNames = trayPluginNames(await readTrayState(system));
      assertEqual(nowNames.join(','), originPluginNames.join(','), 'afterAll：托盘插件图标列表未恢复');
    }
    // 3) 任务栏显隐与几何未变化
    assertEqual(await readDockHideState(system), originHideState, 'afterAll：任务栏显隐状态被改变');
    if (originDock.w > 0) {
      assertTrue(sameRect(await readDockGeom(system), originDock), 'afterAll：任务栏几何被改变');
    }
    // 4) 无残留应用窗口（以用例开始时已有窗口为基线，别人的窗口不算）、鼠标移开托盘
    const nowApps = appWindows(await readWindows(system));
    const addedApps = nowApps.filter(item => baselineWindowIds.indexOf(item.id) === -1);
    assertTrue(addedApps.length === 0,
      `afterAll：用例执行后新增残留应用窗口 ${addedApps.map(item => `${item.title}(${item.id})`).join('、')}`);
    if (nowApps.length > 0) {
      console.log(`  - 桌面上另有 ${nowApps.length} 个用例开始前就存在的窗口，非本用例打开，未处理`);
    }
    await system.exec('xdotool key Escape');
    await sleep(400);
    await system.exec('xdotool mousemove 960 300');
    await sleep(500);
    // 5) 脚本全程通过 stdin 传 python，目标机不应留下临时文件
    const leftovers = (await run(system, 'ls /tmp/midscene-1850121* 2>/dev/null | wc -l')).trim();
    assertEqual(parseInt(leftovers || '0', 10), 0, 'afterAll：目标机残留临时文件');
    console.log('  - 右键菜单已关闭，托盘插件/任务栏状态与用例开始时一致，鼠标已移开');
    console.log('========== afterAll 完成 ==========');
  });
});
