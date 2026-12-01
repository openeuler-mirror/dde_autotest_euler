/**
 * 用例 PMSID: 1816683
 * 用例标题: 搜索框-搜索结果列表切换显示视图
 * 生成时间: 2026-10-27
 * 用例编写人: UT006487（王薇）
 */
const caseDir = process.env.TESTCASE_DIR;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const USER = process.env.TEST_USERNAME || 'uos';
const HOME = `/home/${USER}`;
const TEST_DIR = `${HOME}/searchview1816683`;
const KEYWORD = 'viewprobe';
// 搜索命中的文件数：多造几个，图标视图的网格排列才看得出来
const HITS = 6;
describe('1816683-搜索结果列表切换显示视图', () => {
    beforeAll(async ({ uos, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        const prep = await system.exec(`rm -rf ${TEST_DIR}; mkdir -p ${TEST_DIR}; cd ${TEST_DIR}; ` +
            `i=1; while [ $i -le ${HITS} ]; do printf 'p\\n' > ${KEYWORD}_$i.txt; i=$((i+1)); done; ` +
            `mkdir -p ${KEYWORD}_dir; ls -1A | tr '\\n' ' '`, 30000);
        console.log(`测试文件: ${((prep && prep.stdout) || '').trim()}`);
        await uos.showDesktop();
        await sleep(1500);
    });
    test('1816683-搜索框-搜索结果列表切换显示视图', async ({ device, agent, uos, system }) => {
        // 打开"显示方式"子菜单并选中某一项
        const pickViewFromMenu = async (view) => {
            await agent.aiRightClick('文件列表右下角的空白区域（没有任何结果条目的位置）');
            await sleep(1500);
            await agent.aiAssert('空白处右键菜单已弹出，包含"显示方式""排序方式""分组方式"等选项');
            await agent.aiTap('右键菜单中的"显示方式"');
            await sleep(1200);
            await agent.aiAssert('显示方式子菜单已展开，包含"图标视图""列表视图"两个选项');
            await agent.aiTap(`显示方式子菜单中的"${view}"`);
            await sleep(3000);
        };
        console.log('===== 步骤1：搜索关键词，得到结果列表 =====');
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        await device.pressKey('ctrl+l');
        await sleep(1000);
        await device.pressKey('ctrl+a')
        await device.pressKey('Delete');
        await sleep(1000);
        await agent.aiInput(TEST_DIR, '地址栏输入框');
        await sleep(1000);
        await device.pressKey('Return');
        await sleep(3000);
        await agent.aiTap('文件管理器右上角的搜索输入框');
        await sleep(1000);
        await agent.aiInput(KEYWORD, '文件管理器右上角的搜索输入框');
        await device.pressKey('Return');
        await sleep(5000);
        await agent.aiAssert(`界面已切换到搜索结果页：搜索框中显示关键词 ${KEYWORD}，结果列表中能看到 ${KEYWORD}_1.txt 等多个命中条目`);
        const hitCount = await system.exec(`ls -1A ${TEST_DIR} | wc -l`, 15000);
        console.log(`测试目录条目数（用于对照结果数量）: ${(((hitCount && hitCount.stdout) || '').trim())}`);
        console.log('===== 步骤2：点击工具栏切换到列表视图 =====');
        await agent.aiTap('文件管理器右上角工具栏中的"列表视图"按钮（三横线图标）');
        await sleep(3000);
        await agent.aiAssert('搜索结果已显示为列表视图：每条结果占一行，顶部有"名称""路径"列头');
        console.log('预期2 通过：显示为列表视图');
        console.log('===== 步骤3：点击工具栏切换到图标视图 =====');
        await agent.aiTap('文件管理器右上角工具栏中的"图标视图"按钮（田字格图标）');
        await sleep(3000);
        await agent.aiAssert('搜索结果已显示为图标视图：每个结果以较大的图标 + 下方文件名的方式按网格排列，不再是单行带列头');
        console.log('预期3 通过：显示为图标视图');
        console.log('===== 步骤4：右键菜单逐项切换，效果应与工具栏一致 =====');
        await pickViewFromMenu('列表视图');
        await agent.aiAssert('通过右键"显示方式→列表视图"切换后，结果同样显示为单行带列头的列表视图');
        await pickViewFromMenu('图标视图');
        await agent.aiAssert('通过右键"显示方式→图标视图"切换后，结果同样显示为网格排列的图标视图');
        console.log('预期4 通过：右键菜单切换效果与工具栏切换一致');
        console.log('===== 测试结束（部分步骤见上方 ⚠️ 说明） =====');
    }, { timeout: 1500000, tags: ['1816683', 'level2', 'v25_design', 'DITT', 'wangwei'] });
    afterEach(async ({ device, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.pressKey('Escape');
        await sleep(800);
        await system.exec("kill -TERM $(pidof dde-file-manager)");
    });
    afterAll(async ({ uos, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await system.exec(`rm -rf ${TEST_DIR} 2>/dev/null; true`, 30000);
        await closeFileManager(system);
        await clearEnvironment(system);
        await uos.showDesktop();
    });
});
