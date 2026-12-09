/**
 * 用例 PMSID: 1834483
 * 用例标题: 【任务栏】【应用区域】拖动应用图标到桌面区域较近区域任意移动，都不展示移除驻留tips
 * 生成时间: 2026-11-23
 * 用例编写人: UT002485（卢燕）
 */

let sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function resolveCommonModule(filename) {
  const { existsSync } = await import('node:fs');
  const { dirname, join } = await import('node:path');
  const rel = `midscene_dde/common/${filename}`;
  const cands = [];
  if (process.env.TESTCASE_DIR) cands.push(join(process.env.TESTCASE_DIR, rel));
  let base = process.cwd();
  for (let i = 0; i < 5; i++) {
    cands.push(join(base, rel));
    const parent = dirname(base);
    if (parent === base) break;
    base = parent;
  }
  for (const p of cands) if (existsSync(p)) return p;
  throw new Error(`未找到公共模块 ${rel}，已尝试: ${cands.join(' | ')}`);
}

describe('1834483-【任务栏】【应用区域】拖动应用图标到桌面区域较近区域任意移动，都不展示移除驻留tips', () => {
  const TOOLTIP = 'dde-shell/paneltooltip';
  const PREFIX = '/tmp/midscene-1834483';
  const APP_DESKTOP = '/usr/share/applications/deepin-terminal.desktop';
  const DOCK_CTL = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1';
  let kit;
  let wasDockedAtStart = false;
  let preDockRects = [];

  const visibleWindowIds = async () => {
    const r = await kit.exec("xdotool search --onlyvisible --name ''");
    return new Set(String(r.stdout || '').trim().split(/\s+/).filter(Boolean));
  };

  /** 等待拖动过程中出现新的可见窗口（移除驻留提示），不依赖窗口名 */
  const waitNewWindow = async (before, timeoutMs = 4000) => {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const now = await visibleWindowIds();
      const added = Array.from(now).filter((id) => !before.has(id));
      if (added.length > 0) return added;
      await sleep(300);
    }
    return [];
  };

  /** 断言目标点距任务栏不超过 3 倍任务栏高度 */
  const assertNearDock = async (point, label) => {
    const dock = await kit.readDockGeom();
    const horizontal = dock.w >= dock.h;
    const dist = horizontal
      ? Math.max(dock.y - point.y, point.y - (dock.y + dock.h))
      : Math.max(dock.x - point.x, point.x - (dock.x + dock.w));
    if (dist > dock.h * 3) {
      throw new Error(`${label}：目标点距任务栏 ${dist}px，超过 3 倍任务栏高度（${dock.h * 3}px）`);
    }
  };

  const captureAround = async (point, path) => {
    const screen = kit.screen();
    const w = Math.min(420, screen.w);
    const h = Math.min(260, screen.h);
    const x = Math.max(0, Math.min(screen.w - w, point.x - Math.floor(w / 2)));
    const y = Math.max(0, Math.min(screen.h - h, point.y - Math.floor(h / 2)));
    await kit.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${w}x${h} -i :0+${x},${y} -frames:v 1 -vf scale=iw*2:ih*2 ${path}`);
    return path;
  };

  /** 拖动中校验：图标仍在指针附近，且无提示窗口 */
  const assertMovingState = async (agent, point, label, index) => {
    await assertNearDock(point, label);
    const tips = (await kit.findWindows(TOOLTIP, true)).filter((w) => w.w > 0 && w.h > 0);
    if (tips.length > 0) {
      throw new Error(`${label}：移动过程中出现 ${tips.length} 个提示窗口，不符合无 tips 预期`);
    }
    const region = await kit.captureAreaAround(point, 150, 110);
    const red = await kit.readBlob('/tmp/midscene-1834483-ghost.raw', region.w, region.h, 'red');
    if (red.count < 20) {
      throw new Error(`${label}：未在指针附近检测到拖动中的应用图标（红色像素 ${red.count}）`);
    }
    const dx = Math.abs(red.cx - Math.floor(region.w / 2));
    const dy = Math.abs(red.cy - Math.floor(region.h / 2));
    if (dx > 30 || dy > 30) {
      throw new Error(`${label}：拖动图标未跟随指针（质心偏移 dx=${dx}, dy=${dy}）`);
    }
    const path = `${PREFIX}-step-${index}.png`;
    await captureAround(point, path);
    console.log(`  - ${label}：拖动图标正常（红色像素 ${red.count}，质心偏移 ${dx}/${dy}），无提示窗口，位置 (${point.x},${point.y})`);
    await agent.recordToReport(label, {
      content: `指针位于 (${point.x},${point.y})，距任务栏不超过 3 倍任务栏高度；`
        + `拖动图标保持显示（局部红色像素 ${red.count}），移动过程中未枚举到提示窗口，无“移除驻留”tips。`,
      screenshotBase64: await kit.readFileBase64(path),
    });
  };

  beforeAll(async ({ device, system, agent, uos }) => {
    const mod = await import(await resolveCommonModule('tray_window.ts'));
    sleep = mod.sleep;
    kit = mod.makeTrayKit({ system, device, agent }, 'midscene-1834483');
    await kit.setup('1834483');
    // 记录用户原有驻留状态，结束后按原状恢复
    const st = await kit.exec(`${DOCK_CTL} IsDocked s '${APP_DESKTOP}'`);
    wasDockedAtStart = String(st.stdout || '').indexOf('true') >= 0;
    await kit.exec(`${DOCK_CTL} RequestUndock s '${APP_DESKTOP}'`);
    await sleep(500);
    preDockRects = await kit.appItems();
    const docked = await kit.exec(`${DOCK_CTL} RequestDock si '${APP_DESKTOP}' -- -1`);
    if (docked.exitCode !== 0 || String(docked.stdout || '').indexOf('true') === -1) {
      throw new Error(`前置驻留终端失败：stdout=${docked.stdout}，stderr=${docked.stderr}`);
    }
    await uos.showDesktop();
    await sleep(2000);
    console.log('1. beforeAll: 任务栏显示正常，临时终端应用已驻留');
  });

  test('1834483-【任务栏】【应用区域】拖动应用图标到桌面区域较近区域任意移动，都不展示移除驻留tips', async ({ agent }) => {
    const dock = await kit.readDockGeom();
    const items = (await kit.appItems()).filter((it) => it.w >= 20 && it.w <= 60 && it.h >= 20 && it.h <= 60
      && it.x >= dock.x && it.x + it.w <= dock.x + dock.w
      && it.y >= dock.y && it.y + it.h <= dock.y + dock.h);
    if (items.length === 0) throw new Error('前置条件失败：未定位到任务栏应用区图标');
    // 只认新出现的图标，确保拖动的是刚驻留的终端
    const sameRect = (a, b) => Math.abs(a.x - b.x) <= 3 && Math.abs(a.y - b.y) <= 3
      && Math.abs(a.w - b.w) <= 3 && Math.abs(a.h - b.h) <= 3;
    const added = items.filter((it) => !preDockRects.some((p) => sameRect(p, it)));
    if (added.length === 0) throw new Error('前置条件失败：未识别到新驻留的终端图标');
    const icon = added[added.length - 1];
    const from = { x: icon.x + Math.floor(icon.w / 2), y: icon.y + Math.floor(icon.h / 2) };
    const clampX = (x) => Math.max(24, Math.min(kit.screen().w - 24, x));
    const point1 = { x: clampX(from.x - 80), y: dock.y - Math.floor(dock.h * 1.5) };
    const point2 = { x: clampX(from.x + 80), y: point1.y };
    const point3 = { x: clampX(from.x + 20), y: dock.y - Math.floor(dock.h * 2.5) };
    console.log(`  - 拖动图标中心 (${from.x},${from.y})；任务栏高 ${dock.h}，三个目标点均在 3 倍高度内`);

    // 正向对照：拖到 3 倍高度以外应出现“移除驻留”提示，证明检测方式有效
    console.log('[正向对照] 拖到 3 倍任务栏高度以外，应出现移除驻留提示');
    const winBefore = await visibleWindowIds();
    const far = { x: clampX(from.x), y: Math.max(60, dock.y - Math.floor(dock.h * 8)) };
    await kit.pressHold(from, 900);
    await kit.dragTo(from, far, 26, 45);
    await kit.dragTo(far, { x: far.x + 3, y: far.y }, 3, 100);
    const addedWins = await waitNewWindow(winBefore, 4000);
    if (addedWins.length === 0) {
      throw new Error('正向对照失败：拖到 3 倍高度以外仍未出现移除驻留提示，无法证明近处“无 tips”结论');
    }
    console.log(`  - 正向对照通过：拖动远处时出现 ${addedWins.length} 个新窗口`);
    // 拖回任务栏附近再松手，避免图标被移出驻留
    await kit.dragTo(far, { x: from.x, y: dock.y - Math.floor(dock.h / 2) }, 26, 45);
    await sleep(600);
    await kit.release();
    await sleep(1200);
    console.log(`  - 正向对照结束，图标已拖回任务栏附近并松手`);

    console.log('[步骤 1] 拖动应用图标到距任务栏较近区域');
    await kit.pressHold(from, 900);
    await kit.dragTo(from, point1, 24, 45);
    await assertMovingState(agent, point1, '步骤 1：拖到桌面近处', 1);

    console.log('[步骤 2] 在桌面区域平行移动');
    await kit.dragTo(point1, point2, 24, 45);
    await assertMovingState(agent, point2, '步骤 2：桌面近处平行移动', 2);

    console.log('[步骤 3] 在不超过 3 倍任务栏高度范围内任意多次移动');
    await kit.dragTo(point2, point3, 20, 45);
    await assertMovingState(agent, point3, '步骤 3：近处移动位置一', 3);
    await kit.dragTo(point3, point1, 20, 45);
    await assertMovingState(agent, point1, '步骤 3：近处移动位置二', 4);
    await kit.dragTo(point1, point2, 20, 45);
    await assertMovingState(agent, point2, '步骤 3：近处移动位置三', 5);

    // 在近处松手，图标应回到任务栏
    await kit.release();
    await sleep(1000);
    await agent.aiAssert('任务栏显示正常，应用图标排列完整，拖动过程未造成任务栏布局异常');
  }, { timeout: 600000, tags: ['1834483', 'level4'] });

  afterEach(async ({ device }) => {
    await kit.release();
    await device.pressKey('Escape');
    await sleep(400);
  });

  afterAll(async ({ uos }) => {
    if (!wasDockedAtStart) await kit.exec(`${DOCK_CTL} RequestUndock s '${APP_DESKTOP}'`);
    await kit.cleanup([]);
    await kit.exec(`rm -f ${PREFIX}-*.png`);
    await uos.showDesktop();
    console.log('2. afterAll: 已恢复驻留状态并清理临时文件');
  });
});
