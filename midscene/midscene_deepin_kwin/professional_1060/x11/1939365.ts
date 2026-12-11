/**
 * 用例 PMSID: 1939365
 * 用例标题: 防截图录屏-关闭应用窗口
 * 生成时间: 2026-07-24 14:02:00
 * 用例编写人: UT003620（孙翠）
 */

describe('1939365-防截图录屏-关闭应用窗口', () => {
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

    test('1939365-防截图录屏-关闭应用窗口', async ({ device, agent, uos, system }) => {
        const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        // 打开应用B（音乐，不开启防截图录屏）
        console.log('打开应用B（不开启防截图录屏）');
        await uos.openApp('音乐');
        
        // 打开应用A（prohibit_amd，开启防截图录屏功能）
        console.log('打开应用A（开启防截图录屏）');
        await agent.aiDoubleClick("桌面的prohibit_amd或prohibit_arm");
        await agent.aiTap("蓝色运行按钮");
        await sleep(10000);
        await agent.aiWaitFor('弹出标题为MainWindow窗口页面');
        
        // 开启应用A的防截图录屏功能
        await agent.aiTap("标题为MainWindow窗口中的register按钮");


        console.log('步骤1：关闭A应用窗口，执行截图和录屏操作至少3次');
        
        // 关闭应用A窗口（第一个MainWindow）
        await agent.aiAction("点击MainWindow窗口的右上角关闭按钮,不要关闭音乐窗口");
        await agent.aiWaitFor('音乐窗口展示正常');

        // 第1次截图
        console.log('第1次截图');
        await device.pressKey('Ctrl', 'Alt', 'a');
        await agent.aiAssert("音乐窗口正常显示，没有被屏蔽");
        await agent.aiHover("桌面空白处");
        await device.pressKey('Enter');


        // 第1次录屏
        console.log('第1次录屏');
        await agent.aiHover("桌面空白处");
        await device.pressKey('Ctrl', 'Alt', 'r');
        await agent.aiAssert("音乐窗口正常显示，没有被屏蔽");
        await device.pressKey('Enter');
        // await new Promise(r => setTimeout(r, 1000));
        await agent.aiWaitFor("底部任务栏右下角托盘里，显示视频录制时间");
        await new Promise(r => setTimeout(r, 3000));
        await agent.aiAction("点击右下角托盘里的录制时间");
        

        // 第2次截图
        console.log('第2次截图');
        await device.pressKey('Ctrl', 'Alt', 'a');
        await agent.aiAssert("音乐窗口正常显示，没有被屏蔽");
        await agent.aiHover("桌面空白处");
        await device.pressKey('Enter');

        // 第2次录屏
        console.log('第2次录屏');
        await agent.aiHover("桌面空白处");
        await device.pressKey('Ctrl', 'Alt', 'r');
        await agent.aiAssert("音乐窗口正常显示，没有被屏蔽");
        await device.pressKey('Enter');
        await new Promise(r => setTimeout(r, 1000));
        await agent.aiWaitFor("底部任务栏右下角托盘里，显示视频录制时间");
        await new Promise(r => setTimeout(r, 3000));
        await agent.aiAction("点击右下角托盘里的录制时间");

        // 第3次截图
        console.log('第3次截图');
        await device.pressKey('Ctrl', 'Alt', 'a');
        await agent.aiAssert("音乐窗口正常显示，没有被屏蔽");
        await agent.aiHover("桌面空白处");
        await device.pressKey('Enter');

        // 第3次录屏
        console.log('第3次录屏');
        await agent.aiHover("桌面空白处");
        await device.pressKey('Ctrl', 'Alt', 'r');
        await agent.aiAssert("音乐窗口正常显示，没有被屏蔽");
        await device.pressKey('Enter');
        await new Promise(r => setTimeout(r, 1000));
        await agent.aiWaitFor("底部任务栏右下角托盘里，显示视频录制时间");
        await new Promise(r => setTimeout(r, 3000));
        await agent.aiAction("点击右下角托盘里的录制时间");

        console.log('查看截图和录屏文件');
        

        // 查看录屏文件
        await uos.openApp("文件管理器");
        await agent.aiTap("文件管理器左侧列表-视频");
        await agent.aiDoubleClick("文件管理器右侧Screen Recordings文件夹");
        await agent.aiAssert("Screen Recordings文件夹中有3个录屏文件");
        await agent.aiAction("依次双击查看3个.mp4视频");
        await agent.aiWaitFor("播放视频，视频中音乐窗口内容正常显示，没有被屏蔽，没有红色线条锁形状");

        console.log('预期：截图和录屏文件内容显示正常，系统无异常');
        await agent.aiAssert("系统运行正常，没有崩溃或异常提示");

    }, { timeout: 1800000, tags: ['1939365', 'level1', 'professional_1060', 'x11'] });

    afterEach(async ({ device, uos, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ device, uos, agent, system }) => {
        console.log('5. afterAll:清理测试套件');
        // 删除视频
        await agent.aiAction("进入文件管理器中视频-Screen Recordings文件夹，依次删除3个【录屏_选择区域_xxx.mp4】视频")
        // 关闭应用
        const apps = ['dde-file-manager', 'deepin-movie','deepin-music','prohibit_amd','prohibit_arm'];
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
});