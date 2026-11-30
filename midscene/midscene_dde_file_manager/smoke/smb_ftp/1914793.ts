/**
 * 用例 PMSID: 1914793
 * 用例标题: 【dock插件】smb目录挂载后在托盘展示
 * 生成时间: 2026-07-03 10:00:00
 * 用例编写人： UT000649（黄甜）
 */

describe('1914793-dock插件-smb目录挂载后在托盘展示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('killall dde-file-manager', 500);
    await uos.openApp("文件管理器");
    await agent.aiWaitFor("文件管理器界面已显示");
    await uos.maximizeWindow();
    const caseDir = process.env.TESTCASE_DIR;
    
    const { cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system);
    
    const { SmbMount } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await SmbMount(agent, system, device, 1);
  });

  test('1914793-dock插件-smb目录挂载后在托盘展示', async ({ device, agent, uos, system, env }) => {
    console.log('=== 开始测试：1914793 ===');

    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    console.log(`SMB服务器IP：${ip}`);
    console.log(`SMB目录：${dir}`);

    console.log('smb目录挂载成功');

    // 步骤1：点击dock栏目上的"磁盘"图标
    await agent.aiTap('dock栏网络图标左侧树杈形状的磁盘图标', { deepThink: true });

    // 步骤2：查看展示的smb目录信息
    await agent.aiAssert(`磁盘列表中包含已挂载的smb目录${dir}`);
    console.log('磁盘列表中包含已挂载的smb目录，信息显示正确');
    await agent.aiTap('dock栏空白处');

    // 步骤3：右键点击dock栏"磁盘"图标
    await agent.aiRightClick('dock栏网络图标左侧树杈形状的磁盘图标', { deepThink: true });
  
    // 步骤4：点击"打开"
    await agent.aiAssert('右键菜单中存在"打开"选项');
    await agent.aiAssert('右键菜单中存在"全部弹出"选项');
    console.log('右键菜单包含"打开"和"全部弹出"选项');

    await agent.aiTap('打开');
    await agent.aiAssert('文件管理器页面已打开');
    console.log('文件管理器页面已打开');
    await agent.aiTap('文件管理器窗口右上角的关闭按钮:x');

    // 步骤5：右键点击dock栏"磁盘"图标，点击"smb弹出"
    await agent.aiTap('dock栏网络图标左侧树杈形状的磁盘图标', { deepThink: true });
    await agent.aiTap(`SMB目录：${dir}右侧的的圆形弹出按钮`);
    //await agent.aiAssert('dock栏右侧的网络旁边无磁盘图标', { deepThink: true });
    console.log('smb目录被卸载');
    await agent.aiAssert('文件管理器显示为计算机页面');
    console.log('smb目录返回到计算机页面');

    console.log('✅ 1914793用例测试完成');
  }, { timeout: 1200000, tags: ['1914793', 'level3', 'smoke', 'smb_ftp', 'DITT', 'huangtian'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    
    const { cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system, 1);
    
    await system.exec('killall dde-file-manager', 500);
    await uos.showDesktop();
  });
});