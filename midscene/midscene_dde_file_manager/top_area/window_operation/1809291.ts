// @ts-nocheck

/**
 * 用例 PMSID: 1809291
 * 用例标题: 【重复打开文件夹】勾选在单独的进程中打开文件夹窗口，打开同一个文件夹大于2次，文件夹窗口大于2个
 * 生成时间：2026-07-22
 * 用例编写人：UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1809291-【重复打开文件夹】勾选在单独的进程中打开文件夹窗口，打开同一个文件夹大于2次，文件夹窗口大于2个', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        console.log('1. beforeAll: 初始化测试套件');
        await closeFileManager(system);
        // 清理可能残留的文本编辑器（防止其他用例遗留的编辑器遮挡桌面）
        await system.exec("killall deepin-editor || true");
        await uos.showDesktop();
        const userName = process.env.TEST_USERNAME;

        // 前置条件1：桌面存在文件夹A
        console.log("前置条件1：创建桌面文件夹A");
        await system.exec(`mkdir -p /home/${userName}/Desktop/A`);
        // DDE桌面不会自动刷新mkdir创建的图标，先点击桌面聚焦再按F5强制刷新
        await agent.aiTap("桌面空白处");
        await device.pressKey('F5');
        await new Promise(resolve => setTimeout(resolve, 2000));
        await agent.aiWaitFor("桌面展示了A文件夹");

        // 前置条件2：文管设置中，勾选【总是在新窗口中打开文件夹】
        console.log("前置条件2：勾选总是在新窗口打开文件夹");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiAssert("打开了文件管理器");
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("设置", { deepThink: true });
        await agent.aiAssert("设置页面已打开");
        let isChecked = await agent.aiBoolean("总是在新窗口打开文件夹文字左侧有蓝色√");
        if (!isChecked) {
            await agent.aiTap("总是在新窗口打开文件夹文字左侧方框的中心");
            await agent.aiAssert("总是在新窗口打开文件夹文字左侧有蓝色√");
        }
        await agent.aiTap("当前窗口关闭按钮:x", { deepThink: true });
        await closeFileManager(system);
        await new Promise(resolve => setTimeout(resolve, 1000));
    });

    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1809291-【重复打开文件夹】勾选在单独的进程中打开文件夹窗口，打开同一个文件夹大于2次，文件夹窗口大于2个', async ({ device, agent, uos, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

        // 步骤1：在桌面双击打开文件夹A
        console.log("步骤1：在桌面双击打开文件夹A");
        // v2(2026-09-23)：先清掉可能遗留的"A 快捷方式"（指向A的符号链接，与A并存会干扰AI定位
        //   桌面A图标），并先删后建保证A为空（防文管记忆上次浏览路径直接进入子文件夹）
        const userName = process.env.TEST_USERNAME;
        await system.exec(`rm -rf /home/${userName}/Desktop/A "/home/${userName}/Desktop/A 快捷方式"`);
        await system.exec(`mkdir -p /home/${userName}/Desktop/A`);
        // DDE桌面不会自动刷新mkdir创建的图标，先点击桌面聚焦再按F5强制刷新
        await agent.aiTap("桌面空白处");
        await device.pressKey('F5');
        await new Promise(resolve => setTimeout(resolve, 2000));
        await agent.aiWaitFor("桌面展示了A文件夹");
        await agent.aiDoubleClick("桌面上的A文件夹", { deepThink: true });
        // v2(2026-09-23)：原100ms过短，窗口过渡态截图被AI误读出"桌面 > A > I"路径导致断言失败，
        //   延长等待让窗口完全加载后再断言
        await new Promise(resolve => setTimeout(resolve, 2000));
        // 预期1：打开文件夹A窗口
        await agent.aiAssert("打开了文件夹A窗口");
        await device.pressKey("super+right");
        await new Promise(resolve => setTimeout(resolve, 100));

        // 步骤2：打开其他文件夹
        console.log("步骤2：打开其他文件夹");
        await agent.aiDoubleClick("左侧桌面计算机图标");
        await new Promise(resolve => setTimeout(resolve, 100));
        // 预期2：其他文件夹打开正常
        await agent.aiAssert("计算机文件夹打开正常");
        await agent.aiTap("当前窗口关闭按钮:x");

        // 步骤3：再在桌面第二次双击打开文件夹A
        console.log("步骤3：再在桌面第二次双击打开文件夹A");
        // v3(2026-09-23)："左侧桌面上的A文件夹"过窄——A图标实际可能落在第二行右侧（本轮AI定位实录拒绝），
        //   与步骤1统一用"桌面上的A文件夹"（同轮实测可定位）
        await agent.aiDoubleClick("桌面上的A文件夹", { deepThink: true });
        await agent.aiHover("任务栏文件管理器图标");
        await new Promise(resolve => setTimeout(resolve, 1000));
        // 预期3：文件夹A重新打开一个窗口，鼠标放置在任务栏文件管理器上预览，显示两个窗口
        await agent.aiAssert("任务栏文件管理器预览显示两个窗口");
        await agent.aiHover("桌面空白处");

        // 步骤4：在桌面选中文件夹A，鼠标右键打开
        console.log("步骤4：在桌面选中文件夹A，鼠标右键打开");
        // 先单击选中文件夹A（与用例步骤一致），选中高亮后右键定位更稳定
        await agent.aiTap("桌面上的A文件夹");
        await agent.aiAssert("桌面上的A文件夹处于选中状态");

        // 右键打开文件夹A，重试3次：需确认弹出的右键菜单中包含“打开”选项，
        // 防止右键落点偏移到桌面空白处弹出空白区菜单（该菜单没有“打开”选项）
        for (let attempt = 1; attempt <= 3; attempt++) {
            await agent.aiRightClick("桌面上的A文件夹", { deepThink: true });
            const menuOpened = await agent.aiBoolean("当前弹出的右键菜单中有名为'打开'的独立菜单项（'在终端中打开'、'打开方式'等不算）");
            if (menuOpened) {
                break;
            }
            console.log(`第${attempt}次右键未弹出文件夹的右键菜单，按Esc关闭后重试`);
            await device.pressKey("esc");
            await new Promise(resolve => setTimeout(resolve, 500));
        }
        await agent.aiAssert("当前弹出的右键菜单中有名为'打开'的独立菜单项（'在终端中打开'、'打开方式'等不算）");

        await agent.aiTap("右键菜单中的'打开'选项");
        // 等待第三个窗口完全建立
        await agent.aiWaitFor("又打开了一个新的文件夹A窗口", { timeout: 15000 });
        // 预期4：文件夹A重新打开一个窗口，鼠标放置在任务栏文件管理器上预览，显示三个窗口
        // 预览缩略图生成可能滞后，断言失败则重新悬停重试
        let previewOk = false;
        for (let attempt = 1; attempt <= 3; attempt++) {
            await agent.aiHover("任务栏文件管理器图标");
            await new Promise(resolve => setTimeout(resolve, 1500));
            try {
                await agent.aiAssert("任务栏文件管理器预览显示三个窗口");
                previewOk = true;
                break;
            } catch (e) {
                console.log(`第${attempt}次预览断言未显示三个窗口，重新悬停重试`);
            }
        }
        if (!previewOk) {
            throw new Error("任务栏预览始终未显示三个窗口");
        }

        // 关闭文件管理器
        await closeFileManager(system);

    }, { timeout: 1200000, tags: ['1809291', 'level3', 'window_operation', 'DITT', 'xuqi'] });

    afterEach(async ({ device, system, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        const { closeFileManager } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        console.log('5. afterAll: 清理测试套件');
        const userName = process.env.TEST_USERNAME;

        // 恢复文管设置：取消勾选总是在新窗口打开文件夹
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("设置", { deepThink: true });
        await agent.aiAssert("设置页面已打开");
        await agent.aiTap("默认目录", { deepThink: true });
        await agent.aiScroll('默认目录', { direction: 'down', distance: 1000 });
        await agent.aiTap("恢复默认", { deepThink: true });
        await closeFileManager(system);

        // 删除桌面文件夹A
        await system.exec(`rm -rf /home/${userName}/Desktop/A`);
    });
});
