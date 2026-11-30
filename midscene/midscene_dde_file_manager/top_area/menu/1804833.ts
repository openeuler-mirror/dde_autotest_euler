/**
 * 用例 PMSID: 1804833
 * 用例标题: 删除只读文件夹下的文件/文件夹
 * 用例编写人: UT005045(许琪)
 * 生成时间：2026/07/13
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1804833-删除只读文件夹下的文件/文件夹', () => {
    beforeAll(async ({ device, uos, agent }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1804833-删除只读文件夹下的文件/文件夹', async ({ device, agent, uos, system }) => {
        const { closeAllWindows } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        const userName = process.env.TEST_USERNAME;

        // 前置准备：创建只读文件夹及测试文件
        console.log("前置准备：创建只读文件夹及测试文件");
        await system.exec(`mkdir -p /home/${userName}/Desktop/readonly_test_dir`);
        await system.exec(`touch /home/${userName}/Desktop/readonly_test_dir/testfile1.txt`);
        await system.exec(`touch /home/${userName}/Desktop/readonly_test_dir/testfile2.txt`);
        await system.exec(`mkdir -p /home/${userName}/Desktop/readonly_test_dir/test_subfolder`);
        await system.exec(`chmod -R 555 /home/${userName}/Desktop/readonly_test_dir`);

        // 步骤1：在文管中右键删除只读文件夹下的文件/文件夹，观察现象
        console.log("步骤1：在文管中右键删除只读文件夹下的文件，观察右键菜单");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiAssert("打开了文件管理器");
        await agent.aiTap('侧边栏的桌面文本');
        await agent.aiAssert("进入了桌面目录");
        await agent.aiDoubleClick("readonly_test_dir");
        await agent.aiAssert("进入了readonly_test_dir目录");
        await agent.aiRightClick("testfile1.txt");
        await agent.aiWaitFor("右键菜单已展开");
        // 预期1：右键菜单删除按钮置灰
        await agent.aiAssert("右键菜单中删除按钮未高亮展示");
        await device.pressKey("Esc");

        // 步骤2：在文管中按delete键删除只读文件夹下的文件/文件夹，观察现象
        console.log("步骤2：按delete键删除只读文件夹下的文件");
        await agent.aiTap("testfile1.txt");
        await device.pressKey("Delete");
        // 预期2：按delete提示没有权限操作只读文件夹
        await agent.aiAssert("提您没有权限操作文件/文件夹!");
        await agent.aiTap("确定");

        // 步骤3：在文管中右键删除只读文件夹下的多个文件/文件夹，观察现象
        console.log("步骤3：在文管中右键删除只读文件夹下的多个文件");
        await agent.aiTap("testfile1.txt");
        await device.pressKey("ctrl+a");
        await agent.aiRightClick("testfile1.txt");
        await agent.aiWaitFor("右键菜单已展开");
        // 预期3：右键菜单删除按钮置灰
        await agent.aiAssert("右键菜单中删除按钮未高亮展示");
        await device.pressKey("Esc");

        // 步骤4：在文管中按delete键删除只读文件夹下的多个文件/文件夹，观察现象
        console.log("步骤4：按delete键删除只读文件夹下的多个文件");
        await agent.aiTap("testfile1.txt");
        await device.pressKey("ctrl+a");
        await device.pressKey("Delete");
        // 预期4：按delete提示没有权限操作只读文件夹
        await agent.aiAssert("提您没有权限操作文件/文件夹!");
        await agent.aiTap("确定");

        // 步骤5：在文管中右键删除只读文件夹下的子文件夹，观察现象
        console.log("步骤5：在文管中右键删除只读文件夹下的子文件夹");
        await agent.aiRightClick("test_subfolder");
        await agent.aiWaitFor("右键菜单已展开");
        // 预期5：右键菜单删除按钮置灰
        await agent.aiAssert("右键菜单中删除按钮未高亮展示");
        await device.pressKey("Esc");

        // 步骤6：在文管中按delete键删除只读文件夹下的子文件夹，观察现象
        console.log("步骤6：按delete键删除只读文件夹下的子文件夹");
        await agent.aiTap("test_subfolder");
        await device.pressKey("Delete");
        // 预期6：按delete提示没有权限操作只读文件夹
        await agent.aiAssert("提您没有权限操作文件/文件夹!");
        await agent.aiTap("确定");

        await closeAllWindows(device, agent);

    }, { timeout: 1200000, tags: ["1804833", 'level3', 'menu', 'DITT', 'xuqi'] });

    afterEach(async ({ device, system, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 关闭所有窗口
        await uos.closeCurrentWindow();
        // 清理测试文件
        const userName = process.env.TEST_USERNAME;
        await system.exec(`chmod -R 755 /home/${userName}/Desktop/readonly_test_dir`);
        await system.exec(`rm -rf /home/${userName}/Desktop/readonly_test_dir`);
    });
});