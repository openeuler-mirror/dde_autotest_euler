/**
 * 用例 PMSID: 1810361
 * 用例标题: 【重复打开文件夹】不勾选在单独的进行中打开文件夹窗口，打开同一个文件夹大于2次，文件夹窗口大于2个
 * 用例编写人: UT005045(许琪)
 * 生成时间：2026/07/15
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1810361-【重复打开文件夹】不勾选在单独的进行中打开文件夹窗口，打开同一个文件夹大于2次，文件夹窗口大于2个', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        console.log('1. beforeAll: 初始化测试套件');
        await closeFileManager(system);
        await uos.showDesktop();
        const userName = process.env.TEST_USERNAME;
        await system.exec(`mkdir -p /home/${userName}/Desktop/A`);
        // DDE桌面不会自动刷新mkdir创建的图标，先点击桌面聚焦再按F5强制刷新
        await agent.aiTap("桌面空白处");
        await device.pressKey('F5');
        await new Promise(resolve => setTimeout(resolve, 2000));
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1810361-【重复打开文件夹】不勾选在单独的进行中打开文件夹窗口，打开同一个文件夹大于2次，文件夹窗口大于2个', async ({ device, agent, uos, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        // 步骤1：在桌面双击打开文件夹A
        console.log("步骤1：在桌面双击打开文件夹A");
        await agent.aiDoubleClick("桌面上的文件夹A");
        // 预期1：打开文件夹A窗口
        await agent.aiAssert("打开了文件夹A窗口");
        await device.pressKey("super+right");
        await new Promise(resolve => setTimeout(resolve, 500));

        // 步骤2：打开其他文件夹
        console.log("步骤2：打开其他文件夹");
        await agent.aiDoubleClick("点击桌面的主目录文件夹");
        // 预期2：其他文件夹打开正常
        await agent.aiAssert("主目录打开正常");

        // 步骤3：再在桌面第二次双击打开文件夹A
        console.log("步骤3：第二次双击打开文件夹A");
        await agent.aiDoubleClick("桌面上的文件夹A");
        await device.pressKey("super+right");
        // 预期3：文件夹A重新打开一个窗口，鼠标放置在任务栏文件管理器上预览，显示三个窗口
        await agent.aiHover("任务栏文件管理器图标");
        await new Promise(resolve => setTimeout(resolve, 2000));
        await agent.aiAssert("鼠标悬停在任务栏文件管理器上时，缩略图中显示三个窗口");

        // 步骤4：在桌面选中文件夹A，鼠标右键打开
        console.log("步骤4：右键打开文件夹A");
        await agent.aiTap("点击任意空白处");
        await agent.aiRightClick("桌面上的文件夹A");
        await agent.aiWaitFor("右键菜单已展开");
        await agent.aiTap("打开");
        // 预期4：文件夹A重新打开一个窗口，鼠标放置在任务栏文件管理器上预览，显示四个窗口
        await agent.aiHover("任务栏文件管理器图标");
        await new Promise(resolve => setTimeout(resolve, 2000));
        await agent.aiAssert("鼠标悬停在任务栏文件管理器上时，缩略图中显示四个窗口");

        // 关闭文件管理器四个窗口
        await closeFileManager(system);

    }, { timeout: 1200000, tags: ["1810361", 'level3', 'window_operation', 'DITT', 'xuqi'] });

    afterEach(async ({ device, system, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        console.log('5. afterAll: 清理测试套件');
        const userName = process.env.TEST_USERNAME;

        // 删除桌面文件夹A
        await system.exec(`rm -rf /home/${userName}/Desktop/A`);
        await closeFileManager(system);
    });
});
