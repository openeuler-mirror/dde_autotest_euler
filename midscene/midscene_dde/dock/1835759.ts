/**
 * 用例 PMSID: 1835759
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，设置不同位置且有重叠窗口时保持隐藏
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

describe('1835759-【任务栏】【状态】任务栏智能隐藏时，设置不同位置且有重叠窗口时保持隐藏', () => {
  const SET_ALIGN = (v) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v ${v}`;
  const GET_ALIGN = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment';
  const POSITIONS = [
    { menu: '上', value: 'top', edge: 'top' },
    { menu: '左', value: 'left', edge: 'left' },
    { menu: '右', value: 'right', edge: 'right' },
    { menu: '下', value: 'bottom', edge: 'bottom' },
  ];

  let kit;
  let overlapWindow = null;
  let originalConfig = null;

  const getAlign = async () => String((await kit.exec(GET_ALIGN)).stdout || '').trim().replace(/"/g, '');

  const intersects = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x
    && a.y < b.y + b.h && a.y + a.h > b.y;

  /** 选取一个已有应用窗口，不启动新应用 */
  const selectExistingWindow = async () => {
    const out = String((await kit.exec('wmctrl -lG')).stdout || '');
    const candidates = out.split('\n').map((line) => {
      const p = line.trim().split(/\s+/);
      if (p.length < 8 || !/^0x[0-9a-f]+$/i.test(p[0])) return null;
      const title = p.slice(7).join(' ');
      const win = {
        id: p[0], desktop: parseInt(p[1], 10),
        x: parseInt(p[2], 10), y: parseInt(p[3], 10),
        w: parseInt(p[4], 10), h: parseInt(p[5], 10), title,
      };
      if (win.desktop < 0 || win.w < 400 || win.h < 300) return null;
      if (/org\.deepin\.ds\.dock|dde-shell|dde-desktop|desktop|桌面|panel/i.test(title)) return null;
      return win;
    }).filter(Boolean);
    if (candidates.length === 0) {
      throw new Error(`前置条件失败：未找到可复用的已有应用窗口，wmctrl 输出：\n${out}`);
    }
    const win = candidates.find((w) => /terminal|终端|文件管理器|文本编辑器/i.test(w.title)) || candidates[0];
    const state = String((await kit.exec(`xprop -id ${win.id} _NET_WM_STATE`)).stdout || '');
    overlapWindow = {
      ...win,
      original: { x: win.x, y: win.y, w: win.w, h: win.h },
      maxHorz: state.indexOf('_NET_WM_STATE_MAXIMIZED_HORZ') !== -1,
      maxVert: state.indexOf('_NET_WM_STATE_MAXIMIZED_VERT') !== -1,
    };
    await kit.exec(`wmctrl -i -a ${win.id}`);
    await sleep(1000);
    await kit.exec(`wmctrl -i -r ${win.id} -b remove,maximized_vert,maximized_horz`);
    console.log(`  - 复用已有窗口“${win.title}”（${win.id}）构造任务栏重叠场景`);
  };

  /** 把同一窗口移到指定屏幕边缘，保持与任务栏重叠 */
  const placeOverlapWindow = async (edge) => {
    if (!overlapWindow) throw new Error('尚未选取重叠窗口');
    const screen = kit.screen();
    const w = Math.min(720, Math.max(400, Math.floor(screen.w * 0.45)));
    const h = Math.min(400, Math.max(280, Math.floor(screen.h * 0.4)));
    const target = {
      top: { x: 80, y: 0 },
      bottom: { x: 80, y: screen.h - h },
      left: { x: 0, y: 80 },
      right: { x: screen.w - w, y: 80 },
    }[edge];
    await kit.exec(`wmctrl -i -r ${overlapWindow.id} -b remove,maximized_vert,maximized_horz`);
    await kit.exec(`wmctrl -i -r ${overlapWindow.id} -e 0,${target.x},${target.y},${w},${h}`);
    await kit.exec(`wmctrl -i -a ${overlapWindow.id}`);
    await sleep(1200);
    const actual = await kit.readGeom(overlapWindow.id);
    if (actual.w <= 0 || actual.h <= 0) throw new Error(`重叠窗口 ${overlapWindow.id} 已不可用`);
    const atEdge = {
      top: actual.y < 80,
      bottom: actual.y + actual.h > screen.h - 80,
      left: actual.x < 80,
      right: actual.x + actual.w > screen.w - 80,
    }[edge];
    if (!atEdge) {
      throw new Error(`窗口未移动到任务栏${edge}边缘：${JSON.stringify(actual)}，屏幕 ${screen.w}x${screen.h}`);
    }
    console.log(`  - 重叠窗口已置于 ${edge} 边缘：${actual.w}x${actual.h}+${actual.x}+${actual.y}`);
    return actual;
  };

  /** 悬停任务栏所在屏幕边缘，等待任务栏唤出 */
  const revealDock = async (edge) => {
    const screen = kit.screen();
    const point = {
      top: { x: Math.floor(screen.w * 0.625), y: 0 },
      bottom: { x: Math.floor(screen.w * 0.625), y: screen.h - 1 },
      left: { x: 0, y: Math.floor(screen.h / 2) },
      right: { x: screen.w - 1, y: Math.floor(screen.h / 2) },
    }[edge];
    await kit.moveMouse(point.x, point.y, 800);
    const start = Date.now();
    while (Date.now() - start <= 12000) {
      if (await kit.dockVisible()) return;
      await kit.moveMouse(point.x, point.y, 500);
    }
    throw new Error(`鼠标悬停 ${edge} 边缘后任务栏未唤出`);
  };

  /** 唤出任务栏后在宽度 62.5% 处右键 */
  const rightClickDock = async (edge, agent) => {
    await revealDock(edge);
    const out = String((await kit.exec('wmctrl -lG')).stdout || '');
    const line = out.split('\n').find((item) => item.indexOf('org.deepin.ds.dock') !== -1);
    if (!line) throw new Error(`未找到任务栏窗口: ${out}`);
    const p = line.trim().split(/\s+/);
    const x = parseInt(p[2], 10);
    const y = parseInt(p[3], 10);
    const w = parseInt(p[4], 10);
    const h = parseInt(p[5], 10);
    const cx = Math.round(x + w * 0.625);
    const cy = Math.round(y + h / 2);
    await kit.moveMouse(cx, cy, 800);
    await kit.exec('xdotool click 3');
    await sleep(1200);
    await agent.aiWaitFor('任务栏右键菜单已显示');
  };

  const waitDockHidden = async (stage) => {
    const start = Date.now();
    while (Date.now() - start <= 20000) {
      if (!(await kit.dockVisible())) {
        await sleep(1200);
        if (!(await kit.dockVisible())) {
          console.log(`  - ${stage}：鼠标移开后任务栏保持自动隐藏`);
          return;
        }
      }
      await sleep(500);
    }
    throw new Error(`${stage}：鼠标未悬停任务栏时，任务栏仍未自动隐藏`);
  };

  beforeAll(async ({ device, system, agent, uos }) => {
    console.log('1. beforeAll: 设置底部智能隐藏并构造重叠窗口');
    const mod = await import(await resolveCommonModule('tray_window.ts'));
    sleep = mod.sleep;
    kit = mod.makeTrayKit({ system, device, agent }, 'midscene-1835759');
    // 本用例不创建伪托盘应用，跳过 setup 以免 Hook 超时；跳过期间禁止调用依赖 python 辅助脚本的 kit 方法
    const display = await kit.exec('xdotool getdisplaygeometry');
    const size = String(display.stdout || '').trim().split(/\s+/);
    if (size.length === 2) {
      kit.screen().w = parseInt(size[0], 10);
      kit.screen().h = parseInt(size[1], 10);
    }
    await uos.showDesktop();
    await sleep(1000);
    originalConfig = { pos: await kit.getPos(), hide: await kit.getHide(), align: await getAlign() };
    console.log(`  - 原始配置：Position=${originalConfig.pos}，Hide_Mode=${originalConfig.hide}，Item_Alignment=${originalConfig.align}`);
    await kit.setPos('bottom');
    await kit.setHide('smart-hide');
    await kit.exec(SET_ALIGN('left'));
    await kit.restartShell();

    const pos = await kit.getPos();
    const hide = await kit.getHide();
    if (pos !== 'bottom' || hide !== 'smart-hide') {
      throw new Error(`前置配置失败：Position=${pos}，Hide_Mode=${hide}`);
    }
    await selectExistingWindow();
    await revealDock('bottom');
    const dock = await kit.readDockGeom();
    const win = await placeOverlapWindow('bottom');
    if (!intersects(win, dock)) {
      throw new Error(`前置条件失败：已有窗口未与底部任务栏重叠，窗口=${JSON.stringify(win)}，任务栏=${JSON.stringify(dock)}`);
    }
    await kit.parkMouse();
    await waitDockHidden('前置条件');
  });

  test('1835759-【任务栏】【状态】任务栏智能隐藏时，设置不同位置且有重叠窗口时保持隐藏', async ({ agent }) => {
    let currentEdge = 'bottom';
    for (let i = 0; i < POSITIONS.length; i += 1) {
      const item = POSITIONS[i];
      console.log(`[步骤 ${i + 1}] 右键任务栏 -> hover 位置 -> 选择${item.menu}`);

      await rightClickDock(currentEdge, agent);
      await agent.aiHover('位置');
      await sleep(1200);
      await agent.aiTap(item.menu);
      currentEdge = item.edge;
      // 等待位置切换与 dock 布局稳定
      await sleep(6000);

      const pos = await kit.getPos();
      const hide = await kit.getHide();
      if (pos !== item.value) {
        throw new Error(`步骤 ${i + 1}：位置配置未生效，期望 ${item.value}，实际 Position=${pos}`);
      }
      if (hide !== 'smart-hide') {
        throw new Error(`步骤 ${i + 1}：切换位置后未保持智能隐藏，Hide_Mode=${hide}`);
      }

      await placeOverlapWindow(item.edge);
      await revealDock(item.edge);
      const dockNow = await kit.readDockGeom();
      const screen = kit.screen();
      const atEdge = {
        top: dockNow.y <= 4,
        bottom: dockNow.y + dockNow.h >= screen.h - 4,
        left: dockNow.x <= 4,
        right: dockNow.x + dockNow.w >= screen.w - 4,
      }[item.edge];
      if (!atEdge) {
        throw new Error(`步骤 ${i + 1}：任务栏未切换到${item.menu}边缘（任务栏 ${JSON.stringify(dockNow)}，屏幕 ${screen.w}x${screen.h}）`);
      }
      const winNow = await kit.readGeom(overlapWindow.id);
      if (!intersects(winNow, dockNow)) {
        throw new Error(`步骤 ${i + 1}：已有窗口未与${item.menu}边缘任务栏重叠（窗口 ${JSON.stringify(winNow)}，任务栏 ${JSON.stringify(dockNow)}）`);
      }
      console.log(`  - 任务栏已在${item.menu}边缘且与窗口重叠：dock ${dockNow.w}x${dockNow.h}+${dockNow.x}+${dockNow.y}`);
      await kit.parkMouse();
      await waitDockHidden(`步骤 ${i + 1}（位置：${item.menu}）`);
      await agent.aiAssert('鼠标未悬停在任务栏上，当前任务栏已自动隐藏，屏幕边缘没有显示任务栏');
      console.log(`  - Position=${pos}，Hide_Mode=${hide}，位置设置生效且保持智能隐藏`);
    }
  }, { timeout: 600000, tags: ['1835759', 'level3'] });

  afterEach(async ({ device }) => {
    await device.pressKey('Escape');
    if (kit) await kit.parkMouse();
    await sleep(400);
  });

  afterAll(async ({ uos, device }) => {
    console.log('2. afterAll: 恢复任务栏配置与已有窗口几何');
    await device.pressKey('Escape');
    if (kit) {
      await kit.closePopups();
      if (originalConfig) {
        if (originalConfig.pos) await kit.setPos(originalConfig.pos);
        if (originalConfig.hide) await kit.setHide(originalConfig.hide);
        if (originalConfig.align) await kit.exec(SET_ALIGN(originalConfig.align));
      }
      if (overlapWindow) {
        const g = overlapWindow.original;
        await kit.exec(`wmctrl -i -r ${overlapWindow.id} -b remove,maximized_vert,maximized_horz || true`);
        await kit.exec(`wmctrl -i -r ${overlapWindow.id} -e 0,${g.x},${g.y},${g.w},${g.h} || true`);
        const maximized = [
          overlapWindow.maxVert ? 'maximized_vert' : '',
          overlapWindow.maxHorz ? 'maximized_horz' : '',
        ].filter(Boolean).join(',');
        if (maximized) await kit.exec(`wmctrl -i -r ${overlapWindow.id} -b add,${maximized} || true`);
      }
      await kit.restartShell();
      await kit.parkMouse();
    }
    await uos.showDesktop();
  });
});
