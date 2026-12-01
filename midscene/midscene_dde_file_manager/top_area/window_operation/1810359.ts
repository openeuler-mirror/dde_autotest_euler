/**
 * 用例 PMSID: 1810359
 * 用例标题: 【重复打开文件夹】鼠标右键选择“在新窗口中打开”同一个文件夹，文件夹窗口显示多个
 * 用例编写人: UT005045(许琪)
 * 生成时间：2026/07/14
 */

const caseDir = process.env.TESTCASE_DIR;

// 通过 wmctrl 统计文件管理器窗口数（wmctrl -lx 输出含 WM_CLASS）
async function countFileManagerWindows(system) {
    const res = await system.exec("wmctrl -lx | grep -i 'dde-file-manager' | wc -l", 30000);
    const n = parseInt(((res && res.stdout) || "0").trim(), 10);
    return isNaN(n) ? 0 : n;
}

describe('1810359-【重复打开文件夹】鼠标右键选择“在新窗口中打开”同一个文件夹，文件夹窗口显示多个', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        // 清理可能残留的文本编辑器（防止其他用例遗留的编辑器遮挡桌面）
        await system.exec("killall deepin-editor || true");
        await uos.showDesktop();
        const userName = process.env.TEST_USERNAME;
        await system.exec(`if [ -e "/home/${userName}/Desktop/A" ]; then rm -rf "/home/${userName}/Desktop/A"; fi; `);

        // 前置条件1：桌面存在文件夹A
        console.log("前置条件1：创建桌面文件夹A");
        await system.exec(`mkdir -p /home/${userName}/Desktop/A`);

        // 前置条件2：文管设置中，勾选【总是在新窗口打开文件夹】
        console.log("前置条件2：勾选总是在新窗口打开文件夹");
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiAssert("打开了文件管理器");
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("设置");
        await agent.aiAssert("设置页面已打开");
        const isChecked = await agent.aiBoolean("总是在新窗口打开文件夹文字左侧有蓝色√");
        if (!isChecked) {
            await agent.aiTap("总是在新窗口打开文件夹文字左侧方框的中心");
            await agent.aiAssert("总是在新窗口打开文件夹文字左侧有蓝色√");
        }
        await agent.aiTap("当前对话框窗口关闭按钮:x", { deepThink: true });
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await new Promise(resolve => setTimeout(resolve, 2000));
    });


    beforeEach(async ({ device, agent, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1810359-【重复打开文件夹】鼠标右键选择“在新窗口中打开”同一个文件夹，文件夹窗口显示多个', async ({ device, agent, uos, system }) => {

        // 步骤1：在桌面双击打开文件A
        console.log("步骤1：在桌面双击打开文件夹A");
        await agent.aiDoubleClick("桌面上的文件夹A", { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1000));
        // 预期1：打开文件夹A窗口
        await agent.aiAssert("打开了文件夹A窗口");
        await device.pressKey("super+right");

        // 步骤2：打开其他文件夹
        console.log("步骤2：打开其他文件夹");
        await agent.aiDoubleClick("点击桌面的主目录文件夹", { deepThink: true });
        await device.pressKey("super+left");
        await new Promise(resolve => setTimeout(resolve, 1000));
        // 预期2：其他文件夹打开正常
        await agent.aiAssert("主目录打开正常");

        // 步骤3：选中文件夹A，鼠标右键选择“在新窗口中打开”
        // 右键菜单项点击易误点（返回坐标可能落在菜单外），以任务栏预览窗口数为准重试
        console.log("步骤3：右键文件夹A选择在新窗口中打开");
        await agent.aiTap("左侧导航栏的'桌面'文本");
        await new Promise(resolve => setTimeout(resolve, 1000));
        const before = await countFileManagerWindows(system);
        console.log(`点击'在新窗口中打开'前文件管理器窗口数: ${before}`);
        let opened = false;
        for (let i = 0; i < 3 && !opened; i++) {
            await agent.aiRightClick("文件管理器窗口中的'A'文件夹", { deepThink: true });
            try {
                await agent.aiWaitFor("右键菜单已展开", { timeout: 8000 });
            } catch (e) {
                console.log(`第${i + 1}次右键后菜单未展开，重试`);
                await device.pressKey('ESC');
                await new Promise(resolve => setTimeout(resolve, 500));
                continue;
            }
            try {
                await agent.aiTap("右键菜单中的'在新窗口中打开'选项", { deepThink: true });
            } catch (e) {
                try {
                    await agent.aiTap("在新窗口中打开", { deepThink: true });
                } catch (e2) {
                    console.log(`第${i + 1}次点击'在新窗口中打开'失败，重试`);
                    await device.pressKey('ESC');
                    await new Promise(resolve => setTimeout(resolve, 500));
                    continue;
                }
            }
            await new Promise(resolve => setTimeout(resolve, 3000));
            const after = await countFileManagerWindows(system);
            console.log(`第${i + 1}次点击'在新窗口中打开'后文件管理器窗口数: ${after}`);
            if (after > before) {
                opened = true;
                break;
            }
            // wmctrl 计数未增加，再以任务栏预览复核一次
            await agent.aiHover("任务栏文件管理器图标");
            await new Promise(resolve => setTimeout(resolve, 2000));
            opened = await agent.aiBoolean("任务栏文件管理器预览显示三个窗口");
            if (!opened) {
                console.log(`第${i + 1}次'在新窗口中打开'后未出现新窗口，重试`);
                await device.pressKey('ESC');
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }
        if (!(opened)) throw new Error("右键'在新窗口中打开'后未能打开第三个窗口");

        // 关闭文件管理器
        await system.exec("kill -TERM $(pidof dde-file-manager)");
    }, { timeout: 1200000, tags: ["1810359", 'level3', 'window_operation', 'DITT', 'xuqi'] });

    afterEach(async ({ device, system, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeAllWindows } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        const userName = process.env.TEST_USERNAME;

        // 恢复文管设置：取消勾选总是在新窗口打开文件夹
        await uos.openApp('文件管理器', 3000, 20000, true);
        await agent.aiTap("文件管理器右上角主菜单按钮", { deepThink: true });
        await agent.aiTap("设置");
        await agent.aiAssert("设置页面已打开");
        const isChecked = await agent.aiBoolean("总是在新窗口打开文件夹文字左侧有蓝色√");
        if (isChecked) {
            await agent.aiTap("总是在新窗口打开文件夹文字左侧方框的中心");
        }

        await agent.aiTap("当前窗口关闭按钮:x");
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await new Promise(resolve => setTimeout(resolve, 2000));
        // 删除桌面文件夹A
        await system.exec(`rm -rf /home/${userName}/Desktop/A`);
    });
});
