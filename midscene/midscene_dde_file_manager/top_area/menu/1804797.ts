/**
 * 用例 PMSID: 1804797
 * 用例标题: 勾选【显示隐藏文件】-在保险箱内以"."开头新建/重命名文件-不弹窗提示
 * 生成时间: 2026-08-19
 * 用例编写人: UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1804797-勾选【显示隐藏文件】-在保险箱内以"."开头新建/重命名文件-不弹窗提示', () => {
    beforeAll(async ({ device, uos, agent, system, env }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await uos.showDesktop();
    });


    beforeEach(async ({ device, agent, system, env }) => {
        console.log('2. beforeEach: 每个测试前的准备');

    });

    test('1804797-勾选【显示隐藏文件】-在保险箱内以"."开头新建/重命名文件-不弹窗提示', async ({ uos, env, device, agent, system }) => {
        // 前置条件1：文管设置中点击【恢复默认】
        console.log('前置条件1: 文管设置中点击【恢复默认】');
        const { createNoPasswordVault, rmVault } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await rmVault(system);
        await createNoPasswordVault(uos, env, agent, device, system);
        await agent.aiTap("右上角主菜单", { deepThink: true });
        await agent.aiTap("下拉菜单中的设置", { deepThink: true });
        await agent.aiScroll('左侧的基础设置', { direction: 'down', distance: 20 });
        await agent.aiTap("文件粉碎");
        await agent.aiTap("恢复默认");
        await agent.aiTap("设置窗口右上角的关闭按钮:x");
        console.log('✅ 已恢复默认设置');

        // 前置条件2：勾选【显示隐藏文件】
        console.log('前置条件2: 勾选【显示隐藏文件】');
        await agent.aiTap("右上角主菜单", { deepThink: true });
        await agent.aiTap("下拉菜单中的设置", { deepThink: true });
        await agent.aiTap('文件和目录');
        // 检查显示隐藏文件是否已经勾选，未勾选则点击
        let isChecked = false;
        try {
            await agent.aiAssert('显示隐藏文件前面的勾选框已勾选', { timeout: 1000 });
            isChecked = true;
            console.log('显示隐藏文件已勾选，跳过点击操作');
        } catch (error) {
            isChecked = false;
            console.log('显示隐藏文件未勾选，执行点击操作');
        }
        if (!isChecked) {
            await agent.aiTap('显示隐藏文件前面的勾选框', { deepThink: true });
        }
        await device.pressKey('esc');
        console.log('✅ 已勾选显示隐藏文件');

        // 创建测试用文件和文件夹
        const userName = process.env.TEST_USERNAME;
        await system.exec(`touch /home/${userName}/.config/Vault/vault_unlocked/4797des.txt`);
        await system.exec(`mkdir /home/${userName}/.config/Vault/vault_unlocked/4797desf`);

        // 步骤1：在保险箱内以"."开头新建文件
        console.log('步骤1: 在保险箱内以"."开头新建文件');
        await agent.aiTap("文件管理器侧边栏的保险项");
        await agent.aiRightClick("保险箱中间页面空白区域");
        await agent.aiHover("新建文档");
        await agent.aiTap("文本文档");
        await device.typeText(".new4797");
        await device.pressKey("Enter");
        await agent.aiAssert(".new4797.txt文件正常显示,无是否隐藏文件的弹框");
        console.log('✅ 新建文件成功，无弹窗提示');

        // 步骤2：在保险箱内以"."开头新建文件夹
        console.log('步骤2: 在保险箱内以"."开头新建文件夹');
        await agent.aiRightClick("保险箱中间页面空白区域");
        await agent.aiTap("新建文件夹");
        await device.typeText(".newf4797");
        await device.pressKey("Enter");
        // v7(2026-09-23)：v6实录Enter后仍处于重命名编辑态（名称蓝色下划线、折行显示）导致断言判否。
        //   等待后点击空白处确认退出编辑态（编辑态已退出时点击空白无副作用）
        await new Promise(resolve => setTimeout(resolve, 800));
        await agent.aiTap("保险箱中间页面空白区域");
        await new Promise(resolve => setTimeout(resolve, 800));
        // v6(2026-09-23)：v5实录AI较真语义——素材是文件夹却断言"文件正常显示"，判否。明确为"文件夹"
        await agent.aiAssert(".newf4797文件夹正常显示,无是否隐藏文件的弹框");
        console.log('✅ 新建文件夹成功，无弹窗提示');

        // 步骤3：在保险箱内以"."开头重命名文件
        console.log('步骤3: 在保险箱内以"."开头重命名文件');
        // v3(2026-09-23)：定位词改为真实素材名（步骤1新建的.new4797.txt），避免模糊匹配偏差
        await agent.aiRightClick(".new4797.txt文件", { deepThink: true });
        await agent.aiTap("重命名");
        // v2(2026-09-23)：UOS 重命名对话框默认只选中主名不选扩展名，直接输入会残留 .txt
        //   （04-08 轮实录：实际产物 .update4797.txt），先 ctrl+a 全选原名再输入
        await device.pressKey("ctrl+a");
        await device.typeText(".update4797");
        await device.pressKey("Enter");
        await agent.aiAssert(".update4797文件正常显示,无是否隐藏文件的弹框");
        console.log('✅ 重命名文件成功，无弹窗提示');

        // 步骤4：在保险箱内以"."开头重命名文件夹
        console.log('步骤4: 在保险箱内以"."开头重命名文件夹');
        // v3(2026-09-23)：两轮实录重命名未生效（界面仍是.newf4797）——原定位词"4797desf文件"
        //   与素材.newf4797不匹配导致AI模糊定位偏差。改为精确素材名+确认对话框弹出+延长确认等待
        await agent.aiRightClick(".newf4797文件夹", { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1000));
        // v10(2026-09-23)：v9实录决定性证据——Down×7后aiBoolean确认"重命名(M)底色为蓝色，
        //   处于高亮选中状态"，Enter后AI实录"文件名处于可修改的选中状态，但并未弹出重命名
        //   对话框"→ 保险箱内重命名为行内编辑态而非对话框，v9败在中间断言措辞("对话框")
        //   而非激活链路。v10激活后直接进入输入流程（与步骤3同款，v8/v9双轮实证）：
        //   ①键盘导航Down×7+aiBoolean门控（v9实证打通）
        //   ②xdotool坐标点击(280,340)兜底（v8报告img114实证真实重命名(M)中心，
        //     AI菜单项定位系统性左偏约100px，v8/v9共6次未命中，弃用AI短词定位）
        let renameActivated = false;
        // 方案1：键盘导航（菜单位置无关，aiBoolean门控避免Enter误触其他菜单项）
        try {
            await system.exec("xdotool key --delay 150 Down Down Down Down Down Down Down");
            await new Promise(resolve => setTimeout(resolve, 400));
            let onRename = false;
            try {
                onRename = await agent.aiBoolean("右键菜单中重命名(M)选项当前处于高亮选中状态，底色与菜单中其他选项明显不同");
            } catch (e0) { }
            if (onRename) {
                await system.exec("xdotool key Return");
                await new Promise(resolve => setTimeout(resolve, 800));
                renameActivated = true;
            } else {
                console.log("Down×7未高亮重命名选项，转坐标点击兜底");
            }
        } catch (e) {
            console.log("键盘导航异常，转坐标点击兜底");
        }
        // 方案2：坐标点击真实"重命名(M)"位置（v8实录该菜单位置4次稳定复现）
        if (!renameActivated) {
            try { await system.exec("xdotool key Escape"); } catch (e2) { }
            await new Promise(resolve => setTimeout(resolve, 800));
            await agent.aiRightClick(".newf4797文件夹", { deepThink: true });
            await new Promise(resolve => setTimeout(resolve, 1000));
            await system.exec("xdotool mousemove --sync 280 340");
            await new Promise(resolve => setTimeout(resolve, 300));
            await system.exec("xdotool click 1");
            await new Promise(resolve => setTimeout(resolve, 800));
            renameActivated = true; // 激活与否由最终断言把关
        }
        // 激活后统一输入流程（v9实录行内编辑态：文件名处于可修改选中状态；ctrl+a全选防主名残留，同步骤3）
        await device.pressKey("ctrl+a");
        await device.typeText(".updatef4797");
        await device.pressKey("Enter");
        await new Promise(resolve => setTimeout(resolve, 2000));
        // v6(2026-09-23)：重命名后的是文件夹，断言明确为"文件夹"避免AI语义较真
        await agent.aiAssert(".updatef4797文件夹正常显示,无是否隐藏文件的弹框");
        console.log('✅ 重命名文件夹成功，无弹窗提示');
        console.log('✅ 1804797用例测试完成');

    }, { timeout: 1800000, tags: ['1804797', 'level3', 'top_area', 'menu', 'DITT', 'lishuangshuang'] });

    afterEach(async ({ device, agent, uos }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 清理测试文件
        await system.exec('rm -rf /home/$USER/.config/Vault/vault_unlocked/4797des*');
        await system.exec('rm -rf /home/$USER/.config/Vault/vault_unlocked/.new4797*');
        await system.exec('rm -rf /home/$USER/.config/Vault/vault_unlocked/.newf4797');
        await system.exec('rm -rf /home/$USER/.config/Vault/vault_unlocked/.update4797');
        await system.exec('rm -rf /home/$USER/.config/Vault/vault_unlocked/.updatef4797');
        const { rmVault } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await rmVault(system);
        await system.exec("kill -TERM $(pidof dde-file-manager)");
    });
});
