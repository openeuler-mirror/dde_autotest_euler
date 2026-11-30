// @ts-nocheck

/**
 * 用例 PMSID: 1813207
 * 用例标题: 【SMB】文管卸载smb
 * 生成时间: 2026-08-07
 * 用例编写人: UT000649（黄甜）
 */

const caseDir = process.env.TESTCASE_DIR;

describe('1813207-【SMB】文管卸载smb', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await uos.openApp("文件管理器");
    await agent.aiWaitFor("文件管理器界面已显示");

    await uos.maximizeWindow();

    const { cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system);

    const { SmbMount } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await SmbMount(agent, system, device, 1);
  });

  test('1813207-【SMB】文管卸载smb', async ({ device, agent, uos, system, env }) => {
    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    console.log(`SMB服务器IP：${ip}，目录：${dir}`);

    // 打开设置菜单
    await agent.aiTap('文件管理器右上角最小化左侧的设置按钮', { deepThink: true });
    await agent.aiWaitFor("出现设置文本");
    await agent.aiTap('下拉菜单中的设置');

    //恢复默认配置
    await agent.aiScroll('设置窗口左上角的基础设置', { direction: 'down', distance: 100 });
    await agent.aiTap('文件粉碎');
    await agent.aiTap('恢复默认'); 

    // 点击左侧边栏菜单搜索
    await agent.aiScroll('设置窗口左上角的文件粉碎', { direction: 'up', distance: 100 });
    await agent.aiTap('设置窗口左侧边栏的高级设置');

    // 取消勾选合并显示samba共享目录入口
    await agent.aiTap('合并显示samba共享目录入口的勾选框');
    await agent.aiTap('samba共享端常驻显示挂载入口的勾选框');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 关闭设置窗口
    await agent.aiTap('设置窗口右上角的关闭按钮');
    await new Promise(resolve => setTimeout(resolve, 1000));


    // 步骤1：侧边栏smb文件夹目录右键菜单-卸载
    console.log('步骤1：侧边栏smb目录右键菜单-卸载');
    await agent.aiRightClick(`侧边栏中的${ip}文本`);
    await agent.aiWaitFor("出现卸载smb文本");
    await agent.aiTap("卸载");
    await agent.aiWaitFor(`侧边栏不再显示${ip}文本`);
    // 预期1：成功卸载，侧边栏不再显示此文件夹目录
    await agent.aiAssert(`侧边栏不再显示${ip}的smb文件夹目录`);
    console.log('步骤1完成：成功卸载smb');

    // 步骤2：重新挂载smb，侧边栏smb文件夹目录右键菜单-退出登录并卸载
    console.log('步骤2：重新挂载smb后退出登录并卸载');
    await device.pressKey('Ctrl', 'l');
    await device.pressKey('Ctrl', 'a');
    await device.typeText(`smb://${ip}/${dir}`, true);

    await agent.aiRightClick(`侧边栏中的${ip}文本`);
    await agent.aiWaitFor("出现卸载smb文本");
    await agent.aiTap("取消记住密码并卸载");
    await agent.aiWaitFor(`侧边栏不再显示${ip}文本`);
    // 预期2：成功卸载，侧边栏不再显示此文件夹目录；下次再访问smb需重新登录
    await agent.aiAssert(`侧边栏不再显示${ip}的smb文件夹目录`);
    console.log('步骤2完成：退出登录并卸载smb');

    // 步骤3：重新挂载smb，点击侧边栏smb文件夹目录小三角图标卸载
    console.log('步骤3：重新挂载smb后卸载smb');
    const { SmbMount } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await SmbMount(agent, system, device, 1);

    // 点击侧边栏smb文件夹目录小三角图标卸载
    await agent.aiTap(`侧边栏${ip}旁边的小三角图标`);
    await agent.aiWaitFor(`侧边栏不再显示${ip}文本`);
    // 预期3：成功卸载，侧边栏不再显示此文件夹目录
    await agent.aiAssert(`侧边栏不再显示${ip}的smb文件夹目录`);
    console.log('步骤3完成：卸载smb');

    console.log('✅ 1813207用例测试完成');
  }, { timeout: 1200000, tags: ['1813207', 'level3', 'smoke', 'smb_ftp', 'DITT', 'huangtian'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    
    await agent.aiTap('文件管理器右上角最小化左侧的设置按钮', { deepThink: true });
    await agent.aiWaitFor("出现设置文本");
    await agent.aiTap('下拉菜单中的设置');
    await agent.aiScroll('设置窗口左上角的基础设置', { direction: 'down', distance: 100 });
    await agent.aiTap('文件粉碎');
    await agent.aiTap('恢复默认'); 
    await agent.aiTap("文件管理器设置窗口右上角的关闭按钮:X");

    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    await device.pressKey('Ctrl', 'l');
    await device.pressKey('Ctrl', 'a');
    await device.typeText(`smb://${ip}/${dir}`, true);

    const { cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system, 1);
    
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await uos.showDesktop();
  });
});
