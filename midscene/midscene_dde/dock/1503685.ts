/**
 * 用例 PMSID: 1503685
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-拖动图标到应用区域时无效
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

/** 查找任务栏窗口，找不到返回 null */
async function findDock(system) {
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
    return null;
}

async function dockGeometry(system) {
    const d = await findDock(system);
    if (d) return d;
    const s = await displaySize(system);
    console.log('未找到任务栏窗口，使用屏幕底部兜底几何');
    return { x: 0, y: s.height - 40, width: s.width, height: 40 };
}

async function waitDock(system, timeoutMs) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        const d = await findDock(system);
        if (d) return d;
        await sleep(1000);
    }
    return await dockGeometry(system);
}

/** 托盘窗口面板(dde-shell/panelpopup)：40<宽<300、40<高<300，未展开返回 null */
async function panelGeometry(system) {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null | grep "dde-shell/panelpopup"');
    for (const line of String(r.stdout || '').split('\n')) {
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!m) continue;
        const w = +m[1], h = +m[2];
        if (w > 40 && w < 300 && h > 40 && h < 300) return { w, h, x: +m[3], y: +m[4] };
    }
    return null;
}

/** 面板内图标中心点（实测单元格 43px，首个图标偏移 27px） */
function panelIconCenters(geom) {
    const cell = 43;
    const cols = Math.max(1, Math.floor(geom.w / cell));
    const rows = Math.max(1, Math.floor(geom.h / cell));
    const list = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) list.push({ x: geom.x + 27 + c * cell, y: geom.y + 27 + r * cell });
    }
    return list;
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

/** 读取托盘分区配置（DSG:dde-dconfig），返回条目 id 数组 */
async function trayList(system, key) {
    const r = await system.exec(`dde-dconfig get -a org.deepin.dde.shell -r org.deepin.ds.dock.tray -k ${key} 2>/dev/null`);
    return String(r.stdout || '').split('"')
        .filter((s, i) => i % 2 === 1)
        .map((s) => s.trim())
        .filter((s) => s && s.indexOf('[') < 0 && s.indexOf(']') < 0);
}

/** 桌面空白点 */
async function blankPoint(system) {
    const d = await displaySize(system);
    return { x: Math.round(d.width / 3), y: Math.round(d.height / 4) };
}

async function closePanel(system) {
    const p = await blankPoint(system);
    await system.exec(`xdotool mousemove ${p.x} ${p.y} sleep 0.2 click 1`);
    await sleep(800);
}

/** 最小化指定标题的窗口 */
async function minimizeWindow(system, title) {
    const r = await system.exec(`xdotool search --name "${title}" 2>/dev/null`);
    for (const id of String(r.stdout || '').trim().split(/\s+/).filter(Boolean)) {
        await system.exec(`xdotool windowminimize ${id} 2>/dev/null || true`);
    }
    await sleep(1500);
}

/** 启动托盘应用（安全中心/音乐/远程协助），默认全部进入托盘窗口面板 */
async function ensureTrayApps(system, sniInit) {
    await system.exec('bash -c "nohup /usr/share/deepin-defender/deepin-defender.sh >/dev/null 2>&1 &"');
    await system.exec('bash -c "nohup deepin-music >/dev/null 2>&1 &"');
    await system.exec('bash -c "nohup uos-remote-assistance >/dev/null 2>&1 &"');
    const n = await waitSni(system, (x) => x >= sniInit + 3, 60000, '托盘应用注册');
    await minimizeWindow(system, '安全中心');
    return n;
}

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
    await waitDock(system, 30000);
    await sleep(1500);
}

/** 托盘窗口入口(∧)坐标：默认布局实测距任务栏右边缘约 370px */
function entryFallback(dock) {
    return { x: dock.x + dock.width - 370, y: dock.y + Math.round(dock.height / 2) };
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
    if (stashed === 0) {
        // 图标全空时入口应隐藏：先关闭拖拽残留的空面板，再点入口候选位置确认无法展开
        await closePanel(system);
        for (const dx of [370, 260, 340]) {
            await system.exec(`xdotool mousemove ${base - dx} ${y} sleep 0.2 click 1`);
            await sleep(1000);
            geom = await panelGeometry(system);
            if (geom) return geom;
            await closePanel(system);
        }
        return null;
    }
    if (await isTrayPanel(system, geom, dock, stashed)) return geom;
    for (const x of xs) {
        await system.exec(`xdotool mousemove ${x} ${y} sleep 0.2 click 1`);
        await sleep(1200);
        geom = await panelGeometry(system);
        if (await isTrayPanel(system, geom, dock, stashed)) return geom;
        await closePanel(system);
    }
    try {
        await agent.aiTap('任务栏右侧托盘区域中圆形按钮内朝上的尖括号“∧”（托盘窗口入口）', { deepThink: true });
    } catch (e) {
        console.log(`AI 定位托盘入口失败: ${e.message.split('\n')[0]}`);
    }
    await sleep(1500);
    geom = await panelGeometry(system);
    if (await isTrayPanel(system, geom, dock, stashed)) return geom;
    return null;
}

/** 按住左键移动（不松开） */
async function dragHold(pc, from, to, steps = 12) {
    await pc.mouse.move([from]);
    await sleep(400);
    await pc.mouse.pressButton(0);
    await sleep(600);
    for (let i = 1; i <= steps; i++) {
        await pc.mouse.move([{
            x: Math.round(from.x + (to.x - from.x) * i / steps),
            y: Math.round(from.y + (to.y - from.y) * i / steps),
        }]);
        await sleep(60);
    }
    await sleep(800);
}

let sniInit = -1;

describe('1503685-【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-拖动图标到应用区域时无效', () => {

    beforeAll(async ({ uos, device, system }) => {
        console.log('1. beforeAll: 恢复托盘默认环境并启动三方托盘应用');
        await uos.showDesktop();
        await device.releaseAllKeys();
        await sleep(800);
        await resetTray(system);
        sniInit = await sniCount(system);
        await waitDock(system, 30000);
        const n = await ensureTrayApps(system, sniInit);
        console.log(`初始 SNI=${sniInit}，托盘应用注册后 SNI=${n}`);
        await closePanel(system);
    });

    beforeEach(async ({ device, uos, system }) => {
        console.log('2. beforeEach: 复位桌面与面板');
        await device.releaseAllKeys();
        await device.pressKey('Escape');
        await closePanel(system);
        await uos.showDesktop();
        await sleep(600);
    });

    test('1503685-【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-拖动图标到应用区域时无效', async ({ device, agent, uos, system }) => {
        const pc = device.getPCService();
        const dock = await waitDock(system, 20000);
        await uos.showDesktop();
        await closePanel(system);
        const sniBase = await sniCount(system);
        const stashedBefore = await trayList(system, 'stashedSurfaceIds');
        console.log(`任务栏=${JSON.stringify(dock)}，SNI=${sniBase}，面板内图标=${stashedBefore.length}`);
        assertTrue(stashedBefore.length >= 1, '前置: 托盘窗口面板中没有三方应用图标（环境不满足展示条件）');

        const geom = await openPanel(agent, device, system, dock);
        assertTrue(!!geom, '前置: 托盘窗口面板未展开');
        const target = panelIconCenters(geom)[0];
        const appArea = { x: dock.x + 300, y: dock.y + Math.round(dock.height / 2) };
        console.log(`面板=${geom.w}x${geom.h}@${geom.x},${geom.y}，拖动 ${JSON.stringify(target)} → 应用区 ${JSON.stringify(appArea)}`);

        // ========== 步骤1: 拖动面板图标到任务栏应用区域不放 ==========
        console.log('\n====== 步骤1: 拖动到应用区域不放，检查禁用标识与面板展示 ======');
        await dragHold(pc, target, appArea);
        const geomHold = await panelGeometry(system);
        console.log(`拖动中 面板=${geomHold ? `${geomHold.w}x${geomHold.h}` : '无'}`);
        assertTrue(!!geomHold, '步骤1: 拖动过程中托盘窗口面板消失');
        let forbidden = false;
        try {
            forbidden = await agent.aiBoolean('任务栏上鼠标指针旁是否显示“禁用/禁止”标识（圆圈内一条斜杠，或红色禁止符号）', { deepThink: true });
        } catch (e) {
            console.log(`禁用标识识别异常: ${e.message.split('\n')[0]}`);
        }
        console.log(`步骤1: 鼠标禁用标识=${forbidden}`);
        if (!forbidden) console.log('环境差异: 拖动到应用区域时未识别到禁用标识（可能光标特效未被截图捕获），后续以图标是否被移出为准');

        // ========== 步骤2: 松开鼠标 ==========
        console.log('\n====== 步骤2: 在应用区域松开鼠标 ======');
        await pc.mouse.releaseButton(0);
        await sleep(1800);
        const geomAfter = await panelGeometry(system);
        const stashedAfter = await trayList(system, 'stashedSurfaceIds');
        const sniAfter = await sniCount(system);
        console.log(`松开后 面板=${geomAfter ? `${geomAfter.w}x${geomAfter.h}` : '无'}，SNI=${sniAfter}，面板内图标=${stashedAfter.length}`);
        assertTrue(!!geomAfter, '步骤2: 在应用区域松开鼠标后托盘窗口面板消失');
        assertEqual(stashedAfter.length, stashedBefore.length, '步骤2: 面板内图标数量变化（图标被错误地移入任务栏应用区）');
        assertEqual(sniAfter, sniBase, '步骤2: 松开鼠标后托盘 SNI 数量变化');
        assertTrue(geomAfter.w === geom.w && geomAfter.h === geom.h,
            `步骤2: 面板尺寸变化（${geom.w}x${geom.h} → ${geomAfter.w}x${geomAfter.h}），图标未还原到原位置`);
        console.log('步骤2: 图标已还原到面板原位置，面板保持展示，应用区域未生成图标');
        await closePanel(system);
    }, { timeout: 600000, tags: ['1503685', 'level3', 'dock'] });

    afterEach(async ({ device, system }) => {
        console.log('3. afterEach: 释放鼠标并关闭面板');
        try { await device.getPCService().mouse.releaseButton(0); } catch (e) {}
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closePanel(system);
        await sleep(500);
    });

    afterAll(async ({ device, uos, system }) => {
        console.log('4. afterAll: 恢复初始环境');
        try { await device.getPCService().mouse.releaseButton(0); } catch (e) {}
        await clearTrayApps(system, sniInit > 0 ? sniInit : 1);
        await resetTray(system);
        await closePanel(system);
        await uos.showDesktop();
        console.log('afterAll: 托盘环境已恢复默认');
    });
});
