/**
 * 用例 PMSID: 1878215
 * 用例标题: 【搜索专项优化-v1.0】可搜索前10M的文件内容
 * 生成时间: 2026-11-06
 * 用例编写人: UT006487（王薇）
 */
const caseDir = process.env.TESTCASE_DIR;
const SEARCH_KEY = '这个是搜索专项优化测试文档';
const AA = 'aa.txt';
const BB = 'bb.txt';
// 50M 纯文本
const SIZE = 50 * 1024 * 1024;
describe('1878215-【搜索专项优化-v1.0】可搜索前10M的文件内容', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        // 前置条件：两个 50M 纯文本
        //   aa.txt：关键词放在首部（落在前 10M 内）
        //   bb.txt：关键词放在尾部（落在 10M 之外）
        await system.exec(`rm -f ~/Desktop/${AA} ~/Desktop/${BB} && ` +
            `printf '%s\\n' '${SEARCH_KEY}' > ~/Desktop/${AA} && ` +
            `head -c ${SIZE} /dev/zero | tr '\\0' 'a' >> ~/Desktop/${AA}`, 120000);
        await system.exec(`head -c ${SIZE} /dev/zero | tr '\\0' 'a' > ~/Desktop/${BB} && ` +
            `printf '%s\\n' '${SEARCH_KEY}' >> ~/Desktop/${BB}`, 120000);
        const sz = await system.exec(`du -m ~/Desktop/${AA} ~/Desktop/${BB} | awk '{print $1}' | tr '\\n' ' '`, 10000);
        console.log(`前置条件校验：两个文件大小(MB) = ${(sz && sz.stdout || '').trim()}`);
    });
    beforeEach(async ({ device, uos, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备，打开全文搜索并更新索引');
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
        await agent.aiTap('全文搜索下方的"立即更新索引"');
        await agent.aiWaitFor('全文搜索下方提示索引更新完成', { timeoutMs: 900000 });
        await device.pressKey('Alt+F4');
        await agent.aiWaitFor('文管主窗口已重新可见', { timeoutMs: 10000 });
    });
    test('1878215-【搜索专项优化-v1.0】可搜索前10M的文件内容', async ({ device, agent, uos, system }) => {
        console.log('===== 步骤1：确认两个 50M 纯文本已创建 =====');
        await agent.aiTap('文件管理器左侧栏的"桌面"');
        await agent.aiWaitFor('桌面目录已打开', { timeoutMs: 15000 });
        console.log('预期1：aa.txt 与 bb.txt 已存在于桌面');
        await agent.aiAssert('桌面上存在 aa.txt 文件');
        await agent.aiAssert('桌面上存在 bb.txt 文件');
        console.log('===== 步骤2：搜索关键词，检查两个文件的命中情况 =====');
        await device.pressKey('Ctrl+F');
        await agent.aiWaitFor('搜索输入框已激活', { timeoutMs: 10000 });
        await agent.aiInput(SEARCH_KEY, '文件管理器右上角的搜索输入框');
        await device.pressKey('Enter');
        await agent.aiWaitFor('搜索结果列表已加载完成', { timeoutMs: 300000 });
        console.log('预期2：能搜出 aa.txt（关键词在前10M），搜不出 bb.txt（关键词在10M之后）');
        await agent.aiAssert('搜索结果中能搜索出 aa.txt 文件');
        await agent.aiAssert('搜索结果中不能搜索出 bb.txt 文件');
        console.log('===== 测试全部通过 =====');
    }, { timeout: 1800000, tags: ['1878215', 'level3', 'search_optimization', 'DITT', 'wangwei'] });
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
        await system.exec(`rm -f ~/Desktop/${AA} ~/Desktop/${BB}`, 10000);
        await clearEnvironment(system);
        await uos.showDesktop();
    });
});
