/**
 * 用例 PMSID: 1502415
 * 用例标题: 【任务栏】【固定区域】最右侧区域驻留插件全部移除后展示效果
 * 来源用例: 1260795 #3
 * 生成时间: 2026-10-30
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1502415.html
// 被测对象：任务栏最右侧固定区域的“时间”插件 + 控制中心-个性化-桌面和任务栏-插件区域。
// 定位策略（无障碍优先、AI 兜底）：
//   1. 任务栏（accessibleName=org.deepin.dde-shell）的 “Dock Right Area” 子树在 AT-SPI 中
//      暴露了稳定的插件节点名（时间/关机/网络/小U同学 等），因此“时间插件在不在任务栏”用
//      dogtail 的 VISIBLE + SHOWING 状态做确定性判断，不靠视觉猜测。
//   2. 控制中心-个性化页面是自绘列表，行内控件没有可读 accessibleName（inspect 显示
//      均为 unnamed list item），按适配器规则降级为 AI 定位与 AI 断言。
// 环境约束：
//   1. 任务栏为智能隐藏模式，控制中心窗口贴住屏幕底边时任务栏会自动收起，因此每次观察任务栏前
//      先把指针移到屏幕底边唤出任务栏，再用 AT-SPI SHOWING 轮询确认，不使用固定 sleep 作为主同步。
//   2. 测试机上可能残留“安全中心”“修改密码”等其它应用窗口，会遮挡控制中心页面导致视觉定位失败，
//      用例开始前先做一次残留窗口清理，并在每次控制中心页面操作前把控制中心窗口激活到最前；
//      控制中心自绘页面点击链路失败时，用控制中心自身的 D-Bus 页面接口兜底定位到插件区域页面，
//      页面正确性仍由 AI 断言校验，不因为兜底而放宽业务断言。

const DOCK_APP = 'org.deepin.dde-shell';
const DOCK_RIGHT_AREA = 'Dock Right Area';
const TIME_PLUGIN = '时间';

const PLUGIN_AREA_TITLE = '插件区域';
const PLUGIN_PAGE_BREADCRUMB = '个性化 / 桌面和任务栏 / 插件区域';

/** 读取屏幕分辨率，用于把指针移到屏幕底边唤出智能隐藏的任务栏 */
async function screenSize(system) {
  try {
    const res = await system.exec("xdpyinfo | awk '/dimensions:/ {print $2; exit}'");
    const match = (res.stdout || '').trim().match(/(\d+)x(\d+)/);
    if (match) {
      return { width: Number(match[1]), height: Number(match[2]) };
    }
  } catch (error) {
    console.log('读取屏幕分辨率失败，按 1920x1080 处理: ' + error);
  }
  return { width: 1920, height: 1080 };
}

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

/** 任务栏是否已显示：优先以“显示桌面”按钮的 SHOWING 状态为准，未暴露节点时回退窗口几何 */
async function isDockVisible(dogtail, system = null) {
  try {
    const nodes = await dogtail.findAppChildren(DOCK_APP, '显示桌面', {
      exact: true,
      onlyVisible: false,
      timeoutMs: 3000,
    });
    if (nodes && nodes.length > 0) {
      return (nodes[0].states || []).includes('SHOWING');
    }
    // 部分 dde-shell 版本（如 2.0.60）不向 AT-SPI 暴露任务栏插件节点，
    // 此时用窗口几何兜底：任务栏窗口贴在屏幕底部即视为已显示
    console.log('任务栏未暴露 AT-SPI 插件节点，改用窗口几何判断');
  } catch (error) {
    console.log('读取任务栏 AT-SPI 节点失败，改用窗口几何判断: ' + error);
  }
  return system ? await isDockWindowOnScreen(system) : false;
}

/**
 * 唤出任务栏：任务栏为智能隐藏，把指针移到屏幕底边中部即可唤出。
 * 这是系统唤出动作，不是控件定位；是否成功以 AT-SPI SHOWING 为准，
 * 未暴露插件节点时回退窗口几何判断（否则 dde-shell 2.0.60 上永远判定失败）。
 */
async function revealDock(dogtail, device, system, timeoutMs = 20000) {
  const { width, height } = await screenSize(system);
  const pc = device.getPCService();
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (await isDockVisible(dogtail, system)) {
      return true;
    }
    if (Date.now() > deadline) {
      return false;
    }
    await pc.mouse.move([{ x: Math.round(width / 2), y: height - 4 }]);
  }
}

/** 列出任务栏右侧固定区域中处于 SHOWING 状态的插件名（AT-SPI，确定性） */
async function listShowingRightAreaPlugins(dogtail) {
  const nodes = await dogtail.findAppChildren(DOCK_APP, '', {
    role: 'filler',
    underAncestorNameIncludes: DOCK_RIGHT_AREA,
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

/**
 * AI 视觉判定：任务栏最右侧固定区域当前是否显示“时间”插件。
 * 仅在任务栏插件项没有暴露无障碍名（部分 DDE 构建，如 dde-shell 2.0.60）时作为降级定位使用，
 * 业务预期不变：取消勾选后时间图标应消失、其余图标应正常显示。
 */
async function aiTimePluginVisible(agent) {
  return agent.aiBoolean(
    '屏幕最底部任务栏的最右侧固定区域中当前显示了“时间”插件：该区域能看到时钟文字，上方一行是当前时间（时:分），下方一行是当前日期（年/月/日）。注意：桌面上的日历/日期类图标不属于任务栏，不要计入',
  );
}

const PLUGIN_PAGE_CONDITION = `控制中心窗口显示“${PLUGIN_PAGE_BREADCRUMB}”页面：顶部面包屑为“${PLUGIN_PAGE_BREADCRUMB}”，右侧页面标题为“${PLUGIN_AREA_TITLE}”，副标题为“选择显示在任务栏插件区域的图标”，列表中可见“时间”这一项`;

/** 把控制中心窗口激活到最前，避免残留窗口遮挡页面；失败忽略，不阻塞用例 */
async function focusControlCenter(system) {
  try {
    await system.exec('wmctrl -a 控制中心');
  } catch (error) {
    console.log('激活控制中心窗口失败（忽略）: ' + error);
  }
}

/** 关闭可能遮挡控制中心页面的残留窗口（安全中心、修改密码弹窗）；失败忽略，不阻塞用例 */
async function closeBlockingWindows(system) {
  for (const title of ['安全中心', '修改密码']) {
    try {
      await system.exec(`wmctrl -c ${title}`);
      console.log(`环境清理: 已请求关闭残留窗口「${title}」`);
    } catch (error) {
      console.log(`环境清理: 关闭残留窗口「${title}」失败（忽略）: ` + error);
    }
  }
}

/** 用控制中心自身的 D-Bus 页面接口直接打开插件区域页面（确定性兜底导航） */
async function showPluginAreaPageByDBus(system) {
  await system.exec(
    'busctl --user call org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1 ShowPage s personalization/dock/pluginArea',
  );
}

/**
 * 打开控制中心并进入 个性化 → 桌面和任务栏 → 插件区域。
 * 主链路按真实用户点击路径走 AI 定位；被残留窗口遮挡等原因导致点击链路失败时，
 * 用控制中心 D-Bus 页面接口兜底定位，页面正确性仍由 AI 断言校验。
 */
async function openPluginAreaPage(uos, agent, system) {
  await uos.openApp('控制中心', 2000, 20000, true);
  await focusControlCenter(system);
  try {
    await agent.aiWaitFor('控制中心窗口已打开，左侧显示导航菜单（系统、网络、个性化、账户、系统更新等）', {
      timeoutMs: 30000,
    });
    await focusControlCenter(system);
    await agent.aiTap('控制中心左侧导航栏中的“个性化”菜单项', { deepThink: true });
    await agent.aiWaitFor('控制中心导航栏显示“个性化”，右侧列表中出现“桌面和任务栏”菜单项', { timeoutMs: 20000 });
    await focusControlCenter(system);
    await agent.aiTap('控制中心右侧列表中的“桌面和任务栏”菜单项', { deepThink: true });
    await agent.aiWaitFor('控制中心导航栏显示“个性化 / 桌面和任务栏”，右侧列表中出现“插件区域”菜单项', { timeoutMs: 20000 });
    await focusControlCenter(system);
    await agent.aiTap('控制中心右侧列表中的“插件区域”菜单项', { deepThink: true });
    await agent.aiWaitFor(PLUGIN_PAGE_CONDITION, { timeoutMs: 20000 });
  } catch (error) {
    console.log('控制中心点击链路未到达插件区域页面，改用页面接口兜底: ' + error);
    await showPluginAreaPageByDBus(system);
    await focusControlCenter(system);
    await agent.aiWaitFor(PLUGIN_PAGE_CONDITION, { timeoutMs: 30000 });
  }
}

/**
 * 在控制中心“插件区域”列表中定位“时间”行的开关按钮（确定性，替代 AI 点击小圆点）。
 * 控制中心把每个插件行暴露为 [list item] → [label]“时间” + [button]<CHECKED>，
 * 因此先按文案找到行标签，再取与该行同一水平线上的按钮，即为该行的开关。
 */
async function findTimePluginSwitch(dogtail) {
  try {
    // 不加 role 过滤：不同版本对 label 角色的命名不一致，按文案精确匹配更稳
    const labels = await dogtail.findAppChildren('dde-control-center', '时间', {
      exact: true,
      onlyVisible: false,
      timeoutMs: 5000,
    });
    const labelNode = (labels || []).find((node) => node && node.bounds);
    console.log(`AT-SPI 匹配“时间”标签节点数=${(labels || []).length}`);
    if (!labelNode) {
      return null;
    }
    const labelBounds = labelNode.bounds;
    const labelCenterY = labelBounds.y + labelBounds.height / 2;
    const buttons = await dogtail.findAppChildren('dde-control-center', '', {
      role: 'button',
      onlyVisible: false,
      timeoutMs: 5000,
    });
    const tolerance = Math.max(labelBounds.height, 14);
    return (buttons || []).find((node) => {
      const bounds = node && node.bounds;
      if (!bounds) {
        return false;
      }
      return Math.abs(bounds.y + bounds.height / 2 - labelCenterY) <= tolerance;
    }) || null;
  } catch (error) {
    console.log('AT-SPI 定位“时间”开关失败: ' + error);
    return null;
  }
}

/** 读取“时间”项开关的勾选状态：优先读 AT-SPI 按钮的 CHECKED 状态，读不到再走 AI 兜底 */
async function isTimePluginChecked(dogtail, agent) {
  const node = await findTimePluginSwitch(dogtail);
  if (node) {
    return (node.states || []).includes('CHECKED');
  }
  return agent.aiBoolean(
    '控制中心“插件区域”列表中“时间”这一项所在行最右侧的圆形开关当前处于勾选状态（蓝色实心圆），而不是未勾选的灰色空心圆',
  );
}

/** 点击“时间”项的开关：优先按 AT-SPI 按钮中心确定性点击，失败再降级为 AI 点击 */
async function tapTimePluginSwitch(dogtail, device, agent) {
  const node = await findTimePluginSwitch(dogtail);
  if (node && node.bounds) {
    const pcService = device.getPCService();
    if (pcService && pcService.mouse && typeof pcService.mouse.click === 'function') {
      const point = {
        x: Math.round(node.bounds.x + node.bounds.width / 2),
        y: Math.round(node.bounds.y + node.bounds.height / 2),
      };
      console.log(`按 AT-SPI 坐标点击“时间”开关: (${point.x}, ${point.y})`);
      await pcService.mouse.move([point]);
      await new Promise((resolve) => setTimeout(resolve, 600));
      await pcService.mouse.click(0);
      return;
    }
  }
  console.log('AT-SPI 未定位到“时间”开关，降级为 AI 点击');
  await agent.aiTap('控制中心“插件区域”列表中“时间”这一项所在行最右侧的圆形开关按钮', { deepThink: true });
}

/** 等待“时间”项开关进入目标状态（轮询判定，替代固定 sleep） */
async function waitTimePluginChecked(dogtail, agent, expected, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    let current = false;
    try {
      current = await isTimePluginChecked(dogtail, agent);
    } catch (error) {
      console.log('读取“时间”开关状态失败，稍后重试: ' + error);
    }
    if (current === expected) {
      return true;
    }
    if (Date.now() > deadline) {
      return false;
    }
  }
}

/**
 * 控制中心窗口是否仍在窗口列表中。
 * 用 wmctrl 读窗口列表（按 WM_CLASS 与标题双匹配），比"任务栏是否出现"更能反映控制中心是否真的收起。
 */
async function isControlCenterWindowOpen(system) {
  try {
    const res = await system.exec('wmctrl -lx | grep -Ei "control-center|控制中心" | head -1');
    return String(res.stdout || '').trim().length > 0;
  } catch (error) {
    // 查询失败无法判定时按"仍存在"处理，宁可多重试一次也不让后续断言取景错误
    console.log('查询控制中心窗口状态失败（按仍存在处理）: ' + error);
    return true;
  }
}

/** 确定性地关闭控制中心窗口，并轮询确认其已从窗口列表消失；返回是否已收起。 */
async function closeControlCenterWindow(system, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await isControlCenterWindowOpen(system))) {
      return true;
    }
    try {
      await system.exec('wmctrl -lx | grep -Ei "control-center|控制中心" | head -1 | awk \'{print $1}\' | xargs -r -I{} wmctrl -i -c {}');
    } catch (error) {
      console.log('请求关闭控制中心窗口失败（忽略，继续重试）: ' + error);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return !(await isControlCenterWindowOpen(system));
}

async function hideControlCenter(agent, uos, device, dogtail, system) {
  // 1) 优先用窗口管理接口确定性收起控制中心。
  //    原实现只校验"任务栏是否出现"，控制中心仍在前台遮挡桌面时也会判定成功，
  //    导致后面两条视觉断言截到的是控制中心的插件区域配置页面（取景错误）。
  console.log('收起控制中心: 先用窗口管理接口确定性关闭');
  let closed = await closeControlCenterWindow(system);
  console.log('收起控制中心: 控制中心是否已关闭 = ' + closed);

  // 2) 兜底：点击桌面空白区域（控制中心点击外部即收起）
  if (!closed) {
    try {
      await agent.aiTap('桌面上未被窗口和桌面图标覆盖的空白区域（例如屏幕最右侧的空白壁纸处）', { deepThink: true });
    } catch (error) {
      console.log('点击桌面空白区域收起控制中心失败，改用关闭当前窗口: ' + error);
      await uos.closeCurrentWindow();
    }
    closed = await closeControlCenterWindow(system);
    console.log('收起控制中心: 点击桌面空白区域后是否已关闭 = ' + closed);
  }

  // 3) 最后兜底：关闭当前窗口
  if (!closed) {
    await uos.closeCurrentWindow();
    closed = await closeControlCenterWindow(system);
    console.log('收起控制中心: 关闭当前窗口后是否已关闭 = ' + closed);
  }

  // 4) 任务栏需可见才能检查右侧固定区域；控制中心未收起时任务栏检查没有意义
  const dockVisible = await revealDock(dogtail, device, system, 10000);
  console.log('收起控制中心: 任务栏是否可见 = ' + dockVisible);
  return closed && dockVisible;
}

describe('1502415-【任务栏】【固定区域】最右侧区域驻留插件全部移除后展示效果', () => {
  beforeAll(async ({ device, uos, system, dogtail }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await revealDock(dogtail, device, system, 20000);
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
  });

  test('1502415-【任务栏】【固定区域】最右侧区域驻留插件全部移除后展示效果', async ({ device, agent, uos, system, dogtail }) => {
    // ── 前置：确保任务栏右侧固定区域已显示“时间”插件（用例前置条件：系统运行正常）──────
    console.log('前置: 清理可能遮挡控制中心页面的残留窗口');
    await closeBlockingWindows(system);

    console.log('前置: 确认任务栏右侧固定区域已显示“时间”插件');
    assertTrue(await revealDock(dogtail, device, system, 20000), '前置条件：任务栏应可正常显示');

    let pluginsBefore = await listShowingRightAreaPlugins(dogtail);
    // 无障碍名可用时用 AT-SPI 确定性判定；任务栏插件项未暴露 AccessibleName 时降级为 AI 视觉判定
    const useDockNames = pluginsBefore.length > 0;
    console.log(
      '前置: 任务栏右侧固定区域当前可见插件 = ' + JSON.stringify(pluginsBefore) + '（插件无障碍名可用=' + useDockNames + '）',
    );
    let timePluginOnTaskbar = useDockNames ? pluginsBefore.indexOf(TIME_PLUGIN) !== -1 : await aiTimePluginVisible(agent);
    if (!timePluginOnTaskbar) {
      console.log('前置: 任务栏未显示“时间”插件，先在控制中心插件区域勾选它');
      await openPluginAreaPage(uos, agent, system);
      await focusControlCenter(system);
      if (!(await isTimePluginChecked(dogtail, agent))) {
        await tapTimePluginSwitch(dogtail, device, agent);
      }
      assertTrue(await waitTimePluginChecked(dogtail, agent, true, 15000), '前置条件：应能勾选“时间”插件');
      assertTrue(await hideControlCenter(agent, uos, device, dogtail, system), '前置条件：应收起控制中心并显示任务栏');
      if (useDockNames) {
        pluginsBefore = await listShowingRightAreaPlugins(dogtail);
        timePluginOnTaskbar = pluginsBefore.indexOf(TIME_PLUGIN) !== -1;
      } else {
        timePluginOnTaskbar = await aiTimePluginVisible(agent);
      }
    }
    assertTrue(
      timePluginOnTaskbar,
      useDockNames
        ? '前置条件：任务栏右侧固定区域应显示“时间”插件，当前可见插件 ' + JSON.stringify(pluginsBefore)
        : '前置条件：任务栏右侧固定区域应显示“时间”插件（AI 视觉判定）',
    );

    // 步骤前状态：任务栏最右侧固定区域显示时间插件（时间文字 + 日期）
    await agent.aiAssert(
      '屏幕最底部任务栏的最右侧固定区域显示了“时间”插件：该区域能看到时钟文字，上方一行是当前时间（时:分），下方一行是当前日期（年/月/日）。注意：桌面上的日历/日期类图标不属于任务栏，不要计入',
    );
    await agent.logScreenshot('步骤前-任务栏右侧固定区域显示时间插件');

    // ── 步骤 1：从控制中心-个性化-任务栏的插件区域中，取消勾选“时间”项 ──────────────
    console.log('步骤 1: 打开控制中心 → 个性化 → 桌面和任务栏 → 插件区域，取消勾选“时间”');
    await openPluginAreaPage(uos, agent, system);
    await focusControlCenter(system);
    await agent.aiAssert('控制中心“插件区域”列表中“时间”这一项存在，且其开关处于勾选状态（蓝色实心圆）');
    await agent.logScreenshot('步骤1-进入插件区域页面');

    await tapTimePluginSwitch(dogtail, device, agent);

    // 取消勾选后立即校验开关已关闭（即时生效的界面反馈）
    assertTrue(await waitTimePluginChecked(dogtail, agent, false, 15000), '取消勾选后“时间”开关应立即变为未勾选状态');
    await agent.logScreenshot('步骤1-取消勾选时间项后');

    // ── 预期：最右侧的“时间”图标即时消失，最右侧固定区域显示剩余图标正常 ────────────
    console.log('预期: 检查任务栏最右侧固定区域的“时间”图标已消失，剩余图标显示正常');
    assertTrue(await hideControlCenter(agent, uos, device, dogtail, system), '应收起控制中心并显示任务栏以检查任务栏效果');

    if (useDockNames) {
      // AT-SPI 确定性校验：任务栏右侧固定区域的“时间”插件不再显示
      const timeNode = await dogtail.findAppChildren(DOCK_APP, TIME_PLUGIN, {
        exact: true,
        onlyVisible: false,
        timeoutMs: 5000,
      });
      assertTrue(timeNode && timeNode.length > 0, '应能在任务栏 AT-SPI 树中找到“时间”插件节点');
      const timeStates = timeNode[0].states || [];
      console.log('预期: “时间”插件节点状态 = ' + timeStates.join(', '));
      assertTrue(!timeStates.includes('SHOWING'), '取消勾选后“时间”插件应不再显示在任务栏右侧固定区域');

      const pluginsAfter = await listShowingRightAreaPlugins(dogtail);
      console.log('预期: 取消勾选后任务栏右侧固定区域可见插件 = ' + JSON.stringify(pluginsAfter));
      const removed = pluginsBefore.filter((name) => pluginsAfter.indexOf(name) === -1);
      assertEqual(removed.join('、'), TIME_PLUGIN, '取消勾选后应只有“时间”插件从任务栏右侧固定区域消失');
      assertTrue(pluginsAfter.length >= 1, '任务栏最右侧固定区域应仍显示剩余图标，当前剩余 ' + JSON.stringify(pluginsAfter));
    } else {
      // 任务栏插件项未暴露无障碍名（如 dde-shell 2.0.60），按适配器定位策略降级为 AI 视觉判定
      console.log('预期: 任务栏插件未暴露无障碍名，改用 AI 视觉判定“时间”插件是否消失');
      assertTrue(
        !(await aiTimePluginVisible(agent)),
        '取消勾选后“时间”插件应不再显示在任务栏右侧固定区域（AI 视觉判定）',
      );
    }

    // 视觉校验：时间文字消失 + 剩余图标正常显示
    await agent.aiAssert(
      '屏幕最底部任务栏的最右侧固定区域不再显示“时间”插件：该区域看不到时钟的时间文字（时:分）与日期文字（年/月/日），只剩其它插件图标（如网络、声音、关机等）。注意：桌面上的图标不计入任务栏',
    );
    await agent.aiAssert('任务栏右侧固定区域仍正常显示其余插件图标：图标完整可见、排列正常，没有出现图标缺失或错位');
    await agent.logScreenshot('预期-取消勾选时间后任务栏右侧固定区域剩余图标正常');
  }, { timeout: 600000, tags: ['1502415', 'level4', 'taskbar', 'tray'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ device, agent, uos, system, dogtail }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    // 还原环境：重新勾选“时间”插件并确认任务栏恢复显示（尽力而为，失败不影响用例结论）
    try {
      await revealDock(dogtail, device, system, 15000);
      const visiblePlugins = await listShowingRightAreaPlugins(dogtail);
      const useDockNamesInCleanup = visiblePlugins.length > 0;
      const timeVisibleOnTaskbar = useDockNamesInCleanup
        ? visiblePlugins.indexOf(TIME_PLUGIN) !== -1
        : await aiTimePluginVisible(agent);
      if (!timeVisibleOnTaskbar) {
        await openPluginAreaPage(uos, agent, system);
        await focusControlCenter(system);
        if (!(await isTimePluginChecked(dogtail, agent))) {
          await tapTimePluginSwitch(dogtail, device, agent);
        }
        const restored = await waitTimePluginChecked(dogtail, agent, true, 15000);
        console.log('还原: 重新勾选“时间”插件结果 = ' + restored);
        await hideControlCenter(agent, uos, device, dogtail, system);
        const plugins = await listShowingRightAreaPlugins(dogtail);
        console.log('还原: 任务栏右侧固定区域可见插件 = ' + JSON.stringify(plugins));
      }
    } catch (error) {
      console.log('还原“时间”插件失败，请人工确认任务栏状态: ' + error);
    }
    await device.pressKey('Escape');
    await uos.showDesktop();
  });
});
