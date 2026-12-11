/**

 * 用例 PMSID: 1939367
 * 用例标题: 防截图录屏-再次打开应用窗口
 * 生成时间: 2026-07-23 14:00:52
 * 用例编写人: UT003620（孙翠）
 */



describe('1939367-防截图录屏-再次打开应用窗口', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1.beforeAll:初始化测试套件');
        const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        await cleanDesktopEnvironment(device, uos, agent);
        await uos.showDesktop();

    });

    beforeEach(async ({ system, uos }) => {
        console.log('2.beforeEach:每个测试前的准备')
        console.log('前置条件1：打开未开启防截屏录屏的应用-音乐');
        await uos.openApp("音乐");

        console.log('前置条件2：应用A已开启防截图录屏功能，桌面已打开A应用窗口');
        // 根据架构复制对应的 demo 应用到桌面
        const { downloadByArch } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
        const res = await downloadByArch(system);
        console.log(`当前系统架构为${res.arch}`); 
    });

    test('1939367-防截图录屏-再次打开应用窗口', async ({ device, agent, uos ,system}) => {
        
        await agent.aiDoubleClick("桌面的prohibit_amd或prohibit_arm");
        await agent.aiTap("蓝色运行按钮");
        await agent.aiWaitFor('弹出标题为MainWindow窗口页面');


        // 关闭应用demo再次打开
        await agent.aiAction("点击MainWindow窗口的右上角关闭按钮,不要关闭音乐窗口");
        await agent.aiDoubleClick("桌面的prohibit_amd或prohibit_arm");
        await agent.aiTap("蓝色运行按钮");
        await agent.aiWaitFor('弹出标题为MainWindow窗口页面，register高亮显示，unregister按钮置灰显示');

        // 开启防截屏录屏
        await agent.aiTap("点击标题为MainWindow窗口中的register按钮");

        console.log('步骤1：ctrl+alt+a截屏，键入快捷键后A应用窗口屏蔽显示，窗口以外的区域正常显示，截图文件里A应用窗口的显示锁定');
        await device.pressKey('Ctrl','Alt','a');
        await agent.aiAssert("MainWindow窗口显示红色锁形图标;音乐应用没有展示红色锁形状");
        await agent.aiHover("桌面空白处");
        await device.pressKey('Enter');
        
        console.log('步骤2：ctrl+alt+r录屏，键入快捷键后A应用窗口正常显示');
        await agent.aiHover("桌面空白处");
        await device.pressKey('Ctrl','Alt','r');
        await agent.aiAssert("MainWindow应用显示在桌面");
        await device.pressKey('Enter');

        await agent.aiWaitFor("底部任务栏右下角托盘里，显示视频录制时间");
        await new Promise(r => setTimeout(r, 5000));
        await agent.aiAction("点击屏幕任务栏右下角托盘里的'00:'开头的视频录制时间前的红色圆圈", { deepThink: true });

        await system.exec(`killall -9 prohibit_amd 2>/dev/null;killall -9 prohibit_arm 2>/dev/null || true`);

        await uos.openApp("文件管理器");
        await agent.aiAction("点击文件管理器左侧列表的【视频】选项");
        await agent.aiWaitFor("视频/下有Screen Recordings文件夹");
        await agent.aiDoubleClick("视频/下Screen Recordings文件夹");
        await agent.aiWaitFor("右侧显示【视频 / Screen Recordings /】下内容");
        await agent.aiDoubleClick("【录屏_选择区域_xxx.mp4】视频");
        await new Promise(r => setTimeout(r, 1000));
        await agent.aiWaitFor("播放视频，视频中音乐窗口上方显示MainWindow窗口，MainWindow窗口显示红色线条锁形状");
        
    }, { timeout: 300000, tags: ['1939367', 'level1', 'professional_1060', 'x11'] });

    afterEach(async ({ device, uos, agent }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await device.releaseAllKeys();
    });

    afterAll(async ({ device, uos, agent, system }) => {
        console.log('5. afterAll:清理测试套件');
        const apps = ['dde-file-manager',  'deepin-music','deepin-movie','prohibit_amd','prohibit_arm'];
        await agent.aiAction("进入文件管理器中视频-Screen Recordings文件夹，删除【录屏_选择区域_xxx.mp4】视频")
        for (const app of apps) {
            await system.exec(`killall -9 ${app} 2>/dev/null || true`);
        };
        await uos.showDesktop();
    });
})
