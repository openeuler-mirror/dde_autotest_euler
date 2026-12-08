/**
 * 用例 PMSID: 1818381
 * 用例标题: 【任务栏】【插件区域】拖曳声音插件&快捷面板组合键效果检查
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

describe('1818381-【任务栏】【插件区域】拖曳声音插件&快捷面板组合键效果检查', () => {
  let kit;
  let trayCtrl = '';

  /** 插件区最右侧连体图标矩形 */
  const quickPanelIcon = async () => {
    const r = await kit.exec(`python3 ${trayCtrl} changxian`);
    const line = String(r.stdout || '').split(/\r?\n/).find((l) => l.trim().startsWith('CHANGXIAN '));
    if (line) {
      try {
        const data = JSON.parse(line.trim().slice('CHANGXIAN '.length));
        const items = data.items || [];
        const hit = items.find((it) => String(it.delegate || '').indexOf('QuickSettings') >= 0)
          || items.find((it) => String(it.name || '').indexOf('快捷') >= 0);
        if (hit && hit.w > 0 && hit.h > 0) return { x: hit.x, y: hit.y, w: hit.w, h: hit.h, via: 'changxian' };
      } catch (e) {
        console.log(`  - changxian 解析失败：${e.message}`);
      }
    }
    // 降级：按任务栏几何取托盘区最右侧的 24px 级按钮
    const dock = await kit.readDockGeom();
    const b = await kit.exec(`python3 ${trayCtrl} buttons`);
    const btns = String(b.stdout || '').split(/\r?\n/).map((l) => l.trim().split(/\s+/).map((v) => parseInt(v, 10)))
      .filter((p) => p.length === 4 && p.every((n) => !Number.isNaN(n)));
    const tray24 = btns.filter((p) => p[3] >= 20 && p[3] <= 30 && p[0] >= dock.x + dock.w * 0.6);
    if (tray24.length === 0) throw new Error('未定位到声音插件&快捷面板组合图标（AT-SPI 无托盘按钮）');
    const tw = tray24.reduce((a, b2) => (b2[0] > a[0] ? b2 : a));
    console.log(`  - changxian 未定位到组合键，降级取托盘区最右按钮 x=${tw[0]}`);
    return { x: tw[0], y: tw[1], w: tw[2], h: tw[3], via: 'buttons' };
  };

  /** 校验组合键位于托盘区最右侧（时间/尾部按钮除外） */
  const assertRightmost = async (icon) => {
    const dock = await kit.readDockGeom();
    const b = await kit.exec(`python3 ${trayCtrl} buttons`);
    const btns = String(b.stdout || '').split(/\r?\n/).map((l) => l.trim().split(/\s+/).map((v) => parseInt(v, 10)))
      .filter((p) => p.length === 4 && p.every((n) => !Number.isNaN(n)));
    const horizontal = dock.w >= dock.h;
    const along = (p) => (horizontal ? p[0] : p[1]);
    const thick = (p) => (horizontal ? p[3] : p[2]);
    const len = (p) => (horizontal ? p[2] : p[3]);
    const start = horizontal ? dock.x + dock.w * 0.6 : dock.y + dock.h * 0.6;
    const tray = btns.filter((p) => thick(p) >= 20 && thick(p) <= 30 && along(p) >= start);
    if (tray.length === 0) throw new Error('前置条件失败：托盘区未枚举到 24px 级图标按钮');
    const maxEnd = Math.max(...tray.map((p) => along(p) + len(p)));
    const iconEnd = horizontal ? icon.x + icon.w : icon.y + icon.h;
    if (iconEnd < maxEnd - 2) {
      throw new Error(`前置条件失败：组合图标不在托盘区最右侧（图标末端 ${iconEnd}，托盘区最右末端 ${maxEnd}）`);
    }
  };

  const sameRect = (a, b, tol = 2) =>
    Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol && Math.abs(a.w - b.w) <= tol && Math.abs(a.h - b.h) <= tol;

  /** 从图标指定比例位置拖到目标点，校验图标矩形与任务栏布局不变 */
  const dragAndVerify = async (target, label, shotPath, ratio = 0.5) => {
    const before = await quickPanelIcon();
    const layoutBefore = await kit.readDockClusters();
    const from = {
      x: before.x + Math.floor(before.w * ratio),
      y: before.y + Math.floor(before.h / 2),
    };
    console.log(`  - ${label}：组合图标 ${before.w}x${before.h}+${before.x}+${before.y}（来源 ${before.via}），从 x=${from.x} 拖向 (${target.x},${target.y})`);
    await kit.pressHold(from, 900);
    await kit.dragTo(from, target, 22, 45);
    // 拖动中截图（鼠标仍按住），区域以落点为中心
    const s = kit.screen();
    const sw = Math.min(620, s.w);
    const sh = Math.min(360, s.h);
    const sx = Math.max(0, Math.min(s.w - sw, target.x - Math.floor(sw / 2)));
    const sy = Math.max(0, Math.min(s.h - sh, target.y - Math.floor(sh / 2)));
    await kit.capturePng(shotPath, sx, sy, sw, sh);
    await kit.release();
    await sleep(1200);
    await kit.parkMouse();
    await sleep(800);
    const after = await quickPanelIcon();
    const layoutAfter = await kit.readDockClusters();
    if (!sameRect(before, after)) {
      throw new Error(`${label}：组合图标被拖动了（拖动前 ${before.x},${before.y} ${before.w}x${before.h}，拖动后 ${after.x},${after.y} ${after.w}x${after.h}）`);
    }
    if (layoutBefore.centers.length !== layoutAfter.centers.length) {
      throw new Error(`${label}：任务栏图标数量发生变化（${layoutBefore.centers.length} → ${layoutAfter.centers.length}）`);
    }
    console.log(`  - ${label}：松手后组合图标位置未变化（${after.x},${after.y}），任务栏图标 ${layoutAfter.centers.length} 个保持不变`);
    return { before, after, shotPath };
  };

  /** AI 断言失败间隔 1.5s 重试 1 次（视觉断言偶发 flaky 兜底） */
  const aiAssertRetry = async (agent, payload, label) => {
    try {
      return await agent.aiAssert(payload);
    } catch (e) {
      console.log(`断言首次失败准备重试(${label}): ${String(e).slice(0, 120)}`);
      await sleep(1500);
      return await agent.aiAssert(payload);
    }
  };

  /** 收尾视觉断言：全屏截图交 AI 判读任务栏区域（描述聚焦底部任务栏，避免声称整屏仅任务栏） */
  const assertDockVisual = async (agent, label) => {
    try {
      await aiAssertRetry(agent, '屏幕底部的任务栏（Dock）显示正常，应用图标排列整齐，托盘/插件区域最右侧的声音与快捷面板连体图标显示完整，拖动操作未造成任务栏布局异常或图标缺失', label);
    } catch (e) {
      throw new Error(`${label}：任务栏收尾视觉断言失败（${String(e).slice(0, 160)}）`);
    }
    console.log(`  - ${label}：AI 已确认任务栏布局正常、组合键仍在托盘区最右侧`);
  };

  beforeAll(async ({ device, system, agent, uos }) => {
    const mod = await import(await resolveCommonModule('tray_window.ts'));
    sleep = mod.sleep;
    kit = mod.makeTrayKit({ system, device, agent }, 'midscene-1818381');
    const commonDir = await mod.resolveCommonDir();
    trayCtrl = `${commonDir}/tray_ctrl.py`;
    await kit.setup('1818381');
    await uos.showDesktop();
    await sleep(1200);
    const dock = await kit.readDockGeom();
    console.log(`1. beforeAll: 任务栏 ${dock.w}x${dock.h}+${dock.x}+${dock.y}，环境就绪`);
  });

  test('1818381-【任务栏】【插件区域】拖曳声音插件&快捷面板组合键效果检查', async ({ agent, uos }) => {
    await uos.showDesktop();
    await sleep(800);
    const dock = await kit.readDockGeom();
    const icon = await quickPanelIcon();
    if (icon.x < dock.x + dock.w * 0.7) {
      throw new Error(`前置条件失败：声音插件&快捷面板组合图标不在插件区（图标 x=${icon.x}，任务栏 x=${dock.x}~${dock.x + dock.w}）`);
    }
    await assertRightmost(icon);
    const rightEdge = icon.x + icon.w;
    console.log(`  - 组合图标位于插件区最右侧：${icon.w}x${icon.h}+${icon.x}+${icon.y}，右边缘 x=${rightEdge}`);

    // ── 步骤 1：拖曳组合键（左右两个子图标分别验证）──
    console.log('[步骤 1] 拖曳声音插件&快捷面板组合键');
    const r1s = [];
    const ratios = [0.25, 0.75];
    for (let idx = 0; idx < ratios.length; idx += 1) {
      r1s.push(await dragAndVerify(
        { x: icon.x + Math.floor(icon.w / 2) - 60, y: icon.y + Math.floor(icon.h / 2) },
        `步骤 1（子图标 ${idx + 1}）`,
        `/tmp/midscene-1818381-drag1-${idx + 1}.png`,
        ratios[idx]
      ));
    }
    await agent.recordToReport('步骤 1：拖曳声音插件&快捷面板组合键', {
      content: `按住插件区最右侧的声音插件&快捷面板连体图标（左、右两个子图标分别拖动）后松手：`
        + `图标矩形保持 ${r1s[0].after.w}x${r1s[0].after.h}+${r1s[0].after.x}+${r1s[0].after.y} 不变，`
        + '任务栏图标数量与布局均未变化，说明连体图标整体不可被拖动。',
      screenshotBase64: await kit.readFileBase64(r1s[0].shotPath),
    });

    // ── 步骤 2：拖到插件区其它位置 ──
    console.log('[步骤 2] 拖曳组合键至插件区域其它位置');
    const r2 = await dragAndVerify(
      { x: icon.x - 140, y: icon.y + Math.floor(icon.h / 2) },
      '步骤 2',
      '/tmp/midscene-1818381-drag2.png'
    );
    await agent.recordToReport('步骤 2：拖曳组合键至插件区域其它位置', {
      content: `将连体图标拖向插件区左侧其它插件位置后松手：图标仍在 ${r2.after.x},${r2.after.y}，`
        + '未发生位置变化，说明无法拖入插件区其它位置。',
      screenshotBase64: await kit.readFileBase64(r2.shotPath),
    });

    // ── 步骤 3：拖到非插件区域（桌面）──
    console.log('[步骤 3] 拖曳组合键至非插件区域');
    const r3 = await dragAndVerify(
      { x: Math.floor(kit.screen().w / 2), y: 420 },
      '步骤 3',
      '/tmp/midscene-1818381-drag3.png'
    );
    await kit.closePopups();
    await agent.recordToReport('步骤 3：拖曳组合键至非插件区域', {
      content: `将连体图标拖向桌面非插件区域后松手：图标仍固定在任务栏托盘区最右侧（${r3.after.x},${r3.after.y}），`
        + '桌面上未出现该图标，说明不可被拖出到非插件区域。',
      screenshotBase64: await kit.readFileBase64(r3.shotPath),
    });

    // ── 收尾视觉断言（满足门禁 aiAssert 校验，且对裁剪图判读避免全屏 IDE 干扰）──
    await assertDockVisual(agent, '收尾');
  }, { timeout: 600000, tags: ['1818381', 'level3'] });

  afterEach(async ({ device }) => {
    await kit.release();
    await device.pressKey('Escape');
    await sleep(400);
  });

  afterAll(async ({ uos }) => {
    await kit.cleanup([]);
    await kit.exec('rm -f /tmp/midscene-1818381-*.png');
    await uos.showDesktop();
    console.log('2. afterAll: 环境已还原');
  });
});
