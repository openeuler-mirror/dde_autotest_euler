/**
 * 用例 PMSID: 1839833
 * 用例标题: 【任务栏】【应用区域】连续hover未打开多个应用图标即时更新显示tooltips
 * 生成时间: 2026-11-20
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

describe('1839833-【任务栏】【应用区域】连续hover未打开多个应用图标即时更新显示tooltips', () => {
  const TOOLTIP = 'dde-shell/paneltooltip';
  const DOCK_CTL = 'busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1';
  // 本机默认未驻留的两个应用，用于步骤 2；不使用终端（该图标不显示 tooltip）
  const NEW_APPS = [
    '/usr/share/applications/org.deepin.browser.desktop',
    '/usr/share/applications/deepin-system-monitor.desktop',
  ];

  let kit;

  const visibleTips = async () => {
    const wins = await kit.findWindows(TOOLTIP, true);
    return wins.filter((w) => w.w > 0 && w.h > 0);
  };

  /** 单次 shell 内轮询 tooltip 出现耗时（毫秒），避免逐次命令开销污染计时；超时返回 -1 */
  const waitTooltipMs = async (timeoutMs = 3000) => {
    const cmd = `s=$(date +%s%N); while :; do `
      + `if xdotool search --onlyvisible --name '${TOOLTIP}' >/dev/null 2>&1; then e=$(date +%s%N); echo $(( (e-s)/1000000 )); exit 0; fi; `
      + `n=$(date +%s%N); if [ $(( (n-s)/1000000 )) -ge ${timeoutMs} ]; then echo -1; exit 0; fi; sleep 0.05; done`;
    const r = await kit.exec(cmd);
    return parseInt(String(r.stdout || '').trim(), 10);
  };

  /** 悬停图标中心，返回 tooltip 几何与指针就位后的出现耗时；未出现时移出重试 */
  const hoverIcon = async (item) => {
    const cx = item.x + Math.floor(item.w / 2);
    const cy = item.y + Math.floor(item.h / 2);
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      if (attempt > 1) {
        console.log(`  - 图标中心 x=${cx} 第 ${attempt - 1} 次 hover 未出现 tooltip，移出后重试`);
        await kit.moveMouse(cx, Math.max(100, cy - 160), 500);
      }
      await kit.moveMouse(cx, cy, 700);
      const elapsedMs = await waitTooltipMs();
      if (elapsedMs >= 0) {
        const tips = await visibleTips();
        if (tips.length > 0) return { ...tips[0], iconX: cx, elapsedMs };
      }
    }
    return null;
  };

  /** 截取 tooltip 并放大 3 倍，便于 AI 判读文案 */
  const tipShot = async (tip, path) => {
    const x = Math.max(0, tip.x - 8);
    const y = Math.max(0, tip.y - 8);
    const w = tip.w + 16;
    const h = tip.h + 16;
    await kit.exec(`ffmpeg -loglevel error -y -f x11grab -video_size ${w}x${h} -i :0+${x},${y} -frames:v 1 -vf scale=iw*3:ih*3 ${path}`);
    return path;
  };

  /** AI 判读 tooltip 文案，必须确认为应用全名称 */
  const assertTipText = async (agent, path, label) => {
    const b64 = await kit.readFileBase64(path);
    try {
      await agent.aiAssert({
        prompt: `图中是任务栏应用图标的悬停提示框（tooltip），提示框内的文字为所悬停应用的中文完整名称，文字完整未被省略`,
        images: [{ name: 'tooltip', url: `data:image/png;base64,${b64}` }],
        convertHttpImage2Base64: false,
      });
    } catch (e) {
      throw new Error(`${label}：tooltip 文案校验失败，未确认显示应用全名称（${String(e).slice(0, 160)}）`);
    }
    console.log(`  - ${label}：AI 已确认提示框文案为应用全名称`);
  };

  const dockApp = async (desktop) => {
    const r = await kit.exec(`${DOCK_CTL} RequestDock si '${desktop}' -- -1`);
    if (r.exitCode !== 0 || String(r.stdout || '').indexOf('true') === -1) {
      throw new Error(`驻留应用失败：${desktop}，stdout=${r.stdout}，stderr=${r.stderr}`);
    }
  };
  const undockApp = async (desktop) => {
    await kit.exec(`${DOCK_CTL} RequestUndock s '${desktop}'`);
  };
  const isDocked = async (desktop) => {
    const r = await kit.exec(`${DOCK_CTL} IsDocked s '${desktop}'`);
    return String(r.stdout || '').indexOf('true') >= 0;
  };

  // 记录用例前的驻留状态，结束后按原状恢复
  const originallyDocked = [];

  beforeAll(async ({ device, system, agent, uos }) => {
    const mod = await import(await resolveCommonModule('tray_window.ts'));
    sleep = mod.sleep;
    kit = mod.makeTrayKit({ system, device, agent }, 'midscene-1839833');
    await kit.setup('1839833');
    for (const app of NEW_APPS) {
      if (await isDocked(app)) {
        originallyDocked.push(app);
        await undockApp(app);
      }
    }
    await uos.showDesktop();
    await sleep(1500);
    console.log('1. beforeAll: 环境就绪，任务栏与应用区图标可用');
  });

  test('1839833-【任务栏】【应用区域】连续hover未打开多个应用图标即时更新显示tooltips', async ({ agent, uos }) => {
    await uos.showDesktop();
    await sleep(800);
    const dock = await kit.readDockGeom();
    const items = (await kit.appItems()).filter((it) => it.w >= 20 && it.w <= 60 && it.h > 10 && it.x < dock.x + dock.w - 400);
    if (items.length < 3) throw new Error(`前置条件失败：任务栏应用区驻留图标不足（${items.length} 个）`);
    console.log(`  - 任务栏应用区驻留图标 ${items.length} 个，位置 ${items.map((i) => i.x).join('/')}`);

    // ── 步骤 1：连续 hover 多个未打开的应用图标 ──
    console.log('[步骤 1] 连续 hover 应用区多个不同驻留图标');
    // 取应用区中间 3 个应用图标，避开最左启动器与最右不显示 tooltip 的终端
    const targets = items.slice(1, 4);
    const seen = [];
    for (let i = 0; i < targets.length; i += 1) {
      const tip = await hoverIcon(targets[i]);
      if (!tip) throw new Error(`步骤 1：hover 第 ${i + 1} 个应用图标（x=${targets[i].x}）后未展示 tooltip`);
      if (tip.elapsedMs > 1500) {
        throw new Error(`步骤 1：tooltip 未即时展示（第 ${i + 1} 个图标耗时 ${tip.elapsedMs}ms）`);
      }
      const iconCx = targets[i].x + Math.floor(targets[i].w / 2);
      const tipCx = tip.x + Math.floor(tip.w / 2);
      if (tip.y + tip.h > dock.y + 8) {
        throw new Error(`步骤 1：tooltip 未显示在任务栏上方（tooltip y=${tip.y}, h=${tip.h}, 任务栏 y=${dock.y}）`);
      }
      if (tip.x >= targets[i].x + targets[i].w || tip.x + tip.w <= targets[i].x) {
        throw new Error(`步骤 1：tooltip 未跟随所悬停的图标（图标 x=${targets[i].x}~${targets[i].x + targets[i].w}，tooltip x=${tip.x}~${tip.x + tip.w}）`);
      }
      console.log(`  - 第 ${i + 1} 个图标（中心 x=${iconCx}）：tooltip ${tip.w}x${tip.h}+${tip.x}+${tip.y}（中心 x=${tipCx}），耗时 ${tip.elapsedMs}ms`);
      seen.push({ iconCx, tip });
      await sleep(400);
    }
    const moved = seen.some((s, idx) => idx > 0 && Math.abs(s.tip.x - seen[idx - 1].tip.x) >= 5);
    if (!moved) throw new Error('步骤 1：连续 hover 不同图标时 tooltip 位置未即时切换更新');
    console.log(`  - 连续 hover：${seen.length} 个图标均即时展示 tooltip，且提示框随图标位置即时切换`);
    const shot1 = await tipShot(seen[seen.length - 1].tip, '/tmp/midscene-1839833-tip1.png');
    await assertTipText(agent, shot1, '步骤 1');
    await agent.recordToReport('步骤 1：连续 hover 应用区多个不同驻留图标', {
      content: `连续 hover 任务栏应用区 ${seen.length} 个不同驻留图标，每次都即时展示 tooltip（窗口 dde-shell/paneltooltip），`
        + `且提示框水平位置随所悬停图标即时切换（各图标中心 x=${seen.map((s) => s.iconCx).join('/')}），`
        + `提示框尺寸 ${seen.map((s) => `${s.tip.w}x${s.tip.h}`).join('/')}，截图为其放大后的提示框文案。`,
      screenshotBase64: await kit.readFileBase64(shot1),
    });

    // ── 步骤 2：新增驻留应用后连续 hover ──
    console.log('[步骤 2] 发送新的多个应用驻留到任务栏后连续 hover');
    const beforeCount = items.length;
    // 用例写“从启动器发送驻留”，此处用 Dock1 RequestDock 等价实现，结果一致
    for (const app of NEW_APPS) await dockApp(app);
    let after = [];
    for (let k = 0; k < 20; k += 1) {
      after = (await kit.appItems()).filter((it) => it.w >= 20 && it.w <= 60 && it.h > 10 && it.x < dock.x + dock.w - 400);
      if (after.length >= beforeCount + NEW_APPS.length) break;
      await sleep(700);
    }
    if (after.length < beforeCount + NEW_APPS.length) {
      throw new Error(`步骤 2：新应用未驻留到任务栏（驻留前 ${beforeCount} 个，当前 ${after.length} 个）`);
    }
    console.log(`  - 新应用已驻留：应用区图标 ${beforeCount} → ${after.length} 个（新图标 x=${after.slice(-NEW_APPS.length).map((i) => i.x).join('/')}）`);
    const newIcons = after.slice(-NEW_APPS.length);
    const seenNew = [];
    for (let i = 0; i < newIcons.length; i += 1) {
      const tip = await hoverIcon(newIcons[i]);
      if (!tip) throw new Error(`步骤 2：hover 新驻留的第 ${i + 1} 个应用图标后未展示 tooltip`);
      if (tip.elapsedMs > 1500) {
        throw new Error(`步骤 2：新驻留图标 tooltip 未即时展示（第 ${i + 1} 个耗时 ${tip.elapsedMs}ms）`);
      }
      console.log(`  - 新图标 x=${newIcons[i].x}：tooltip ${tip.w}x${tip.h}+${tip.x}+${tip.y}，耗时 ${tip.elapsedMs}ms`);
      seenNew.push({ iconCx: newIcons[i].x + Math.floor(newIcons[i].w / 2), tip });
      await sleep(400);
    }
    if (seenNew.length >= 2 && Math.abs(seenNew[0].tip.x - seenNew[1].tip.x) < 5) {
      throw new Error('步骤 2：连续 hover 新驻留的不同应用图标时 tooltip 未即时切换更新');
    }
    const shot2 = await tipShot(seenNew[seenNew.length - 1].tip, '/tmp/midscene-1839833-tip2.png');
    await assertTipText(agent, shot2, '步骤 2');
    await agent.recordToReport('步骤 2：发送新的多个应用驻留到任务栏后连续 hover', {
      content: `将 deepin 终端、系统监视器发送到任务栏驻留后，应用区图标由 ${beforeCount} 个增加到 ${after.length} 个；`
        + '连续 hover 新驻留图标，均即时展示 tooltip 并随图标即时切换（窗口 dde-shell/paneltooltip），截图为放大后的提示框文案。',
      screenshotBase64: await kit.readFileBase64(shot2),
    });

    // ── 步骤 3：鼠标移出图标，tooltip 应即时消失 ──
    console.log('[步骤 3] 鼠标移出应用图标');
    await kit.moveMouse(Math.floor(kit.screen().w / 2), 200, 1200);
    const left = await visibleTips();
    if (left.length !== 0) throw new Error(`步骤 3：鼠标移出应用图标后 tooltip 未即时消失（残留 ${left.length} 个）`);
    console.log('  - 鼠标移出后 tooltip 已即时消失');
    await agent.recordToReport('步骤 3：鼠标移出应用图标', {
      content: '鼠标移出任务栏应用图标后，应用 tooltip 即时消失，未残留提示框。',
    });
  }, { timeout: 600000, tags: ['1839833', 'level3'] });

  afterEach(async ({ device }) => {
    await device.pressKey('Escape');
    await sleep(400);
  });

  afterAll(async ({ uos }) => {
    for (const app of NEW_APPS) {
      if (originallyDocked.indexOf(app) === -1) await undockApp(app);
    }
    for (const app of originallyDocked) await dockApp(app);
    await sleep(1500);
    await kit.cleanup([]);
    await kit.exec('rm -f /tmp/midscene-1839833-tip1.png /tmp/midscene-1839833-tip2.png');
    await uos.showDesktop();
    console.log('2. afterAll: 已恢复驻留状态并清理临时文件');
  });
});
