// @ts-nocheck
/**
 * 用例 PMSID: 1804849
 * 用例标题: 菜单-主题
 * 用例编写人: UT005045(许琪)
 * 生成时间：2026/07/07
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1804849-菜单-主题', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        console.log('1. beforeAll: 初始化测试套件');
        await closeFileManager(system);
        await uos.showDesktop();
        // 被测机可能遗留"浅色/深色"主题状态，先通过菜单恢复为"跟随系统"，保证步骤1的默认状态断言成立
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiWaitFor("主菜单已展开");
        await agent.aiHover("主题");
        await agent.aiTap("跟随系统");
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1804849-菜单-主题', async ({ device, agent, uos, system }) => {
        console.log("验证文件管理器深色主题功能");

        // 步骤1：打开文件管理器后，点击右上角的主菜单按钮，进行查看
        console.log("步骤1：打开文件管理器，点击主菜单查看主题设置");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiAssert("打开了文件管理器");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiWaitFor("主菜单已展开");
        await agent.aiHover("主题");
        // 预期1：深色主题默认不勾选，文件管理器实际为"跟随系统"
        await agent.aiAssert("跟随系统选项已勾选");

        // 步骤2：勾选深色主题，查看软件显示
        console.log("步骤2：勾选深色主题");
        await agent.aiTap("深色");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiHover("主题");
        await agent.aiAssert("深色主题选项已勾选");
        await device.pressKey('Esc');
        await device.pressKey('Esc');

        // 预期2：软件界面底色会显示成黑色
        await agent.aiAssert("文件管理器界面底色显示为黑色，深色主题已生效");

        // 步骤3：查看每个目录下和对话框主题风格
        console.log("步骤3：检查各个目录和对话框的深色主题显示");
        await agent.aiTap("桌面");
        await agent.aiAssert("桌面目录显示为深色主题");

        await agent.aiTap("文档");
        await agent.aiAssert("文档目录显示为深色主题");

        await agent.aiTap("下载");
        await agent.aiAssert("下载目录显示为深色主题");

        // 步骤4：取消勾选深色主题，查看软件显示
        console.log("步骤4：取消深色主题");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiHover("主题");
        await agent.aiTap("浅色");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiHover("主题");
        await agent.aiAssert("浅色主题选项已勾选");
        await device.pressKey('Esc');
        await device.pressKey('Esc');
        await agent.aiAssert("文件管理器界面底色显示为白色，浅色主题已生效");

        // 步骤5：重新设置成深色主题后，查看界面显示和对话框显示
        console.log("步骤5：重新设置为深色主题并验证");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiHover("主题");
        await agent.aiTap("深色", { deepThink: true });
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiHover("主题");
        await agent.aiAssert("深色主题选项已勾选");
        await device.pressKey('Esc');
        await device.pressKey('Esc');
        await agent.aiAssert("文件管理器界面底色显示为黑色");

        // 验证字体能够正常显示
        await agent.aiAssert("深色主题下字体能够正常显示，无显示异常");

    }, { timeout: 1200000, tags: ["1804849", 'level3', 'menu', 'DITT', 'xuqi'] });

    afterEach(async ({ device, system, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        console.log('5. afterAll: 测试套件后的清理');
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiWaitFor("主菜单已展开");
        await agent.aiHover("主题");
        await agent.aiTap("跟随系统");
        await closeFileManager(system);
    });
});