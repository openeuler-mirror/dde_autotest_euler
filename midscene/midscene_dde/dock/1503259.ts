/**
 * 用例 PMSID: 1503259
 * 用例标题: 【任务栏】【插件区域】【声音】有输出设备，声音右键菜单选择取消静音
 * 生成时间: 2026-11-06 10:45:00
 * 用例编写人: UT002998(熊林辉)
 */

// 实现说明：前置用 pactl 把默认 sink 设为"音量 50% + 已静音"（afterAll 按原值复原）。右键/点击/悬停全部走框架动作
// （aiRightClick / aiTap / aiHover，报告中分别记录为 RightClick / Tap / Hover），并用"面板菜单窗口 162x70 + pactl 静音
// 状态翻转 + 托盘图标像素变化 + 提示窗口宽度 38→85 + AI 视觉确认"做确定性校验；点错图标会 Escape 后重试。

describe('1503259-【任务栏】【插件区域】【声音】有输出设备，声音右键菜单取消静音', () => {
  const MENU_WINDOW = 'dde-shell/panelmenu';
  const PANEL_WINDOW = 'dde-shell/panelpopup';
  const TOOLTIP_WINDOW = 'dde-shell/paneltooltip';
  const VOLUME_ICON_PROMPT = '任务栏最右侧托盘区域的音量图标（喇叭形状，位于时间日期左侧）';
  const CANCEL_MUTE_PROMPT = '音量图标右键菜单中的"取消静音"设置项';

  // 音量右键菜单：实测 162x70（含"取消静音""声音设置"两项），1 项菜单高约 43，用高度区分是否点对图标
  const MENU_W_MIN = 150;
  const MENU_W_MAX = 185;
  const MENU_H_MIN = 60;
  const MENU_H_MAX = 85;
  // 悬停提示：静音时 38x24（"静音"），未静音时 85x24（"当前音量 50%"）
  const TOOLTIP_MUTED_W = 38;
  const TOOLTIP_UNMUTED_MIN_W = 70;
  const TOOLTIP_UNMUTED_MAX_W = 110;

  const RAW_MUTED = '/tmp/midscene-1503259-muted.raw';
  const RAW_UNMUTED = '/tmp/midscene-1503259-unmuted.raw';

  let screen = { w: 1920, h: 1080 };
  let dockGeom = { x: 0, y: 1019, w: 1920, h: 61 };
  let baselineCenters = [];
  let originMuted = false;
  let originVolumeRaw = 0;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // ── 工具函数：鼠标移动 / 移出任务栏 ──
  const moveMouse = async (system, x, y, waitMs = 600) => {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(waitMs);
  };

  const parkMouse = async (system) => {
    await moveMouse(system, Math.floor(screen.w / 2), 150, 500);
  };

  const pressEscape = async (device, waitMs = 700) => {
    await device.pressKey('Escape');
    await sleep(waitMs);
  };

  // ── 工具函数：读取窗口几何 ──
  const readGeom = async (system, id) => {
    const geo = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
    const text = String(geo.stdout || '');
    const read = (key) => {
      const matched = text.match(new RegExp(`(?:^|\\n)${key}=(-?\\d+)`));
      return matched ? parseInt(matched[1], 10) : 0;
    };
    return { id, x: read('X'), y: read('Y'), w: read('WIDTH'), h: read('HEIGHT') };
  };

  const findWindows = async (system, name) => {
    const found = await system.exec(`xdotool search --onlyvisible --name "${name}" 2>/dev/null`);
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const wins = [];
    for (const id of ids) {
      wins.push(await readGeom(system, id));
    }
    return wins;
  };

  const readDockGeom = async (system) => {
    const found = await system.exec('xdotool search --name "org.deepin.ds.dock"');
    const ids = String(found.stdout || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      throw new Error('未找到任务栏窗口（org.deepin.ds.dock），环境异常');
    }
    return readGeom(system, ids[0]);
  };

  // ── 工具函数：抓任务栏一行，按暗色像素聚类出图标位置（阈值 170，与既有用例基线一致）──
  const readDockIcons = async (system) => {
    const geom = await readDockGeom(system);
    const py = `import sys,itertools;W=${geom.w};H=${geom.h};d=sys.stdin.buffer.read();cols=[sum(1 for y in range(H) if d[y*W+x]<170) for x in range(W)];cov=set();[cov.update(range(x,x+5)) for x in range(W) if cols[x]>=2];idx=sorted(cov);runs=[list(g) for _,g in itertools.groupby(idx,key=lambda x,c=itertools.count():x-next(c))];print(*(str(r[0]+(len(r)-1)//2) for r in runs))`;
    const result = await system.exec(`ffmpeg -loglevel error -f x11grab -video_size ${geom.w}x${geom.h} -i :0+${geom.x},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray - 2>/dev/null | python3 -c "${py}"`);
    const centers = String(result.stdout || '').trim().split(/\s+/).filter(Boolean)
      .map((s) => parseInt(s, 10)).filter((n) => n >= geom.w / 2);
    return { geom, centers };
  };

  const captureLayout = async (system, label) => {
    await parkMouse(system);
    await sleep(700);
    const layout = await readDockIcons(system);
    console.log(`  - ${label}：任务栏右侧图标 ${layout.centers.length} 个（${layout.centers.join('/')}）`);
    return layout;
  };

  // ── 工具函数：抓托盘区一段像素存到文件（用于比对静音/未静音图标是否重绘）──
  const captureTrayBand = async (system, filePath, stage) => {
    const geom = await readDockGeom(system);
    const right = geom.x + geom.w;
    const x0 = right - 330;
    const bandW = 200;
    await system.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${bandW}x${geom.h} -i :0+${x0},${geom.y} -frames:v 1 -f rawvideo -pix_fmt gray ${filePath}`);
    const check = await system.exec(`stat -c %s ${filePath} 2>/dev/null`);
    const size = parseInt(String(check.stdout || '0').trim(), 10) || 0;
    assertTrue(size > 0, `${stage}：抓取任务栏托盘区像素失败（${filePath} 为空）`);
    console.log(`  - ${stage}：已抓取托盘区像素 ${x0}~${x0 + bandW}（${size} 字节）`);
    return size;
  };

  const diffPixelCount = async (system, fileA, fileB) => {
    const py = `a=open('${fileA}','rb').read();b=open('${fileB}','rb').read();print(sum(1 for i in range(min(len(a),len(b))) if a[i]!=b[i]))`;
    const result = await system.exec(`python3 -c "${py}"`);
    return parseInt(String(result.stdout || '0').trim(), 10) || 0;
  };

  // ── 工具函数：声音状态（pactl，与界面语言无关地归一化）──
  const readMuteRaw = async (system) => {
    const result = await system.exec('pactl get-sink-mute @DEFAULT_SINK@');
    return String(result.stdout || '').trim();
  };

  const isMuted = (raw) => {
    const value = raw.split(':').slice(1).join(':').trim().toLowerCase();
    return value.indexOf('是') !== -1 || value.indexOf('yes') !== -1 || value === '1' || value === 'true';
  };

  const readVolumeRaw = async (system) => {
    const result = await system.exec('pactl get-sink-volume @DEFAULT_SINK@');
    const matched = String(result.stdout || '').match(/front-left:\s*(\d+)/);
    return matched ? parseInt(matched[1], 10) : 0;
  };

  const setMute = async (system, muted) => {
    await system.exec(`pactl set-sink-mute @DEFAULT_SINK@ ${muted ? 1 : 0}`);
    await sleep(900);
  };

  // ── 工具函数：等待音量右键菜单出现（面板菜单，尺寸需符合两项菜单）──
  const waitVolumeMenu = async (system, stage, timeoutMs = 4000) => {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
      const wins = await findWindows(system, MENU_WINDOW);
      const hit = wins.filter((win) => win.w >= MENU_W_MIN && win.w <= MENU_W_MAX
        && win.h >= MENU_H_MIN && win.h <= MENU_H_MAX)[0];
      if (hit) {
        console.log(`  - ${stage}：音量右键菜单已弹出（${hit.w}x${hit.h}+${hit.x}+${hit.y}，${Date.now() - start}ms）`);
        return hit;
      }
      await sleep(120);
    }
    return null;
  };

  // ── 工具函数：右键音量图标打开音量菜单（点错图标时 Escape 关闭后重试）──
  const openVolumeMenu = async (agent, device, system, stage) => {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await parkMouse(system);
      await sleep(400);
      await agent.aiRightClick(VOLUME_ICON_PROMPT, { deepThink: true });
      const menu = await waitVolumeMenu(system, `${stage}（第 ${attempt} 次）`);
      if (menu) {
        return menu;
      }
      const others = await findWindows(system, MENU_WINDOW);
      console.log(`  - ${stage}：第 ${attempt} 次右键未弹出音量菜单（当前面板菜单 ${others.length} 个），关闭后重试`);
      await pressEscape(device, 700);
    }
    throw new Error(`${stage}：右键音量图标未能弹出音量菜单（已重试 3 次）`);
  };

  // ── 工具函数：关闭快捷面板 / 右键菜单 / 悬停提示 ──
  const closePopups = async (device, system) => {
    for (let i = 0; i < 4; i += 1) {
      const menus = await findWindows(system, MENU_WINDOW);
      const panels = await findWindows(system, PANEL_WINDOW);
      if (menus.length === 0 && panels.length === 0) {
        break;
      }
      await pressEscape(device, 500);
      await system.exec('xdotool mousemove 700 300 click 1');
      await sleep(700);
    }
    await parkMouse(system);
    await sleep(600);
    const menus = await findWindows(system, MENU_WINDOW);
    const panels = await findWindows(system, PANEL_WINDOW);
    assertEqual(menus.length, 0, `关闭右键菜单失败（仍残留 ${menus.length} 个）`);
    assertEqual(panels.length, 0, `关闭快捷面板失败（仍残留 ${panels.length} 个）`);
  };

  // ── 工具函数：AI 断言（失败重试一次，避免模型偶发抖动）──
  const aiAssertRetry = async (agent, prompt, label) => {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        await agent.aiAssert(prompt, { deepThink: true });
        return;
      } catch (err) {
        console.log(`  - 第 ${attempt} 次确认${label}未通过（${String(err).slice(0, 100)}），重试`);
        if (attempt < 2) {
          await sleep(1200);
        }
      }
    }
    throw new Error(`无法确认${label}`);
  };

  beforeAll(async ({ device, system }) => {
    console.log('========== beforeAll ==========');
    const display = await system.exec('xdotool getdisplaygeometry');
    const size = String(display.stdout || '').trim().split(/\s+/);
    if (size.length === 2) {
      screen = { w: parseInt(size[0], 10), h: parseInt(size[1], 10) };
    }
    const version = await system.exec('pactl --version 2>&1');
    assertTrue(String(version.stdout || '').indexOf('pactl') !== -1,
      '前置条件失败：测试机缺少 pactl，无法控制/校验声音静音状态');
    await closePopups(device, system);

    // 记录原始声音状态（afterAll 复原用）
    const muteRaw = await readMuteRaw(system);
    originMuted = isMuted(muteRaw);
    originVolumeRaw = await readVolumeRaw(system);
    assertTrue(originVolumeRaw > 0, `前置条件失败：默认输出设备音量为 0（${muteRaw}）`);
    console.log(`  - 原始声音状态：静音=${originMuted}（${muteRaw}），原始音量值=${originVolumeRaw}`);

    // 前置：输出设备音量 50% 且已静音
    await system.exec('pactl set-sink-volume @DEFAULT_SINK@ 50%');
    await sleep(800);
    await setMute(system, true);
    const mutedRaw = await readMuteRaw(system);
    assertTrue(isMuted(mutedRaw), `前置条件失败：默认输出设备未进入静音状态（${mutedRaw}）`);
    console.log(`  - 前置条件就绪：默认输出设备已静音（${mutedRaw}）、音量 50%`);

    const layout = await captureLayout(system, '前置条件');
    dockGeom = layout.geom;
    baselineCenters = layout.centers;
    assertTrue(baselineCenters.length > 0, '前置条件失败：任务栏托盘区没有识别到任何图标');
    await captureTrayBand(system, RAW_MUTED, '前置条件');
    console.log(`  - 前置条件就绪：屏幕 ${screen.w}x${screen.h}，任务栏几何 ${dockGeom.w}x${dockGeom.h}+${dockGeom.x}+${dockGeom.y}，`
      + `托盘区图标 ${baselineCenters.length} 个`);
    console.log('========== beforeAll 结束 ==========');
  });

  beforeEach(async () => {
    console.log('========== beforeEach ==========');
  });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  test('1503259-【任务栏】【插件区域】【声音】有输出设备，声音右键菜单取消静音', async ({ agent, device, system }) => {
    console.log('========== 用例执行开始 ==========');
    await closePopups(device, system);
    const mutedBefore = await readMuteRaw(system);
    assertTrue(isMuted(mutedBefore), `用例开始前默认输出设备未处于静音状态（${mutedBefore}），前置条件不满足`);

    // ── 步骤 1：右键任务栏音量图标-检查声音右键菜单显示 ──
    console.log('[步骤 1/4] 右键任务栏音量图标，检查声音右键菜单显示');
    const menu = await openVolumeMenu(agent, device, system, '步骤 1/4');
    await aiAssertRetry(agent,
      '任务栏右下角弹出的音量右键菜单中显示"取消静音"设置项（菜单中还能看到"声音设置"项）',
      '步骤 1/4 音量右键菜单中的"取消静音"项');
    console.log(`  - 步骤 1/4：音量右键菜单 ${menu.w}x${menu.h}+${menu.x}+${menu.y}，其中显示"取消静音"设置项`);
    await agent.recordToReport('步骤 1：右键任务栏音量图标，检查声音右键菜单显示', {
      content: `右键任务栏最右侧托盘区的音量图标后弹出 ${menu.w}x${menu.h} 的右键菜单，AI 确认菜单中显示"取消静音"设置项`
        + `（另有"声音设置"项），符合预期。`,
    });

    // ── 步骤 2：右键任务栏音量图标-点击取消静音 ──
    console.log('[步骤 2/4] 在右键菜单中点击"取消静音"');
    let clicked = false;
    let muteAfter = '';
    for (let attempt = 1; attempt <= 2 && !clicked; attempt += 1) {
      await agent.aiTap(CANCEL_MUTE_PROMPT, { deepThink: true });
      await sleep(1500);
      muteAfter = await readMuteRaw(system);
      clicked = !isMuted(muteAfter);
      if (!clicked) {
        console.log(`  - 步骤 2/4：第 ${attempt} 次点击后仍为静音（${muteAfter}），重开菜单重试`);
        await pressEscape(device, 700);
        await openVolumeMenu(agent, device, system, `步骤 2/4 第 ${attempt} 次重试`);
      }
    }
    assertTrue(clicked, `步骤 2/4：点击"取消静音"后默认输出设备仍处于静音状态（${muteAfter}）`);
    const menusLeft = await findWindows(system, MENU_WINDOW);
    assertEqual(menusLeft.length, 0, `步骤 2/4：点击"取消静音"后右键菜单未关闭（残留 ${menusLeft.length} 个）`);
    console.log(`  - 步骤 2/4：点击"取消静音"后默认输出设备静音状态由"是"变为"否"（${muteAfter}），菜单自动关闭，设置成功`);
    await agent.recordToReport('步骤 2：右键音量图标，点击取消静音', {
      content: `在音量右键菜单中点击"取消静音"，默认输出设备静音状态由"是"变为"否"（pactl 校验：${muteAfter}），`
        + '右键菜单随即关闭，取消静音设置成功。',
    });

    // ── 步骤 3：检查任务栏音量图标状态 ──
    console.log('[步骤 3/4] 检查任务栏音量图标状态');
    await captureTrayBand(system, RAW_UNMUTED, '步骤 3/4');
    const changed = await diffPixelCount(system, RAW_MUTED, RAW_UNMUTED);
    assertTrue(changed >= 20,
      `步骤 3/4：取消静音后任务栏音量图标未重绘（托盘区变化像素仅 ${changed} 个）`);
    await aiAssertRetry(agent,
      '任务栏最右侧托盘区域的音量图标显示为未静音的小喇叭（喇叭右侧带有音量等级格/声波线条），图标上不存在静音叉号',
      '步骤 3/4 音量图标显示未静音小喇叭');
    console.log(`  - 步骤 3/4：托盘区（音量图标所在 200px 范围）变化像素 ${changed} 个，图标已由带叉号的静音图标重绘为小喇叭音量图标，`
      + 'AI 确认喇叭右侧带有音量等级格');
    await agent.recordToReport('步骤 3：检查任务栏音量图标状态', {
      content: `取消静音后托盘区音量图标所在区域有 ${changed} 个像素发生变化，图标重绘为未静音的小喇叭；`
        + 'AI 确认任务栏音量图标为小喇叭状态且右侧带有音量等级格数，无静音叉号。',
    });

    // ── 步骤 4：将鼠标放置任务栏音量图标上 ──
    console.log('[步骤 4/4] 将鼠标放置任务栏音量图标上，检查提示信息');
    await agent.aiHover(VOLUME_ICON_PROMPT, { deepThink: true });
    await sleep(1600);
    const tips = await findWindows(system, TOOLTIP_WINDOW);
    assertTrue(tips.length > 0, '步骤 4/4：鼠标悬停音量图标后没有出现提示信息（paneltooltip 窗口未弹出）');
    const tip = tips[0];
    assertTrue(tip.w >= TOOLTIP_UNMUTED_MIN_W && tip.w <= TOOLTIP_UNMUTED_MAX_W,
      `步骤 4/4：提示信息宽度异常（${tip.w}px），未显示"当前音量 50%"这类完整提示（静音时提示仅约 ${TOOLTIP_MUTED_W}px）`);
    await aiAssertRetry(agent,
      '任务栏音量图标上方弹出的提示框（tips）文案为"当前音量 50%"',
      '步骤 4/4 音量图标提示信息为"当前音量 50%"');
    console.log(`  - 步骤 4/4：悬停提示框 ${tip.w}x${tip.h}+${tip.x}+${tip.y}，AI 确认文案为"当前音量 50%"（静音时该提示仅显示"静音"）`);
    await agent.recordToReport('步骤 4：将鼠标放置任务栏音量图标上', {
      content: `鼠标悬停在任务栏音量图标上后弹出 ${tip.w}x${tip.h} 的提示框（静音状态下该提示仅 38px 宽、文案为"静音"），`
        + 'AI 确认提示文案为"当前音量 50%"，符合预期。',
    });

    // 收尾：移开鼠标收起提示，做一次整体视觉确认
    await parkMouse(system);
    await sleep(800);
    const tipsLeft = await findWindows(system, TOOLTIP_WINDOW);
    assertEqual(tipsLeft.length, 0, `步骤 4/4：鼠标移开后提示信息未消失（残留 ${tipsLeft.length} 个）`);
    await aiAssertRetry(agent,
      '任务栏最右侧托盘区域的音量图标处于未静音的小喇叭状态，屏幕上没有音量右键菜单、快捷面板和提示框',
      '最终界面状态');
    console.log('========== 用例执行结束 ==========');
  }, { timeout: 600000, tags: ['1503259', 'level3'] });

  afterAll(async ({ device, system }) => {
    console.log('========== afterAll ==========');
    // 1) 关闭菜单/面板/提示，鼠标移出任务栏
    await closePopups(device, system);
    // 2) 还原原始声音状态（静音开关 + 音量值），并断言还原到位
    await setMute(system, originMuted);
    await system.exec(`pactl set-sink-volume @DEFAULT_SINK@ ${originVolumeRaw}`);
    await sleep(1200);
    const finalMuteRaw = await readMuteRaw(system);
    const finalVolumeRaw = await readVolumeRaw(system);
    assertEqual(isMuted(finalMuteRaw), originMuted,
      `环境还原失败：默认输出设备静音状态未复原（初始 ${originMuted}，当前 ${finalMuteRaw}）`);
    assertTrue(Math.abs(finalVolumeRaw - originVolumeRaw) <= 32,
      `环境还原失败：默认输出设备音量未复原（初始 ${originVolumeRaw}，当前 ${finalVolumeRaw}）`);
    console.log(`  - 声音状态已复原：静音=${isMuted(finalMuteRaw)}（${finalMuteRaw}），音量值=${finalVolumeRaw}（初始 ${originVolumeRaw}）`);
    // 3) 清理临时像素文件
    await system.exec(`rm -f ${RAW_MUTED} ${RAW_UNMUTED}`);
    await parkMouse(system);
    await sleep(900);
    // 4) 环境还原校验：托盘区布局、菜单/面板/提示窗口
    const finalLayout = await readDockIcons(system);
    const menus = await findWindows(system, MENU_WINDOW);
    const panels = await findWindows(system, PANEL_WINDOW);
    const tips = await findWindows(system, TOOLTIP_WINDOW);
    const leftover = String((await system.exec(`ls -d ${RAW_MUTED} ${RAW_UNMUTED} 2>/dev/null`)).stdout || '').trim();
    console.log(`  - 环境还原校验：托盘区图标 ${finalLayout.centers.length} 个（${finalLayout.centers.join('/')}）；`
      + `右键菜单 ${menus.length} 个、快捷面板 ${panels.length} 个、提示框 ${tips.length} 个；临时文件 ${leftover === '' ? '已清理' : leftover}`);
    assertEqual(menus.length, 0, `环境还原失败：右键菜单残留 ${menus.length} 个`);
    assertEqual(panels.length, 0, `环境还原失败：快捷面板残留 ${panels.length} 个`);
    assertEqual(tips.length, 0, `环境还原失败：悬停提示框残留 ${tips.length} 个`);
    assertEqual(leftover, '', `环境还原失败：临时像素文件未删除（${leftover}）`);
    assertEqual(finalLayout.centers.length, baselineCenters.length,
      `环境还原失败：任务栏托盘区图标数量未回到初始值（初始 ${baselineCenters.length}，当前 ${finalLayout.centers.length}）`);
    let kept = 0;
    for (const center of baselineCenters) {
      if (finalLayout.centers.some((value) => Math.abs(value - center) <= 2)) {
        kept += 1;
      }
    }
    assertEqual(kept, baselineCenters.length,
      `环境还原失败：任务栏托盘区布局未回到初始状态（初始 ${baselineCenters.join('/')}，当前 ${finalLayout.centers.join('/')}）`);
    console.log('========== afterAll 结束 ==========');
  });
});
