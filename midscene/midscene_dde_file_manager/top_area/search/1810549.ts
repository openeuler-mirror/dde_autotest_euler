// @ts-nocheck

/**
 * 用例 PMSID: 1810549
 * 用例标题: 【搜索】长文件名功能 - 全局搜索，搜索成功
 * 生成时间: 2026-10-22
 * 用例编写人: UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- 客观判据助手（提速：视觉等待/重复断言改 shell 有界轮询，未命中才回落一次视觉断言）----
const sh = async (system, cmd, timeout = 10000) => {
    const res = await system.exec(cmd, timeout);
    return `${(res && res.stdout) || ''}`.trim();
};
const waitUntil = async (fn, timeoutMs = 15000, intervalMs = 500) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            if (await fn()) return true;
        } catch (e) { /* 轮询期忽略单次异常 */ }
        await sleep(intervalMs);
    }
    return false;
};
const fmWinCount = async (system) => parseInt(await sh(system, "wmctrl -lx | grep -ci 'dde-file-manager' || true") || '0', 10) || 0;
const hasWin = async (system, pattern) => {
    const n = parseInt(await sh(system, `wmctrl -lx | grep -icE '${pattern}' || true`) || '0', 10) || 0;
    return n > 0;
};
// 搜索结果命中判定：有界轮询（每次 1 个 aiBoolean，命中即返回），未命中才判失败
const waitSearchHit = async (agent, prompt, tries = 6, intervalMs = 2500) => {
    for (let i = 0; i < tries; i++) {
        await sleep(intervalMs);
        if (await agent.aiBoolean(prompt)) return true;
    }
    return false;
};

const NAME_CORE = '这是一个非常长的文件名用于验证长文件名功能下的全局搜索能力';
const LONG_FILE = `${NAME_CORE}${NAME_CORE}${NAME_CORE}_1810549.txt`;
const LONG_FOLDER = `${NAME_CORE}${NAME_CORE}_1810549目录`;
// 带扩展名，保证只命中 .txt 文件，避免步骤6双击到同名目录
const PARTIAL_KEYWORD = '长文件名功能下的全局搜索能力_1810549.txt';
// 搜索结果列表中的文件名过长会被省略号截断，断言只使用列表中可见的前缀
const VISIBLE_PREFIX = NAME_CORE;

const DESKTOP_DIR = `/home/${userName}/Desktop`;
const DOC_DIR = `/home/${userName}/Documents`;

describe('1810549-【搜索】长文件名功能 - 全局搜索，搜索成功', () => {
    beforeAll(async ({ uos, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        // v2(2026-11-02 失败实证)：编辑器残留的空白草稿会话会让双击长文件名文件后只打开「未命名文档」（窗口标题退化为
        //   「文本编辑器」，内容区空白），本用例两次稳定失败；清空 blank-files 草稿后同一文件可正常打开。
        //   故每次执行前清掉编辑器进程与草稿，保证单实例从干净状态启动
        await system.exec(`killall -15 deepin-editor 2>/dev/null; sleep 1; rm -rf "/home/${userName}/.local/share/deepin/deepin-editor/blank-files"`, 10000);

        // 前置条件1：已开启长文件名功能
        const { enableLongFileName } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await enableLongFileName(device, agent, system);

        // 前置条件2：桌面、文档目录存在长文件名的文件与文件夹
        await system.exec(`rm -rf "${DESKTOP_DIR}/${LONG_FILE}" "${DOC_DIR}/${LONG_FOLDER}"`, 10000);
        await system.exec(`mkdir -p "${DESKTOP_DIR}/${LONG_FOLDER}"`, 10000);
        await system.exec(`mkdir -p "${DOC_DIR}/${LONG_FOLDER}"`, 10000);
        await system.exec(`echo "1810549 long file name search" > "${DESKTOP_DIR}/${LONG_FILE}"`, 10000);
        await system.exec(`echo "1810549 long file name search in documents" > "${DOC_DIR}/${LONG_FOLDER}/${LONG_FILE}"`, 10000);

        const desktopCheck = await system.exec(`test -f "${DESKTOP_DIR}/${LONG_FILE}" && echo ok`, 10000);
        if (!(desktopCheck.stdout || '').includes('ok')) {
            throw new Error('前置条件准备失败：桌面长文件名文件未创建成功');
        }
    });

    test('1810549-【搜索】长文件名功能 - 全局搜索，搜索成功', async ({ device, agent, uos, system }) => {
        console.log('===== 步骤1：打开文件管理器，进入桌面并打开全局搜索 =====');
        await uos.openApp('文件管理器', { maximizeWindow: true });
        if (!(await waitUntil(() => fmWinCount(system) >= 1, 20000, 500))) {
            await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        }
        await agent.aiTap('文件管理器左侧栏的桌面');
        if (!(await waitUntil(() => hasWin(system, '桌面'), 8000, 500))) {
            await agent.aiWaitFor('桌面目录已打开', { timeoutMs: 20000 });
        }
        await device.pressKey('win', 'up');
        await sleep(1000);

        console.log('===== 步骤2：全局搜索，输入完整长文件名进行搜索 =====');
        await agent.aiTap('右上角搜索框');
        await device.typeText(LONG_FILE);
        await sleep(1000);
        await device.pressKey('Enter');

        console.log('===== 步骤3：检查搜索结果列表显示正常 =====');
        const fullHit = await waitSearchHit(agent, `搜索结果列表中存在文件名以"${VISIBLE_PREFIX}"开头（过长部分显示省略号）的文件`);
        if (!fullHit) {
            throw new Error('断言失败：使用完整长文件名搜索后，搜索结果列表中没有找到目标文件');
        }
        await agent.aiAssert('搜索结果列表显示正常，存在文件图标、文件名与所在路径信息，没有错位或空白');

        console.log('===== 步骤4：打开搜索结果 =====');
        await agent.aiDoubleClick('搜索结果列表中的第一个文件');
        if (!(await waitUntil(() => hasWin(system, 'editor'), 20000, 500))) {
            await agent.aiWaitFor('文本编辑器窗口已打开并显示1810549 long file name search内容', { timeoutMs: 40000, checkIntervalMs: 2000 });
        }
        // 编辑器标签页标题过长会被截断为省略号（失败实证：标题显示"这是一个非常长…"），断言聚焦内容区文本
        await agent.aiAssert('文本编辑器窗口已打开，内容区显示1810549 long file name search，标签页标题为长文件名（可能显示省略号截断）');
        console.log('✅ 完整长文件名搜索结果可正常打开');
        await device.pressKey('Alt+F4');
        await sleep(1500);

        console.log('===== 步骤5：全局搜索，输入长文件名的部分字段进行搜索 =====');
        await waitUntil(() => hasWin(system, 'dde-file-manager'), 10000, 500);
        await agent.aiTap('右上角搜索框');
        await device.pressKey('ctrl+a');
        await device.typeText(PARTIAL_KEYWORD);
        await sleep(1000);
        await device.pressKey('Enter');

        const partialHit = await waitSearchHit(agent, `搜索结果列表中存在文件名以"${VISIBLE_PREFIX}"开头（过长部分显示省略号）的文件`);
        if (!partialHit) {
            throw new Error('断言失败：使用长文件名部分字段搜索后，搜索结果列表中没有找到目标文件');
        }
        await agent.aiAssert('部分字段搜索结果列表显示正常，匹配到长文件名的文件且图标与路径信息正常');

        console.log('===== 步骤6：打开部分字段搜索结果 =====');
        await agent.aiDoubleClick('搜索结果列表中的第一个文件');
        if (!(await waitUntil(() => hasWin(system, 'editor'), 20000, 500))) {
            await agent.aiWaitFor('文本编辑器窗口已打开并显示1810549 long file name search内容', { timeoutMs: 40000, checkIntervalMs: 2000 });
        }
        // 编辑器标签页标题过长会被截断为省略号（失败实证：标题显示"这是一个非常长…"），断言聚焦内容区文本
        await agent.aiAssert('文本编辑器窗口已打开，内容区显示1810549 long file name search，标签页标题为长文件名（可能显示省略号截断）');
        await device.pressKey('Alt+F4');
        await sleep(1000);

        const pidRes = await system.exec('pidof dde-file-manager | wc -w', 10000);
        const pidCount = parseInt((pidRes.stdout || '0').trim(), 10);
        if (pidCount < 1) {
            throw new Error('断言失败：搜索后文件管理器进程已退出');
        }
        console.log('✅ 部分字段搜索结果可正常打开，文管进程正常');
    }, { timeout: 900000, tags: ['1810549', 'level3', 'remote', 'search', 'long file name', 'xuqi'] });

    afterEach(async ({ device, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await system.exec('killall -15 deepin-editor 2>/dev/null', 5000);
        await system.exec('killall -15 dde-file-manager 2>/dev/null', 5000);
        await system.exec(`rm -rf "${DESKTOP_DIR}/${LONG_FILE}" "${DESKTOP_DIR}/${LONG_FOLDER}" "${DOC_DIR}/${LONG_FOLDER}"`, 10000);
        await device.pressKey('Esc');
    });

    afterAll(async ({ device, uos, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await system.exec(`rm -rf "${DESKTOP_DIR}/${LONG_FILE}" "${DESKTOP_DIR}/${LONG_FOLDER}" "${DOC_DIR}/${LONG_FOLDER}"`, 10000);
        await closeFileManager(system);
        await clearEnvironment(system);
        await device.pressKey('Esc');
        await uos.showDesktop();
    });
});
