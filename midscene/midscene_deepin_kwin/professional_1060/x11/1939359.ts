/**

 * 用例 PMSID: 1939359
 * 用例标题: 防截图录屏-应用开启防截图录屏功能检查
 * 生成时间: 2026-07-23 14:00:52
 * 用例编写人: UT003620（孙翠）
 */


describe('1939359-防截图录屏-应用开启防截图录屏功能检查', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1.beforeAll:初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();

    });

    beforeEach(async ({ system, agent }) => {
        console.log('2.beforeEach:每个测试前的准备');
        console.log('前置条件：根据系统架构拉取对应的防截屏录屏安装包');
        // 根据架构复制对应的 demo 应用到桌面
        const { downloadByArch } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        const res = await downloadByArch(system);
        console.log(`当前系统架构为${res.arch}`);
    });

    test('1939359-防截图录屏-应用开启防截图录屏功能检查', async ({ device, agent, uos, system }) => {
        await agent.aiDoubleClick("桌面的prohibit_amd或prohibit_arm");
        await agent.aiTap("蓝色运行按钮");
        await agent.aiWaitFor('弹出标题为MainWindow窗口页面');

        // 开启防截屏录屏
        await agent.aiTap("点击标题为MainWindow窗口中的register按钮");

        console.log('步骤1：ctrl+alt+a截屏，键入快捷键后A应用窗口屏蔽显示，窗口以外的区域正常显示，截图文件里A应用窗口的显示锁定');
        await device.pressKey('Ctrl', 'Alt', 'a');
        await agent.aiAssert("MainWindow窗口显示红色锁形图标");
        await agent.aiHover("桌面空白处");
        await device.pressKey('Enter');



        await new Promise(r => setTimeout(r, 1000));
        console.log('步骤2：ctrl+alt+r录屏，键入快捷键后A应用窗口正常显示');
        await agent.aiHover("桌面空白处");
        await device.pressKey('Ctrl', 'Alt', 'r');
        await agent.aiAssert("MainWindow应用显示在桌面");
        await device.pressKey('Enter');


        // await new Promise(r => setTimeout(r, 3000));
        await agent.aiWaitFor("底部任务栏右下角托盘里，显示视频录制时间");
        await new Promise(r => setTimeout(r, 5000));
        await agent.aiAction("点击右下角托盘里的录制时间");

        await uos.openApp("文件管理器");
        await agent.aiTap("文件管理器左侧列表-视频", { deepThink: true });
        await agent.aiDoubleClick("文件管理器右侧Screen Recordings文件夹", { deepThink: true });
        await agent.aiDoubleClick("文件管理器最后一个.mp4视频", { deepThink: true });

        await agent.aiWaitFor("视频播放，视频中显示红色线条锁形状");

    }, { timeout: 300000, tags: ['1939359', 'level1', 'professional_1060', 'x11'] });

    afterEach(async ({ device, uos, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ device, uos, agent, system }) => {
        console.log('5. afterAll:清理测试套件');
        // 删除视频
        await agent.aiAction("进入文件管理器中视频-Screen Recordings文件夹，删除【录屏_选择区域_xxx.mp4】视频")
        // 关闭应用
        const apps = ['dde-file-manager', 'deepin-movie', 'prohibit_amd', 'prohibit_arm'];
        for (const app of apps) {
            await system.exec(`killall -9 ${app} 2>/dev/null || true`);
        };

        await uos.showDesktop();
        // 清理桌面上的 demo 应用
        const result = await system.exec('uname -m');
        const arch = result.stdout.trim();
        if (arch === 'x86_64') {
            await system.exec(`rm -f ~/Desktop/prohibit_amd`);
        } else {
            await system.exec(`rm -f ~/Desktop/prohibit_arm`);
        }
    });
})
