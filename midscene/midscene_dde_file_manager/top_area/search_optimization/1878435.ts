/**
 * 用例 PMSID: 1878435
 * 用例标题: 【搜索专项优化-v1.0】裁剪部分功能
 * 生成时间: 2026-10-27
 * 用例编写人: UT006487（王薇）
 */
const caseDir = process.env.TESTCASE_DIR;
const TEST_DIR = '~/Desktop/1878435-裁剪';
const FILES = ['1878435-12.txt', '1878435-1.txt', '1878435-123.txt'];
describe('1878435-【搜索专项优化-v1.0】裁剪部分功能', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        // 准备含数字的测试文件，用于验证搜索结果下拉菜单是否被裁剪
        await system.exec(`rm -rf ${TEST_DIR} && mkdir -p ${TEST_DIR}`, 3000);
        for (const f of FILES) {
            await system.exec(`printf '%s\\n' '内容' > ${TEST_DIR}/'${f}'`, 1000);
        }
    });
    beforeEach(async ({ device, uos, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        await uos.showDesktop();
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
    });
    test('1878435-【搜索专项优化-v1.0】裁剪部分功能', async ({ device, agent, uos, system }) => {
        console.log('===== 步骤1：进入设置-高级设置-搜索，检查是否含有"自动索引内置磁盘"配置项 =====');
        await agent.aiTap('文件管理器窗口右上角的主菜单按钮', { deepThink: true });
        await agent.aiWaitFor('主菜单已展开', { timeoutMs: 10000 });
        await agent.aiTap('主菜单中的"设置"');
        await agent.aiWaitFor('文管设置窗口已打开', { timeoutMs: 15000 });
        await agent.aiTap('设置窗口左侧的"高级设置"');
        await agent.aiWaitFor('搜索区域已展示', { timeoutMs: 10000 });
        console.log('预期1：没有"自动索引内置磁盘"配置项');
        const hasItem = await agent.aiBoolean('搜索区域中存在文案为"自动索引内置磁盘"的配置项');
        console.log(`检查结果：存在"自动索引内置磁盘"配置项 = ${hasItem}，期望为 false`);
        await agent.aiAssert('搜索区域中不存在"自动索引内置磁盘"这一配置项');
        await device.pressKey('Alt+F4');
        await agent.aiWaitFor('文管主窗口已重新可见', { timeoutMs: 10000 });
        console.log('===== 步骤2：在右上角搜索栏输入 12 =====');
        await agent.aiTap('文管侧边栏“桌面”选项');
        await agent.aiDoubleClick('桌面上的"1878435-裁剪"文件夹', 1000);
        await agent.aiWaitFor('1878435-裁剪 目录已打开', { timeoutMs: 20000 });
        await device.pressKey('Ctrl+F');
        await agent.aiWaitFor('搜索输入框已激活', { timeoutMs: 10000 });
        await agent.aiInput('12', '文件管理器右上角的搜索输入框');
        await device.pressKey('Enter');
        await agent.aiWaitFor('搜索结果列表已加载完成', { timeoutMs: 60000 });
        console.log('预期2：正常搜索出含有 12 的文件');
        await agent.aiAssert('搜索结果中包含文件名里带有 "12" 的文件，例如 1878435-12.txt 或 1878435-123.txt');
        console.log('===== 步骤3：点击搜索框右侧的×，重新输入 1，检查是否出现历史搜索下拉菜单 =====');
        await agent.aiTap('搜索输入框右侧的清除按钮');
        await agent.aiWaitFor('搜索输入框已被清空', { timeoutMs: 10000 });
        await agent.aiInput('1', '文件管理器右上角的搜索输入框');
        await agent.aiWaitFor('搜索框内已输入 1', { timeoutMs: 10000 });
        console.log('预期3：没有下拉菜单显示历史搜索记录和清空搜索历史记录');
        const hasDropdown = await agent.aiBoolean('搜索输入框下方弹出了包含历史搜索记录或"清空搜索历史记录"字样的下拉菜单');
        console.log(`检查结果：出现历史搜索下拉菜单 = ${hasDropdown}，期望为 false`);
        await agent.aiAssert('搜索输入框下方没有弹出历史搜索记录下拉菜单，也没有"清空搜索历史记录"入口');
        console.log('===== 测试全部通过 =====');
    }, { timeout: 600000, tags: ['1878435', 'level3', 'search_optimization', 'DITT', 'wangwei'] });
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
        await system.exec(`rm -rf ${TEST_DIR}`, 5000);
        await clearEnvironment(system);
        await uos.showDesktop();
    });
});
