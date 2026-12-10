/**
 * 用例 PMSID: 1986019
 * 用例标题: 【任务栏】【托盘区域】深色外观下，各插件图标展示效果
 * 生成时间: 2026-11-27 17:00:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：【第二轮】统信桌面操作系统V25-【2026Q4】【midscene用例转化】系统应用测试部2026年Q4用例转化--熊林辉-用例.json
// 前置条件：任务栏托盘区域，已勾选了所有的插件项显示了所有的插件图标，包括网络，蓝牙，亮度，剪贴板等
// 步骤：
//   1. 打开控制中心-个性化界面，设置外观为深色
//   2. 观察任务栏托盘区域所有的插件图标展示
// 预期：
//   1. 设置成功，即时生效
//   2. 都更新为深色效果（相对图标都是白色的），风格和大小相对一致，显示正常
//
// 执行结构（前置的界面操作必须放在 test 内，保证 HTML 报告录制到内容）：
//   前置准备：显示桌面 → 勾选全部插件项 → 切到浅色基线 → 采集基线条带像素，逐段 recordToReport 截图留证；
//   步骤 1 → 确定性 assertTrue（主题 + 条带变暗 + ≤6s 即时生效）+ aiAssert（个性化页显示深色）；
//   步骤 2 → 确定性 assertTrue（插件勾选集不变 + 条带极性 + 图标簇数量/位置漂移）+ aiAssert（托盘图标展示正常）。
//   AI 断言带一次重试，避免单次识别抖动把确定性用例判红；前置/动作失败一律 throw，不占用步骤断言。
// 判定数据：common/dock_appearance_stats.py 统计真实像素（深色：背景暗、图标亮），AI 断言只做视觉佐证。
// 环境约束：
//   * --remote 时 helper 以 Base64 经 stdin 喂给目标机 python3，不落临时文件；报告放大图走 image2pipe；
//   * afterAll 必须恢复系统外观与插件勾选状态并断言校验，同时确保快捷面板/控制中心无残留。

describe('1986019-【任务栏】【托盘区域】深色外观下，各插件图标展示效果', () => {
  const fs = require('fs');
  const caseDir = process.env.TESTCASE_DIR;
  const APPEARANCE_BUS = 'org.deepin.dde.Appearance1 /org/deepin/dde/Appearance1 org.deepin.dde.Appearance1';
  const DOCK_BUS = 'org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1';
  const CC_BUS = 'org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 org.deepin.dde.ControlCenter1';

  const STATS_B64 = Buffer.from(
    fs.readFileSync(`${caseDir}midscene_dde/common/dock_appearance_stats.py`, 'utf8'), 'utf8').toString('base64');

  const TARGET = 'dark';
  const TARGET_CN = '深色';
  const ICON_CN = '白色';
  const OPPOSITE_CN = '浅色';
  // 明暗翻转容差：浅色要求亮度上升、深色要求亮度下降，均以 40 为最小可辨差异
  const LUM_DELTA = 40;
  const FLIP_CN = TARGET === 'dark' ? '变暗' : '变亮';
  const BG_REL = TARGET === 'dark' ? '亮于' : '暗于';

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  // 前置/动作失败直接抛出，不与"步骤断言"混在一起
  const fail = message => {
    throw new Error(message);
  };

  // 每个步骤一条 aiAssert：识别抖动时重试一次，仍失败才让用例判红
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

  // ── 主题读取/设置 ────────────────────────────────────────────────
  const readTheme = async system => {
    const out = await system.exec(`busctl --user get-property ${APPEARANCE_BUS} GlobalTheme`);
    const matched = String(out.stdout || '').match(/"([^"]+)"/);
    return matched ? matched[1] : String(out.stdout || '').trim();
  };

  const setTheme = async (system, value) => {
    await system.exec(`busctl --user call ${APPEARANCE_BUS} Set "ss" "globaltheme" "${value}"`);
  };

  const themeFamily = theme => String(theme || '').split('.')[0] || 'origin';
  const themeVariant = theme => (String(theme || '').indexOf('.dark') !== -1 ? 'dark' : 'light');
  const themeValue = (theme, variant) => `${themeFamily(theme)}.${variant}`;

  // ── Dock1 插件项 ────────────────────────────────────────────────
  const readPlugins = async system => {
    const raw = String((await system.exec(`busctl --user call ${DOCK_BUS} plugins`)).stdout || '');
    const pattern = /"([^"]+)"\s+"[^"]*"\s+"([^"]+)"\s+"([^"]+)"\s+"[^"]*"\s+(true|false)/g;
    const items = [];
    let matched = pattern.exec(raw);
    while (matched !== null) {
      items.push({ name: matched[1], itemKey: matched[2], visible: matched[4] === 'true' });
      matched = pattern.exec(raw);
    }
    if (items.length === 0) {
      fail(`环境异常：Dock1.plugins() 解析失败（原文 ${raw.slice(0, 200)}）`);
    }
    return items;
  };

  const setPluginVisible = async (system, itemKey, visible) => {
    await system.exec(`busctl --user call ${DOCK_BUS} setItemOnDock ssb 'Dock_Quick_Plugins' ${itemKey} ${visible ? 'true' : 'false'}`);
    await sleep(350);
  };

  // ── 任务栏几何 / 像素统计 ─────────────────────────────────────────
  const readDockGeom = async system => {
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map(item => item.trim()).filter(Boolean);
    if (ids.length === 0) {
      fail('环境异常：未找到任务栏窗口（org.deepin.ds.dock）');
    }
    const geo = String((await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`)).stdout || '');
    const grab = key => {
      const matched = geo.match(new RegExp(`^${key}=(-?\\d+)$`, 'm'));
      return matched ? parseInt(matched[1], 10) : NaN;
    };
    const geom = { x: grab('X'), y: grab('Y'), width: grab('WIDTH'), height: grab('HEIGHT') };
    if (Number.isNaN(geom.width) || geom.width <= 0 || Number.isNaN(geom.y)) {
      fail('环境异常：任务栏几何解析失败');
    }
    return geom;
  };

  // 任务栏插件区采样窗口：右侧 28%（应用图标全在左侧，托盘/插件图标在右侧）
  const trayRegion = dock => {
    const x = dock.x + Math.floor(dock.width * 0.72);
    return { x, y: dock.y, w: dock.width - (x - dock.x), h: dock.height };
  };

  const readStats = async (system, region) => {
    const out = await system.exec(
      `printf %s '${STATS_B64}' | base64 -d | python3 - ${region.x} ${region.y} ${region.w} ${region.h} 45 30 2>&1`);
    const text = String(out.stdout || '');
    const line = text.split('\n').map(item => item.trim()).filter(item => item.startsWith('{')).pop();
    if (!line) {
      fail(`像素统计脚本无输出：${text.slice(0, 300)}`);
    }
    return JSON.parse(line);
  };

  // ── 快捷面板：几何 / 定位 / 收起（仅用于清理残留弹层）────────────────
  // 收起态窗口为 10x10，展开态为 330x470，故用尺寸判定
  const readPanelGeom = async system => {
    const found = await system.exec('xdotool search --name "dde-shell/panelpopup"');
    const ids = String(found.stdout || '').split('\n').map(item => item.trim()).filter(Boolean);
    for (const id of ids) {
      const info = String((await system.exec(`xwininfo -id ${id}`)).stdout || '');
      const pick = name => {
        const matched = info.match(new RegExp(`${name}:\\s+(-?\\d+)`));
        return matched ? parseInt(matched[1], 10) : NaN;
      };
      const geom = { x: pick('Absolute upper-left X'), y: pick('Absolute upper-left Y'), w: pick('Width'), h: pick('Height') };
      if (!Number.isNaN(geom.w) && geom.w >= 200 && geom.h >= 250) {
        return geom;
      }
    }
    return null;
  };

  const isPanelViewable = async system => !!await readPanelGeom(system);

  // 托盘"快捷设置"开关：时间日期是最宽的簇（w>=40 且靠右），其左侧紧邻的簇即开关
  const locateQuickPanelToggle = async system => {
    const dock = await readDockGeom(system);
    const stats = await readStats(system, trayRegion(dock));
    const clusters = stats.clusters || [];
    if (clusters.length < 2) {
      fail(`定位快捷设置开关失败：插件区图标簇不足（${clusters.length}）`);
    }
    let datetimeIndex = -1;
    let maxWidth = 0;
    clusters.forEach((item, index) => {
      if (item[1] > maxWidth) {
        maxWidth = item[1];
        datetimeIndex = index;
      }
    });
    if (maxWidth < 40) {
      fail(`定位快捷设置开关失败：未找到时间日期簇（最宽 ${maxWidth}px）`);
    }
    if (datetimeIndex < 1) {
      fail('定位快捷设置开关失败：时间日期左侧没有插件簇');
    }
    const toggle = clusters[datetimeIndex - 1];
    return { x: toggle[0] + Math.floor(toggle[1] / 2), y: dock.y + Math.floor(dock.height / 2) };
  };

  const closeQuickPanel = async system => {
    if (!await readPanelGeom(system)) {
      return;
    }
    // Escape 对快捷面板无效；再点一次「快捷设置」开关最可靠
    if (!togglePoint) {
      togglePoint = await locateQuickPanelToggle(system);
    }
    await system.exec(`xdotool mousemove ${togglePoint.x} ${togglePoint.y} click 1`);
    for (let index = 0; index < 16; index += 1) {
      await sleep(600);
      if (!await readPanelGeom(system)) {
        return;
      }
    }
    fail('快捷面板未能收起（等待约 10s）');
  };

  // ── 控制中心 ────────────────────────────────────────────────────
  // 本机应用窗口由合成器绘制，xwininfo 的 Map State 恒为 IsUnMapped，
  // 故用 WM 客户端列表（wmctrl -l）判定控制中心是否真的打开/关闭。
  const isControlCenterOpen = async system => {
    const out = String((await system.exec('wmctrl -l')).stdout || '');
    return out.split('\n').some(line => line.indexOf('控制中心') !== -1);
  };

  const openPersonalization = async system => {
    await system.exec(`busctl --user call ${CC_BUS} ShowPage s "personalization"`);
    let shown = false;
    for (let index = 0; index < 30; index += 1) {
      shown = await isControlCenterOpen(system);
      if (shown) {
        break;
      }
      await sleep(500);
    }
    if (!shown) {
      fail('步骤 1：控制中心-个性化界面未打开（等待 15s 仍不在窗口列表中）');
    }
    await sleep(1500); // 等页面内容绘制完成
  };

  const closeControlCenter = async system => {
    if (!await isControlCenterOpen(system)) {
      return;
    }
    await system.exec('wmctrl -c "控制中心"');
    for (let index = 0; index < 12; index += 1) {
      await sleep(600);
      if (!await isControlCenterOpen(system)) {
        return;
      }
    }
    fail('控制中心窗口未能关闭');
  };

  // 抓取区域放大图（4x，base64），不落临时文件
  const shotRegionZoom = async (system, region) => {
    const out = await system.exec(`ffmpeg -loglevel error -y -f x11grab -draw_mouse 0 `
      + `-video_size ${region.w}x${region.h} -i :0+${region.x},${region.y} -frames:v 1 `
      + `-vf "scale=iw*4:ih*4:flags=neighbor" -f image2pipe -vcodec png - | base64 -w0`);
    const base64 = String(out.stdout || '').trim();
    if (!base64) {
      fail('区域放大图抓取失败（base64 为空）');
    }
    return base64;
  };

  // ── 明暗翻转判据 ─────────────────────────────────────────────────
  //  任务栏是半透明的，背景亮度随壁纸变化，故不用绝对阈值：
  //   a) 背景相对「相反主题基线」明显变暗/变亮（>=40）；
  //   b) 图标前景亮度极性：浅色=暗于背景的黑色图标，深色=亮于背景的白色图标。
  const isFlipDone = (lum, startLum) => (TARGET === 'dark'
    ? lum <= startLum - LUM_DELTA
    : lum >= startLum + LUM_DELTA);

  const waitDockFlip = async (system, startLum) => {
    const region = trayRegion(await readDockGeom(system));
    let last = null;
    for (let index = 0; index < 40; index += 1) {
      last = await readStats(system, region);
      if (isFlipDone(last.bg_lum, startLum)) {
        return last;
      }
      await sleep(250);
    }
    return last;
  };

  let originTheme = '';
  let originVisible = [];
  let baseDockStats = null;
  let togglePoint = null;

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  test('1986019-【任务栏】【托盘区域】深色外观下，各插件图标展示效果', async ({ device, agent, system }) => {
    console.log('========== 用例执行开始 ==========');

    // ── 前置准备（界面操作全部在 test 内执行，保证 HTML 报告有录制内容）──
    console.log('[前置 1/4] 显示桌面并收起残留的快捷面板');
    const net = await import(`${caseDir}midscene_dde/common/network-common.js`);
    await net.showDesktopSafely({ system });
    await closeQuickPanel(system);
    originTheme = await readTheme(system);
    if (!originTheme) {
      fail('环境异常：无法读取当前 GlobalTheme');
    }
    originVisible = (await readPlugins(system)).map(item => ({ itemKey: item.itemKey, visible: item.visible }));
    await agent.recordToReport('前置 1：桌面就绪', {
      content: `当前系统外观 ${originTheme}；插件项共 ${originVisible.length} 个；快捷面板已收起`,
      screenshots: [{ base64: await device.screenshotBase64(), description: '显示桌面后的初始状态' }],
    });

    console.log('[前置 2/4] 勾选全部插件项（用例前置条件：托盘显示所有插件图标）');
    const uncheckedOrigin = originVisible.filter(item => !item.visible);
    for (const item of uncheckedOrigin) {
      await setPluginVisible(system, item.itemKey, true);
    }
    const afterEnable = await readPlugins(system);
    const stillUnchecked = afterEnable.filter(item => !item.visible);
    if (stillUnchecked.length > 0) {
      fail(`前置：仍有插件项未勾选（${stillUnchecked.map(item => item.name).join('、')}）`);
    }
    console.log(`  - 前置：已勾选全部 ${afterEnable.length} 个插件项（本次补勾 ${uncheckedOrigin.length} 项）`);
    await agent.recordToReport('前置 2：勾选全部插件项', {
      content: `插件项共 ${afterEnable.length} 个，全部处于勾选（visible=true）状态；本次补勾 ${uncheckedOrigin.length} 项`,
      screenshots: [{ base64: await device.screenshotBase64(), description: '托盘显示全部插件图标' }],
    });

    console.log(`[前置 3/4] 切换为${OPPOSITE_CN}外观，作为"即时生效"的对照基线`);
    const opposite = TARGET === 'dark' ? 'light' : 'dark';
    if (themeVariant(originTheme) !== opposite) {
      await setTheme(system, themeValue(originTheme, opposite));
      await sleep(2500);
      const oppositeNow = await readTheme(system);
      if (themeVariant(oppositeNow) !== opposite) {
        fail(`前置：未能切换到${OPPOSITE_CN}基线（实际 ${oppositeNow}）`);
      }
    } else {
      console.log(`  - 当前已是${OPPOSITE_CN}基线，无需切换`);
    }
    await agent.recordToReport(`前置 3：切换为${OPPOSITE_CN}外观基线`, {
      content: `原始主题 ${originTheme}；已处于${OPPOSITE_CN}基线（回读 ${await readTheme(system)}）`,
      screenshots: [{ base64: await device.screenshotBase64(), description: `${OPPOSITE_CN}外观基线` }],
    });

    console.log(`[前置 4/4] 采集${OPPOSITE_CN}基线像素（任务栏托盘条带）`);
    const tray = trayRegion(await readDockGeom(system));
    baseDockStats = await readStats(system, tray);
    console.log(`  - 前置：原始主题 ${originTheme}；${OPPOSITE_CN}基线条带 bg_lum=${baseDockStats.bg_lum}、`
      + `图标簇 ${baseDockStats.cluster_count} 个、前景像素 ${baseDockStats.fg_pixels}`);
    await agent.recordToReport(`前置 4：${OPPOSITE_CN}基线像素采样`, {
      content: `${OPPOSITE_CN}基线：任务栏托盘条带 bg_lum=${baseDockStats.bg_lum}；`
        + `图标簇 ${baseDockStats.cluster_count} 个；前景像素 ${baseDockStats.fg_pixels}`,
      screenshots: [{ base64: await shotRegionZoom(system, tray), description: `${OPPOSITE_CN}基线下的任务栏托盘区域放大图（4x）` }],
    });

    // ── 步骤 1/2：打开控制中心-个性化，设置外观为深色 ──
    console.log(`[步骤 1/2] 打开控制中心-个性化界面，设置外观为${TARGET_CN}`);
    await openPersonalization(system);
    const beforeTheme = await readTheme(system);
    const setAt = Date.now();
    await setTheme(system, themeValue(beforeTheme, TARGET));
    const flipStats = await waitDockFlip(system, baseDockStats.bg_lum);
    const elapsed = Date.now() - setAt;
    const nowTheme = await readTheme(system);

    const step1Issues = [];
    if (themeVariant(nowTheme) !== TARGET) {
      step1Issues.push(`GlobalTheme=${nowTheme}，未切换为${TARGET_CN}`);
    }
    if (!flipStats) {
      step1Issues.push('任务栏像素采集失败');
    } else if (!isFlipDone(flipStats.bg_lum, baseDockStats.bg_lum)) {
      step1Issues.push(`任务栏条带背景亮度 ${baseDockStats.bg_lum} → ${flipStats.bg_lum}，未明显${FLIP_CN}`);
    }
    if (elapsed > 6000) {
      step1Issues.push(`主题切换耗时 ${elapsed}ms，超过 6000ms`);
    }
    assertTrue(step1Issues.length === 0,
      `步骤 1 未通过：${step1Issues.length > 0 ? step1Issues.join('；') : ''}`);

    console.log(`  - 步骤 1：GlobalTheme=${nowTheme}；任务栏背景亮度 ${baseDockStats.bg_lum} → ${flipStats.bg_lum}；`
      + `耗时 ${elapsed}ms（≤6s，即时生效）`);

    const shot1 = await device.screenshotBase64();
    // 步骤 1 的 AI 断言：个性化页面已打开且外观显示为深色
    await aiAssertStable(agent, `控制中心已显示个性化设置页面，且"外观"设置项当前显示为"${TARGET_CN}"`);
    await agent.recordToReport(`步骤 1：控制中心-个性化设置外观为${TARGET_CN}`, {
      content: `GlobalTheme=${nowTheme}；任务栏背景亮度 ${baseDockStats.bg_lum} → ${flipStats.bg_lum}`
        + `（耗时 ${elapsed}ms）；aiAssert：个性化页面已打开且外观显示${TARGET_CN}`,
      screenshots: [{ base64: shot1, description: `控制中心-个性化界面（已切换为${TARGET_CN}）` }],
    });
    await closeControlCenter(system);

    // ── 步骤 2/2：观察任务栏托盘区域所有插件图标展示 ──
    console.log(`[步骤 2/2] 观察任务栏托盘区域所有插件图标在${TARGET_CN}外观下的展示`);
    await sleep(1200); // 等任务栏条带重绘稳定
    const region = trayRegion(await readDockGeom(system));
    const stats = await readStats(system, region);
    const pluginsNow = await readPlugins(system);
    const uncheckedNow = pluginsNow.filter(item => !item.visible);

    // 图标簇位置一致性：右对齐比较（时间日期/小U 是固定锚点，插件图标从右往左排列）
    const centers = list => list.map(item => item[0] + item[1] / 2);
    const before = centers(baseDockStats.clusters || []);
    const after = centers(stats.clusters || []);
    const aligned = Math.min(before.length, after.length);
    let maxShift = 0;
    if (aligned > 0) {
      const tailBefore = before.slice(before.length - aligned);
      const tailAfter = after.slice(after.length - aligned);
      maxShift = Math.max(...tailBefore.map((value, index) => Math.abs(value - tailAfter[index])));
    }
    const countDiff = Math.abs(stats.cluster_count - baseDockStats.cluster_count);
    const iconPolarityOk = TARGET === 'dark'
      ? stats.fg_lum > 128 && stats.contrast > 0
      : stats.fg_lum < 128 && stats.contrast < 0;

    const step2Issues = [];
    if (uncheckedNow.length > 0) {
      step2Issues.push(`有插件项变为未勾选（${uncheckedNow.map(item => item.name).join('、')}）`);
    }
    if (!isFlipDone(stats.bg_lum, baseDockStats.bg_lum)) {
      step2Issues.push(`条带背景亮度 ${baseDockStats.bg_lum} → ${stats.bg_lum}，未明显${FLIP_CN}`);
    }
    if (!iconPolarityOk) {
      step2Issues.push(`图标前景亮度 ${stats.fg_lum}、对比 ${stats.contrast}，不是${BG_REL}背景的${ICON_CN}图标`);
    }
    if (stats.fg_pixels <= 500) {
      step2Issues.push(`前景（图标/文字）像素仅 ${stats.fg_pixels}，插件图标未正常显示`);
    }
    if (stats.cluster_count < 8) {
      step2Issues.push(`图标簇数量偏少（${stats.cluster_count}），插件图标未全部显示`);
    }
    if (countDiff > 2) {
      step2Issues.push(`图标簇数量差异过大（切换前 ${baseDockStats.cluster_count}、切换后 ${stats.cluster_count}），超出 ±2 抖动范围`);
    }
    if (aligned === 0) {
      step2Issues.push('图标簇为空，无法比对位置一致性');
    } else if (maxShift > 10) {
      step2Issues.push(`图标位置漂移 ${maxShift}px，超过 10px 容差`);
    }
    assertTrue(step2Issues.length === 0,
      `步骤 2 未通过：${step2Issues.length > 0 ? step2Issues.join('；') : ''}`);

    console.log(`  - 步骤 2：条带 bg_lum ${baseDockStats.bg_lum} → ${stats.bg_lum}；`
      + `图标前景亮度 ${stats.fg_lum}（对比 ${stats.contrast}）、前景像素 ${stats.fg_pixels}；`
      + `插件项 ${pluginsNow.length} 个全部勾选；图标簇 ${stats.cluster_count} 个（切换前 ${baseDockStats.cluster_count}），`
      + `最大位置漂移 ${maxShift}px`);

    const reportShot = await device.screenshotBase64();
    const reportZoom = await shotRegionZoom(system, region);
    // 步骤 2 的 AI 断言：托盘图标可见、排列整齐、风格统一
    // 注：小U/网络等图标本身带品牌色，不能用"都是白色"这类绝对表述（AI 会正确判否），
    //     图标与背景的明暗极性由 dock_appearance_stats.py 的像素判据保证。
    await aiAssertStable(agent,
      `任务栏整体为${TARGET_CN}背景，右侧托盘区域显示多个插件图标与时间日期，图标清晰可见、排列整齐、大小相对一致、显示正常`);
    await agent.recordToReport(`步骤 2：${TARGET_CN}外观下任务栏托盘区域各插件图标展示`, {
      content: `条带背景亮度 ${stats.bg_lum}（bg=${stats.bg.join(',')}），图标前景亮度 ${stats.fg_lum}，对比 ${stats.contrast}，`
        + `前景像素 ${stats.fg_pixels}；插件项 ${pluginsNow.length} 个全部勾选；图标簇 ${stats.cluster_count} 个`
        + `（切换前 ${baseDockStats.cluster_count}），最大漂移 ${maxShift}px；aiAssert：托盘图标展示正常`,
      screenshots: [
        { base64: reportZoom, description: '任务栏托盘区域放大图（4x）' },
        { base64: reportShot, description: `${TARGET_CN}外观下的完整屏幕` },
      ],
    });
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1986019', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  afterAll(async ({ system }) => {
    console.log('========== afterAll ==========');
    // 1) 收起快捷面板 + 关闭控制中心
    await closeQuickPanel(system);
    await closeControlCenter(system);
    // 2) 恢复系统外观并断言校验
    if (originTheme) {
      await setTheme(system, originTheme);
      await sleep(2500);
      const restoredTheme = await readTheme(system);
      assertEqual(restoredTheme, originTheme, `afterAll：系统外观未恢复为 ${originTheme}（实际 ${restoredTheme}）`);
      console.log(`  - 系统外观已恢复：${restoredTheme}`);
    }
    // 3) 恢复插件勾选状态并断言校验
    if (originVisible.length > 0) {
      const current = await readPlugins(system);
      for (const item of originVisible) {
        const hit = current.filter(entry => entry.itemKey === item.itemKey)[0];
        if (hit && hit.visible !== item.visible) {
          await setPluginVisible(system, item.itemKey, item.visible);
        }
      }
      const finalList = await readPlugins(system);
      const mismatch = originVisible.filter(item => {
        const hit = finalList.filter(entry => entry.itemKey === item.itemKey)[0];
        return !hit || hit.visible !== item.visible;
      });
      assertEqual(mismatch.length, 0,
        `afterAll：插件勾选状态未完全恢复（${mismatch.map(item => item.itemKey).join('、')}）`);
      console.log(`  - 插件勾选状态已恢复（${originVisible.length} 项）`);
    }
    // 4) 鼠标移出任务栏，确认没有残留弹层
    await system.exec('xdotool mousemove 960 300');
    if (await isPanelViewable(system)) {
      fail('afterAll：快捷面板仍在显示');
    }
    console.log('  - 快捷面板已收起，无残留窗口');
    console.log('========== afterAll 完成 ==========');
  });
});
