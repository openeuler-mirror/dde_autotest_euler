/**
 * 用例 PMSID: 1939407
 * 用例标题: 防截图录屏-窗口切换界面截图录屏
 * 生成时间: 2026-07-28 16:50:00
 * 用例编写人: UT003620（孙翠）
 */

describe('1939407-防截图录屏-窗口切换界面截图录屏', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1.beforeAll:初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();
    });

    beforeEach(async ({ uos, agent,system }) => {
        console.log('2.beforeEach:每个测试前的准备');
        console.log('前置条件1：桌面打开自带应用窗口(未开启防截屏录屏)');
        await uos.openApp("音乐");
        await uos.openApp("相册");

        console.log('前置条件2：应用A已开启防截图录屏功能，桌面已打开A应用窗口');
        // 根据架构复制对应的 demo 应用到桌面
        const { downloadByArch } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        const res = await downloadByArch(system);
        console.log(`当前系统架构为${res.arch}`); 
    });

    test('1939407-防截图录屏-窗口切换界面截图录屏', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        console.log('步骤1：使用快捷键ctrl+alt+r录制整个屏幕，录制过程中多次操作关闭/打开A窗口，使用快捷键alt+tab/alt+shift+tab打开窗口切换器来回切换窗口');
        // 打开 demo 应用,开启防截屏录屏，录制视频时切换窗口
        await agent.aiDoubleClick("桌面的prohibit_amd或prohibit_arm");
        await agent.aiTap("蓝色运行按钮");
        await sleep(10000);
        await agent.aiWaitFor('弹出标题为MainWindow窗口页面');

        // 开启 demo 应用的防截屏录屏
        await agent.aiTap("标题为MainWindow窗口中的register按钮");

        console.log('步骤2：使用录屏功能录制整个屏幕，录屏过程中预览任务栏缩略图');

        // 开始录屏
        await agent.aiHover("桌面空白处");
        await device.pressKey('Ctrl', 'Alt', 'R');
        await agent.aiTap("桌面空白处");
        // 排除前置用例会将视频录制格式改为gif
        await agent.aiWaitFor('截图区域已显示');
        await agent.aiTap('截图框选区域', { deepThink: true });
        await agent.aiWaitFor('截图面板已显示');
        await device.pressKey('F3');
        await agent.aiWaitFor('截图面板设置菜单已显示');
        await agent.aiTap('设置菜单中的MP4格式选项', { deepThink: true });
        await agent.aiTap('截图面板上的对号确认按钮', { deepThink: true });

        await agent.aiWaitFor("底部任务栏右下角托盘里，显示视频录制时间");

        await device.keyDown('Alt');
        await device.pressKey('Tab');
        for (let i = 0; i < 5; i++) {
            await device.pressKey('Tab');
            await new Promise(r => setTimeout(r, 500));
        };
        await device.keyUp('Alt','Tab');

        // 停止录屏
        await agent.aiAction("点击屏幕任务栏右下角托盘里的'00:'开头的视频录制时间前的红色圆圈", { deepThink: true });

        // 关闭demo应用，不然后续断言截图会遮挡其他应用
        await system.exec(`killall -9 prohibit_amd 2>/dev/null;killall -9 prohibit_arm 2>/dev/null || true`);

        // 查看录屏文件
        await uos.openApp("文件管理器");
        await agent.aiTap("文件管理器左侧列表-视频", { deepThink: true });
        await agent.aiDoubleClick("文件管理器右侧Screen Recordings文件夹");
        await agent.aiDoubleClick("文件管理器最后一个.mp4视频", { deepThink: true });

        await agent.aiWaitFor("播放视频，视频中MainWindow窗口中有红色线条锁形状");
        await system.exec(`killall -9 deepin-movie 2>/dev/null || true`);

    }, { timeout: 600000, tags: ['1939407', 'level3', 'professional_1060', 'x11'] });

    afterEach(async ({ device, uos, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ device, uos, agent, system }) => {
        console.log('5. afterAll:清理测试套件');
        // 删除录屏文件
        await agent.aiAction("进入文件管理器中视频-Screen Recordings文件夹，删除视频文件");

        // 关闭应用
        const apps = ['dde-file-manager', 'deepin-music', 'deepin-movie', 'prohibit_amd', 'prohibit_arm', 'deepin-album'];
        for (const app of apps) {
            await system.exec(`killall -9 ${app} 2>/dev/null || true`);
        }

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
});