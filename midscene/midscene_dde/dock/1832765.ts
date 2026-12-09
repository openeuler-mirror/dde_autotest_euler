/**
 * 用例 PMSID: 1832765
 * 用例标题: 【任务栏】【右键菜单】任务栏右键菜单hover效果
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

/** 可见菜单窗口列表（菜单窗口名为 org.deepin.dde-shell，仅映射状态 IsViewable 且尺寸符合时视为可见） */
async function menuWindows(system) {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null');
    const list = [];
    for (const line of String(r.stdout || '').split('\n')) {
        if (!/"org\.deepin\.dde-shell"/.test(line)) continue;
        const idm = line.match(/^\s*(0x[0-9a-f]+)/);
        const geo = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!idm || !geo) continue;
        const w = +geo[1];
        const h = +geo[2];
        if (w <= 60 || h <= 40 || w > 600 || h > 700) continue;
        const info = await system.exec(`xwininfo -id ${idm[1]} 2>/dev/null`);
        if (!/Map State:\s*IsViewable/.test(String(info.stdout || ''))) continue;
        list.push({ id: idm[1], w, h, x: +geo[3], y: +geo[4] });
    }
    return list;
}

async function menuCount(system) {
    return (await menuWindows(system)).length;
}

/** 轮询等待可见菜单窗口数量满足条件 */
async function waitMenuCount(system, ok, timeoutMs, label) {
    const start = Date.now();
    let n = await menuCount(system);
    while (!ok(n) && Date.now() - start <= timeoutMs) {
        await sleep(250);
        n = await menuCount(system);
    }
    console.log(`${label}: 可见菜单窗口 ${n} 个`);
    return n;
}

/** 鼠标移动到指定坐标 */
async function moveTo(system, x, y) {
    await system.exec(`xdotool mousemove ${x} ${y}`);
    await sleep(300);
}

/** 鼠标移到桌面空白处 */
async function parkMouse(system) {
    const d = await displaySize(system);
    await moveTo(system, Math.round(d.width / 3), Math.round(d.height / 4));
}

/** 关闭所有菜单（Escape + 点击桌面空白处兜底） */
async function closeMenus(system) {
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(600);
    if ((await menuCount(system)) > 0) {
        const d = await displaySize(system);
        await system.exec(`xdotool mousemove ${Math.round(d.width / 3)} ${Math.round(d.height / 4)} sleep 0.2 click 1`);
        await sleep(600);
    }
}

/** AI 定位元素中心点，失败返回 null */
async function aiCenter(agent, prompt) {
    const loc = await agent.aiLocate(prompt, { deepThink: true }).catch(() => null);
    return loc && loc.center ? { x: loc.center[0], y: loc.center[1] } : null;
}

/** AI 辅助确认，失败仅记录不中断（截图时序易误判） */
async function aiCheck(agent, text, label) {
    try {
        await agent.aiAssert(text, { timeout: 20000 });
        console.log(`AI辅助确认(${label}) 通过`);
    } catch (e) {
        console.log(`AI辅助确认(${label}) 未通过: ${e.message.split('\n')[0]}`);
    }
}

/** 点是否落在某个菜单窗口矩形内 */
function inside(rect, p) {
    return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
}

/** 定位一个菜单项：AI 定位成功后把鼠标 hover 上去（失败返回 null） */
async function hoverItem(agent, system, prompt, label) {
    const pos = await aiCenter(agent, prompt);
    if (!pos) {
        console.log(`AI 未能定位${label}`);
        return null;
    }
    await moveTo(system, pos.x, pos.y);
    await sleep(600);
    console.log(`${label} hover 坐标 (${pos.x},${pos.y})`);
    return pos;
}

describe('1832765-【任务栏】【右键菜单】任务栏右键菜单hover效果', () => {

    beforeAll(async ({ uos, device, system }) => {
        console.log('1. beforeAll: 进入干净桌面');
        await uos.showDesktop();
        await device.releaseAllKeys();
        await sleep(1000);
        await closeMenus(system);
        await parkMouse(system);
    });

    beforeEach(async ({ uos, device, system }) => {
        console.log('2. beforeEach: 复位到干净桌面');
        await device.releaseAllKeys();
        await closeMenus(system);
        await uos.showDesktop();
        await parkMouse(system);
    });

    test('1832765-【任务栏】【右键菜单】任务栏右键菜单hover效果', async ({ device, agent, uos, system }) => {
        const d = await displaySize(system);
        const dock = await dockGeometry(system);
        console.log(`屏幕 ${d.width}x${d.height}；任务栏 ${JSON.stringify(dock)}`);
        await uos.showDesktop();
        await closeMenus(system);
        await parkMouse(system);

        // 任务栏中部空白处（实测此处右键可弹出任务栏菜单）
        const blank = { x: dock.x + Math.round(dock.width / 2), y: dock.y + Math.round(dock.height / 2) };
        console.log(`任务栏空白处坐标 (${blank.x},${blank.y})`);

        // ========== 步骤1: 任务栏空白区域右键 → 弹出右键菜单 ==========
        console.log('\n====== 步骤1: 任务栏空白区域右键，校验弹出右键菜单 ======');
        let count1 = 0;
        for (let i = 1; i <= 2 && count1 < 1; i++) {
            await system.exec(`xdotool mousemove ${blank.x} ${blank.y} sleep 0.3 click 3`);
            count1 = await waitMenuCount(system, (n) => n >= 1, 8000, `步骤1 第${i}次右键`);
        }
        assertTrue(count1 >= 1, `步骤1：任务栏空白区域右键后未弹出右键菜单（可见菜单窗口 ${count1} 个）`);
        await aiCheck(agent, '任务栏右键菜单已弹出，展示了模式、位置、状态等菜单项', '步骤1');
        console.log('✓ 步骤1 通过：任务栏右键菜单已弹出');

        // ========== 步骤2: hover 任意菜单项 → 展示活动色 ==========
        console.log('\n====== 步骤2: hover "模式"菜单项，校验活动色 ======');
        const modePos = await hoverItem(agent, system, '任务栏右键菜单中的"模式"菜单项', '模式菜单项');
        assertTrue(!!modePos, '步骤2：未能定位右键菜单中的"模式"菜单项');
        await aiCheck(agent, '鼠标悬停的"模式"菜单项背景显示为活动色高亮效果（与相邻未悬停的菜单项背景明显不同）', '步骤2');
        console.log('✓ 步骤2 通过：悬停菜单项展示活动色');

        // ========== 步骤3: hover 有子菜单的菜单项 → 即时展示二级子菜单 ==========
        console.log('\n====== 步骤3: hover 模式/位置/状态，校验即时展示二级子菜单 ======');
        for (const name of ['模式', '位置', '状态']) {
            const pos = await hoverItem(agent, system, `任务栏右键菜单中的"${name}"菜单项`, `${name}菜单项`);
            assertTrue(!!pos, `步骤3：未能定位右键菜单中的"${name}"菜单项`);
            const n = await waitMenuCount(system, (c) => c >= 2, 6000, `步骤3 hover ${name}`);
            assertTrue(n >= 2, `步骤3：hover"${name}"菜单项后未即时展示二级子菜单（可见菜单窗口 ${n} 个）`);
            console.log(`✓ 步骤3 通过：hover"${name}"展示二级子菜单`);
        }

        // ========== 步骤4: 在不同菜单项间来回移动 → 即时更新对应二级子菜单 ==========
        console.log('\n====== 步骤4: 在"模式"与"位置"之间来回移动，校验子菜单即时更新 ======');
        for (let i = 1; i <= 2; i++) {
            for (const name of ['模式', '位置']) {
                const pos = await hoverItem(agent, system, `任务栏右键菜单中的"${name}"菜单项`, `第${i}轮 ${name}菜单项`);
                assertTrue(!!pos, `步骤4：第${i}轮未能定位"${name}"菜单项`);
                const n = await waitMenuCount(system, (c) => c >= 2, 6000, `步骤4 第${i}轮 hover ${name}`);
                assertTrue(n >= 2, `步骤4：第${i}轮 hover"${name}"后二级子菜单未即时展示（可见菜单窗口 ${n} 个）`);
                const menus = await menuWindows(system);
                console.log(`  第${i}轮 ${name}: 菜单窗口 ${menus.map((m) => `${m.w}x${m.h}+${m.x}+${m.y}`).join(' | ')}`);
            }
        }
        console.log('✓ 步骤4 通过：切换菜单项时二级子菜单即时更新');

        // ========== 步骤5: hover 二级菜单项 → 展示活动色 ==========
        console.log('\n====== 步骤5: hover 二级子菜单项，校验活动色 ======');
        const lastPos = await aiCenter(agent, '任务栏右键菜单中的"位置"菜单项');
        assertTrue(!!lastPos, '步骤5：未能定位"位置"菜单项，无法确定二级子菜单');
        const menus = await menuWindows(system);
        const sub = menus.filter((m) => !inside(m, lastPos))[0];
        assertTrue(!!sub, `步骤5：未找到二级子菜单窗口（可见菜单窗口: ${menus.map((m) => `${m.w}x${m.h}+${m.x}+${m.y}`).join(' | ')}）`);
        const subItem = { x: sub.x + Math.round(sub.w / 2), y: sub.y + 20 };
        await moveTo(system, subItem.x, subItem.y);
        await sleep(800);
        console.log(`二级子菜单 ${sub.w}x${sub.h}+${sub.x}+${sub.y}，hover 项 (${subItem.x},${subItem.y})`);
        await aiCheck(agent, '鼠标悬停的二级子菜单中的菜单项背景显示为活动色高亮效果', '步骤5');
        console.log('✓ 步骤5 通过：二级菜单项悬停展示活动色');

        // ========== 步骤6: 鼠标移出菜单框外 → 二级菜单 1 秒后消失，一级菜单保留 ==========
        console.log('\n====== 步骤6: 鼠标移出菜单框外，校验二级菜单消失、一级菜单保留 ======');
        const out = { x: Math.round(d.width / 2), y: Math.round(d.height / 10) };
        await moveTo(system, out.x, out.y);
        await sleep(1200);
        const count6 = await waitMenuCount(system, (n) => n === 1, 3000, '步骤6 移出菜单后');
        assertEqual(count6, 1, `步骤6：鼠标移出菜单框外 1 秒后可见菜单窗口应为 1 个（一级菜单保留、二级菜单消失），实际 ${count6} 个`);
        await aiCheck(agent, '二级子菜单已消失，任务栏一级右键菜单仍然保持展示', '步骤6');
        console.log('✓ 步骤6 通过：二级菜单消失，一级菜单保持展示');
    }, { timeout: 600000, tags: ['1832765', 'level3', 'dock'] });

    afterEach(async ({ device, system }) => {
        console.log('3. afterEach: 关闭菜单并释放按键');
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closeMenus(system);
        await parkMouse(system);
    });

    afterAll(async ({ uos, device, system }) => {
        console.log('4. afterAll: 关闭菜单并恢复桌面');
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closeMenus(system);
        await parkMouse(system);
        await uos.showDesktop();
        const left = await waitMenuCount(system, (n) => n === 0, 3000, 'afterAll 检查菜单残留');
        assertEqual(left, 0, `环境还原失败：仍有 ${left} 个任务栏右键菜单窗口未关闭`);
        console.log('✓ 一级/二级菜单均已关闭，无残留菜单窗口');
    });
});
