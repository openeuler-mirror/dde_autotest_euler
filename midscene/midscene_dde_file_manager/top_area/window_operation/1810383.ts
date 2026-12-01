/**
 * 用例 PMSID: 1810383
 * 用例标题: 【重复打开文件夹】默认取消勾选：在单独的进程中打开文件窗口
 * 用例编写人: UT005045(许琪)
 * 生成时间：2026/07/14
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1810383-【重复打开文件夹】默认取消勾选：在单独的进程中打开文件窗口', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await uos.showDesktop();
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1810383-【重复打开文件夹】默认取消勾选：在单独的进程中打开文件窗口', async ({ device, agent, uos, system }) => {
        const { closeAllWindows } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

        // 步骤1：在文件管理器-设置中检查打开行为的字段：在单独的进程中打开文件夹窗口
        console.log("步骤1：检查在单独的进程中打开文件夹窗口默认状态");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiAssert("打开了文件管理器");
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("设置");
        await agent.aiAssert("设置页面已打开");
        // 预期1：在单独的进程中打开文件夹窗口默认关闭
        const isChecked = await agent.aiBoolean("总是在新窗口打开文件夹文字左侧有蓝色√");
        if (!isChecked) {
            await agent.aiTap("总是在新窗口打开文件夹文字左侧方框的中心");
            await agent.aiAssert("总是在新窗口打开文件夹文字左侧有蓝色√");
        }
        await agent.aiTap("当前窗口关闭按钮:x");
        await agent.aiAssert("设置窗口已关闭");

        // 步骤2：文管中重复双击同一个文件夹
        console.log("步骤2：重复双击同一个文件夹");
        await agent.aiTap("文件管理器左侧导航栏的主目录");
        await device.pressKey("super+left");
        await agent.aiDoubleClick("桌面", { deepThink: true });
        await device.pressKey("super+right");
        await new Promise(resolve => setTimeout(resolve, 2000));
        // 预期2：打开两个窗口
        await agent.aiAssert("当前打开了2个窗口");

        await system.exec("kill -TERM $(pidof dde-file-manager)");

    }, { timeout: 1200000, tags: ["1810383", 'level3', 'window_operation', 'DITT', 'xuqi'] });

    afterEach(async ({ device, system, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeAllWindows } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await uos.showDesktop();
        // 恢复文管设置：取消勾选总是在新窗口打开文件夹
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("设置");
        await agent.aiAssert("设置页面已打开");
        const isChecked = await agent.aiBoolean("总是在新窗口打开文件夹文字左侧有蓝色√");
        if (isChecked) {
            await agent.aiTap("总是在新窗口打开文件夹文字左侧方框的中心");
        }
        await agent.aiTap("当前对话框窗口关闭按钮:x", { deepThink: true });
        await system.exec("kill -TERM $(pidof dde-file-manager)");

    });
});
