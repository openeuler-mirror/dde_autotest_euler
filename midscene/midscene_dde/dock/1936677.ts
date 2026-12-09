/**
 * 用例 PMSID: 1936677
 * 用例标题: 【任务栏】【插件区域】拖拽文件至回收站的tips显示
 * 生成时间: 2026-11-09
 * 用例编写人: UT002485（卢燕 ）
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const HOME = process.env.HOME;
const DESKTOP_FILE = `${HOME}/Desktop/t77.txt`;
const TRASH_FILES = `${HOME}/.local/share/Trash/files`;
const TRASH_INFO = `${HOME}/.local/share/Trash/info`;
const FNAME = 't77.txt';

/**
 * 查询回收站中"原路径为本用例桌面文件"的条目名。
 * run16实证：回收站已存在同名条目时，文件系统会自动改名（t77.2.txt / t77.txt.2 等），
 * 用固定文件名判断会误判为"未进入回收站"（实际落放已成功）。故按 trashinfo 的 Path 字段判定，
 * 并确认对应实体文件存在。
 */
async function trashEntryName(system) {
  const r = await system.exec(`grep -ls "Path=${DESKTOP_FILE}$" "${TRASH_INFO}/"*.trashinfo 2>/dev/null || true`);
  for (const line of String(r.stdout || '').split('\n')) {
    const p = line.trim();
    if (!p) continue;
    const name = p.replace(`${TRASH_INFO}/`, '').replace(/\.trashinfo$/, '');
    if (!name || name === p) continue;
    const f = await system.exec(`test -f "${TRASH_FILES}/${name}" && echo yes || echo no`);
    if (String(f.stdout || '').trim() === 'yes') return name;
  }
  return null;
}

/** 清理回收站中所有源自本用例桌面文件的条目（含被系统改名的副本），保证落放使用原名且不留脏数据 */
async function purgeTestTrash(system) {
  const r = await system.exec(`grep -ls "Path=${DESKTOP_FILE}$" "${TRASH_INFO}/"*.trashinfo 2>/dev/null || true`);
  const names = String(r.stdout || '')
    .split('\n')
    .map((s) => s.trim())
    .filter((p) => p && p.indexOf('.trashinfo') > 0)
    .map((p) => p.replace(`${TRASH_INFO}/`, '').replace(/\.trashinfo$/, ''));
  for (const n of names) {
    await system.exec(`rm -f "${TRASH_FILES}/${n}" "${TRASH_INFO}/${n}.trashinfo" 2>/dev/null`);
  }
  if (names.length) console.log(`回收站已清理同名历史条目: ${names.join(', ')}`);
  return names.length;
}

/** 最小化所有窗口（先激活窗口退出可能遗留的显示桌面模式，Super+D为toggle语义不可直接用） */
async function minimizeAllWindows(system) {
  await system.exec(`wmctrl -a "TraeCode" 2>/dev/null || true`);
  await sleep(800);
  const r = await system.exec('wmctrl -l');
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
    if (!m) continue;
    if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
    await system.exec('xdotool windowminimize ' + m[1]);
  }
  await sleep(1200);
}

/**
 * 列出当前未被最小化的应用窗口（排除桌面与任务栏自身）。
 * 之前用AI判图"屏幕是否只有桌面和任务栏"，run13实证桌面已完全可见时AI仍返回false（把桌面文件图标误认为文件管理器窗口），
 * 每次误判白等约90s且连续3次即硬失败；改为读取WM_STATE的确定性判断（Iconic=已最小化）。
 */
async function listVisibleAppWindows(system) {
  const r = await system.exec('wmctrl -l');
  const out = [];
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
    if (!m) continue;
    const title = (m[2] || '').trim();
    if (title === '桌面' || title.indexOf('org.deepin.ds.dock') >= 0) continue;
    const st = await system.exec(`xprop -id ${m[1]} WM_STATE 2>/dev/null`);
    if (/Iconic|Withdrawn/.test(String(st.stdout || ''))) continue;
    out.push(`${m[1]}(${title})`);
  }
  return out;
}

/** 最小化所有窗口并校验桌面无遮挡后返回（确定性判断，不做AI判图） */
async function ensureDesktopVisible(system) {
  for (let i = 1; i <= 3; i++) {
    await minimizeAllWindows(system);
    await sleep(1500);
    const win = await listVisibleAppWindows(system);
    console.log(`桌面可见性检查(第${i}次): 未最小化窗口=${win.length ? win.join(' | ') : '无'}`);
    if (!win.length) return;
  }
  throw new Error('应用窗口未能最小化，桌面被遮挡，无法执行拖拽/断言');
}

/**
 * 关闭被误"打开"的文件窗口。
 * run13实证：落放坐标偏到相邻的文本编辑器图标时，松手不会报错而是用该应用打开文件（桌面文件仍在），
 * 残留窗口会遮挡桌面并让后续断言全错，故需要显式关闭。
 */
async function closeStrayFileWindows(system) {
  const r = await system.exec('wmctrl -l');
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
    if (!m) continue;
    const title = (m[2] || '').trim();
    if (title.indexOf('文本编辑器') >= 0 || title.indexOf('未命名文档') >= 0) {
      await system.exec(`wmctrl -ic ${m[1]} 2>/dev/null || true`);
      console.log(`已关闭被误打开的文件窗口: ${title}`);
    }
  }
  await sleep(800);
}

// 公共回收站驻留前置条件函数（midscene_dde/common/trash.ts）
// 注意：执行器为打包二进制且 cwd 可能指向不存在的 apps/ 目录，相对路径不可用；
// 且顶层 await 不被执行器支持，统一在 beforeAll 内动态 import。
let withTimeout, getPosByHover, getPosByQuery, locateWithRetry, findTrashByPixel, findTrashPos, isTrashDocked, dockTrashFromLauncher;

/** 解析 midscene_dde/common 下公共模块绝对路径：优先 TESTCASE_DIR，否则从 cwd 向上查找项目根 */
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

/** 确保测试文件存在：echo创建后cat验证，失败重试（跑测环境偶发exec写入异常，run19实证ls为空） */
async function ensureFile(system) {
  for (let k = 1; k <= 3; k++) {
    const w = await system.exec(`echo "autotest 1936677" > "${DESKTOP_FILE}"`);
    await sleep(500);
    const r = await system.exec(`cat "${DESKTOP_FILE}" 2>/dev/null`);
    if (String(r.stdout || '').includes('autotest')) {
      console.log(`t77.txt 创建验证通过(第${k}次)`);
      return true;
    }
    console.log(`t77.txt 第${k}次创建失败: write_exit=${w.exitCode} write_err=${String(w.stderr || '').trim().split('\n').pop()} read_exit=${r.exitCode}`);
  }
  return false;
}

/** 任务栏图标宽度（Dock WindowSizeEfficient=48），图标中心间距同值 */
const DOCK_ICON_W = 48;

/**
 * 校验任务栏某坐标是否真的落在"回收站"图标上：hover 后任务栏会弹出应用名气泡提示。
 * run13实证：AI hover 定位回收站坐标存在±1个图标(≈48px)的偏差，步骤4重定位到x=501（实际回收站≈x=552），
 * 落放时被相邻的"文本编辑器"图标接收，文件被打开而不是移入回收站，而桌面文件仍在 → 用例失败。
 * 故坐标必须用气泡提示做客观校验，不能直接信任AI坐标。
 */
async function confirmDockIcon(agent, device, pos, expectWord) {
  const pc = device.getPCService();
  await pc.mouse.move([{ x: pos.x, y: pos.y }]);
  await sleep(1500); // 等任务栏hover气泡弹出
  try {
    return await withTimeout(
      agent.aiBoolean(`任务栏里鼠标光标所指图标的上方是否弹出了名称气泡提示，且提示文字里有"${expectWord}"字样（提示可能带后缀，例如"${expectWord}-102个文件"也算命中；没有气泡或提示是别的应用名则不算）`),
      60000,
      `任务栏图标校验(${expectWord})`
    );
  } catch (e) {
    console.log(`任务栏图标校验异常(${pos.x},${pos.y}): ${e.message}`);
    return false;
  }
}

/**
 * 定位并校验回收站图标坐标。
 * 以AI候选为基准，按图标宽度向左右扩展候选，逐个用气泡提示校验，命中即返回；
 * 全部失败时回退AI候选（不阻塞用例，由后续 drag 前的 tips 校验兜底）。
 */
async function findTrashPosVerified(agent, system, device, baseHint = null) {
  let base = baseHint || null;
  if (!base) {
    try {
      base = await findTrashPos(agent, system, device);
    } catch (e) {
      console.log(`定位回收站异常: ${e.message}`);
    }
  }
  if (!base) base = { x: 552, y: 1056 };
  const offsets = [0, DOCK_ICON_W, -DOCK_ICON_W, DOCK_ICON_W * 2, -DOCK_ICON_W * 2];
  for (const d of offsets) {
    const p = { x: base.x + d, y: base.y };
    if (p.x < 20 || p.x > 1900) continue;
    if (await confirmDockIcon(agent, device, p, '回收站')) {
      console.log(`回收站图标校验通过: ${JSON.stringify(p)}（相对AI候选偏移 ${d}px）`);
      return p;
    }
    console.log(`候选(${p.x},${p.y}) 气泡提示不是回收站`);
  }
  console.log('回收站图标气泡校验全部失败，回退AI候选坐标');
  return base;
}

describe('1936677-【任务栏】【插件区域】拖拽文件至回收站的tips显示', () => {

  const TRASH_DESKTOP = '/usr/share/applications/dde-trash.desktop';
  let trashWasDocked = false;

  beforeAll(async ({ device, uos, agent, system }) => {
    // 加载公共函数（顶层 await 不被执行器支持，放到 beforeAll 内）
    if (!dockTrashFromLauncher) {
      const m = await import(await resolveCommonModule('trash.ts'));
      withTimeout = m.withTimeout;
      getPosByHover = m.getPosByHover;
      getPosByQuery = m.getPosByQuery;
      locateWithRetry = m.locateWithRetry;
      findTrashByPixel = m.findTrashByPixel;
      findTrashPos = m.findTrashPos;
      isTrashDocked = m.isTrashDocked;
      dockTrashFromLauncher = m.dockTrashFromLauncher;
    }
    console.log('beforeAll: 前置条件-启动器内回收站右键菜单发送到任务栏；在桌面创建测试文件');
    // 本版本dde-shell插件区无trash surface（trash::trash无provider），回收站以应用图标形式驻留（dde-trash.desktop）
    trashWasDocked = await isTrashDocked(system, TRASH_DESKTOP);
    // 前置条件：启动器内「回收站」→ 右键菜单「发送到任务栏」
    await dockTrashFromLauncher({ agent, uos, system, device }, TRASH_DESKTOP);
    console.log(`回收站驻留状态: 测试前=${trashWasDocked}，现=已驻留`);
    // 在桌面创建测试文件（短文件名避免图标文字换行；创建后cat验证防偶发写入异常）
    const okInit = await ensureFile(system);
    if (!okInit) throw new Error('beforeAll: t77.txt 创建验证连续失败');
    await system.exec(`chmod 664 "${DESKTOP_FILE}" 2>/dev/null`);
    await sleep(3000);
    // 清理回收站中可能残留的同名测试条目（按原路径匹配，含被系统改名的副本），保证落放后文件名可预期
    await purgeTestTrash(system);
    // 最小化所有窗口，显示桌面（需要看到桌面文件图标）
    // 先激活一个窗口退出可能遗留的"显示桌面模式"，再最小化所有窗口并确认无遮挡
    await ensureDesktopVisible(system);
  });

  test('1936677-【任务栏】【插件区域】拖拽文件至回收站的tips显示', async ({ device, uos, agent, system }) => {
    const pc = device.getPCService();

    // 步骤1: 将桌面文件拖拽到任务栏回收站处（悬停不松手），显示"移动到回收站"tips
    console.log('步骤1: 拖拽文件到回收站上方悬停，验证tips');
    // 自愈等待：dde-desktop对新文件图标偶发刷新延迟，未显示时F5刷新桌面重试
    let iconOk = false;
    for (let i = 1; i <= 5; i++) {
      // 每轮先确保文件存在（cat验证+重试，防跑测环境偶发写入异常）
      await ensureFile(system);
      await sleep(3000);
      try {
        iconOk = await withTimeout(agent.aiBoolean('当前桌面上是否存在名为 t77.txt 的白色文件图标？'), 90000, `等待图标${i}`);
        console.log(`第${i}次检查 t77 图标可见性: ${iconOk}`);
      } catch (e) { console.log(`第${i}次检查异常: ${e.message}`); }
      if (iconOk) break;
      // 路径1: rm+重建触发inotify增量刷新（dde-desktop对新文件偶发失灵）
      console.log(`第${i}次未显示，rm+重建文件走inotify路径`);
      await system.exec(`rm -f "${DESKTOP_FILE}"`);
      await sleep(1000);
      await ensureFile(system);
      await sleep(5000);
      try {
        iconOk = await withTimeout(agent.aiBoolean('当前桌面上是否存在名为 t77.txt 的白色文件图标？'), 90000, `重建后检查${i}`);
        console.log(`重建后再检查: ${iconOk}`);
      } catch (e) { console.log(`重建后检查异常: ${e.message}`); }
      if (iconOk) break;
      // 路径2: 终极兜底——重启前必须确保文件已存在（若重启时文件不在，desktop全量扫描后
      // 重建文件只能再依赖inotify，失灵时图标永不显示），重启后desktop全量扫描桌面目录必然显示
      console.log('仍未显示，确保文件存在后重启dde-shell@DDE走全量扫描兜底');
      const okCreate = await ensureFile(system);
      if (!okCreate) throw new Error('t77.txt 创建验证连续失败（exec写入异常）');
      await system.exec(`systemctl --user restart dde-shell@DDE.service`);
      await sleep(9000);
      // 服务实例重启不含desktop实例（独立进程dde-shell -p org.deepin.ds.desktop），
      // desktop未全量重扫时新文件图标仍不显示；杀desktop实例由dde-daemon重新拉起触发全量扫描
      const rd1 = await system.exec(`pgrep -f 'dde-shell -p org.deepin.ds.desktop' || true`);
      if (String(rd1.stdout || '').trim()) {
        await system.exec(`pkill -f 'dde-shell -p org.deepin.ds.desktop' || true`);
        await sleep(4000);
        const rd2 = await system.exec(`pgrep -f 'dde-shell -p org.deepin.ds.desktop' || true`);
        if (!String(rd2.stdout || '').trim()) {
          await system.exec(`setsid nohup dde-shell -p org.deepin.ds.desktop >/dev/null 2>&1 &`);
          await sleep(8000);
        }
        console.log('desktop实例已重启（触发桌面目录全量扫描）');
      }
      const rAfter = await system.exec(`ls -la "${DESKTOP_FILE}"`);
      console.log(`重启后文件确认: ${String(rAfter.stdout || '').trim()}`);
    }
    if (!iconOk) throw new Error('桌面 t77.txt 图标始终未显示（dde-desktop未刷新）');
    // 拖拽前置：强制最小化所有窗口并确认桌面无遮挡（AI定位和按下都需要桌面可见，遮挡时按下会落到应用窗口）
    await ensureDesktopVisible(system);
    // 拖拽端点优先使用AI定位（任务栏回收站位置会随驻留应用数量漂移；固定坐标已失效）
    let filePos;
    let trashPos;
    try {
      filePos = await getPosByHover(agent, system, '桌面上名为 t77.txt 的白色文件图标');
    } catch (e) {
      console.log(`AI定位t77文件图标异常: ${e.message}，使用固定坐标兜底`);
      filePos = { x: 140, y: 603 };
    }
    try {
      trashPos = await findTrashPosVerified(agent, system, device);
    } catch (e) {
      console.log(`定位回收站图标异常: ${e.message}`);
    }
    if (!trashPos) {
      console.log('回收站定位失败，使用固定坐标兜底');
      trashPos = { x: 552, y: 1056 };
    }
    console.log(`拖拽端点: 文件=${JSON.stringify(filePos)} 回收站=${JSON.stringify(trashPos)}`);
    // 步骤1拖拽tips偶发不出现（dde-dock拖放会话超时、坐标偏差落放在相邻图标等），
    // 最多3次自愈：失败时释放鼠标→移走→重新定位→重拖；成功则保持鼠标按住直接进入步骤2，
    // 避免破坏"单次按住→拖到回收站→拖出→松手"的连续拖拽模型（run实证：中途松手再按会被回收站提前接收）。
    let step1TipsOk = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
      console.log(`步骤1 拖拽tips第${attempt}次`);
      await pc.mouse.releaseButton(0).catch(() => {}); // 确保上轮不残留拖拽状态
      await pc.mouse.move([{ x: 960, y: 400 }]);
      await sleep(800);
      if (attempt > 1) {
        // 每轮重试都重新定位（任务栏图标布局可能变化）
        await ensureDesktopVisible(system);
        try { filePos = await getPosByHover(agent, system, '桌面上名为 t77.txt 的白色文件图标'); }
        catch (e) { console.log(`步骤1重试${attempt}: 重定位t77失败: ${e.message}`); }
        try { trashPos = await findTrashPosVerified(agent, system, device, trashPos); }
        catch (e) { console.log(`步骤1重试${attempt}: 重定位回收站失败: ${e.message}`); }
        console.log(`步骤1重试${attempt}: 端点 文件=${JSON.stringify(filePos)} 回收站=${JSON.stringify(trashPos)}`);
      }
      await pc.mouse.move([{ x: filePos.x, y: filePos.y }]);
      await sleep(600);
      await pc.mouse.pressButton(0);
      await sleep(400);
      try {
        // 移动到回收站图标上悬停
        const steps = 10;
        for (let i = 1; i <= steps; i++) {
          await pc.mouse.move([
            { x: Math.round(filePos.x + ((trashPos.x - filePos.x) * i) / steps), y: Math.round(filePos.y + ((trashPos.y - filePos.y) * i) / steps) },
          ]);
          await sleep(60);
        }
        await sleep(5000); // 悬停5秒等tips气泡弹出（run15实证悬停1秒时AI截图气泡未及显示）
        // tips气泡跟随拖拽幽灵显示（可能在任务栏上方或拖拽文件附近，run18实证），断言只要求出现该提示文字
        step1TipsOk = await withTimeout(
          agent.aiBoolean('屏幕上出现"移动到回收站"的提示文字（拖拽文件悬停在任务栏回收站图标上时出现的气泡提示，位置可能在任务栏上方或拖拽文件附近）'),
          120000,
          `步骤1tips断言(第${attempt}次)`
        );
        console.log(`步骤1tips断言(第${attempt}次): ${step1TipsOk}`);
        if (step1TipsOk) break; // 成功则跳出循环，鼠标仍保持按住在 trashPos 处，直接进入步骤2
      } catch (e) {
        console.log(`步骤1拖拽tips异常(第${attempt}次): ${e.message}`);
      }
      // tips 未出现，释放鼠标后进入下一轮重试
    }
    if (!step1TipsOk) throw new Error('步骤1: 拖拽到回收站后"移动到回收站"tips连续3次未出现');
    // 到这里鼠标仍处于按住状态且悬停在 trashPos 上，与原流程一致，直接进入步骤2拖离

    // 步骤1成功后，步骤2-4整体包裹 try/finally 保证异常时鼠标松开
    try {
      // 步骤2: 将文件拖拽出回收站（任务栏上方桌面空白区域），tips消失
      console.log('步骤2: 拖离回收站，tips应消失');
      const outX = trashPos.x - 200;
      const outY = trashPos.y - 300;
      for (let i = 1; i <= 8; i++) {
        await pc.mouse.move([
          { x: Math.round(trashPos.x + ((outX - trashPos.x) * i) / 8), y: Math.round(trashPos.y + ((outY - trashPos.y) * i) / 8) },
        ]);
        await sleep(60);
      }
      await sleep(2500); // 拖离后等tips气泡消失
      // 拖拽仍在进行（未松开），直接断言tips消失
      await withTimeout(agent.aiAssert('屏幕上不再显示"移动到回收站"的提示文字'), 120000, '断言tips消失');

      // 步骤3: 在当前位置松开鼠标左键，文件回到原来的目录（桌面）
      console.log('步骤3: 松开鼠标，文件应保留在桌面');
      await pc.mouse.releaseButton(0);
      await sleep(1500);
      const stillThere = await system.exec(`test -f "${DESKTOP_FILE}" && echo yes || echo no`);
      if (String(stillThere.stdout).trim() !== 'yes') throw new Error('松手后桌面文件不应被删除或移动');
      await ensureDesktopVisible(system);
      await withTimeout(agent.aiAssert('桌面上仍然显示名为 t77.txt 的文件图标，文件回到原来位置，没有被移入回收站'), 120000, '断言文件在桌面');

      // 步骤4+5: 再将文件拖拽到回收站处松开，文件进入回收站
      console.log('步骤4: 再次拖拽文件到回收站并松手');
      await closeStrayFileWindows(system);
      await ensureDesktopVisible(system);
      // 步骤2拖离、步骤3松手后，文件图标的抓取点恰好落在步骤3释放点(outX,outY)——确定性坐标，
      // 直接从该点起拖（实测从原位置(140,33)拖会抓空；AI重定位此处易指向桌面其他位置）
      const filePos2 = { x: outX, y: outY };
      // 回收站坐标必须以气泡提示校验过（findTrashPosVerified），落放前还要用tips确认目标已激活：
      // run13实证AI重定位偏到x=501（真实回收站≈552），松手落在"文本编辑器"图标上，文件被打开而非移入回收站
      const trashPos2 = await findTrashPosVerified(agent, system, device, trashPos).catch(() => trashPos);
      const trashCands = [
        trashPos2,
        { x: trashPos2.x + DOCK_ICON_W, y: trashPos2.y },
        { x: trashPos2.x - DOCK_ICON_W, y: trashPos2.y },
        { x: trashPos2.x + DOCK_ICON_W * 2, y: trashPos2.y },
      ].filter((p) => p.x > 20 && p.x < 1900);
      console.log(`再次拖拽端点: 文件=${JSON.stringify(filePos2)} 回收站校验坐标=${JSON.stringify(trashPos2)} 候选数=${trashCands.length}`);
      // 检查5: 文件正常进入回收站（fs客观检查为主，多候选+重试）
      // 优化：把昂贵的 ensureDesktopVisible 从「每候选失败后」（8次调用 = 1-2分钟）
      // 移到「每轮开始前」（2次调用 = 20-30秒），候选之间只做 closeStrayFileWindows + sleep 自愈
      let inTrash = 'no';
      let tipsSeen = false;
      dragLoop:
      for (let attempt = 1; attempt <= 3; attempt++) {
        // 每轮开始前先做一次完整的桌面可见性保证（minimize + AI 确认），
        // 但候选之间只 closeStrayFileWindows（落放偏差可能打开了窗口），节省每次 10-20s 的 AI 开销
        await closeStrayFileWindows(system);
        await ensureDesktopVisible(system);
        // 每轮确保起点文件图标仍在（minimize 桌面窗口可能触发桌面刷新使图标轻微偏移）
        let curFile = filePos2;
        try {
          const fresh = await getPosByHover(agent, system, '桌面上名为 t77.txt 的白色文件图标');
          if (fresh && fresh.y > 100 && fresh.y < 1000) curFile = fresh;
        } catch (e) {
          console.log(`第${attempt}轮 重定位文件失败: ${e.message}，沿用 ${JSON.stringify(curFile)}`);
        }
        // 每轮尝试重新定位回收站（closeStrayFileWindows 可能触发任务栏布局重排）
        let roundCands = trashCands;
        try {
          const refreshedTrash = await findTrashPosVerified(agent, system, device, trashPos2).catch(() => trashPos2);
          roundCands = [
            refreshedTrash,
            { x: refreshedTrash.x + DOCK_ICON_W, y: refreshedTrash.y },
            { x: refreshedTrash.x - DOCK_ICON_W, y: refreshedTrash.y },
          ].filter((p) => p.x > 20 && p.x < 1900);
          console.log(`第${attempt}轮 端点 文件=${JSON.stringify(curFile)} 回收站=${JSON.stringify(refreshedTrash)} 候选数=${roundCands.length}`);
        } catch (e) {
          console.log(`第${attempt}轮 重定位回收站失败: ${e.message}，使用上一轮候选`);
        }
        for (let ci = 0; ci < roundCands.length; ci++) {
          const target = roundCands[ci];
          // 整段拖拽（按下→分步移动→悬停→松手）必须放在同一条 xdotool 命令里一次执行完成。
          // 每步单独一次 system.exec 时，单次调用开销≈1.5s，12步把拖拽拉到20s以上，
          // dde-dock 的拖放会话在此期间被取消（拖拽幽灵消失、落放被拒绝）；
          // 合并为一条命令后整段仅约5s，与手工验证一致。
          const steps = [];
          for (let i = 1; i <= 12; i++) {
            const x = Math.round(curFile.x + ((target.x - curFile.x) * i) / 12);
            const y = Math.round(curFile.y + ((target.y - curFile.y) * i) / 12);
            steps.push(`mousemove ${x} ${y} sleep 0.06`);
          }
          // 悬停 5s 等拖放目标激活（步骤1 已验证 5s 足够；4s 时 dde-dock 偶发未激活落放被拒绝）
          // 用例步骤4要求拖拽时显示"移动到回收站"tips，故先不松手，悬停后断言tips，再单独松手
          // （与步骤1同一模式：保持按住时tips持续显示，AI截图可正常捕获）
          await system.exec(
            `xdotool mousemove ${curFile.x} ${curFile.y} sleep 0.4 mousedown 1 sleep 0.4 ${steps.join(' ')} sleep 5`
          );
          let tipsShown = false;
          try {
            await withTimeout(
              agent.aiAssert('屏幕上出现"移动到回收站"的提示文字（拖拽文件悬停在任务栏回收站图标上时显示的白色气泡提示）'),
              120000,
              `步骤4tips断言(第${attempt}轮候选${ci + 1})`
            );
            tipsShown = true;
          } catch (e) {
            console.log(`步骤4tips断言未通过(第${attempt}轮候选${ci + 1}): ${e.message}`);
          } finally {
            await system.exec('xdotool mouseup 1');
          }
          await sleep(3000);
          console.log(`步骤4tips检查(第${attempt}轮候选${ci + 1}): ${tipsShown}`);
          if (tipsShown) tipsSeen = true;
          // 按 trashinfo 的原路径判定（回收站有同名条目时系统会改名，固定文件名会误判）
          const entry = await trashEntryName(system);
          inTrash = entry ? 'yes' : 'no';
          console.log(`回收站文件检查(第${attempt}次, 候选(${target.x},${target.y})): ${inTrash}${entry ? ` 条目=${entry}` : ''}`);
          if (inTrash === 'yes') break dragLoop;
          // 文件已离开桌面（拖放未被取消）时不重试，交由下方检查判定
          const still = await system.exec(`test -f "${DESKTOP_FILE}" && echo yes || echo no`);
          if (String(still.stdout).trim() !== 'yes') break dragLoop;
          // 落放落在相邻图标上会"用该应用打开文件"，候选之间只关窗口+sleep 自愈
          await closeStrayFileWindows(system);
          await sleep(2000);
        }
        console.log(`文件未入回收站且仍在桌面，第${attempt}轮结束`);
      }
      if (!tipsSeen) throw new Error('步骤4: 再次拖拽到回收站时未显示"移动到回收站"tips');
      if (inTrash !== 'yes') throw new Error('文件未进入回收站（回收站中无原路径为桌面 t77.txt 的条目）');
      // 回收站元信息校验：trashinfo 应记录文件原始路径在桌面
      const trashName = await trashEntryName(system);
      const infoChk = await system.exec(`cat "${TRASH_INFO}/${trashName}.trashinfo" 2>/dev/null || true`);
      console.log(`回收站trashinfo(${trashName}): ${String(infoChk.stdout || '').replace(/\n/g, ' | ').trim()}`);
      const goneFromDesktop = await system.exec(`test -f "${DESKTOP_FILE}" && echo yes || echo no`);
      if (String(goneFromDesktop.stdout).trim() === 'yes') throw new Error('桌面文件应已被移入回收站，但桌面仍存在');
      await ensureDesktopVisible(system);
      await withTimeout(agent.aiAssert('桌面上没有名为 t77.txt 的文件图标'), 120000, '断言文件入回收站');
    } finally {
      // 确保松开鼠标，避免拖拽状态残留
      await pc.mouse.releaseButton(0).catch(() => {});
    }
  }, { timeout: 600000, tags: ['1936677', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 清理测试文件（桌面与回收站），恢复回收站驻留状态');
    // 关闭测试过程中被误打开的文件窗口（落放偏差时会在文本编辑器里打开 t77.txt）
    await closeStrayFileWindows(system);
    await system.exec(`rm -f "${DESKTOP_FILE}" 2>/dev/null`);
    await purgeTestTrash(system);
    try {
      if (!trashWasDocked) {
        // 测试前未驻留则取消驻留（恢复原状）
        await system.exec(`busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 RequestUndock s '${TRASH_DESKTOP}'`);
        await sleep(1000);
      }
    } catch (e) {
      console.log(`afterAll恢复驻留状态异常: ${e.message}`);
    }
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(500);
  });
});
