// @ts-nocheck
/**
 * 用例 PMSID: 1804851
 * 用例标题: 菜单-帮助
 * 用例编写人: UT005045(许琪)
 * 生成时间：2026/07/09
 */

const caseDir = process.env.TESTCASE_DIR;

// deepin-manual 帮助文档启动可能较慢，超时未展示时执行重试动作后继续等待
async function waitForHelpDoc(agent, retryAction, maxRetry = 2) {
    for (let i = 1; i <= maxRetry; i++) {
        try {
            await agent.aiWaitFor("帮助文档应用程序已展示", { timeoutMs: 20000, checkIntervalMs: 2000 });
            return;
        } catch (err) {
            console.log(`帮助文档未展示，执行第${i}次重试`);
            await retryAction();
        }
    }
    await agent.aiWaitFor("帮助文档应用程序已展示", { timeoutMs: 20000, checkIntervalMs: 2000 });
}

describe('1804851-菜单-帮助', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await uos.showDesktop();
    });


    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1804851-菜单-帮助', async ({ device, agent, uos, system }) => {
        const { closeAllWindows } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

        // 步骤1：检查目录/usr/share/deepin-manual/manual-assets/application/dde-file-manager/file-manager下文件
        console.log("步骤1：检查帮助文档配置文件目录");
        const result = await system.exec("ls /usr/share/deepin-manual/manual-assets/application/dde-file-manager/file-manager");
        const checkresult = result.stdout.trim();
        console.log('checkresult:', checkresult);

        const expectedDirs = ['common', 'en_US', 'zh_CN', 'zh_HK', 'zh_TW'];
        for (const dir of expectedDirs) {
            if (!(checkresult.includes(dir))) throw new Error(`目录中未找到${dir}`);
        }

        // 步骤2：菜单弹出下拉选择框后，点击帮助按钮，查看软件显示
        console.log("步骤2：通过菜单点击帮助按钮");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiAssert("打开了文件管理器");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiWaitFor("主菜单已展开");
        await agent.aiTap("帮助", { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 5000));
        // 预期2：软件会自动弹出当前文件管理器中帮助文档
        // 帮助文档未弹出时，重新打开主菜单并点击帮助重试
        await waitForHelpDoc(agent, async () => {
            await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
            await agent.aiWaitFor("主菜单已展开");
            await agent.aiTap("帮助", { deepThink: true });
        });

        // 步骤3：关闭帮助文档后，打开文件管理器后，按快捷键F1，查看软件显示
        console.log("步骤3：按快捷键F1打开帮助文档");
        await agent.aiTap("帮助文档右上角关闭按钮", { deepThink: true });
        await agent.aiAssert("帮助文档应用程序已关闭");
        await device.pressKey("F1");
        await new Promise(resolve => setTimeout(resolve, 2000));
        // 预期3：系统会自动弹出文件管理器的帮助文档
        await waitForHelpDoc(agent, async () => {
            await device.pressKey("F1");
        });

        // 步骤4：查看帮助文档内容是否显示正确
        console.log("步骤4：查看帮助文档内容显示");
        await agent.aiAssert("帮助文档内容显示正确");

        // 步骤5：点击帮助文档右上角"关闭"按钮，查看对话框显示
        console.log("步骤5：点击关闭按钮关闭帮助文档");
        await agent.aiTap("帮助文档右上角关闭按钮", { deepThink: true });
        // 预期5：系统自动关闭帮助文档对话框
        await agent.aiWaitFor("帮助文档应用程序已关闭");

        // 步骤6：系统弹出帮助文档后，按快捷键Alt+F4，查看对话框显示
        console.log("步骤6：按Alt+F4关闭帮助文档");
        await device.pressKey("F1");
        await new Promise(resolve => setTimeout(resolve, 1000));
        await waitForHelpDoc(agent, async () => {
            await device.pressKey("F1");
        });
        await device.pressKey("alt+F4");
        await new Promise(resolve => setTimeout(resolve, 1000));
        // 预期6：系统自动关闭帮助文档对话框
        await agent.aiWaitFor("帮助文档应用程序已关闭");
        await closeAllWindows(device, agent);

    }, { timeout: 1200000, tags: ["1804851", 'level3', 'menu', 'DITT', 'xuqi'] });

    afterEach(async ({ device, system, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 关闭所有窗口（含测试中打开的帮助文档窗口）
        // 2026-9-21 修复：文管清理改用公共 closeFileManager（kill -9 杀透并防会话窗口恢复），替换遗留 kill -TERM --UT005045(许琪)
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await system.exec("kill -TERM $(pidof deepin-manual) 2>/dev/null || true");
    });
});