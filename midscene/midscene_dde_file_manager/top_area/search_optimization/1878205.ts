/**
 * 用例 PMSID: 1878205
 * 用例标题: 【搜索专项优化-v1.0】搜索隐藏文件
 * 生成时间: 2026-10-27
 * 用例编写人: UT006487（王薇）
 */
const caseDir = process.env.TESTCASE_DIR;
const HIDE_DIR = '.搜索专项优化测试文档';
const HIDE_TXT = '.hide.txt';
const SEARCH_KEY = '搜索专项优化测试文档';
describe('1878205-【搜索专项优化-v1.0】搜索隐藏文件', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        // 前置条件1：桌面创建隐藏文件夹与隐藏文本文件（内容含关键词）
        await system.exec(`mkdir -p ~/Desktop/'${HIDE_DIR}'`, 3000);
        await system.exec(`printf '%s\\n' '这个是${SEARCH_KEY}' > ~/Desktop/'${HIDE_TXT}'`, 3000);
        const res = await system.exec(`ls -a ~/Desktop | grep -E '^\\.' | head -20`, 5000);
        console.log(`前置条件校验：桌面隐藏项 = ${(res && res.stdout || '').trim().replace(/\n/g, ' | ')}`);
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
        await agent.aiWaitFor('全文搜索设置项已展示', { timeoutMs: 10000 });
        const isOn = await agent.aiBoolean('"全文搜索"左侧的复选框为勾选状态');
        if (!isOn) {
            await agent.aiTap('"全文搜索"左侧复选框的中心');
            await agent.aiWaitFor('"全文搜索"左侧的复选框为勾选状态', { timeoutMs: 15000 });
        }
        await agent.aiTap('"全文搜索"下一行的立即更新索引');
        await agent.aiWaitFor('全文搜索下方提示索引更新完成', { timeoutMs: 900000 });
        await device.pressKey('Alt+F4');
        await agent.aiWaitFor('可见文管窗口', { timeoutMs: 15000 });
    });
    test('1878205-【搜索专项优化-v1.0】搜索隐藏文件', async ({ device, agent, uos, system }) => {
        const doSearch = async () => {
            await device.pressKey('Ctrl+F');
            await agent.aiWaitFor('搜索输入框已激活', { timeoutMs: 10000 });
            await agent.aiInput(SEARCH_KEY, '文件管理器右上角的搜索输入框');
            await device.pressKey('Enter');
            await agent.aiWaitFor('搜索结果列表已加载完成', { timeoutMs: 120000 });
        };
        console.log('===== 步骤1：搜索关键词，检查隐藏文件夹和隐藏文件是否被搜出 =====');
        await agent.aiTap('文件管理器左侧栏的"桌面"');
        await agent.aiWaitFor('桌面目录已打开', { timeoutMs: 15000 });
        await doSearch();
        console.log('预期1：搜索不到隐藏文件夹和隐藏文件');
        await agent.aiAssert(`搜索结果中不存在名称为"${HIDE_DIR}"的文件夹`);
        await agent.aiAssert(`搜索结果中不存在名称为"${HIDE_TXT}"的文件`);
        console.log('===== 步骤2：设置-基础设置-文件和目录，勾选显示隐藏文件 =====');
        await agent.aiTap('文件管理器窗口右上角的主菜单按钮', { deepThink: true });
        await agent.aiWaitFor('主菜单已展开', { timeoutMs: 10000 });
        await agent.aiTap('主菜单中的"设置"');
        await agent.aiWaitFor('文管设置窗口已打开', { timeoutMs: 15000 });
        await agent.aiTap('设置窗口左侧的"基础设置"');
        await agent.aiTap('基础设置下的"文件和目录"');
        await agent.aiWaitFor('文件和目录设置页已展示', { timeoutMs: 10000 });
        const shown = await agent.aiBoolean('"显示隐藏文件"左侧的复选框为勾选状态');
        if (!shown) {
            await agent.aiTap('"显示隐藏文件"左侧复选框的中心');
            await agent.aiWaitFor('"显示隐藏文件"左侧的复选框为勾选状态', { timeoutMs: 15000 });
        }
        await agent.aiAssert('"显示隐藏文件"左侧的复选框为勾选状态');
        await device.pressKey('Alt+F4');
        await agent.aiWaitFor('文管主窗口已重新可见', { timeoutMs: 10000 });
        console.log('===== 步骤3：再次执行步骤1的搜索 =====');
        await agent.aiTap('文件管理器左侧栏的"桌面"');
        await doSearch();
        console.log('预期3：能搜到隐藏文件夹，不能搜到 .hide.txt 的文件内容');
        await agent.aiAssert(`仅存在一个搜索结果，且搜索结果是名称为"${HIDE_DIR}"的隐藏文件夹`);
        console.log('===== 测试全部通过 =====');
    }, { timeout: 1800000, tags: ['1878205', 'level3', 'search_optimization', 'DITT', 'wangwei'] });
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
        await system.exec(`rm -rf ~/Desktop/'${HIDE_DIR}'`, 3000);
        await system.exec(`rm -f ~/Desktop/'${HIDE_TXT}'`, 2000);
        await clearEnvironment(system);
        await uos.showDesktop();
    });
});
