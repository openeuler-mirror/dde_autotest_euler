/**
 * 用例 PMSID: 1503615
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标右键点击-无反馈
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

/** 托盘窗口面板(dde-shell/panelpopup)：40<宽<300、40<高<300，未展开返回 null */
async function panelGeometry(system) {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null | grep panelpopup');
    for (const line of String(r.stdout || '').split('\n')) {
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!m) continue;
        const w = +m[1], h = +m[2];
        if (w > 40 && w < 300 && h > 40 && h < 300) return { w, h, x: +m[3], y: +m[4] };
    }
    return null;
}

/** 右键菜单(panelmenu)窗口是否存在 */
async function menuOpen(system) {
    const r = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelmenu" 2>/dev/null');
    return String(r.stdout || '').trim().length > 0;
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
    return waitSni(system, (x) => x <= sniInit, 30000, '托盘应用清理');
}

/** 关闭三方托盘应用、恢复托盘分区默认配置并重启任务栏 */
async function resetTray(system) {
    await system.exec('killall deepin-defender deepin-music uos-remote-assistance 2>/dev/null || true');
    await sleep(2500);
    const keys = ['stashedSurfaceIds', 'pinnedSurfaceIds', 'collapsableSurfaceIds', 'hiddenSurfaceIds', 'dockHiddenSurfaceIds'];
    for (const k of keys) {
        await system.exec(`dde-dconfig reset -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k ${k} 2>/dev/null || true`);
    }
    await system.exec('systemctl --user restart dde-shell-plugin@org.deepin.ds.desktop.service');
    await sleep(8000);
    await sleep(1500);
}

/** 读取托盘分区配置（DSG:dde-dconfig），返回条目 id 数组 */
async function trayList(system, key) {
    const r = await system.exec(`dde-dconfig get -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k ${key} 2>/dev/null`);
    return String(r.stdout || '').split('"')
        .filter((s, i) => i % 2 === 1)
        .map((s) => s.trim())
        .filter((s) => s && s.indexOf('[') < 0 && s.indexOf(']') < 0);
}

const CELL = 43;

/** 面板可容纳的图标格子数（单元格实测 43px） */
function panelCapacity(geom) {
    return Math.max(1, Math.floor(geom.w / CELL)) * Math.max(1, Math.floor(geom.h / CELL));
}

/** 是否为托盘窗口面板：底部贴近任务栏，且容量与面板内图标数匹配 */
async function isTrayPanel(system, geom, dock, stashed) {
    if (!geom) return false;
    if (Math.abs(geom.y + geom.h - (dock.y - 10)) > 14) return false;
    // 面板宽高随图标数变化（1个 52x52、2个 94x52、3个 94x94），只校验容量不少于图标数
    return panelCapacity(geom) >= stashed;
}

/** 展开托盘窗口面板并返回几何，失败返回 null（入口位置随托盘图标数变化，动态探测） */
async function openPanel(agent, device, system, dock) {
    const stashed = (await trayList(system, 'stashedSurfaceIds')).length;
    const y = dock.y + Math.round(dock.height / 2);
    const base = dock.x + dock.width;
    // 托盘窗口面板收起时以 10x10 隐藏在展开位置，其横坐标即入口锚点
    let anchor = null;
    const raw = String((await system.exec('xwininfo -root -tree 2>/dev/null | grep "dde-shell/panelpopup"')).stdout || '');
    for (const line of raw.split('\n')) {
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (m && +m[1] <= 12) anchor = +m[3];
    }
    const xs = [];
    if (anchor !== null) [47, 26, 68, 8, 86].forEach((d) => xs.push(anchor + d));
    [340, 370, 260, 242, 300, 280].forEach((dx) => xs.push(base - dx));
    let geom = await panelGeometry(system);
    if (await isTrayPanel(system, geom, dock, stashed)) return geom;
    for (const x of xs) {
        await system.exec(`xdotool mousemove ${x} ${y} sleep 0.2 click 1`);
        await sleep(1200);
        geom = await panelGeometry(system);
        if (await isTrayPanel(system, geom, dock, stashed)) return geom;
        await closePanel(system);
    }
    try {
        await agent.aiTap('任务栏托盘区域中圆角方形按钮内朝上的尖括号“∧”（应用托盘入口）', { deepThink: true });
    } catch (e) {
        console.log(`AI 定位托盘入口失败: ${e.message.split('\n')[0]}`);
    }
    await sleep(1500);
    geom = await panelGeometry(system);
    if (await isTrayPanel(system, geom, dock, stashed)) return geom;
    return null;
}

let sniInit = -1;

describe('1503615-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标右键点击-无反馈', () => {

    beforeAll(async ({ uos, device, system }) => {
        console.log('1. beforeAll: 进入干净桌面并准备可展示入口的托盘应用');
        await uos.showDesktop();
        await system.exec('killall deepin-defender deepin-music uos-remote-assistance 2>/dev/null || true');
        await sleep(2000);
        await device.pressKey('Escape');
        await closePanel(system);
        sniInit = await sniCount(system);
        console.log(`beforeAll: 初始托盘 SNI=${sniInit}`);
        const sniReady = await ensureTrayApps(system, sniInit);
        assertTrue(sniReady >= sniInit + 3, '前置失败: 托盘应用未全部注册，无法展示 ∧ 入口');
        await closePanel(system);
    });

    beforeEach(async ({ device, uos, system }) => {
        console.log('2. beforeEach: 复位到干净桌面');
        await device.pressKey('Escape');
        await device.releaseAllKeys();
        await closePanel(system);
        await uos.showDesktop();
        await sleep(800);
    });

    test('1503615-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标右键点击-无反馈', async ({ device, agent, uos, system }) => {
        const pc = device.getPCService();
        const dock = await dockGeometry(system);
        console.log(`任务栏几何: ${JSON.stringify(dock)}`);
        await uos.showDesktop();
        await closePanel(system);

        // 前置: 确保托盘图标已溢出且入口展示
        if ((await sniCount(system)) < sniInit + 3) await ensureTrayApps(system, sniInit);
        await minimizeWindow(system, '安全中心');
        await closePanel(system);
        // 入口位置随托盘图标数变化：先展开面板实测几何，再由面板中心反推入口坐标
        const geomProbe = await openPanel(agent, device, system, dock);
        assertTrue(!!geomProbe, '前置: 托盘窗口面板未展开，无法定位托盘入口');
        const pos = { x: geomProbe.x + Math.round(geomProbe.w / 2), y: dock.y + Math.round(dock.height / 2) };
        await closePanel(system);
        console.log(`托盘入口坐标: x=${pos.x} y=${pos.y}`);

        // ========== 步骤1: 右键点击入口 → 无反馈 ==========
        console.log('\n====== 步骤1: 右键点击托盘窗口图标，验证无反馈 ======');
        const menuBefore = await menuOpen(system);
        assertFalse(menuBefore, '步骤1: 右键操作前已存在右键菜单');
        await pc.mouse.move([{ x: pos.x, y: pos.y }]);
        await sleep(500);
        await pc.mouse.pressButton(2);
        await pc.mouse.releaseButton(2);
        await sleep(1500);
        const menuAfter = await menuOpen(system);
        const geomAfterRight = await panelGeometry(system);
        console.log(`步骤1 右键后 菜单=${menuAfter} 面板=${geomAfterRight ? JSON.stringify(geomAfterRight) : '无'}`);
        assertFalse(menuAfter, '步骤1: 右键点击托盘窗口图标后弹出了右键菜单');
        assertTrue(!geomAfterRight, '步骤1: 右键点击托盘窗口图标后展开了托盘窗口面板');

        // 左键点击入口 → 展开托盘窗口面板
        console.log('步骤1: 左键点击入口，验证可展开托盘窗口面板');
        await pc.mouse.move([{ x: pos.x, y: pos.y }]);
        await sleep(400);
        await pc.mouse.pressButton(0);
        await pc.mouse.releaseButton(0);
        await sleep(1500);
        let geomLeft = await panelGeometry(system);
        const menuLeft = await menuOpen(system);
        console.log(`步骤1: 左键点击后 面板=${geomLeft ? JSON.stringify(geomLeft) : '未展开'} 菜单=${menuLeft}`);
        assertTrue(!!geomLeft, '步骤1: 左键点击托盘入口后未展开托盘窗口面板');
        assertFalse(menuLeft, '步骤1: 左键点击入口后弹出了右键菜单');
        await closePanel(system);

        // ========== 步骤2: 打开面板后右键入口 ==========
        console.log('\n====== 步骤2: 打开面板后右键入口 ======');
        const geomOpen = await openPanel(agent, device, system, dock);
        assertTrue(!!geomOpen, '步骤2: 托盘窗口面板未能展开');
        // 面板展开后入口位于面板顶部中央（实测为面板水平中心）
        const posOpen = { x: geomOpen.x + Math.round(geomOpen.w / 2), y: dock.y + Math.round(dock.height / 2) };
        await pc.mouse.move([{ x: posOpen.x, y: posOpen.y }]);
        await sleep(500);
        await pc.mouse.pressButton(2);
        await pc.mouse.releaseButton(2);
        await sleep(1500);
        const geomStillOpen = await panelGeometry(system);
        const menuAfter2 = await menuOpen(system);
        console.log(`步骤2 右键后 面板=${geomStillOpen ? JSON.stringify(geomStillOpen) : '已消失'} 菜单=${menuAfter2}`);
        assertTrue(!!geomStillOpen, '步骤2: 打开托盘面板后右键∧入口，面板不应消失');
        assertFalse(menuAfter2, '步骤2: 右键入口后弹出了右键菜单');
    }, { timeout: 600000, tags: ['1503615', 'level3', 'dock'] });

    afterEach(async ({ device, uos, system }) => {
        console.log('3. afterEach: 释放鼠标并关闭面板');
        try { await device.getPCService().mouse.releaseButton(0); } catch (e) {}
        try { await device.getPCService().mouse.releaseButton(2); } catch (e) {}
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closePanel(system);
        await uos.showDesktop();
        await sleep(500);
    });

    afterAll(async ({ device, uos, system }) => {
        console.log('4. afterAll: 恢复初始环境');
        try { await device.getPCService().mouse.releaseButton(0); } catch (e) {}
        try { await device.getPCService().mouse.releaseButton(2); } catch (e) {}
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
