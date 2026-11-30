/**
 * 用例 PMSID: 1878211
 * 用例标题: 【搜索专项优化-v1.0】开启长文件名搜索
 * 生成时间: 2026-10-27
 * 用例编写人: UT006487（王薇）
 */
const caseDir = process.env.TESTCASE_DIR;
const LONG_NAME = '你忽然玉傻都是布局去'.repeat(30).slice(0, 255);
const TXT = 'a-test.txt';
const SEARCH_KEY = '你忽然玉傻都是布局去';
describe('1878211-【搜索专项优化-v1.0】开启长文件名搜索', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        // 前置条件1：打开长文件名功能（界面不可达，属于环境开关，通过配置通道开启）
        console.log('2. beforeAll: 开启长文件名功能');
        const { enableLongFileName } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await enableLongFileName(device, agent, system);
        // 步骤1、2 的准备：桌面删除以及创建 255 字符文件夹，以及内容为该名称的 a-test.txt
        await system.exec(`rm -f ~/Desktop/'${LONG_NAME}'`, 5000);
        await system.exec(`rm -f ~/Desktop/'${TXT}'`, 3000);
        await system.exec(`mkdir -p ~/Desktop/'${LONG_NAME}'`, 5000);
        await system.exec(`printf '%s\\n' '${LONG_NAME}' > ~/Desktop/'${TXT}'`, 3000);
        const cnt = await system.exec(`ls -d ~/Desktop/'${LONG_NAME}' 2>/dev/null | wc -l`, 5000);
        console.log(`前置条件校验：长文件名文件夹创建结果 = ${(cnt && cnt.stdout || '').trim()}`);
    });
    beforeEach(async ({ device, uos, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备，打开全文搜索');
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
        await agent.aiTap('全文搜索下方的“立即更新索引”');
        await agent.aiWaitFor('全文搜索下方提示索引更新完成', { timeoutMs: 900000 });
        await device.pressKey('Alt+F4');
        await agent.aiWaitFor('文管主窗口已重新可见', { timeoutMs: 10000 });
    });
    test('1878211-【搜索专项优化-v1.0】开启长文件名搜索', async ({ device, agent, uos, system }) => {
        console.log('===== 步骤1：确认桌面上已创建 255 字符名称的文件夹 =====');
        await agent.aiTap('文件管理器左侧栏的"桌面"');
        await agent.aiWaitFor('桌面目录已打开', { timeoutMs: 15000 });
        console.log('预期1：桌面上存在255个字符的文件夹');
        const folderNameCheck = await system.exec(`echo -n "$(basename ~/Desktop/'${LONG_NAME}')" | wc -m`, 5000);
        const folderLen = (folderNameCheck && folderNameCheck.stdout || '').trim();
        console.log(`长文件名文件夹字符数 = ${folderLen}`);
        await agent.aiAssert(`${folderLen}等于255`);
        console.log('===== 步骤2：确认桌面上已创建 a-test.txt =====');
        console.log('预期2：a-test.txt 已创建');
        await agent.aiAssert('桌面上存在文件 a-test.txt');
        console.log('===== 步骤4：在搜索栏输入文件夹名称，检查能否搜出文件夹和 a-test.txt =====');
        await device.pressKey('Ctrl+F');
        await agent.aiWaitFor('搜索输入框已激活', { timeoutMs: 10000 });
        await agent.aiInput(SEARCH_KEY, '文件管理器右上角的搜索输入框');
        await device.pressKey('Enter');
        await agent.aiWaitFor('搜索结果列表已加载完成', { timeoutMs: 180000 });
        console.log('预期4：能搜索到该长文件名文件夹，也能搜索到 a-test.txt');
        await agent.aiAssert('搜索结果中存在、以"你忽然玉傻"开头的文件夹');
        await agent.aiAssert('搜索结果中存在文件 a-test.txt（其内容包含“你忽然玉傻开头的内容”）');
        console.log('===== 测试全部通过 =====');
    }, { timeout: 1800000, tags: ['1878211', 'level3', 'search_optimization', 'remote', 'DITT', 'wangwei'] });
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
        await system.exec(`rm -f ~/Desktop/'${TXT}'`, 2000);
        await clearEnvironment(system);
        await resetDconfigDefaults(system);
        await uos.showDesktop();
    });
});
