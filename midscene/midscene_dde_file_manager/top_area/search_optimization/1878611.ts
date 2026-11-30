/**
 * 用例 PMSID: 1878611
 * 用例标题: 【搜索专项优化-v1.0】搜索支持的文件格式
 * 生成时间: 2026-11-09
 * 用例编写人: UT006487（王薇）
 */
const caseDir = process.env.TESTCASE_DIR;
// 搜索关键词：本次生成的格式文件均以该关键词命名，按文件名即可命中搜索
const SEARCH_KEY = '搜索格式测试';
// 用例原文列出的 37 种受支持后缀
// （rtf,odt,ods,odp,odg,docx,xlsx,pptx,ppsx,md,xls,xlsb,doc,dot,wps,ppt,pps,txt,pdf,dps,sh,
//   html,htm,xml,xhtml,dhtml,shtm,shtml,json,css,yaml,ini,bat,js,sql,uof,ofd）
const EXTS = ['rtf', 'odt', 'ods', 'odp', 'odg', 'docx', 'xlsx', 'pptx', 'ppsx', 'md', 'xls',
    'xlsb', 'doc', 'dot', 'wps', 'ppt', 'pps', 'txt', 'pdf', 'dps', 'sh', 'html', 'htm', 'xml',
    'xhtml', 'dhtml', 'shtm', 'shtml', 'json', 'css', 'yaml', 'ini', 'bat', 'js', 'sql', 'uof', 'ofd'];
const TEST_DIR = '~/Desktop/1878611-formats';

// 第 N 个格式的测试文件名，例如：搜索格式测试_docx.docx
const nameOf = (ext) => `${SEARCH_KEY}_${ext}.${ext}`;

describe('1878611-【搜索专项优化-v1.0】搜索支持的文件格式', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        // 前置条件1：桌面准备 37 种受支持格式的文件（按输入约定用 touch 直接生成对应后缀文件）
        await system.exec(`rm -rf ${TEST_DIR} && mkdir -p ${TEST_DIR}`, 5000);
        for (const ext of EXTS) {
            await system.exec(`touch ${TEST_DIR}/'${nameOf(ext)}'`, 2000);
        }
        const cnt = await system.exec(`ls ${TEST_DIR} | wc -l`, 5000);
        console.log(`前置条件校验：桌面 1878611-formats 目录文件数 = ${(cnt && cnt.stdout || '').trim()}`);
    });

    beforeEach(async ({ device, uos, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备，打开文件管理器并确保已开启全文搜索');
        await uos.showDesktop();
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        // 前置条件2：文管设置中已打开全文搜索
        await agent.aiTap('文件管理器窗口右上角的主菜单按钮', { deepThink: true });
        await agent.aiWaitFor('文管主菜单已展开', { timeoutMs: 10000 });
        await agent.aiTap('主菜单中的"设置"');
        await agent.aiWaitFor('文管设置窗口已打开', { timeoutMs: 15000 });
        await agent.aiTap('设置窗口左侧的"高级设置"');
        await agent.aiWaitFor('全文搜索设置项已展示', { timeoutMs: 10000 });
        const isOn = await agent.aiBoolean('"全文搜索"左侧的复选框为勾选状态');
        if (!isOn) {
            console.log('全文搜索未开启，点击勾选');
            await agent.aiTap('"全文搜索"左侧复选框的中心');
            await agent.aiWaitFor('"全文搜索"左侧的复选框为勾选状态', { timeoutMs: 15000 });
        }
        await device.pressKey('Alt+F4');
        await agent.aiWaitFor('文管主窗口已重新可见', { timeoutMs: 15000 });
    });

    test('1878611-【搜索专项优化-v1.0】搜索支持的文件格式', async ({ device, agent, uos, system }) => {
        console.log('===== 步骤1：准备好支持搜索的各种文件格式 =====');
        await agent.aiTap('文件管理器左侧栏的"桌面"');
        await agent.aiWaitFor('桌面目录已打开', { timeoutMs: 15000 });
        await agent.aiAssert('文件列表中存在"1878611-formats"文件夹');
        await agent.aiDoubleClick('桌面上的"1878611-formats"文件夹', 1000);
        await agent.aiWaitFor('1878611-formats 目录已打开', { timeoutMs: 20000 });
        console.log('预期1：37 种格式文件均已就绪');
        await agent.aiAssert(`1878611-formats 目录中存在大量"${SEARCH_KEY}_"开头的文件，覆盖 docx、txt、pdf、html、json 等多种不同后缀`);

        console.log('===== 步骤2：搜索关键词，检查支持搜索的各种格式都能被搜到 =====');
        // 聚焦右上角搜索框 → 全选清空 → 输入关键词 → 回车
        const doSearch = async (keyword) => {
            await device.pressKey('Ctrl+F');
            await device.pressKey('Ctrl+A');
            await device.typeText(keyword, true);
            await device.pressKey('Enter');
        };

        // 2.1 用公共关键词整体搜索，确认多种格式混排结果
        await doSearch(SEARCH_KEY);
        await agent.aiWaitFor(`搜索结果列表中已出现多个以"${SEARCH_KEY}_"开头的文件，覆盖多种不同的文件后缀`, { timeoutMs: 60000, checkIntervalMs: 3000 });

        // 2.2 再逐格式搜索：用例列出的 37 种后缀逐个校验能否被搜到
        for (const ext of EXTS) {
            const target = nameOf(ext);
            await doSearch(target);
            await agent.aiWaitFor(`搜索结果中存在文件"${target}"`, { timeoutMs: 60000, checkIntervalMs: 3000 });
            console.log(`预期2：格式 .${ext} 的文档可被搜索到（${target}）`);
        }
        console.log('===== 测试全部通过 =====');
    }, { timeout: 1200000, tags: ['1878611', 'level3', 'search_optimization', 'DITT', 'wangwei'] });

    afterEach(async ({ device, agent, uos, system }) => {
        console.log('3. afterEach: 每个测试后的清理');
        await device.pressKey('Alt+F4');
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await system.exec('killall dde-file-manager', 500);
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('4. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await system.exec(`rm -rf ${TEST_DIR}`, 5000);
        await clearEnvironment(system);
        await uos.showDesktop();
    });
});
