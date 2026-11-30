// @ts-nocheck

/**
 * 用例 PMSID: 1969847
 * 用例标题: 设置-侧边栏显示项目-网络-取消勾选显示后点击恢复默认
 * 生成时间: 2026-07-28
 * 用例编写人: UT005045（许琪）
 */

describe('1969847-设置-侧边栏显示项目-网络-取消勾选显示后点击恢复默认', () => {
    beforeAll(async ({ device, uos, agent, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await system.exec("kill -TERM $(pidof dde-file-manager)");
        await uos.showDesktop();
    });

    beforeEach(async ({ device, agent, system, uos }) => {
        console.log('2. beforeEach: 每个测试前的准备');
    });

    test('1969847-设置-侧边栏显示项目-网络-取消勾选显示后点击恢复默认', async ({ device, agent, uos, system }) => {
        const userName = process.env.TEST_USERNAME;
        const caseDir = process.env.TESTCASE_DIR;
        const ip = process.env.SMB_IP;
        const { SmbMount, cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);

        // 前置完全卸载smb
        await uos.openApp('文件管理器', 3000, 20000, true);
        await cleanSmbMounts(agent, system);
        // 用户名挂载smb
        await SmbMount(agent, system, device, 1);
        await agent.aiAssert(`侧边栏出现${ip}文本`);
        // 在桌面新建文件夹1969847并设置共享
        console.log('beforeAll: 在桌面创建文件夹1969847并设置共享');
        await system.exec(`echo '${process.env.TEST_PASSWORD}' | sudo -S systemctl start smbd`);
        await system.exec(`mkdir -p /home/${userName}/Desktop/1969847`);
        // 共享ACL中的用户必须是本机存在的系统用户（net usershare add 需将用户名转换为SID），
        // 之前硬编码的 test 用户在被测机上不存在导致失败，改用当前测试用户
        const res = await system.exec(`net usershare add 1969847 /home/${userName}/Desktop/1969847 1969847 ${userName}:F guest_ok=n`);
        // 兼容 system.exec 两种返回格式（纯字符串/对象），成功时 code 可能为 undefined
        const shareErr = (res.code !== undefined && res.code !== 0) || (res.stderr && res.stderr.trim() !== '');
        if (shareErr) throw new Error(`usershare add 失败: code=${res.code}, stdout=${res.stdout}, stderr=${res.stderr}`);
        console.log('✅ 文件夹1969847已创建并共享');
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("下拉菜单中的设置", { deepThink: true });
        await agent.aiScroll('左侧的基础设置区域', { direction: 'down', distance: 50 });
        await agent.aiTap("文件粉碎");
        await agent.aiTap("恢复默认");
        await agent.aiTap('当前对话框界面右上角关闭按钮X', { deepThink: true });
        await agent.aiWaitFor('文件管理器界面已显示');
        // 步骤1: 打开设置并切换到侧边栏显示项目模块
        console.log('步骤1: 打开设置并切换到侧边栏显示项目模块');
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("下拉菜单中的设置", { deepThink: true });
        await agent.aiTap("侧边栏显示项目", { deepThink: true });
        await agent.aiAssert("已切换到侧边栏显示项目模块");
        await agent.aiScroll('快捷访问', { direction: 'down', distance: 10 });
        //预期1：切换成功
        await agent.aiAssert("展示了网络邻居、我的共享、已挂载的共享文件夹");

        // 步骤2: 取消勾选网络邻居、我的共享、已挂载的共享文件夹
        console.log('步骤2: 取消勾选"网络邻居"');
        await agent.aiAssert("网络邻居左侧复选框显示蓝色√");
        await agent.aiTap("网络邻居左侧方框");
        await agent.aiAssert("网络邻居左侧复选框没有蓝色√");
        console.log('✅ "网络邻居"已取消勾选');

        console.log('步骤2: 取消勾选"我的共享"');
        await agent.aiAssert("我的共享左侧复选框显示蓝色√");
        await agent.aiTap("我的共享左侧方框");
        await agent.aiAssert("我的共享左侧复选框没有蓝色√");
        console.log('✅ "我的共享"已取消勾选');

        console.log('步骤2: 取消勾选"已挂载的共享文件夹"');
        await agent.aiAssert("已挂载的共享文件夹左侧复选框显示蓝色√");
        await agent.aiTap("已挂载的共享文件夹左侧方框");
        await agent.aiAssert("已挂载的共享文件夹左侧复选框没有蓝色√");
        console.log('✅ "已挂载的共享文件夹"已取消勾选');

        // 验证侧边栏对应入口已消失
        await agent.aiAssert("侧边栏未展示网络邻居、我的共享、已挂载的共享文件夹");
        console.log('✅ 侧边栏网络邻居、我的共享、已挂载的共享文件夹');

        // 步骤3: 关闭设置界面并重新打开
        await agent.aiTap('当前对话框界面右上角关闭按钮X', { deepThink: true });
        console.log('步骤3: 关闭设置界面并重新打开');
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("下拉菜单中的设置", { deepThink: true });
        await agent.aiAssert("设置窗口已正常打开");
        console.log('✅ 设置界面可以正常打开');

        // 步骤4: 点击恢复默认按钮
        console.log('步骤4: 切换到侧边栏显示项目并点击恢复默认按钮');
        await agent.aiTap("侧边栏显示项目", { deepThink: true });
        await agent.aiScroll('左侧的基础设置区域', { direction: 'down', distance: 10 });
        await agent.aiTap("文件粉碎");
        await agent.aiTap("恢复默认");
        console.log('✅ 已点击恢复默认按钮');
        await agent.aiTap('当前对话框界面右上角关闭按钮X', { deepThink: true });

        // 验证恢复默认后网络相关项重新出现在侧边栏
        console.log('步骤4: 验证网络邻居、我的共享、已挂载的共享文件夹重新出现在侧边栏');
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("下拉菜单中的设置", { deepThink: true });
        await agent.aiTap("侧边栏显示项目", { deepThink: true });
        await agent.aiAssert("已切换到侧边栏显示项目模块");
        await agent.aiScroll('快捷访问', { direction: 'down', distance: 5 });
        await agent.aiAssert("网络邻居左侧复选框显示蓝色√");
        await agent.aiAssert("我的共享左侧复选框显示蓝色√");
        await agent.aiAssert("已挂载的共享文件夹左侧复选框显示蓝色√");
        await agent.aiTap('当前对话框界面右上角关闭按钮X', { deepThink: true });
        console.log('✅ 恢复默认后，网络邻居、我的共享、已挂载的共享文件夹已重新勾选');

        await agent.aiAssert("侧边栏展示了网络邻居、我的共享、已挂载的共享文件夹");
        console.log('✅ 网络邻居、我的共享、已挂载的共享文件夹重新出现在侧边栏');

        console.log('✅ 1969847用例测试完成');
    }, { timeout: 600000, tags: ["1969847", "level3", "menu", "DITT", "xuqi"] });

    afterEach(async ({ device, agent, uos, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
    });

    afterAll(async ({ uos, agent, device, system }) => {
        console.log('5. afterAll: 清理测试套件');
        // 删除共享并删除桌面文件夹1969847
        const caseDir = process.env.TESTCASE_DIR;
        console.log('afterAll: 删除共享并删除桌面文件夹1969847');
        await system.exec(`net usershare delete 1969847 2>/dev/null || true`);
        await system.exec(`rm -rf /home/${process.env.TEST_USERNAME}/Desktop/1969847`);
        console.log('✅ 文件夹1969847已删除');
        await agent.aiTap("文件管理器右上角主菜单图标", { deepThink: true });
        await agent.aiTap("下拉菜单中的设置", { deepThink: true });
        await agent.aiScroll('左侧的基础设置区域', { direction: 'down', distance: 50 });
        await agent.aiTap("文件粉碎");
        await agent.aiTap("恢复默认");
        await agent.aiTap('当前对话框界面右上角关闭按钮X', { deepThink: true });
        await system.exec("kill -TERM $(pidof dde-file-manager)");
    });
});
