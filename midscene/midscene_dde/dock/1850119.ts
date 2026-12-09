/**
 * 用例 PMSID: 1850119
 * 用例标题: 【任务栏】【托盘区域】插件图标操作-多次左键点击不同的插件图标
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

/** 鼠标移到桌面空白处，避免 hover 态干扰 */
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

/** 等待面板状态可判定（读到 panelpopup 宽高即视为可判定），随后确认状态无抖动 */
async function readStablePanel(system, timeoutMs, label) {
    const start = Date.now();
    let panel = await readPanel(system);
    while (panel.w === 0 && Date.now() - start < timeoutMs) {
        await sleep(150);
        panel = await readPanel(system);
    }
    if (panel.w === 0) return null;
    const first = { open: panel.open, w: panel.w, h: panel.h };
    for (let i = 1; i <= 3; i++) {
        await sleep(250);
        const next = await readPanel(system);
        // 开关状态必须一致，尺寸允许 4px 内的正常布局微调
        assertTrue(next.open === first.open && Math.abs(next.w - first.w) <= 4 && Math.abs(next.h - first.h) <= 4,
            `${label}：快捷面板状态发生抖动/闪现（${first.open ? '打开' : '关闭'} ${first.w}x${first.h} → ${next.open ? '打开' : '关闭'} ${next.w}x${next.h}）`);
    }
    return first;
}

/**
 * 在单条 shell 命令内完成“点击 → 轮询面板窗口状态稳定”，返回真实 UI 响应耗时。
 * 直接用 Date.now() 夹住 exec，会把远程 exec 往返（每次约 1~2s）算进响应耗时，导致误判超时。
 * 判定口径：状态与上一采样一致即视为稳定，连续 10 次（约 500ms）不变即停止，避免误把 exec 开销当耗时。
 */
async function clickAndMeasure(system, x, y, timeoutMs) {
    const limit = Math.ceil(timeoutMs / 50);
    const cmd = `before=$(xwininfo -root -tree 2>/dev/null | grep -m1 panelpopup | grep -oE '[0-9]+x[0-9]+' | head -1)
xdotool mousemove ${x} ${y}
sleep 0.1
xdotool click 1
t0=$(date +%s%N)
last=$before
stable=0
changed=0
i=0
while [ $i -lt ${limit} ]; do
  cur=$(xwininfo -root -tree 2>/dev/null | grep -m1 panelpopup | grep -oE '[0-9]+x[0-9]+' | head -1)
  if [ "$cur" = "$last" ]; then stable=$((stable+1)); else stable=0; fi
  if [ "$cur" != "$before" ]; then changed=1; fi
  last=$cur
  if [ $stable -ge 10 ]; then break; fi
  sleep 0.05
  i=$((i+1))
done
t1=$(date +%s%N)
echo "MEASURE ms=$(( (t1-t0)/1000000 )) before=$before after=$last changed=$changed"`;
    const r = await system.exec(cmd);
    const m = String(r.stdout || '').match(/MEASURE ms=(\d+) before=(\S*) after=(\S*) changed=(\d)/);
    if (!m) throw new Error(`面板响应耗时测量失败: ${r.stdout} ${r.stderr || ''}`);
    return { ms: Number(m[1]), before: m[2], after: m[3], changed: m[4] === '1' };
}

describe('1850119-【任务栏】【托盘区域】插件图标操作-多次左键点击不同的插件图标', () => {

    beforeAll(async ({ uos, device, system }) => {
        console.log('1. beforeAll: 进入干净桌面');
        await uos.showDesktop();
        await device.releaseAllKeys();
        await sleep(1000);
        await device.pressKey('Escape');
        await closePanel(system);
        await parkMouse(system);
    });

    beforeEach(async ({ uos, device, system }) => {
        console.log('2. beforeEach: 复位到干净桌面');
        await device.releaseAllKeys();
        await device.pressKey('Escape');
        await closePanel(system);
        await uos.showDesktop();
        await parkMouse(system);
    });

    test('1850119-【任务栏】【托盘区域】插件图标操作-多次左键点击不同的插件图标', async ({ device, agent, uos, system }) => {
        const dock = await dockGeometry(system);
        console.log(`任务栏几何 ${JSON.stringify(dock)}`);
        await uos.showDesktop();
        await closePanel(system);
        await parkMouse(system);

        // 依次点击的 4 个不同插件（机型不支持的跳过并记录）
        const plugins = [
            { name: '网络', prompt: '任务栏托盘区域（右下角）的网络图标（WiFi 扇形或网络连接图标）' },
            { name: '蓝牙', prompt: '任务栏托盘区域（右下角）的蓝牙图标' },
            { name: '音量', prompt: '任务栏托盘区域（右下角）的喇叭形状音量图标' },
            {
                name: '电池/护眼模式',
                prompt: '任务栏托盘区域（右下角）的电池图标（电池形状）',
                altPrompt: '任务栏托盘区域（右下角）的护眼模式图标（眼睛形状）',
            },
        ];

        // 定位一个插件图标，失败返回 null（视为机型不支持）
        const locatePlugin = async (item) => {
            let pos = await aiCenter(agent, item.prompt);
            if (!pos && item.altPrompt) {
                console.log(`  - 未定位到【${item.name}】主图标，尝试备用图标`);
                pos = await aiCenter(agent, item.altPrompt);
            }
            if (!pos) return null;
            if (pos.y < dock.y - 20 || pos.y > dock.y + dock.height + 20) {
                console.log(`  - 【${item.name}】定位越界 (${pos.x},${pos.y})，任务栏纵向范围 ${dock.y}~${dock.y + dock.height}`);
            }
            return pos;
        };

        const rounds = [
            { name: '第1轮 逐个点击（间隔1.5s）', gap: 1500, sequential: true },
            { name: '第2轮 快速随机点击（间隔300ms）', gap: 300, sequential: false },
        ];

        for (const round of rounds) {
            console.log(`\n====== ${round.name} ======`);
            const targets = [];
            for (const item of plugins) {
                const pos = await locatePlugin(item);
                if (!pos) {
                    console.log(`  - 跳过【${item.name}】：当前机型不支持该插件或未定位到图标`);
                    continue;
                }
                targets.push({ name: item.name, pos });
            }
            assertTrue(targets.length >= 2,
                `${round.name}：可点击的插件图标不足（仅定位到 ${targets.length} 个：${targets.map((t) => t.name).join('/')}）`);
            console.log(`本轮点击插件: ${targets.map((t) => `${t.name}(${t.pos.x},${t.pos.y})`).join(' → ')}`);

            if (round.sequential) {
                // 逐个点击：每次点击后等状态稳定，断言响应耗时与面板状态
                for (const t of targets) {
                    const measured = await clickAndMeasure(system, t.pos.x, t.pos.y, 8000);
                    assertTrue(measured.ms < 8000, `${round.name}：点击【${t.name}】响应耗时 ${measured.ms}ms，超过 8s`);
                    const st = await readStablePanel(system, 3000, `${round.name} 点击【${t.name}】`);
                    assertTrue(!!st, `${round.name}：点击【${t.name}】后无法判定面板状态（未读到 panelpopup）`);
                    assertTrue(st.w <= 10 || st.open,
                        `${round.name}：点击【${t.name}】后面板尺寸异常 ${st.w}x${st.h}（应为关闭 10x10 或打开 >100x100）`);
                    console.log(`  ✓ 点击【${t.name}】响应 ${measured.ms}ms（${measured.before}${measured.changed ? ' → ' + measured.after : '，状态未变化'}），面板${st.open ? '已打开' : '已关闭'} ${st.w}x${st.h}`);
                    await sleep(round.gap);
                }
            } else {
                // 快速连续点击：按间隔连续点击，再断言最终状态稳定
                for (const t of targets) {
                    const t0 = Date.now();
                    await system.exec(`xdotool mousemove ${t.pos.x} ${t.pos.y} click 1`);
                    const cost = Date.now() - t0;
                    assertTrue(cost < 8000, `${round.name}：点击【${t.name}】指令耗时 ${cost}ms，超过 8s`);
                    console.log(`  → 快速点击【${t.name}】（指令耗时 ${cost}ms）`);
                    await sleep(round.gap);
                }
                const t0 = Date.now();
                const st = await readStablePanel(system, 8000, `${round.name} 最终状态`);
                const cost = Date.now() - t0;
                assertTrue(!!st, `${round.name}：快速点击结束后 8s 内无法判定面板状态（未读到 panelpopup）`);
                assertTrue(cost < 8000, `${round.name}：快速点击后响应耗时 ${cost}ms，超过 8s`);
                assertTrue(st.w <= 10 || st.open,
                    `${round.name}：快速点击后面板尺寸异常 ${st.w}x${st.h}（应为关闭 10x10 或打开 >100x100）`);
                console.log(`  ✓ 快速点击结束 ${cost}ms 后状态稳定，面板${st.open ? '已打开' : '已关闭'} ${st.w}x${st.h}`);
            }

            // 本轮结束：点空白处关闭面板并断言已关闭
            await closePanel(system);
            const end = await readPanel(system);
            assertTrue(!end.open && end.w <= 10, `${round.name}：结束时点击桌面空白处后快捷面板未关闭（${end.w}x${end.h}）`);
            console.log(`✓ ${round.name} 结束，面板已关闭（${end.w}x${end.h}）`);
            await parkMouse(system);
        }

        console.log('\n====== 两轮点击全部完成，无闪现、无卡住 ======');
    }, { timeout: 600000, tags: ['1850119', 'level3', 'dock'] });

    afterEach(async ({ device, system }) => {
        console.log('3. afterEach: 关闭面板并释放按键');
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closePanel(system);
        await parkMouse(system);
    });

    afterAll(async ({ uos, device, system }) => {
        console.log('4. afterAll: 关闭面板并恢复桌面');
        try { await device.releaseAllKeys(); } catch (e) {}
        await device.pressKey('Escape');
        await closePanel(system);
        await parkMouse(system);
        await uos.showDesktop();
        const panel = await readPanel(system);
        assertTrue(!panel.open, '环境还原失败：快捷面板仍处于打开状态');
        console.log(`✓ 面板已关闭（${panel.w}x${panel.h}），桌面已恢复`);
    });
});
