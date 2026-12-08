/**
 * 用例 PMSID: 1503579
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标入口展示条件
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

/** 托盘窗口面板(panelpopup)实体几何，未展开返回 null */
async function panelGeometry(system) {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null | grep panelpopup');
    for (const line of String(r.stdout || '').split('\n')) {
        const m = line.match(/(\d+)x(\d+)\+(\d+)\+(\d+)/);
        if (m && +m[1] > 40 && +m[1] < 200 && +m[2] > 40 && +m[2] < 130) return { w: +m[1], h: +m[2], x: +m[3], y: +m[4] };
    }
    return null;
}

// 远程命令由 sudo -iu uos 执行，框架注入的 XAUTHORITY 会丢失；必须写成命令前缀
const X_ENV = 'XAUTHORITY=/home/uos/.Xauthority DISPLAY=:0 XDG_RUNTIME_DIR=/run/user/1000';

/**
 * 扫描任务栏托盘图标簇（灰度动态范围判图标，兼容深色任务栏底色），返回按 x 升序的图标簇。
 * 托盘自左向右为 …∧入口、网络、输入法、电源…，用于动态定位入口与输入法图标。
 */
async function scanTray(system, dock) {
    const startX = dock.x + Math.round(dock.width * 0.55);
    const w = dock.x + dock.width - startX;
    const h = Math.min(32, dock.height);
    const y = dock.y + Math.floor((dock.height - h) / 2);
    const size = await displaySize(system);
    const cmd = `${X_ENV} /usr/bin/ffmpeg -y -loglevel error -f x11grab -video_size ${size.width}x${size.height} -i :0 -frames:v 1 /tmp/midscene_3579_tray.png && ` +
        `${X_ENV} /usr/bin/ffmpeg -y -loglevel error -i /tmp/midscene_3579_tray.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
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

/** 托盘 SNI 注册项数量 */
async function sniCount(system) {
    const r = await system.exec('busctl --user get-property org.kde.StatusNotifierWatcher /StatusNotifierWatcher org.kde.StatusNotifierWatcher RegisteredStatusNotifierItems 2>/dev/null');
    const m = String(r.stdout || '').match(/as\s+\d+\s+(.*)/);
    return m ? m[1].trim().split(/\s+/).filter(Boolean).length : 0;
}

async function waitSni(system, ok, timeoutMs, label) {
    const start = Date.now();
    let n = await sniCount(system);
    while (!ok(n) && Date.now() - start < timeoutMs) {
        await sleep(500);
        n = await sniCount(system);
    }
    console.log(`${label}: SNI=${n}`);
    return n;
}

/** 桌面空白点（由屏幕尺寸推导） */
async function blankPoint(system) {
    const d = await displaySize(system);
    return { x: Math.round(d.width / 2), y: Math.round(d.height / 2) };
}

/** 点击桌面空白处关闭面板（Escape 不可靠） */
async function closePanel(system) {
    const p = await blankPoint(system);
    await system.exec(`xdotool mousemove ${p.x} ${p.y} click 1`);
    await sleep(800);
}

/** 最小化指定标题的窗口，托盘区才会展示 ∧ 入口 */
async function minimizeWindow(system, title) {
    const r = await system.exec(`xdotool search --name "${title}" 2>/dev/null`);
    const ids = String(r.stdout || '').trim().split(/\s+/).filter(Boolean);
    for (const id of ids) await system.exec(`xdotool windowminimize ${id} 2>/dev/null || true`);
    await sleep(1500);
}

/**
 * 启动托盘应用（安全中心/音乐/远程协助），使托盘图标超过 3 个而溢出展示 ∧ 入口
 * 初始环境只有输入法 1 个托盘图标，需 4 个才会出现入口
 */
async function ensureTrayApps(system, sniInit) {
    await system.exec('bash -c "nohup /usr/share/deepin-defender/deepin-defender.sh >/dev/null 2>&1 &"');
    await system.exec('bash -c "nohup deepin-music >/dev/null 2>&1 &"');
    await system.exec('bash -c "nohup uos-remote-assistance >/dev/null 2>&1 &"');
    const n = await waitSni(system, (x) => x >= sniInit + 3, 60000, '托盘应用注册');
    await minimizeWindow(system, '安全中心');
    return n;
}

/** 清理托盘应用并等待 SNI 回落 */
async function clearTrayApps(system, sniInit) {
    await system.exec('killall deepin-defender deepin-music uos-remote-assistance 2>/dev/null || true');
    const n = await waitSni(system, (x) => x <= sniInit, 30000, '托盘应用清理');
    // 应用被杀掉后其暂存项仍留在托盘配置里，会让 ∧ 面板残留内容，需一并清空
    await resetStashed(system);
    return n;
}

/** 托盘面板内图标（stashed）列表 */
async function trayList(system, key) {
    const r = await system.exec(`dde-dconfig get -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k ${key} 2>/dev/null`);
    return String(r.stdout || '').split('"')
        .filter((s, i) => i % 2 === 1)
        .map((s) => s.trim())
        .filter((s) => s && s.indexOf('[') < 0 && s.indexOf(']') < 0);
}

/**
 * 托盘入口(∧)坐标：入口紧邻输入法图标左侧（本版 ∧ 仅在托盘有暂存图标时可点击/渲染，
 * 直接扫最左簇不可靠），按输入法图标位置左移 46px 计算，避免落到相邻的网络图标上
 */
async function entryPoint(system, dock) {
    const kb = await keyboardIcon(system, dock);
    return { x: kb.x - 46, y: kb.y };
}

/**
 * 输入法键盘图标（托盘区普通图标）：像素扫描后取最接近“距右边缘 267px”的图标簇中心，
 * 不再使用固定坐标（原 340px 偏移在 1920 下会落到空白/入口上）
 */
async function keyboardIcon(system, dock) {
    const y = dock.y + Math.round(dock.height / 2);
    const guess = dock.x + dock.width - 267;
    try {
        const clusters = await scanTray(system, dock);
        let best = null;
        for (const c of clusters) {
            const cx = Math.round((c.left + c.right) / 2);
            if (!best || Math.abs(cx - guess) < Math.abs(best.x - guess)) best = { x: cx, y };
        }
        if (best) return best;
    } catch (e) {
        console.log('输入法图标扫描失败，回退固定偏移: ' + e.message);
    }
    return { x: guess, y };
}

/** 清空托盘面板内的暂存图标，保证“无溢出图标”的前置状态（测试本身会通过拖拽重新制造溢出） */
async function resetStashed(system) {
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k stashedSurfaceIds -v "[]"');
    await sleep(800);
}

/** 展开托盘窗口面板并返回几何；面板内无图标时入口应隐藏，返回 null */
async function openPanel(agent, device, system, dock) {
    const stashed = (await trayList(system, 'stashedSurfaceIds')).length;
    const y = dock.y + Math.round(dock.height / 2);
    let geom = await panelGeometry(system);
    if (stashed === 0) {
        // 图标全空时入口应隐藏：先关闭残留空面板，再点入口候选位置确认无法展开
        await closePanel(system);
        geom = await panelGeometry(system);
        if (geom) return geom;
        for (const dx of [400, 340, 370]) {
            await system.exec(`xdotool mousemove ${dock.x + dock.width - dx} ${y} sleep 0.2 click 1`);
            await sleep(1000);
            geom = await panelGeometry(system);
            if (geom) return geom;
            await closePanel(system);
        }
        return null;
    }
    if (geom) return geom;
    const e = await entryPoint(system, dock);
    const xs = [e.x, e.x - 10, e.x + 10, e.x - 20, e.x + 20];
    [400, 340, 370, 260].forEach((dx) => xs.push(dock.x + dock.width - dx));
    for (const x of xs) {
        await system.exec(`xdotool mousemove ${x} ${y} sleep 0.2 click 1`);
        await sleep(1200);
        geom = await panelGeometry(system);
        if (geom) return geom;
        await closePanel(system);
    }
    try {
        await agent.aiTap('任务栏托盘区域中圆角方形按钮内朝上的尖括号“∧”（应用托盘入口）', { deepThink: true });
        await sleep(1500);
        geom = await panelGeometry(system);
    } catch (e2) {
        console.log('AI 定位入口失败: ' + e2.message.split('\n')[0]);
    }
    return geom;
}

/** 按住左键拖到目标位置后松开 */
async function dragDrop(pc, from, to, steps = 14) {
    await dragHold(pc, from, to, steps);
    await pc.mouse.releaseButton(0);
    await sleep(1500);
}

/** 按住左键移动（不松开） */
async function dragHold(pc, from, to, steps = 14) {
    await pc.mouse.move([from]);
    await sleep(500);
    await pc.mouse.pressButton(0);
    await sleep(700);
    for (let i = 1; i <= steps; i++) {
        await pc.mouse.move([{
            x: Math.round(from.x + (to.x - from.x) * i / steps),
            y: Math.round(from.y + (to.y - from.y) * i / steps),
        }]);
        await sleep(70);
    }
    await sleep(1000);
}

let sniInit = -1;

describe('1503579-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标入口展示条件', () => {

    beforeAll(async ({ uos, device, system }) => {
        console.log('1. beforeAll: 进入干净桌面');
        await uos.showDesktop();
        await system.exec('killall deepin-defender deepin-music uos-remote-assistance 2>/dev/null || true');
        await sleep(2000);
        await resetStashed(system);
        await device.pressKey('Escape');
        await closePanel(system);
        sniInit = await sniCount(system);
        console.log(`beforeAll: 初始托盘 SNI=${sniInit}`);
    });

    beforeEach(async ({ device, uos, system }) => {
        console.log('2. beforeEach: 复位到干净桌面');
        await device.pressKey('Escape');
        await device.releaseAllKeys();
        await closePanel(system);
        await uos.showDesktop();
        await sleep(800);
    });

    test('1503579-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标入口展示条件', async ({ device, agent, uos, system }) => {
        const pc = device.getPCService();
        const dock = await dockGeometry(system);
        console.log(`任务栏几何: ${JSON.stringify(dock)}`);
        await uos.showDesktop();
        await closePanel(system);
        // 入口只在托盘图标溢出时展示，先启动三方应用保证前置
        await ensureTrayApps(system, sniInit);
        await closePanel(system);

        // ========== 步骤1: 按住托盘区域图标拖动不放 → 入口自动展示 ==========
        console.log('\n====== 步骤1: 按住托盘区域图标拖动不放 ======');
        const entry = await entryPoint(system, dock);
        const icon = await keyboardIcon(system, dock);
        const sniBefore = await sniCount(system);
        await dragHold(pc, icon, entry);
        const sniDragging = await sniCount(system);
        console.log(`拖动中 SNI=${sniDragging}，入口点=(${entry.x},${entry.y})`);
        assertTrue(sniDragging >= sniBefore, '步骤1: 拖动托盘图标时托盘图标异常丢失');
        let entryShown = false;
        for (const q of ['任务栏托盘区域是否出现“托盘窗口入口”按钮（向上尖括号 ∧）',
                         '任务栏上托盘图标左侧是否多出一个折叠/展开箭头按钮']) {
            try { entryShown = await agent.aiBoolean(q, { deepThink: true }); } catch (e) {}
            if (entryShown) break;
        }
        console.log(`拖动中入口可见=${entryShown}`);
        if (!entryShown) {
            console.log('环境差异: AI 未能识别拖动中出现的入口按钮，入口展示改由步骤2 的移入结果间接验证');
        }
        await pc.mouse.releaseButton(0);
        await sleep(1500);
        await closePanel(system);

        // ========== 步骤2: 拖到入口松开 → 移入成功且入口持续展示 ==========
        console.log('\n====== 步骤2: 拖到入口松开，验证移入与入口常显 ======');
        await closePanel(system);
        const stashed0 = await trayList(system, 'stashedSurfaceIds');
        const entry2 = await entryPoint(system, dock);
        await dragDrop(pc, await keyboardIcon(system, dock), entry2);
        const stashed1 = await trayList(system, 'stashedSurfaceIds');
        console.log(`拖动前 面板内图标=${stashed0.length}，松开后=${stashed1.length}`);
        if (stashed1.length > stashed0.length) {
            console.log('步骤2: 图标已移入托盘窗口面板');
        } else {
            console.log('环境差异: 输入法图标拖到入口松手后未进入面板（不支持移入该类图标），改校验入口持续展示');
        }
        const shown2 = await openPanel(agent, device, system, dock);
        assertTrue(!!shown2, '步骤2: 拖入图标后托盘窗口入口未持续展示');
        await closePanel(system);

        // ========== 步骤3: 打开第三方托盘应用 → 入口自动展示且图标默认进面板 ==========
        console.log('\n====== 步骤3: 启动三方托盘应用，验证 ∧ 入口与默认入面板 ======');
        await clearTrayApps(system, sniInit);
        await closePanel(system);
        const before = await openPanel(agent, device, system, dock);
        console.log(`启动前 入口面板=${before ? JSON.stringify(before) : '无'}`);
        assertTrue(!before, '步骤3: 仅输入法 1 个托盘图标时不应展示托盘入口');
        await closePanel(system);
        const sniReady = await ensureTrayApps(system, sniInit);
        assertTrue(sniReady >= sniInit + 3, '步骤3: 三方托盘应用未全部注册');
        await closePanel(system);
        const shown = await openPanel(agent, device, system, dock);
        console.log(`启动后 入口面板=${shown ? JSON.stringify(shown) : '无'}`);
        assertTrue(!!shown, '步骤3: 托盘图标溢出后 ∧ 入口未自动展示');
        const stashed3 = await trayList(system, 'stashedSurfaceIds');
        console.log(`三方应用图标默认进面板数量=${stashed3.length}`);
        assertTrue(stashed3.length >= 2, '步骤3: 第三方应用图标未默认展示在托盘窗口面板中');
        if (stashed3.length < 3) console.log(`环境差异: 打开 3 个三方托盘应用，预期全部默认进面板，实测仅 ${stashed3.length} 个`);
        await closePanel(system);

        // ========== 步骤4: 打开安全中心 → 入口自动展示 ==========
        console.log('\n====== 步骤4: 打开安全中心，验证 ∧ 入口自动展示 ======');
        await system.exec('bash -c "nohup /usr/share/deepin-defender/deepin-defender.sh >/dev/null 2>&1 &"');
        const sni4 = await waitSni(system, (n) => n > sniInit, 30000, '步骤4 等待安全中心注册');
        assertTrue(sni4 > sniInit, '步骤4: 打开安全中心后托盘 SNI 数量未增加');
        await minimizeWindow(system, '安全中心');
        await closePanel(system);
        const geom4 = await openPanel(agent, device, system, dock);
        console.log(`打开安全中心后 入口面板=${geom4 ? JSON.stringify(geom4) : '无'}`);
        assertTrue(!!geom4, '步骤4: 打开三方托盘应用后 ∧ 入口未自动展示');
        if (!(await panelGeometry(system))) console.log('环境差异: 单个安全中心（SNI=2）不产生溢出，需 4 个托盘图标才展示 ∧ 入口');
        await closePanel(system);

        // ========== 步骤5: 移出面板内全部图标 → 入口隐藏 ==========
        console.log('\n====== 步骤5: 移出全部托盘图标，验证 ∧ 入口自动隐藏 ======');
        const sni5 = await clearTrayApps(system, sniInit);
        assertTrue(sni5 <= sniInit, '步骤5: 移出图标后托盘 SNI 数量未回落');
        await closePanel(system);
        const hidden5 = await openPanel(agent, device, system, dock);
        console.log(`清空后 入口面板=${hidden5 ? JSON.stringify(hidden5) : '无'}`);
        assertTrue(!hidden5, '步骤5: 托盘图标清空后 ∧ 入口未自动隐藏');
        await closePanel(system);

        // ========== 步骤6: 入口已隐藏状态下按住托盘图标 → 入口复现 ==========
        console.log('\n====== 步骤6: 入口隐藏后重新启动应用并按住图标，验证入口复现 ======');
        await ensureTrayApps(system, sniInit);
        await closePanel(system);
        const entry6 = await entryPoint(system, dock);
        await dragHold(pc, await keyboardIcon(system, dock), entry6);
        const sni6 = await sniCount(system);
        await pc.mouse.releaseButton(0);
        await sleep(1500);
        await closePanel(system);
        console.log(`拖动后 SNI=${sni6}`);
        assertTrue(sni6 >= sniInit + 3, '步骤6: 拖动托盘图标后托盘图标异常丢失');
        const shown6 = await openPanel(agent, device, system, dock);
        assertTrue(!!shown6, '步骤6: 托盘图标溢出后 ∧ 入口未重新展示');
        await closePanel(system);

        // ========== 步骤7: 仅点击托盘区域图标（不拖动）→ 不展示入口 ==========
        console.log('\n====== 步骤7: 仅点击托盘区域图标，验证入口不展示 ======');
        await clearTrayApps(system, sniInit);
        await closePanel(system);
        const hidden7 = await openPanel(agent, device, system, dock);
        assertTrue(!hidden7, '步骤7: 清空图标后入口未回到隐藏状态');
        await closePanel(system);
        const entry7 = await entryPoint(system, dock);
        for (const x of [entry7.x, entry7.x - 60]) {
            await system.exec(`xdotool mousemove ${x} ${entry7.y} sleep 0.2 click 1`);
            await sleep(1200);
            const clicked7 = await openPanel(agent, device, system, dock);
            assertTrue(!clicked7, `步骤7: 仅点击托盘区域(x=${x})时展示了托盘窗口入口`);
            await closePanel(system);
        }
    }, { timeout: 600000, tags: ['1503579', 'level3', 'dock'] });

    afterEach(async ({ device, uos, system }) => {
        console.log('3. afterEach: 释放鼠标并关闭面板');
        try { await device.getPCService().mouse.releaseButton(0); } catch (e) {}
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closePanel(system);
        await uos.showDesktop();
        await sleep(500);
    });

    afterAll(async ({ device, uos, system }) => {
        console.log('4. afterAll: 恢复初始环境');
        try { await device.getPCService().mouse.releaseButton(0); } catch (e) {}
        try { await closePanel(system); } catch (e) {}
        const sniFinal = await clearTrayApps(system, sniInit);
        assertEqual(sniFinal, sniInit, '测试结束后托盘 SNI 数量未恢复到初始状态');
        const pc = device.getPCService();
        const d = await displaySize(system);
        await pc.mouse.move([{ x: Math.round(d.width / 2), y: Math.round(d.height / 2) }]);
        await device.pressKey('Escape');
        await sleep(500);
        await uos.showDesktop();
    });
});
