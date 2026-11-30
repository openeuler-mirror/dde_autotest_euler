/**
 * 用例 PMSID: 1804847
 * 用例标题: 菜单-设置共享密码
 * 生成时间：2026-08-06
 * 用例编写人：UT005045(许琪)
 */
// @ts-nocheck
require("dotenv/config");

const caseDir = process.env.TESTCASE_DIR;

describe('1804847-菜单-设置共享密码', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await uos.showDesktop();
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1804847-菜单-设置共享密码', async ({ device, agent, uos, system }) => {
        const { closeAllWindows } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        const TEST_PASSWORD = process.env.TEST_PASSWORD;
        console.log("步骤1：打开文件管理器，点击主菜单，选择设置共享密码");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiAssert("文件管理器界面已显示");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiTap("设置共享密码");
        // 预期1：弹出密码输入框
        await agent.aiAssert("设置共享密码弹窗已弹出");

        // 步骤2：检查密码输入框显示
        console.log("步骤2：检查密码输入框显示");
        await agent.aiAssert("弹窗显示内容有：请输入共享密码、输入框、取消和确认按钮");

        // 步骤3：检查密码输入框显示
        console.log("步骤3：检查密码输入框右侧眼睛图标");
        await agent.aiAssert("密码输入框右侧显示眼睛图标");

        // 步骤4：输入密码时，默认不可见，点击眼睛
        console.log("步骤4：输入密码，点击眼睛图标切换可见性");
        await agent.aiTap("设置共享密码弹窗中的密码输入框");
        await agent.aiInput("Test1234", '密码输入框');
        // 点击眼睛图标
        await agent.aiTap("密码输入框右侧的眼睛图标");
        // 预期4：密码变为可见的
        await agent.aiAssert("密码输入框中密码变为可见明文,显示为Test1234");

        // 步骤5：输入密码后，点击取消
        console.log("步骤5：输入密码后点击取消");
        await agent.aiTap("设置共享密码弹窗中的取消按钮");
        // 预期5：密码设置不会保存，弹窗关闭
        await agent.aiAssert("设置共享密码弹窗已关闭");

        // 步骤6：输入正确秘密，点击确定
        console.log("步骤6：输入正确密码，点击确认");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiTap("设置共享密码");
        // 预期1：弹出密码输入框
        await agent.aiAssert("设置共享密码弹窗已弹出");
        await agent.aiInput("Test1234", '密码输入框');
        await agent.aiTap("确认按钮");
        // // 预期7：密码设置成功
        const hasAuthDialog = await agent.aiBoolean("存在修改共享信息需要认证弹框");
        if (hasAuthDialog) {
            console.log("需要认证，输入系统认证密码");
            await device.typeText(TEST_PASSWORD, true);
            const hasAuthDialog2 = await agent.aiBoolean("存在需要授权弹框");
            if (hasAuthDialog2) {
                console.log("需要授权，输入系统认证密码");
                await agent.aiInput(TEST_PASSWORD, '密码输入框');
            }
        }
        await new Promise(resolve => setTimeout(resolve, 1000));
        await agent.aiAssert("设置共享密码弹窗已关闭");

        // 步骤8：使用tab键，选择取消
        console.log("步骤8：使用tab键，选择取消");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiTap("设置共享密码");
        await agent.aiAssert("设置共享密码弹窗已弹出");
        await agent.aiInput("Test1234", '密码输入框');
        // 使用tab键切换到取消按钮
        await device.pressKey("tab");
        await device.pressKey("tab");
        await device.pressKey("Space");
        // 预期8：密码设置取消
        await agent.aiAssert("设置共享密码弹窗已关闭");

        // 步骤9：点击x
        console.log("步骤9：点击x关闭弹窗");
        await agent.aiHover("文件管理器右上角主菜单按钮");
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiTap("设置共享密码");
        await agent.aiAssert("设置共享密码弹窗已弹出");
        await agent.aiTap("设置共享密码弹窗右上角关闭按钮:X");
        // 预期9：密码设置窗口关闭
        await agent.aiAssert("设置共享密码弹窗已关闭");
        await system.exec("kill -TERM $(pidof dde-file-manager)");

    }, { timeout: 1200000, tags: ['1804847', 'level3', 'menu', 'DITT', 'xuqi'] });

    afterEach(async ({ device }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, escShell } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        const TEST_PASSWORD = process.env.TEST_PASSWORD;
        const TEST_USERNAME = process.env.TEST_USERNAME;
        await system.exec(`echo '${escShell(TEST_PASSWORD || '')}' | sudo -S smbpasswd -x '${escShell(TEST_USERNAME || '')}' 2>/dev/null || true`);
    });
});
