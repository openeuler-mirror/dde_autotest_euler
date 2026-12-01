/**
 * 用例 PMSID: 1810363
 * 用例标题: 【重复打开文件夹】打开文件夹链接大于2次，文件夹窗口只显示一个且置顶
 * 用例编写人: UT005045(许琪)
 * 生成时间：2026/07/15
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1810363-【重复打开文件夹】打开文件夹链接大于2次，文件夹窗口只显示一个且置顶', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        console.log('1. beforeAll: 初始化测试套件');
        await closeFileManager(system);
        await uos.showDesktop();
        const userName = process.env.TEST_USERNAME;

        // 前置条件0：判断桌面是否存在A文件夹和A 快捷方式，存在则删除
        console.log("前置条件0：判断并清理桌面残留的A文件夹及A 快捷方式");
        await system.exec(`if [ -e "/home/${userName}/Desktop/A" ]; then rm -rf "/home/${userName}/Desktop/A"; fi; if [ -e "/home/${userName}/Desktop/A 快捷方式" ]; then rm -rf "/home/${userName}/Desktop/A 快捷方式"; fi`);

        // 前置条件1：桌面存在文件夹A，鼠标右键发送到创建链接，形成文件夹A快捷方式
        console.log("前置条件1：创建桌面文件夹A及快捷方式");
        await system.exec(`mkdir -p /home/${userName}/Desktop/A`);
        // DDE桌面不会自动刷新mkdir创建的图标，先点击桌面聚焦再按F5强制刷新
        await agent.aiTap("桌面空白处");
        await device.pressKey('F5');
        await new Promise(resolve => setTimeout(resolve, 2000));
        // 创建桌面快捷方式

        await agent.aiWaitFor("桌面展示了A文件夹");
        await agent.aiRightClick("A文件夹图标", { deepThink: true });
        await agent.aiTap("发送到");
        await agent.aiTap("创建链接");
        await agent.aiWaitFor("打开了对话框");
        await agent.aiTap("点击打开的对话框左侧导航栏中的'桌面'文本");
        await agent.aiTap("保存");
        await agent.aiAssert("桌面上已存在A和A 快捷方式");

        // 前置条件2：文管设置中，勾选【总是在新窗口打开文件夹】
        console.log("前置条件2：勾选总是在新窗口打开文件夹");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiAssert("打开了文件管理器");
        await agent.aiTap("右上角主菜单图标", { deepThink: true });
        await agent.aiTap("设置");
        await agent.aiAssert("设置页面已打开");
        let isChecked = await agent.aiBoolean("总是在新窗口打开文件夹文字左侧有蓝色√");
        if (!isChecked) {
            await agent.aiTap("总是在新窗口打开文件夹文字左侧方框的中心");
            await agent.aiAssert("总是在新窗口打开文件夹文字左侧有蓝色√");
        }

        // 前置条件3：文管设置中，勾选【重复打开文件夹时激活已有窗口】
        console.log("前置条件3：勾选重复打开文件夹时激活已有窗口");
        isChecked = await agent.aiBoolean("重复打开文件夹时激活已有窗口文字左侧有蓝色√");
        if (!isChecked) {
            await agent.aiTap("重复打开文件夹时激活已有窗口文字左侧方框的中心");
            await agent.aiAssert("重复打开文件夹时激活已有窗口文字左侧有蓝色√");
        }
        await agent.aiTap("当前窗口关闭按钮:x");
        await closeFileManager(system);
        await new Promise(resolve => setTimeout(resolve, 1000));
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1810363-【重复打开文件夹】打开文件夹链接大于2次，文件夹窗口只显示一个且置顶', async ({ device, agent, uos, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

        // 步骤1：在桌面第一次双击打开文件夹A快捷方式
        console.log("步骤1：双击打开文件夹A快捷方式");
        await agent.aiDoubleClick("桌面上的A 快捷方式", { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1000));
        // 预期1：打开文件夹A窗口
        await agent.aiAssert("打开了文件夹A窗口");
        await device.pressKey("super+right");

        // 步骤2：打开其他文件夹
        console.log("步骤2：打开其他文件夹");
        await agent.aiDoubleClick("点击桌面的主目录文件夹", { deepThink: true });
        await device.pressKey("super+right");
        await new Promise(resolve => setTimeout(resolve, 1000));
        // 预期2：其他文件夹打开正常
        await agent.aiAssert("主目录打开正常");

        // 步骤3：再在桌面第二次双击打开文件夹A快捷方式
        console.log("步骤3：第二次双击打开文件夹A快捷方式");
        await agent.aiDoubleClick("桌面上的A 快捷方式", { deepThink: true });
        // 预期3：文件夹A窗口只有一个且显示置顶
        await agent.aiAssert("文件夹A窗口只有一个且显示在最前面");

        // 步骤4：打开其他文件夹
        console.log("步骤4：打开其他文件夹");
        await agent.aiDoubleClick("桌面计算机图标", { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1000));
        await device.pressKey("super+right");
        // 预期4：其他文件夹打开正常
        await agent.aiAssert("计算机文件夹打开正常");

        // 步骤5：在桌面选中文件夹A快捷方式，鼠标右键打开
        console.log("步骤5：右键打开文件夹A快捷方式");
        await agent.aiRightClick("桌面上的A快捷方式", { deepThink: true });
        await agent.aiWaitFor("右键菜单已展开");
        await agent.aiTap("打开");
        await new Promise(resolve => setTimeout(resolve, 1000));
        // 预期5：文件夹A窗口只有一个且显示置顶
        await agent.aiAssert("文件夹A窗口只有一个且显示在最前面");
        // 关闭文件管理器
        await closeFileManager(system);

    }, { timeout: 1200000, tags: ["1810363", 'level3', 'window_operation', 'DITT', 'xuqi'] });

    afterEach(async ({ device, system, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        console.log('5. afterAll: 清理测试套件');
        const userName = process.env.TEST_USERNAME;

        // 恢复文管设置：取消勾选总是在新窗口打开文件夹
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiTap("设置");
        await agent.aiAssert("设置页面已打开");
        await agent.aiTap("默认目录");
        await agent.aiScroll('默认目录', { direction: 'down', distance: 1000 });
        await agent.aiTap("恢复默认");
        await closeFileManager(system);

        await system.exec(`rm -rf "/home/${userName}/Desktop/A" "/home/${userName}/Desktop/A 快捷方式"`);
    });
});
