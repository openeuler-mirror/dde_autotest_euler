/**
 * 用例 PMSID: 1813369
 * 用例标题: [smoke]dock栏卸载smb
 * 生成时间: 2026-07-07 10:00:00
 * 用例编写人： UT000649（黄甜）
 */

describe('1813369-dock栏卸载smb', () => {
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

  test('1813369-dock栏卸载smb', async ({ device, agent, uos, system, env }) => {
    console.log('=== 开始测试：1813369 ===');

    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    console.log(`SMB服务器IP：${ip}`);
    console.log(`SMB目录：${dir}`);

    console.log('smb目录挂载成功');

    // 步骤1：点击dock栏（即任务栏）磁盘图标-smb目录小三角图标
    console.log('步骤1：点击dock栏磁盘图标-smb目录小三角图标');
    await agent.aiTap('dock栏网络图标左侧树杈形状的磁盘图标', { deepThink: true });
    await agent.aiTap(`磁盘列表中${dir}旁边的小三角图标`);
    await agent.aiAssert(`dock栏磁盘目录下不再显示此smb目录${dir}`);
    console.log('成功卸载，dock栏磁盘目录下不再显示此smb目录');

    // 步骤2：重新挂载smb目录,dock栏磁盘目录下显示此smb目录
    console.log('步骤2：重新挂载smb目录');
    await agent.aiTap(`文件管理器窗口侧边栏${ip}`);
    await agent.aiDoubleClick(`${dir}`);
    await agent.aiTap('dock栏网络图标左侧树杈形状的磁盘图标', { deepThink: true });
    await agent.aiAssert(`dock栏磁盘目录下显示此smb目录${dir}`);
    console.log('成功挂载，dock栏磁盘目录下显示此smb目录');

    console.log('✅ 1813369用例测试完成');
  }, { timeout: 1200000, tags: ['1813369', 'level3', 'smoke', 'smb_ftp', 'DITT', 'huangtian'] });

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