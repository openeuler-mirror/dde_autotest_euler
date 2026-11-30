/**
 * 用例 PMSID: 1813459
 * 用例标题: [082]右键菜单-挂载smb目录下右键发送到桌面
 * 生成时间: 2026-07-03 10:00:00
 * 用例编写人： UT000649（黄甜）
 */

describe('1813459-右键菜单-挂载smb目录下右键发送到桌面', () => {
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

    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    await system.exec(`mkdir -p /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813459_test`);
    await system.exec(`touch /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813459_test/file1.txt`);
    await system.exec(`mkdir -p /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813459_test/folder1`);
    await system.exec(`touch /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813459_test/file2.txt`);
    await system.exec(`mkdir -p /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813459_test/folder2`);
  });

  test('1813459-右键菜单-挂载smb目录下右键发送到桌面', async ({ device, agent, uos, system, env }) => {
    console.log('=== 开始测试：1813459 ===');

    const ip = process.env.SMB_IP;
    console.log(`SMB服务器IP：${ip}`);

    console.log('smb目录挂载成功');
    await agent.aiDoubleClick('1813459_test');

    // 步骤1：选中单个文件夹-右键-点击发送到桌面
    console.log('步骤1：选中单个文件夹-右键-点击发送到桌面');
    await agent.aiRightClick('folder1');
    await agent.aiTap('发送到');
    await agent.aiTap('发送到桌面');
    await agent.aiTap('文件管理器侧边栏的桌面图标');
    await agent.aiAssert('桌面新增folder1快捷方式');
    console.log('桌面新增folder1文件夹快捷方式');

    // 步骤2：选中多个文件夹-右键-点击发送到桌面
    console.log('步骤2：选中多个文件夹-右键-点击发送到桌面');
    await agent.aiTap(`文件管理器菜单栏向左箭头的回退按钮`);
    await device.keyDown('Ctrl');
    await agent.aiTap('folder1');
    await agent.aiTap('folder2');
    await device.keyUp('Ctrl');
    await agent.aiRightClick('folder1');
    await agent.aiTap('发送到');
    await agent.aiTap('发送到桌面');
    await agent.aiTap('文件管理器侧边栏的桌面图标');
    await agent.aiAssert('桌面新增多个文件夹的快捷方式');
    console.log('桌面新增多个文件夹的快捷方式');

    // 步骤3：选中单个文件-右键-点击发送到桌面
    console.log('步骤3：选中单个文件-右键-点击发送到桌面');
    await agent.aiTap(`文件管理器菜单栏向左箭头的回退按钮`);
    await agent.aiRightClick('file1.txt');
    await agent.aiTap('发送到');
    await agent.aiTap('发送到桌面');
    await agent.aiTap('文件管理器侧边栏的桌面图标');
    await agent.aiAssert('桌面新增file1.txt快捷方式');
    console.log('桌面新增file1.txt文件快捷方式');

    // 步骤4：选中多个文件-右键-点击发送到桌面
    console.log('步骤4：选中多个文件-右键-点击发送到桌面');
    await agent.aiTap(`文件管理器菜单栏向左箭头的回退按钮`);
    await device.keyDown('Ctrl');
    await agent.aiTap('file1.txt');
    await agent.aiTap('file2.txt');
    await device.keyUp('Ctrl');
    await agent.aiRightClick('file1.txt');
    await agent.aiTap('发送到');
    await agent.aiTap('发送到桌面');
    await agent.aiTap('文件管理器侧边栏的桌面图标');
    await agent.aiAssert('桌面新增多个文件快捷方式');
    console.log('桌面新增多个文件快捷方式');

    // 步骤5：选中文件夹和文件-右键-点击发送到桌面
    console.log('步骤5：选中文件夹和文件-右键-点击发送到桌面');
    await agent.aiTap(`文件管理器菜单栏向左箭头的回退按钮`);
    await device.keyDown('Ctrl');
    await agent.aiTap('folder1');
    await agent.aiTap('file1.txt');
    await device.keyUp('Ctrl'); 
    await agent.aiRightClick('folder1');
    await agent.aiTap('发送到');
    await agent.aiTap('发送到桌面');
    await agent.aiTap('文件管理器侧边栏的桌面图标');
    await agent.aiAssert('桌面新增文件和文件夹的快捷方式');
    console.log('桌面新增文件和文件夹的快捷方式');

    console.log('✅ 1813459用例测试完成');
  }, { timeout: 1200000, tags: ['1813459', 'level3', 'smoke', 'smb_ftp', 'DITT', 'huangtian'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    await system.exec(`rm -rf /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813459_test`);
    
    const { cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system, 1);
    
    await system.exec('rm -f ~/Desktop/folder1* ~/Desktop/folder2* ~/Desktop/file1* ~/Desktop/file2*');
    await system.exec('killall dde-file-manager', 500);
    await uos.showDesktop();
  });
});