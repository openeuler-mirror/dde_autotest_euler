/**
 * 用例 PMSID: 1939399
 * 用例标题: 防截图录屏-多任务视图界面截图录屏
 * 生成时间: 2026-07-28 16:50:00
 * 用例编写人: UT003620（孙翠）
 */

describe('1939399-防截图录屏-多任务视图界面截图录屏', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1.beforeAll:初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();
    });

    beforeEach(async ({ uos,device, system }) => {
        console.log('2.beforeEach:每个测试前的准备');
        console.log('前置条件1：桌面打开自带应用窗口(未开启防截屏录屏)');
        await uos.openApp("音乐");
        await uos.openApp("控制中心");
        await uos.openApp("相册");

        console.log('前置条件2：应用A已开启防截图录屏功能，桌面已打开A应用窗口');
        // 根据架构复制对应的 demo 应用到桌面
        const { downloadByArch } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        const res = await downloadByArch(system);
        console.log(`当前系统架构为${res.arch}`); 

    });

    test('1939399-防截图录屏-多任务视图界面截图录屏', async ({ device, agent, uos, system }) => {
        // 应用没有开启防截屏录屏，截图正常
        console.log('步骤1：进入多任务视图界面,使用快捷键ctrl+alt+a截取整个屏幕');
        await agent.aiTap("底部任务栏里从左到右第3个橙色图标:【多任务视图】图标");
        await new Promise(r => setTimeout(r, 2000));

        // 截图
        await device.pressKey('Ctrl', 'Alt', 'a');
        await agent.aiAssert("窗口展示正常，多任务视图模式正常");
        await agent.aiHover("桌面空白处");
        await device.pressKey('Enter');
        
        // 打开 demo 应用
        await agent.aiDoubleClick("桌面的prohibit_amd或prohibit_arm");
        await agent.aiTap("蓝色运行按钮");
        await agent.aiWaitFor('弹出标题为MainWindow窗口页面');
        await agent.aiTap("标题为MainWindow窗口中的register按钮"); 

        // 开启多任务视图
        console.log('步骤1：进入多任务视图界面,使用快捷键ctrl+alt+a截取整个屏幕');
        await agent.aiTap("底部任务栏里从左到右第3个橙色图标:【多任务视图】图标");
        await new Promise(r => setTimeout(r, 2000));

        // 截图
        await device.pressKey('Ctrl', 'Alt', 'a');
        await agent.aiAssert("整个屏幕中间显示红色锁形图标,看不到音乐、影院、相册的窗口显示");
        await agent.aiHover("桌面空白处");
        await device.pressKey('Enter');

        // 退出多任务视图
        await device.pressKey("Esc");

        console.log('步骤2：使用录屏功能录制整个屏幕，录屏过程中进入/退出多任务视图');

        // 开始录屏
        await agent.aiHover("桌面空白处");
        await device.pressKey('Ctrl', 'Alt', 'r');
        await agent.aiAssert("MainWindow应用显示在桌面");
        await device.pressKey('Enter');

        // await new Promise(r => setTimeout(r, 3000));
        await agent.aiWaitFor("底部任务栏右下角托盘里，显示视频录制时间");

        // 录屏过程中拖拽移动窗口
        console.log('录屏过程中进入/退出多任务视图');
        await agent.aiTap("单击底部任务栏里从左到右第3个橙色图标:【多任务视图】图标");
        await new Promise(r => setTimeout(r, 1000));
        await device.pressKey("Esc");

        // 停止录屏
        await agent.aiAction("点击屏幕任务栏右下角托盘里的'00:'开头的视频录制时间");
        await new Promise(r => setTimeout(r, 1000));

        // 关闭demo应用，不然后续断言截图会遮挡其他应用
        await system.exec(`killall -9 prohibit_amd 2>/dev/null;killall -9 prohibit_arm 2>/dev/null || true`);
        
        // 查看录屏文件
        await uos.openApp("文件管理器");
        await agent.aiTap("文件管理器左侧列表-视频");
        await agent.aiDoubleClick("文件管理器右侧Screen Recordings文件夹");
        await agent.aiDoubleClick("文件管理器最后一个.mp4视频");

        await agent.aiWaitFor("播放视频，视频中MainWindow窗口中有红色线条锁形状");
        await system.exec(`killall -9 deepin-movie 2>/dev/null || true`);

    }, { timeout: 600000, tags: ['1939399', 'level3', 'professional_1060', 'x11'] });

    afterEach(async ({ device, uos, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ device, uos, agent, system }) => {
        console.log('5. afterAll:清理测试套件');
        // 删除录屏文件
        await agent.aiAction("进入文件管理器中视频-Screen Recordings文件夹，删除最新的录屏文件");
        
        // 关闭应用
        const apps = ['dde-file-manager','deepin-music','deepin-album','dde-control-center', 'deepin-movie', 'prohibit_amd', 'prohibit_arm'];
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