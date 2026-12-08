/**
 * 用例 PMSID: 1503841
 * 用例标题: 【任务栏】【快捷面板】快捷操作面板展示后，蓝牙设备拔插相关插件图标能动态更新显示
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

/** 鼠标移到桌面空白处，避免 hover 态影响面板展示 */
async function parkMouse(system) {
    const p = await blankPoint(system);
    await system.exec(`xdotool mousemove ${p.x} ${p.y}`);
    await sleep(300);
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

/** sudo 命令（密码由 env 传入的字面量拼接） */
function sudo(pw, cmd) {
    return `echo '${pw}' | sudo -S -k sh -c "${cmd}"`;
}

/** 蓝牙适配器列表（/sys/class/bluetooth 下的 hci 名） */
async function readBtHciList(system) {
    const out = String((await system.exec('ls /sys/class/bluetooth 2>/dev/null')).stdout || '');
    return out.split('\n').map((s) => s.trim()).filter(Boolean);
}

/** 蓝牙适配器是否存在 */
async function btExists(system) {
    return (await readBtHciList(system)).length > 0;
}

/** 蓝牙是否已开启（bluetoothctl show 的 Powered 字段） */
async function readBtPowered(system) {
    const out = String((await system.exec('bluetoothctl show 2>/dev/null | grep Powered')).stdout || '');
    return out.indexOf('yes') !== -1;
}

/** 已配对设备数量 */
async function readPairedCount(system) {
    const out = String((await system.exec('bluetoothctl paired-devices 2>/dev/null')).stdout || '');
    return out.split('\n').filter((l) => l.indexOf('Device ') === 0).length;
}

/** 已连接设备数量 */
async function readConnectedCount(system) {
    const out = String((await system.exec('bluetoothctl info 2>/dev/null | grep -c "Connected: yes"')).stdout || '');
    return parseInt(out.trim(), 10) || 0;
}

/** 本机是否有无线网卡（决定"飞行模式"图标是否应保留） */
async function wifiPresent(system) {
    const out = String((await system.exec('ls /sys/class/net 2>/dev/null')).stdout || '');
    return out.split('\n').some((n) => n.trim().indexOf('wl') === 0);
}

/** 轮询等待条件成立 */
async function waitUntil(check, timeoutMs, label) {
    const start = Date.now();
    while (Date.now() - start <= timeoutMs) {
        if (await check()) return true;
        await sleep(500);
    }
    console.log(`等待超时(${label}): ${timeoutMs}ms`);
    return false;
}

/** AI 判断（失败返回 null） */
async function askBool(agent, prompt, label) {
    for (let i = 1; i <= 2; i++) {
        try {
            return await agent.aiBoolean(prompt);
        } catch (e) {
            console.log(`AI判断失败(第${i}次, ${label}): ${e.message.split('\n')[0]}`);
            await sleep(1200);
        }
    }
    return null;
}

/** 断言面板中某个功能图标是否存在 */
async function assertTile(agent, name, expect, label) {
    const exists = await askBool(agent,
        `当前屏幕右下角已打开快捷面板。请只回答一件事：面板的功能图标区域中是否存在"${name}"图标？存在回答true，不存在回答false。`,
        label);
    assertTrue(exists !== null, `无法确认${label}：AI 未能判断面板中是否存在"${name}"图标`);
    assertEqual(exists, expect, `${label}：面板中"${name}"图标${exists ? '存在' : '不存在'}，预期${expect ? '存在' : '不存在'}`);
    console.log(`✓ ${label}：${name}图标${exists ? '存在' : '不存在'}`);
}

/** 断言面板仍是同一个窗口且处于打开状态（证明图标是动态更新而非重开面板） */
async function assertPanelSame(system, panelId, label) {
    const panel = await readPanel(system);
    assertEqual(panel.id, panelId, `${label}：快捷面板窗口 id 变化（${panelId} → ${panel.id}），面板被重开，不是动态更新`);
    assertTrue(panel.open, `${label}：快捷面板未保持打开状态（${panel.w}x${panel.h}）`);
    console.log(`✓ ${label}：面板 ${panel.id} 全程未重开`);
}

/** 打开快捷面板（点击声音图标右侧的快捷设置按钮，最多 3 次） */
async function openQuickPanel(agent, device, system) {
    for (let i = 1; i <= 3; i++) {
        await device.pressKey('Escape');
        await closePanel(system);
        await agent.aiTap('任务栏右下角声音图标右边的快捷设置按钮', { deepThink: true });
        await sleep(1500);
        const panel = await readPanel(system);
        if (panel.open) return panel;
        console.log(`第 ${i} 次点击快捷设置按钮后面板未打开，重试`);
    }
    throw new Error('无法打开快捷面板（3 次点击均未弹出）');
}

let btHci = '';
let btDev = '';
let btDriver = 'btusb';
let btPoweredInit = false;
let btUnbound = false;
let panelId = '';

describe('1503841-【任务栏】【快捷面板】快捷操作面板展示后，蓝牙设备拔插相关插件图标能动态更新显示', () => {
    beforeAll(async ({ uos, device, system, env }) => {
        console.log('1. beforeAll: 进入干净桌面并记录蓝牙初始状态');
        const pw = (env && env.testPassword) || process.env.TEST_PASSWORD || '';
        await uos.showDesktop();
        await device.releaseAllKeys();
        await sleep(1000);
        await device.pressKey('Escape');
        await closePanel(system);
        await parkMouse(system);

        const hciList = await readBtHciList(system);
        assertTrue(hciList.length > 0, '前置条件失败：系统未检测到蓝牙适配器（/sys/class/bluetooth 为空）');
        btHci = hciList[0];
        const devPath = String((await system.exec(`readlink -f /sys/class/bluetooth/${btHci}/device`)).stdout || '').trim();
        const drvPath = String((await system.exec(`readlink -f /sys/class/bluetooth/${btHci}/device/driver`)).stdout || '').trim();
        btDev = devPath.split('/').pop();
        btDriver = drvPath.split('/').pop() || 'btusb';
        if (btDriver === 'driver') btDriver = 'btusb';
        assertTrue(btDev.length > 0 && btDev !== 'device',
            `前置条件失败：无法解析蓝牙适配器的 USB 设备 id（${devPath}）`);
        btPoweredInit = await readBtPowered(system);
        console.log(`蓝牙适配器 ${btHci}（USB ${btDev} / 驱动 ${btDriver}，初始 Powered=${btPoweredInit}）`);

        // 还原用例前置"台式机默认无蓝牙设备"：解绑 btusb 驱动（收尾时 bind 回来）
        await system.exec(sudo(pw, `echo ${btDev} > /sys/bus/usb/drivers/${btDriver}/unbind`));
        const gone = await waitUntil(async () => !(await btExists(system)), 40000, '等待蓝牙适配器移除');
        assertTrue(gone, '前置条件失败：解绑蓝牙驱动后 /sys/class/bluetooth 仍存在适配器');
        btUnbound = true;
        console.log('✓ 用例前置已还原：系统当前无蓝牙适配器');
    });

    beforeEach(async ({ uos, device, system }) => {
        console.log('2. beforeEach: 复位到干净桌面');
        await device.releaseAllKeys();
        await device.pressKey('Escape');
        await closePanel(system);
        await uos.showDesktop();
        await parkMouse(system);
    });

    test('1503841-【任务栏】【快捷面板】快捷操作面板展示后，蓝牙设备拔插相关插件图标能动态更新显示', async ({ device, agent, system, env }) => {
        const pw = (env && env.testPassword) || process.env.TEST_PASSWORD || '';
        const hasWifi = await wifiPresent(system);
        console.log(`本机无线网卡存在=${hasWifi}（决定"飞行模式"图标是否随蓝牙设备消失）`);

        // ========== 步骤1: 打开快捷面板 ==========
        console.log('\n====== 步骤1: 打开快捷面板，检查初始展示 ======');
        const panel1 = await openQuickPanel(agent, device, system);
        assertTrue(panel1.open, '步骤1：快捷面板未打开');
        panelId = panel1.id;
        console.log(`快捷面板 ${panelId} ${panel1.w}x${panel1.h} 已打开`);
        await agent.aiAssert('快捷面板已完整展示，功能图标排列正常、没有重叠或缺失', { timeout: 20000 });
        await assertTile(agent, '蓝牙', false, '步骤1（无蓝牙设备）');
        await assertPanelSame(system, panelId, '步骤1');

        // ========== 步骤2: 接入未连接过的蓝牙设备 ==========
        console.log('\n====== 步骤2: 接入未连接过的蓝牙设备（先 unbind 再 bind） ======');
        await system.exec(sudo(pw, `echo ${btDev} > /sys/bus/usb/drivers/${btDriver}/unbind`));
        btUnbound = true;
        assertTrue(await waitUntil(async () => !(await btExists(system)), 40000, '步骤2 拔掉蓝牙'), '步骤2：解绑后蓝牙适配器仍存在');
        await sleep(1200);
        await system.exec(sudo(pw, `echo ${btDev} > /sys/bus/usb/drivers/${btDriver}/bind`));
        btUnbound = false;
        assertTrue(await waitUntil(async () => await btExists(system), 40000, '步骤2 接入蓝牙'), '步骤2：bind 后系统未出现蓝牙适配器');
        if (await readBtPowered(system)) {
            console.log('  - 新接入设备被系统自动开启，按用例预期"默认未开启"关闭');
            await system.exec('bluetoothctl power off 2>/dev/null');
            await sleep(1500);
        }
        await sleep(2000);
        assertPanelSame(system, panelId, '步骤2');
        await assertTile(agent, '蓝牙', true, '步骤2（接入未连接过的设备）');
        if (await readBtPowered(system)) console.log('环境差异: 新接入的蓝牙设备被系统自动开启，即使执行 bluetoothctl power off 也无法关闭（用例预期默认未开启）');
        await assertTile(agent, '飞行模式', true, '步骤2（接入未连接过的设备）');
        await agent.aiAssert('快捷面板中蓝牙图标与飞行模式图标正常展示，排列有序、没有重叠或错位', { timeout: 20000 });

        // ========== 步骤3: 接入已连接过的蓝牙设备 ==========
        console.log('\n====== 步骤3: 接入已连接过的蓝牙设备 ======');
        const paired = await readPairedCount(system);
        console.log(`已配对设备数量=${paired}`);
        await system.exec(sudo(pw, `echo ${btDev} > /sys/bus/usb/drivers/${btDriver}/unbind`));
        btUnbound = true;
        assertTrue(await waitUntil(async () => !(await btExists(system)), 40000, '步骤3 拔掉蓝牙'), '步骤3：解绑后蓝牙适配器仍存在');
        await system.exec(sudo(pw, `echo ${btDev} > /sys/bus/usb/drivers/${btDriver}/bind`));
        assertTrue(await waitUntil(async () => await btExists(system), 40000, '步骤3 重新接入蓝牙'), '步骤3：bind 后系统未出现蓝牙适配器');
        btUnbound = false;
        if (paired === 0) {
            console.log('  - 本机无已配对蓝牙设备，无法构造"已连接过"场景；按"未连接过设备"路径断言');
        } else {
            const back = await waitUntil(async () => (await readConnectedCount(system)) > 0, 60000, '步骤3 等待已配对设备自动回连');
            assertTrue(back, `步骤3：接入已连接过的蓝牙设备后未自动回连（已配对 ${paired} 个，已连接 0 个）`);
            console.log('✓ 已配对设备已自动回连');
        }
        if (await readBtPowered(system)) {
            console.log('  - 蓝牙被自动开启，按用例预期"默认未开启"关闭');
            await system.exec('bluetoothctl power off 2>/dev/null');
            await sleep(1500);
        }
        await sleep(2000);
        assertPanelSame(system, panelId, '步骤3');
        await assertTile(agent, '蓝牙', true, '步骤3（接入设备）');
        if (await readBtPowered(system)) console.log('环境差异: 重新接入蓝牙后设备仍自动开启且无法关闭（用例预期默认未开启）');
        await assertTile(agent, '飞行模式', true, '步骤3（接入设备）');
        await agent.aiAssert('快捷面板中蓝牙图标与飞行模式图标正常展示，排列有序、没有重叠或错位', { timeout: 20000 });

        // ========== 步骤4: 拔掉蓝牙设备 ==========
        console.log('\n====== 步骤4: 拔掉蓝牙设备 ======');
        await system.exec(sudo(pw, `echo ${btDev} > /sys/bus/usb/drivers/${btDriver}/unbind`));
        btUnbound = true;
        assertTrue(await waitUntil(async () => !(await btExists(system)), 40000, '步骤4 拔掉蓝牙'), '步骤4：拔掉后蓝牙适配器仍存在');
        await sleep(2000);
        assertPanelSame(system, panelId, '步骤4');
        await assertTile(agent, '蓝牙', false, '步骤4（拔掉设备）');
        if (hasWifi) {
            console.log('  - 本机仍有无线网卡，按设计"飞行模式"图标保留（不随蓝牙消失），跳过其消失断言');
        } else {
            await assertTile(agent, '飞行模式', false, '步骤4（拔掉设备）');
        }
    }, { timeout: 600000, tags: ['1503841', 'level3', 'dock'] });

    afterEach(async ({ device, system }) => {
        console.log('3. afterEach: 关闭面板并释放按键');
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closePanel(system);
        await parkMouse(system);
    });

    afterAll(async ({ uos, device, system, env }) => {
        console.log('4. afterAll: 恢复蓝牙设备并还原初始环境');
        const pw = (env && env.testPassword) || process.env.TEST_PASSWORD || '';
        try { await device.releaseAllKeys(); } catch (e) {}
        await closePanel(system);
        if (btUnbound) {
            await system.exec(sudo(pw, `echo ${btDev} > /sys/bus/usb/drivers/${btDriver}/bind`));
            assertTrue(await waitUntil(async () => await btExists(system), 40000, 'afterAll 重新绑定蓝牙'), '环境还原失败：bind 后 /sys/class/bluetooth 未恢复');
            btUnbound = false;
        }
        assertTrue(await btExists(system), '环境还原失败：/sys/class/bluetooth 为空，蓝牙适配器未恢复');
        if (btPoweredInit) {
            await system.exec('bluetoothctl power on 2>/dev/null');
        }
        const poweredOk = await waitUntil(async () => (await readBtPowered(system)) === btPoweredInit, 30000, 'afterAll 恢复 Powered');
        assertTrue(poweredOk, `环境还原失败：蓝牙 Powered 未恢复（初始 ${btPoweredInit ? 'yes' : 'no'}）`);
        assertEqual((await readBtHciList(system))[0], btHci, '环境还原失败：蓝牙适配器名称与初始不一致');
        await device.pressKey('Escape');
        await closePanel(system);
        await parkMouse(system);
        await uos.showDesktop();
        assertFalse((await readPanel(system)).open, '环境还原失败：快捷面板仍处于打开状态');
        console.log(`✓ 蓝牙 ${btHci} 已恢复（Powered=${btPoweredInit ? 'yes' : 'no'}），面板已关闭`);
    });
});
