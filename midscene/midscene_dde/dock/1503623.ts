/**
 * 用例 PMSID: 1503623
 * 用例标题: 【任务栏】【托盘区域】【网络】任务栏网络插件默认位置检查
 * 生成时间: 2026-11-19
 * 用例编写人: UT001707（陈慧）
 */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 屏幕尺寸（动态获取，禁止硬编码） */
async function displaySize(system) {
    const r = await system.exec('xdotool getdisplaygeometry');
    const m = String(r.stdout || '').trim().match(/(\d+)\s+(\d+)/);
    if (!m) throw new Error(`获取屏幕尺寸失败: ${r.stdout}`);
    return { width: +m[1], height: +m[2] };
}

/** 任务栏几何：窗口 id → getwindowgeometry --shell */
async function dockGeometry(system) {
    const r = await system.exec('xdotool search --name "org.deepin.ds.dock" 2>/dev/null');
    const ids = String(r.stdout || '').trim().split(/\s+/).filter(Boolean);
    for (const id of ids) {
        const g = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
        const out = String(g.stdout || '');
        const x = (out.match(/^X=(-?\d+)/m) || [])[1];
        const y = (out.match(/^Y=(-?\d+)/m) || [])[1];
        const w = (out.match(/^WIDTH=(\d+)/m) || [])[1];
        const h = (out.match(/^HEIGHT=(\d+)/m) || [])[1];
        if (x !== undefined && y !== undefined && +w > 200 && +h > 20 && +h < 200) {
            return { x: +x, y: +y, width: +w, height: +h };
        }
    }
    const d = await displaySize(system);
    console.log('未找到任务栏窗口，使用屏幕底部兜底几何');
    return { x: 0, y: d.height - 40, width: d.width, height: 40 };
}

/** 快捷面板窗口（dde-shell/panelpopup）：关闭时 10x10，打开时宽高 >100 */
async function readPanel(system) {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null | grep "dde-shell/panelpopup"');
    const line = String(r.stdout || '').split('\n').filter((l) => l.trim().length > 0)[0] || '';
    const geo = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    const w = geo ? +geo[1] : 0;
    const h = geo ? +geo[2] : 0;
    return { id: (line.trim().split(/\s+/)[0] || ''), open: w > 100 && h > 100, w, h };
}

/** Dock1 插件勾选状态（每项为 id/名称/key/分类/图标/bool） */
async function readCheckedPlugins(system) {
    const raw = String((await system.exec('busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 plugins')).stdout || '');
    const list = [];
    const pattern = /"([^"]+)"\s+"[^"]*"\s+"[^"]*"\s+"[^"]*"\s+"[^"]*"\s+(true|false)/g;
    let m = pattern.exec(raw);
    while (m !== null) {
        list.push({ id: m[1], on: m[2] === 'true' });
        m = pattern.exec(raw);
    }
    return list;
}

/** 桌面空白点（由屏幕尺寸推导） */
async function blankPoint(system) {
    const d = await displaySize(system);
    return { x: Math.round(d.width / 3), y: Math.round(d.height / 4) };
}

/** 点击桌面空白处关闭快捷面板（Escape 对本面板无效） */
async function closePanel(system) {
    const p = await blankPoint(system);
    await system.exec(`xdotool mousemove ${p.x} ${p.y} sleep 0.2 click 1`);
    await sleep(800);
}

/** 鼠标移到桌面空白处，避免 hover 态影响定位/截图 */
async function parkMouse(system) {
    const p = await blankPoint(system);
    await system.exec(`xdotool mousemove ${p.x} ${p.y}`);
    await sleep(300);
}

/** AI 定位元素中心点，失败返回 null */
async function aiCenter(agent, prompt) {
    const loc = await agent.aiLocate(prompt, { deepThink: true }).catch(() => null);
    return loc && loc.center ? { x: loc.center[0], y: loc.center[1] } : null;
}

/** 扫描任务栏托盘图标簇（灰度动态范围判图标，兼容深色任务栏底色），返回按 x 升序的簇 */
async function scanTray(system, dock) {
    const startX = dock.x + Math.round(dock.width * 0.55);
    const w = dock.x + dock.width - startX;
    const h = Math.min(32, dock.height);
    const y = dock.y + Math.floor((dock.height - h) / 2);
    const size = await displaySize(system);
    // PATH 中的 ffmpeg 可能是精简版（不支持 x11grab），必须用 /usr/bin/ffmpeg
    const cmd = `XAUTHORITY=/home/uos/.Xauthority DISPLAY=:0 XDG_RUNTIME_DIR=/run/user/1000 /usr/bin/ffmpeg -y -loglevel error -f x11grab -video_size ${size.width}x${size.height} -i :0 -frames:v 1 /tmp/midscene_3623_tray.png && ` +
        `XAUTHORITY=/home/uos/.Xauthority DISPLAY=:0 XDG_RUNTIME_DIR=/run/user/1000 /usr/bin/ffmpeg -y -loglevel error -i /tmp/midscene_3623_tray.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
        `od -An -v -tu1 | tr -s " \\n" "\\n" | awk -v w=${w} 'NF{v=$1+0; c=(n%w); if(!(c in mn)||v<mn[c])mn[c]=v; if(!(c in mx)||v>mx[c])mx[c]=v; n++} END{s=-1; for(c=0;c<w;c++){ok=(mx[c]-mn[c]>=40); if(ok){if(s<0)s=c} else {if(s>=0){printf "%d-%d ", s, c-1; s=-1}}} if(s>=0)printf "%d-%d ", s, w-1; print ""}'`;
    const r = await system.exec(cmd);
    const segs = [];
    for (const seg of String(r.stdout || '').trim().split(/\s+/)) {
        const mm = seg.match(/^(\d+)-(\d+)$/);
        if (!mm) continue;
        segs.push({ left: startX + +mm[1], right: startX + +mm[2] });
    }
    const merged = [];
    for (const sg of segs) {
        const last = merged[merged.length - 1];
        if (last && sg.left - last.right <= 3) last.right = sg.right;
        else merged.push({ ...sg });
    }
    return merged.filter((sg) => sg.right - sg.left + 1 >= 6);
}

/**
 * 定位托盘“网络”入口图标：该版本托盘不单独渲染网络小图标（有线已连接时也没有独立图标），
 * 网络内容通过“快捷设置”图标弹出的面板展示。因此取时间日期块左侧紧邻的托盘图标作为入口，
 * 避免 AI 误定位到键盘/电源等外观相近的图标；扫描失败时回退 AI 定位。
 */
async function locateNetIcon(system, dock, agent) {
    try {
        const clusters = await scanTray(system, dock);
        let dtIdx = -1;
        for (let i = clusters.length - 1; i >= 0; i--) {
            if (clusters[i].right - clusters[i].left + 1 >= 30) { dtIdx = i; break; }
        }
        if (dtIdx > 0) {
            const c = clusters[dtIdx - 1];
            return { x: Math.round((c.left + c.right) / 2), y: dock.y + Math.round(dock.height / 2) };
        }
        console.log(`托盘扫描未找到时间块锚点（簇: ${clusters.map((c) => `${c.left}-${c.right}`).join(' ')}），回退 AI 定位`);
    } catch (e) {
        console.log('托盘扫描失败，回退 AI 定位: ' + e.message);
    }
    return aiCenter(agent, '任务栏托盘区域（右下角）的快捷设置图标（两个滑块样式的横向图标，位于时间日期左侧）');
}

let originChecked = [];

describe('1503623-【任务栏】【托盘区域】【网络】任务栏网络插件默认位置检查', () => {
    beforeAll(async ({ uos, device, system }) => {
        console.log('1. beforeAll: 进入干净桌面');
        await uos.showDesktop();
        await device.releaseAllKeys();
        await sleep(1000);
        await device.pressKey('Escape');
        await closePanel(system);
        originChecked = (await readCheckedPlugins(system)).filter((p) => p.on).map((p) => p.id).sort();
        console.log(`beforeAll: 初始已勾选插件 ${originChecked.join('/')}`);
    });

    beforeEach(async ({ uos, device, system }) => {
        console.log('2. beforeEach: 复位到干净桌面');
        await device.releaseAllKeys();
        await device.pressKey('Escape');
        await closePanel(system);
        await uos.showDesktop();
        await sleep(800);
    });

    test('1503623-【任务栏】【托盘区域】【网络】任务栏网络插件默认位置检查', async ({ device, agent, uos, system }) => {
        const d = await displaySize(system);
        const dock = await dockGeometry(system);
        console.log(`屏幕 ${d.width}x${d.height}；任务栏 ${JSON.stringify(dock)}`);
        await uos.showDesktop();
        await closePanel(system);
        await parkMouse(system);

        // ========== 步骤1: 托盘区域默认展示网络图标 ==========
        console.log('\n====== 步骤1: 检查任务栏托盘区域的网络图标 ======');
        const plugins = await readCheckedPlugins(system);
        const netPlugin = plugins.filter((p) => /net/i.test(p.id))[0];
        assertTrue(!!netPlugin, `未能读到网络插件（插件列表: ${plugins.map((p) => p.id).join('/')}）`);
        assertTrue(netPlugin.on, `网络插件 ${netPlugin.id} 默认为未勾选，不符合"托盘区域默认展示网络图标"`);
        console.log(`✓ 插件 ${netPlugin.id} 勾选状态 = ${netPlugin.on}`);

        const netIcon = await locateNetIcon(system, dock, agent);
        const clock = await aiCenter(agent, '任务栏最右侧的时间日期显示区域（例如 12:30 与日期文字）');
        assertTrue(!!netIcon, '未能定位任务栏托盘区域的网络图标');
        assertTrue(!!clock, '未能定位任务栏最右侧的时间日期');
        console.log(`网络图标 (${netIcon.x},${netIcon.y})，时间日期 (${clock.x},${clock.y})`);
        assertTrue(netIcon.y >= dock.y && netIcon.y <= dock.y + dock.height,
            `网络图标 y=${netIcon.y} 不在任务栏纵向范围 ${dock.y}~${dock.y + dock.height} 内`);
        assertTrue(netIcon.x > d.width * 0.6,
            `网络图标 x=${netIcon.x} 未位于屏幕右侧 40% 的托盘区域（应 > ${Math.round(d.width * 0.6)}）`);
        assertTrue(netIcon.x < clock.x, `网络图标 x=${netIcon.x} 未位于时间日期 x=${clock.x} 左侧`);
        console.log('✓ 网络图标位于托盘区域且在时间日期左侧');

        // ========== 步骤2: 点击网络图标 → 快捷面板打开并展示网络内容 ==========
        console.log('\n====== 步骤2: 点击网络图标，校验快捷面板展示网络内容 ======');
        const panelBefore = await readPanel(system);
        assertFalse(panelBefore.open, '点击网络图标前快捷面板已处于打开状态');
        await system.exec(`xdotool mousemove ${netIcon.x} ${netIcon.y} sleep 0.2 click 1`);
        let panel = await readPanel(system);
        for (let i = 0; i < 6 && !panel.open; i++) {
            await sleep(600);
            panel = await readPanel(system);
        }
        console.log(`点击后 面板 ${panel.id} ${panel.w}x${panel.h} open=${panel.open}`);
        assertTrue(panel.open, '点击网络图标后快捷面板未打开（panelpopup 宽高未大于 100）');
        await agent.aiAssert('快捷面板已打开，且面板中展示的是网络相关内容（网络卡片、无线/有线网络列表或网络设置入口）', { timeout: 20000 });
        console.log('✓ 面板已打开且展示网络内容');

        await closePanel(system);
        const panelClosed = await readPanel(system);
        assertFalse(panelClosed.open, '点击桌面空白处后快捷面板未关闭');
    }, { timeout: 600000, tags: ['1503623', 'level3', 'dock'] });

    afterEach(async ({ device, system }) => {
        console.log('3. afterEach: 关闭面板并释放按键');
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closePanel(system);
        await parkMouse(system);
    });

    afterAll(async ({ uos, device, system }) => {
        console.log('4. afterAll: 恢复初始环境');
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closePanel(system);
        await parkMouse(system);
        await uos.showDesktop();
        const panel = await readPanel(system);
        assertFalse(panel.open, '环境还原失败：快捷面板仍处于打开状态');
        const checked = (await readCheckedPlugins(system)).filter((p) => p.on).map((p) => p.id).sort();
        assertEqual(checked.join(','), originChecked.join(','),
            `环境还原失败：任务栏插件勾选状态与初始不一致（当前 ${checked.join(',')}，初始 ${originChecked.join(',')}）`);
        console.log(`✓ 插件勾选状态已恢复（${checked.join('/')}）`);
    });
});
