/**
 * 用例 PMSID: 1939381
 * 用例标题: 防截图录屏-应用窗口全屏
 * 生成时间: 2026-07-24 16:50:00
 * 用例编写人: UT003620（孙翠）
 */

describe('1939381-防截图录屏-应用窗口全屏', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1.beforeAll:初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();
    });

    beforeEach(async ({ system, agent }) => {
        console.log('2.beforeEach:每个测试前的准备');
        console.log('前置条件：应用A已开启防截图录屏功能，桌面已打开A应用窗口');
        // 根据架构复制对应的 demo 应用到桌面
        const { downloadByArch } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        const res = await downloadByArch(system);
        console.log(`当前系统架构为${res.arch}`); 
    });

    test('1939381-防截图录屏-应用窗口全屏', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        // 打开 demo 应用
        await agent.aiDoubleClick("桌面的prohibit_amd或prohibit_arm");
        await agent.aiTap("蓝色运行按钮");
        await sleep(10000);
        await agent.aiWaitFor('弹出标题为MainWindow窗口页面');

        // 全屏窗口
        console.log('步骤1：将A应用窗口全屏显示后，使用截图功能截取整个屏幕');
        await agent.aiTap("标题为MainWindow窗口中的FullScreen按钮");
        await agent.aiAssert("窗口显示正常,左侧显示3个按钮,底部不会显示蓝色任务栏");

        // 开启防截屏录屏
        await agent.aiTap("标题为MainWindow窗口中的register按钮");
   

        // 截图
        await device.pressKey('Ctrl', 'Alt', 'a');
        await agent.aiAssert("MainWindow窗口显示红色锁形图标");
        await agent.aiHover("桌面空白处");
        await device.pressKey('Enter');

        await new Promise(r => setTimeout(r, 1000));

        console.log('步骤2：将A应用窗口还原显示，使用录屏功能录制整个屏幕，录屏过程中将A应用窗口全屏、还原显示');

        // 开始录屏
        await agent.aiHover("桌面空白处");
        await device.pressKey('Ctrl', 'Alt', 'r');
        await agent.aiAssert("画面显示浅灰色背景和一个红色挂锁图标");
        await device.pressKey('Enter');
        await new Promise(r => setTimeout(r, 3000));

        // 录屏过程中还原窗口,此时FullScreen按钮高亮被选中 ，直接空格键控制全屏和非全屏，因为断言也是通过截屏看的，此时防截屏已开启，如果使用点击操作会找不到按钮
        console.log('录屏过程再次点击FullScreen按钮还原窗口');
        await device.pressKey('Space');
        await agent.aiAssert('MainWindow窗口已还原小窗口显示');

        // 停止录屏
        await agent.aiAction("点击屏幕任务栏右下角托盘里的录制时间");
        await new Promise(r => setTimeout(r, 1000));

        // 关闭demo应用，不然后续断言截图会遮挡其他应用
        await system.exec(`killall -9 prohibit_amd 2>/dev/null;killall -9 prohibit_arm 2>/dev/null || true`);
        
        // 查看录屏文件
        await uos.openApp("文件管理器");
        await agent.aiTap("文件管理器左侧列表-视频");
        await agent.aiDoubleClick("文件管理器右侧Screen Recordings文件夹");
        await agent.aiDoubleClick("文件管理器最后一个.mp4视频");

        await agent.aiWaitFor("播放视频，视频画面显示有红色挂锁图标");
        await system.exec(`killall -9 deepin-movie 2>/dev/null || true`);

    }, { timeout: 600000, tags: ['1939381', 'level3', 'professional_1060', 'x11'] });

    afterEach(async ({ device, uos, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ device, uos, agent, system }) => {
        console.log('5. afterAll:清理测试套件');
        // 删除录屏文件
        await agent.aiAction("进入文件管理器中视频-Screen Recordings文件夹，删除最新的录屏文件");
        
        // 关闭应用
        const apps = ['dde-file-manager', 'deepin-movie', 'prohibit_amd', 'prohibit_arm'];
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