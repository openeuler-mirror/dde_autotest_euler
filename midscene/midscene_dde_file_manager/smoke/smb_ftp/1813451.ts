/**
 * 用例 PMSID: 1813451
 * 用例标题: 【SMB】添加到smb内-复制/剪切/拖拽文件/文件夹到挂载smb目录下
 * 生成时间: 2026-07-03 10:00:00
 * 用例编写人： UT000649（黄甜）
 */

describe('1813451-添加到smb内-复制/剪切/拖拽文件/文件夹到挂载smb目录下', () => {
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
    const caseDir = process.env.TESTCASE_DIR;
    
    const { cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system);
    
    const { SmbMount } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await SmbMount(agent, system, device, 1);
    
    await system.exec('mkdir -p ~/Desktop/1813451_copy');
    await system.exec('mkdir -p ~/Desktop/1813451_drag');
    await system.exec('mkdir -p ~/Desktop/1813451_cut');
    await system.exec('touch ~/Desktop/1813451_copy.txt');
    await system.exec('touch ~/Desktop/1813451_drag.txt');
    await system.exec('touch ~/Desktop/1813451_cut.txt');
  });

  test('1813451-添加到smb内-复制/剪切/拖拽文件/文件夹到挂载smb目录下', async ({ device, agent, uos, system, env }) => {
    console.log('=== 开始测试：1813451 ===');

    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    console.log(`SMB服务器IP：${ip}`);

    console.log('smb目录挂载成功');

    // 步骤1：打开文件管理器-点击搜索-输入smb://IP地址，如smb://10.8.13.67--点击任一文件夹
    console.log('步骤1：打开文件管理器-点击搜索-输入smb://IP地址');
    await agent.aiAssert(`文件管理器左侧边栏显示${ip}`);
    console.log('成功挂载smb目录');

    // 步骤2：在桌面选择任意文件/文件夹复制/剪切/拖拽到挂载smb目录下
    console.log('步骤2：复制文件/文件夹到smb目录');
    await agent.aiTap('文件管理器侧边栏的桌面图标');
    await device.keyDown('Ctrl');
    await agent.aiTap('1813451_copy.txt');
    await agent.aiTap('1813451_copy');
    await device.keyUp('Ctrl');
    await agent.aiRightClick('1813451_copy.txt文件图标');
    await agent.aiWaitFor("出现复制文本"); 
    await agent.aiTap('复制');

    await agent.aiTap(`文件管理器左侧边栏${ip}`);
    await agent.aiDoubleClick(`${dir}`);
    await agent.aiRightClick('文件管理器窗口空白处');
    await agent.aiTap('粘贴');
    await agent.aiAssert('smb目录存在1813451_copy.txt、1813451_copy');
    console.log('成功复制文件到smb目录'); 

    console.log('步骤3：剪切文件/文件夹到smb目录');
    await agent.aiTap('文件管理器侧边栏的桌面图标');
    await device.keyDown('Ctrl');
    await agent.aiTap('1813451_cut.txt');
    await agent.aiTap('1813451_cut');
    await device.keyUp('Ctrl');
    await agent.aiRightClick('1813451_cut.txt');
    await agent.aiTap('剪切');

    await agent.aiTap(`文件管理器左侧边栏${ip}`);
    await agent.aiDoubleClick(`${dir}`);
    await agent.aiRightClick('文件管理器窗口空白处');
    await agent.aiTap('粘贴');
    await agent.aiAssert('smb目录存在1813451_cut.txt、1813451_cut');
    console.log('成功复制文件夹到smb目录');

    console.log('步骤4：拖拽文件到smb目录');    
    await agent.aiTap('文件管理器窗口右上角还原按钮');
    await agent.aiTap('文件管理器窗口空白处');
    await agent.aiDrag('桌面的1813451_drag文件夹', '文件管理器窗口内空白处');
    await agent.aiTap('文件管理器窗口空白处');
    await agent.aiTap('桌面空白处');
    await agent.aiDrag('桌面的1813451_drag.txt文件', '文件管理器窗口内空白处');
    await agent.aiAssert('smb目录存在1813451_drag.txt、1813451_drag');
    console.log('成功拖拽文件到smb目录');

    console.log('✅ 1813451用例测试完成');
  }, { timeout: 1200000, tags: ['1813451', 'level3', 'smoke', 'smb_ftp', 'DITT', 'huangtian'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    
    await system.exec('rm -rf ~/Desktop/1813451*');
    await system.exec(`rm -rf /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813451*`);
    
    const { cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system, 1);
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await uos.showDesktop();
  });
});