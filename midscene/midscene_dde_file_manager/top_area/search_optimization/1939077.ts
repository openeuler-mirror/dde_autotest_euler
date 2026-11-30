/**
 * 用例 PMSID: 1939077
 * 用例标题: 【搜索专项优化-v1.1】搜索长文件名
 * 生成时间: 2026-11-16
 * 用例编写人: UT000686(李双双)
 * 参考: top_area/search_optimization/1878211.ts（同族长文件名搜索用例）
 * 追溯: PMS 1939077 步骤1/2 与期望2 -> 断言见 test 内 aiAssert/aiWaitFor
 */
const caseDir = process.env.TESTCASE_DIR;
const LONG_NAME_BASE = '长文件名搜索专项验证用例一九三九零七七';
const LONG_NAME = LONG_NAME_BASE.repeat(30).slice(0, 255);
const SEARCH_KEY = '长文件名搜索专项验证';

describe('1939077-【搜索专项优化-v1.1】搜索长文件名', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment, enableLongFileName } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        // 前置条件1：已打开长文件名（dfm.mount.dlnfs / ulnfs，由公共方法探测并开启，必要时自动重启生效）
        console.log('beforeAll: 开启长文件名功能');
        await enableLongFileName(device, agent, system);
        // 前置条件2：桌面上已有一个含有255个中文字符名称的文件夹
        console.log('beforeAll: 在桌面创建255个中文字符名称的文件夹');
        await system.exec(`rm -rf ~/Desktop/'${LONG_NAME}'`, 5000);
        await system.exec(`mkdir -p ~/Desktop/'${LONG_NAME}'`, 5000);
        const cnt = await system.exec(`ls -d ~/Desktop/'${LONG_NAME}' 2>/dev/null | wc -l`, 5000);
        console.log(`前置条件校验：长文件名文件夹创建结果 = ${(cnt && cnt.stdout || '').trim()}`);
    });

    beforeEach(async ({ device, uos, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        await uos.showDesktop();
        await uos.openApp('文件管理器', { maximizeWindow: true });
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
    });

    test('1939077-【搜索专项优化-v1.1】搜索长文件名', async ({ device, agent, uos, system }) => {
        // 步骤1：点击任务栏上的文管，点击左侧的桌面，在右上角搜索框中输入桌面上长文件名的名称
        console.log('===== 步骤1：进入桌面目录并在搜索框输入长文件名关键词 =====');
        await agent.aiTap('文件管理器左侧栏的桌面');
        await agent.aiWaitFor('桌面目录已打开', { timeoutMs: 15000 });

        // 客观前置校验：桌面目录下存在255字符长文件名文件夹（结构化断言，零模型调用）
        const folderNameCheck = await system.exec(`basename ~/Desktop/'${LONG_NAME}' | wc -m`, 5000);
        const folderLen = parseInt(((folderNameCheck && folderNameCheck.stdout) || '0').trim(), 10) - 1;
        console.log(`长文件名文件夹字符数 = ${folderLen}`);
        assertTrue(folderLen === 255, `长文件名文件夹字符数应为255，实际=${folderLen}`);

        await device.pressKey('Ctrl+F');
        await agent.aiWaitFor('搜索输入框已激活', { timeoutMs: 10000 });
        await agent.aiInput(SEARCH_KEY, '文件管理器右上角的搜索输入框');
        await device.pressKey('Enter');
        await agent.aiWaitFor('搜索结果列表已加载完成', { timeoutMs: 180000 });

        // 期望2前半：能搜索出桌面上长文件名文件夹
        console.log('===== 期望：能搜索出桌面上的长文件名文件夹 =====');
        await agent.aiAssert('搜索结果中存在以"长文件名搜索专项验证"开头的文件夹');

        // 期望2后半：且搜索关键词都高亮（对齐用例原文：关键词出现的部分均高亮显示）
        console.log('===== 期望：搜索关键词都高亮 =====');
        await agent.aiAssert('搜索结果中长文件名文件夹名称里出现的搜索关键词"长文件名搜索专项验证"以高亮颜色（蓝色）显示，关键词的每一处出现均已高亮');

        console.log('===== 测试全部通过 =====');
    }, { timeout: 1800000, tags: ['1939077', 'level3', 'search_optimization', 'DITT', 'lishuangshuang'] });

    afterEach(async ({ device, agent, uos, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.pressKey('Alt+F4');
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await system.exec("kill -TERM $(pidof dde-file-manager)");
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment, resetDconfigDefaults } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await system.exec(`rm -rf ~/Desktop/'${LONG_NAME}'`, 5000);
        await clearEnvironment(system);
        await resetDconfigDefaults(system);
        await uos.showDesktop();
    });
});
