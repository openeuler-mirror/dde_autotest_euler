// @ts-nocheck

/**
 * 用例 PMSID: 1810491
 * 用例标题: 埋点-启动文管时上报树形结构开关状态
 * 生成时间: 2026-10-22
 * 用例编写人: UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 提速：文管窗口就绪改由 wmctrl 客观轮询（零模型调用），未命中才回落一次原视觉等待
const fmWindowCount = async (system) => {
    const res = await system.exec("wmctrl -lx | grep -ci 'dde-file-manager' || true", 10000);
    return parseInt(((res && res.stdout) || '0').trim(), 10) || 0;
};
const waitFileManagerWindow = async (system, agent) => {
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
        try { if ((await fmWindowCount(system)) > 0) return; } catch (e) { }
        await sleep(500);
    }
    await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 30000 });
};

const LOG_DIR = '/var/lib/deepin/event-log';
const APP_ID = 'org.deepin.dde.file-manager';
const RESOURCE = 'org.deepin.dde.file-manager.view';
const KEY = 'dfm.treeview.enable';
const TREE_TID = '1000500006';

describe('1810491-埋点-启动文管时上报树形结构开关状态', () => {
    async function getLatestLogFile(system) {
        const res = await system.exec(`ls -t ${LOG_DIR}/event_*.log 2>/dev/null | head -1`, 10000);
        return (res.stdout || '').trim();
    }

    async function getLogSize(system, logFile) {
        const res = await system.exec(`stat -c %s ${logFile} 2>/dev/null || echo 0`, 10000);
        return parseInt((res.stdout || '0').trim(), 10);
    }

    async function readNewLogs(system, logFile, offset) {
        if (offset > 0) {
            const res = await system.exec(`tail -c +${offset + 1} ${logFile} 2>/dev/null`, 30000);
            return (res.stdout || '').trim();
        }
        const res = await system.exec(`cat ${logFile} 2>/dev/null`, 30000);
        return (res.stdout || '').trim();
    }

    async function setTreeView(system, value) {
        await system.exec(`dde-dconfig --set -a ${APP_ID} -r ${RESOURCE} -k ${KEY} -v ${value}`, 20000);
        const res = await system.exec(`dde-dconfig --get -a ${APP_ID} -r ${RESOURCE} -k ${KEY}`, 20000);
        const got = (res.stdout || '').trim();
        console.log(`树形结构开关 ${KEY} 设置为 ${value}，回读值: ${got}`);
        if (!got.includes(String(value))) {
            throw new Error(`设置树形结构开关失败：期望 ${value}，实际回读 ${got}`);
        }
    }

    async function killFileManager(system) {
        await system.exec('killall -9 dde-file-manager dde-file-manager-daemon 2>/dev/null', 10000);
        // killall -9 后需确认进程真正退出，避免残留进程导致后续启动不产生冷启动埋点 --UT005045(许琪)
        for (let i = 0; i < 5; i++) {
            await sleep(1000);
            const res = await system.exec('pidof dde-file-manager | wc -w', 10000);
            if (parseInt((res.stdout || '0').trim(), 10) < 1) {
                break;
            }
        }
        await sleep(1000);
    }

    // cold=true 表示先关闭所有文管窗口再启动；cold=false 表示文管窗口未关闭的情况下再次启动
    async function startFileManagerAndCollect(system, cold) {
        const logFile = await getLatestLogFile(system);
        if (!logFile) {
            throw new Error('埋点日志文件不存在，无法校验启动上报');
        }
        if (cold) {
            await killFileManager(system);
        }
        const offset = await getLogSize(system, logFile);
        await system.exec('dde-file-manager >/dev/null 2>&1 &', 10000);

        let delta = '';
        let curFile = logFile;
        let curOffset = offset;
        const rounds = cold ? 10 : 6;
        for (let i = 0; i < rounds; i++) {
            if (cold && i >= 1) {
                // 冷启动后进程未真正拉起时补发启动命令 --UT005045(许琪)
                const pidRes = await system.exec('pidof dde-file-manager | wc -w', 10000);
                const pidCount = parseInt((pidRes.stdout || '0').trim(), 10);
                if (pidCount < 1) {
                    console.log(`第${i}轮检测到文管进程不存在，重新启动文管`);
                    await system.exec('dde-file-manager >/dev/null 2>&1 &', 10000);
                }
            }
            // 埋点日志可能轮转到新文件，切换后从头读取 --UT005045(许琪)
            const latest = await getLatestLogFile(system);
            if (latest && latest !== curFile) {
                console.log(`埋点日志文件已切换: ${curFile} -> ${latest}`);
                curFile = latest;
                curOffset = 0;
            }
            // 提速：原固定 sleep(3000) 盲等改为 500ms 粒度读增量日志的有界轮询（总预算仍为 3s/轮），命中即返回
            const roundDeadline = Date.now() + 3000;
            while (Date.now() < roundDeadline) {
                await sleep(500);
                delta = await readNewLogs(system, curFile, curOffset);
                if (delta.includes(TREE_TID)) {
                    break;
                }
            }
            if (delta.includes(TREE_TID)) {
                break;
            }
        }
        return delta;
    }

    function hasTreeViewEvent(logs) {
        return logs.includes(TREE_TID) && logs.includes('TreeViewModeEnabled');
    }

    function getTreeViewValue(logs) {
        const match = logs.match(/TreeViewModeEnabled\\*"?\s*:\s*(true|false)/);
        return match ? match[1] : null;
    }

    async function assertRecorded(delta, expectedValue, sceneName) {
        if (!hasTreeViewEvent(delta)) {
            throw new Error(`场景【${sceneName}】断言失败：埋点日志未记录树形结构开关状态事件（tid ${TREE_TID}）`);
        }
        const value = getTreeViewValue(delta);
        console.log(`场景【${sceneName}】埋点记录 TreeViewModeEnabled=${value}`);
        if (value !== String(expectedValue)) {
            throw new Error(`场景【${sceneName}】断言失败：埋点记录开关状态为 ${value}，期望 ${expectedValue}`);
        }
        if (!delta.includes('app_version') || !delta.includes('sysTime')) {
            throw new Error(`场景【${sceneName}】断言失败：埋点缺少 app_version 或 sysTime 字段`);
        }
    }

    async function assertNotRecorded(delta, sceneName) {
        if (hasTreeViewEvent(delta)) {
            throw new Error(`场景【${sceneName}】断言失败：文管未关闭所有窗口时再次启动，仍上报了树形结构开关状态事件`);
        }
        console.log(`场景【${sceneName}】埋点未记录树形结构开关状态事件，符合预期`);
    }

    beforeAll(async ({ device, uos, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        await device.pressKey('Esc');
    });

    beforeEach(async ({ device }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        await device.pressKey('Esc');
    });

    test('1810491-启动文管时上报树形结构开关状态', async ({ device, agent, system, uos }) => {
        console.log('===== 场景1：开启树形结构，首次启动文管 =====');
        await setTreeView(system, true);
        await killFileManager(system);
        let delta = await startFileManagerAndCollect(system, true);
        await assertRecorded(delta, true, '开启树形结构-首次启动');
        await waitFileManagerWindow(system, agent);

        console.log('===== 场景2：开启树形结构，文管未关闭所有窗口时再次启动 =====');
        delta = await startFileManagerAndCollect(system, false);
        await assertNotRecorded(delta, '开启树形结构-未关闭所有窗口再次启动');
        await waitFileManagerWindow(system, agent);

        console.log('===== 场景3：开启树形结构，关闭所有窗口后再次启动 =====');
        delta = await startFileManagerAndCollect(system, true);
        await assertRecorded(delta, true, '开启树形结构-关闭所有窗口后启动');
        await waitFileManagerWindow(system, agent);

        console.log('===== 场景4：关闭树形结构，首次启动文管 =====');
        await setTreeView(system, false);
        await killFileManager(system);
        delta = await startFileManagerAndCollect(system, true);
        await assertRecorded(delta, false, '关闭树形结构-首次启动');
        await waitFileManagerWindow(system, agent);

        console.log('===== 场景5：关闭树形结构，文管未关闭所有窗口时再次启动 =====');
        delta = await startFileManagerAndCollect(system, false);
        await assertNotRecorded(delta, '关闭树形结构-未关闭所有窗口再次启动');
        await waitFileManagerWindow(system, agent);

        console.log('===== 场景6：关闭树形结构，关闭所有窗口后再次启动 =====');
        delta = await startFileManagerAndCollect(system, true);
        await assertRecorded(delta, false, '关闭树形结构-关闭所有窗口后启动');

        const pidRes = await system.exec('pidof dde-file-manager | wc -w', 10000);
        const pidCount = parseInt((pidRes.stdout || '0').trim(), 10);
        if (pidCount < 1) {
            throw new Error('断言失败：启动文管后文管进程不存在');
        }
        console.log('✅ 6 个启动场景的树形结构开关状态埋点上报均符合预期');
    }, { timeout: 1200000, tags: ['1810491', 'level3', 'remote', 'top_area', 'view', 'event-log', 'xuqi'] });

    afterEach(async ({ device, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.pressKey('Esc');
    });

    afterAll(async ({ device, uos, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await system.exec(`dde-dconfig --set -a ${APP_ID} -r ${RESOURCE} -k ${KEY} -v false`, 20000);
        await system.exec('killall -9 dde-file-manager dde-file-manager-daemon 2>/dev/null', 10000);
        await sleep(2000);
        await system.exec('dde-file-manager >/dev/null 2>&1 &', 10000);
        await sleep(5000);
        await closeFileManager(system);
        await clearEnvironment(system);
        await device.pressKey('Esc');
        await uos.showDesktop();
    });
});
