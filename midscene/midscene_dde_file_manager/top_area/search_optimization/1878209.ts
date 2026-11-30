/**
 * 用例 PMSID: 1878209
 * 用例标题: 【搜索专项优化-v1.0】搜索出文件后，删除文件，再次搜索
 * 生成时间: 2026-10-27
 * 用例编写人: UT006487（王薇）
 */
const caseDir = process.env.TESTCASE_DIR;
const SEARCH_KEY = '这个是搜索专项优化测试文档';
const TXT = 'search.txt';
describe('1878209-【搜索专项优化-v1.0】搜索出文件后，删除文件，再次搜索', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        await system.exec(`printf '%s\\n' '${SEARCH_KEY}' > ~/Desktop/${TXT}`, 3000);
    });
    beforeEach(async ({ device, uos, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备，打开全文搜索并等待索引完成');
        await uos.showDesktop();
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        await agent.aiTap('文件管理器窗口右上角的主菜单按钮', { deepThink: true });
        await agent.aiTap('主菜单中的"设置"');
        await agent.aiWaitFor('文管设置窗口已打开', { timeoutMs: 15000 });
        await agent.aiTap('设置窗口左侧的"高级设置"');
        await agent.aiTap('"全文搜索"');
        await agent.aiWaitFor('全文搜索设置项已展示', { timeoutMs: 10000 });
        const isOn = await agent.aiBoolean('"全文搜索"左侧的复选框为勾选状态');
        if (!isOn) {
            await agent.aiTap('"全文搜索"左侧复选框的中心');
            await agent.aiWaitFor('"全文搜索"左侧的复选框为勾选状态', { timeoutMs: 15000 });
        }
        await agent.aiTap('"全文搜索"下一行的立即更新索引');
        await agent.aiWaitFor('全文搜索下方提示索引更新完成', { timeoutMs: 900000 });
        await agent.aiScroll('左侧基础设置位置', { direction: 'down', distance: 600 });
        await agent.aiTap('"文件粉碎"');
        const isOn1 = await agent.aiBoolean('开启普通删除提示为勾选状态');
        if (isOn1) {
            await agent.aiTap('"开启普通删除提示"左侧复选框的中心');
            await agent.aiWaitFor('"开启普通删除提示"左侧的复选框为非勾选状态', { timeoutMs: 15000 });
        }
        await device.pressKey('Alt+F4');
        await agent.aiWaitFor('文管主窗口已重新可见', { timeoutMs: 10000 });
        // 每次用例前确保 search.txt 存在（上一轮可能已删除）
        await system.exec(`printf '%s\\n' '${SEARCH_KEY}' > ~/Desktop/${TXT}`, 3000);
    });
    test('1878209-【搜索专项优化-v1.0】搜索出文件后，删除文件，再次搜索', async ({ device, agent, uos, system }) => {
        // 公共动作：搜索关键词并等待结果
        const doSearch = async () => {
            await device.pressKey('Ctrl+F');
            await agent.aiWaitFor('搜索输入框已激活', { timeoutMs: 10000 });
            await agent.aiInput(SEARCH_KEY, '文件管理器右上角的搜索输入框');
            await device.pressKey('Enter');
            await agent.aiWaitFor('搜索结果列表已加载完成', { timeoutMs: 120000 });
        };
        console.log('===== 步骤1：搜索关键词，检查是否搜出 search.txt =====');
        await agent.aiTap('文件管理器左侧栏的"桌面"');
        await agent.aiWaitFor('桌面目录已打开', { timeoutMs: 15000 });
        await doSearch();
        console.log('预期1：能搜索到 search.txt');
        await agent.aiAssert(`搜索结果中能搜索出桌面上的 ${TXT} 文档`);
        console.log('===== 步骤2：删除 search.txt 文档 =====');
        await agent.aiTap(`搜索结果中的 ${TXT}`);
        await device.pressKey('Delete');
        console.log('预期2：不能搜索到 search.txt');
        await doSearch();
        await agent.aiAssert(`搜索结果中不能搜索出 ${TXT}`);
        console.log('===== 测试全部通过 =====');
    }, { timeout: 1800000, tags: ['1878209', 'level4', 'search_optimization', 'DITT', 'wangwei'] });
    afterEach(async ({ device, agent, uos, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.pressKey('Alt+F4');
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await system.exec("kill -TERM $(pidof dde-file-manager)");
    });
    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await system.exec(`rm -f ~/Desktop/${TXT}`, 2000);
        await clearEnvironment(system);
        await uos.showDesktop();
    });
});
