/**
 * 用例 PMSID: 1873489
 * 用例标题: 标签页优化-激活已打开的标签页时不刷新标签页
 * 生成时间: 2026-10-27
 * 用例编写人: UT006487（王薇）
 */
const caseDir = process.env.TESTCASE_DIR;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const USER = process.env.TEST_USERNAME || 'uos';
const HOME = `/home/${USER}`;
const TEST_DIR = `${HOME}/v25many`;
// 120 个文件，编号 001~120，便于用锚点描述"第一行/最后一行是谁"
const FILE_COUNT = 120;
describe('1873489-标签页优化-激活已打开标签页时不刷新标签页', () => {
    beforeAll(async ({ uos, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        const prep = await system.exec(`rm -rf ${TEST_DIR}; mkdir -p ${TEST_DIR}/sub_a/sub_a1; cd ${TEST_DIR}; ` +
            `i=1; while [ $i -le ${FILE_COUNT} ]; do n=$(printf '%03d' $i); printf 'f%s\\n' "$n" > "file_$n.txt"; i=$((i+1)); done; ` +
            `for i in $(seq 1 30); do printf 's\\n' > sub_a/sub_file_$i.txt; done; ` +
            `ls -1A | wc -l`, 60000);
        console.log(`测试目录条目数: ${((prep && prep.stdout) || '').trim()}`);
        await sleep(1500);
    });
    test('1873489-标签页优化-激活已打开标签页时不刷新标签页', async ({ device, agent, uos, system }) => {
        // 打开控制中心，再点任务栏图标切回文件管理器
        const switchToControlCenter = async () => {
            await uos.openApp('控制中心', 3000, 20000, true);
            await agent.aiWaitFor('系统设置窗口已显示在最前面', { timeoutMs: 30000 });
            await agent.aiAssert('系统设置界面已打开，文件管理器窗口被遮挡到后面');
            await sleep(1500);
        };
        const switchBackToFileManager = async () => {
            // 任务栏上的文件管理器图标：已打开窗口时点击它是"激活已有窗口"而不是新开
            await agent.aiTap('桌面底部任务栏上的"文件管理器"图标');
            await sleep(2500);
            await agent.aiAssert('文件管理器窗口重新回到最前面，系统设置界面被遮挡');
        };
        const openDisplayMenu = async () => {
            await agent.aiRightClick('文件列表右下角的空白区域（没有任何文件条目的位置）');
            await sleep(1500);
            await agent.aiAssert('空白处右键菜单已弹出，包含"显示方式""排序方式""分组方式"等选项');
            await agent.aiTap('右键菜单中的"显示方式"');
            await sleep(1200);
            await agent.aiAssert('显示方式子菜单已展开，包含"图标视图""列表视图""树形视图"三个选项');
        };
        console.log('===== 前置：进入测试目录，切列表视图 =====');
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
        await device.pressKey('ctrl+l');
        await sleep(1000);
        await device.pressKey('ctrl+a');
        await device.pressKey('Delete');
        await sleep(1000);
        await agent.aiInput(TEST_DIR, '地址栏输入框');
        await device.pressKey('Return');
        await sleep(3500);
        await agent.aiAssert('文件管理器已进入测试目录，地址栏路径以 v25many 结尾');
        await device.pressKey('ctrl+2');
        await sleep(2500);
        await agent.aiAssert('当前为列表视图：顶部有"名称""修改时间""大小""类型"四个列头');
        console.log('===== 步骤1：选中文件后切到控制中心再切回，检查选中状态 =====');
        await agent.aiTap('列表中的 file_002.txt 这一行');
        await sleep(1200);
        await agent.aiAssert('列表中 file_002.txt 这一行处于选中高亮状态');
        await agent.aiTap('任务栏上的"系统设置"图标');
        await sleep(1500);
        await agent.aiAssert('系统设置界面已打开，文件管理器窗口被遮挡到后面');
        await agent.aiTap('任务栏上的"文件管理器"图标');
        await agent.aiAssert('file_002.txt 这一行仍然处于选中高亮状态，没有因为切回而被取消选中');
        console.log('预期1 通过：选中的文件还处于选中状态');
        console.log('===== 步骤2：滚动到中间后切走切回，检查滚动位置 =====');
        // 用滚轮把列表滚到中间位置
        await agent.aiScroll('文件列表区域', { direction: 'down', distance: 600 });
        await sleep(2000);
        await agent.aiAssert('文件列表已向下滚动，视野中已经不是 file_001.txt 开头的文件');
        // 记录滚动后视野的上下锚点：截屏交给 AI 描述，断言用"首行/末行文件序号"这种可复述特征
        await agent.aiAssert('当前视野中没有 file_001.txt（说明已经滚动离开顶部），并且列表顶部不再显示 file_001.txt 这一行');
        const topBefore = await agent.aiBoolean('当前视野最上面一行显示的是 file_001.txt');
        if (topBefore) {
            throw new Error('步骤2 失败：滚动后视野第一行仍是 file_001.txt，滚动没有生效');
        }
        // 抓一个具体锚点：视野内任意一个可读的文件名，切回后要求仍在视野内
        await agent.aiAssert('当前视野中能看到 file_120.txt 或与之相邻的编号文件');
        await switchToControlCenter();
        await switchBackToFileManager();
        await agent.aiAssert('切回后文件列表的滚动位置没有回到顶部：视野第一行仍然不是 file_001.txt');
        await agent.aiAssert('切回后视野中仍然能看到 file_120.txt');
        console.log('预期2 通过：文件目录滚动显示位置没有被重置');
        console.log('===== 步骤3：切树形视图，展开子目录后切走切回，检查展开层级 =====');
        await agent.aiScroll('文件列表区域', { direction: 'up', distance: 600 });
        await agent.aiTap('点击右上角左数第三个"树形视图"图标');
        await sleep(3000);
        await agent.aiAssert('sub_a目录左侧存在展开箭头');
        await sleep(2500);
        await agent.aiTap('sub_a目录左侧展开箭头');
        await sleep(2500);
        await agent.aiScroll('文件列表区域', { direction: 'up', distance: 600 });
        await agent.aiAssert('sub_a 目录已展开，其下出现子条目，其中包含 sub_a1 目录（二级层级）');
        await agent.aiTap('sub_a1目录左侧展开箭头');
        await sleep(2500);
        await agent.aiScroll('文件列表区域', { direction: 'up', distance: 600 });
        await agent.aiAssert('sub_a1 目录已展开，其下的文件条目以第三级缩进显示');
        await switchToControlCenter();
        await switchBackToFileManager();
        await agent.aiAssert('切回后仍为树形视图，sub_a 与 sub_a1 保持展开状态');
        console.log('预期3 通过：树形目录展开层级和显示位置都没有被重置');
        console.log('===== 测试全部通过 =====');
    }, { timeout: 1500000, tags: ['1873489', 'level2', 'v25_design', 'DITT', 'wangwei'] });
    afterEach(async ({ device, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await device.pressKey('Escape');
        await sleep(800);
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await system.exec("kill -TERM $(pidof dde-control-center)");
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
