/**
 * 用例 PMSID: 1813457
 * 用例标题: [083]右键菜单-挂载smb目录下右键发送到U盘
 * 生成时间: 2026-07-08 10:00:00
 * 用例编写人： UT000649（黄甜）
 */

const testDir =`/media/${process.env.TEST_USERNAME}/${process.env.USB_FLASH}`;

describe('1813457-右键菜单-挂载smb目录下右键发送到U盘', () => {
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

    //格式化u盘
    await agent.aiScroll(`文件管理器侧边栏区域`,{direction:`down`,distance:10});
    await agent.aiRightClick(`文件管理器侧边栏的${process.env.USB_FLASH}磁盘`);
    await agent.aiTap("格式化");
    await agent.aiTap("类型右侧选择框");
    await agent.aiTap("vfat");
    await agent.aiTap("格式化");
    await agent.aiTap("继续");
    await agent.aiWaitFor("格式化成功");
    await agent.aiTap("完成");
    await agent.aiRightClick("vfat");
    await agent.aiTap("重命名");
    await device.typeText(`${process.env.USB_FLASH}`)
    await device.pressKey(`Enter`)
    await agent.aiAssert("侧边栏数据盘下方存在UOS文字");
    await agent.aiDoubleClick("UOS");

  });

  test('1813457-右键菜单-挂载smb目录下右键发送到U盘', async ({ device, agent, uos, system, env }) => {
    console.log('=== 开始测试：1813457 ===');

    const caseDir = process.env.TESTCASE_DIR;
    
    const { cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system);
    
    const { SmbMount } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await SmbMount(agent, system, device, 1);

    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    await system.exec(`mkdir -p /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813457_test`);
    await system.exec(`touch /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813457_test/file1.txt`);
    await system.exec(`mkdir -p /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813457_test/folder1`);
    await system.exec(`touch /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813457_test/file2.txt`);
    await system.exec(`mkdir -p /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813457_test/folder2`);

    const usbFlash = process.env.USB_FLASH;
    console.log(`SMB服务器IP：${ip}`);
    console.log(`U盘：${usbFlash}`);

    console.log('smb目录挂载成功');

    await agent.aiDoubleClick('1813457_test');

    console.log('步骤1：选中单个文件夹-右键-点击发送到');
    await agent.aiRightClick('folder1');
    await agent.aiTap('发送到');
    await agent.aiAssert(`发送到二级菜单存在${usbFlash}按钮`);
    await agent.aiTap(`${usbFlash}`);
    await agent.aiTap(`文件管理器侧边栏的${usbFlash}`);
    await agent.aiAssert(`外设${usbFlash}中存在folder1文件夹`);    
    console.log('外设中存在folder1文件夹');

    await system.exec(`rm -rf /media/$USER/${usbFlash}/folder*`);

    console.log('步骤2：选中多个文件夹-右键-点击发送到');
    await agent.aiTap(`文件管理器菜单栏向左箭头的回退按钮`);
    await device.keyDown('Ctrl');
    await agent.aiTap('folder1');
    await agent.aiTap('folder2');
    await device.keyUp('Ctrl');
    await agent.aiRightClick('folder1');
    await agent.aiTap('发送到');
    await agent.aiAssert(`发送到二级菜单存在${usbFlash}按钮`);
    await agent.aiTap(`${usbFlash}`);
    await agent.aiTap(`文件管理器侧边栏的${usbFlash}`);
    await agent.aiAssert(`外设${usbFlash}中存在folder1和folder2文件夹`);
    console.log('外设中存在folder1和folder2文件夹');  
    
    await system.exec(`rm -rf /media/$USER/${usbFlash}/folder*`);

    console.log('步骤3：选中单个文件-右键-点击发送到');
    await agent.aiTap(`文件管理器菜单栏向左箭头的回退按钮`);
    await agent.aiRightClick('file1.txt');
    await agent.aiTap('发送到');
    await agent.aiAssert(`发送到二级菜单存在${usbFlash}按钮`);
    await agent.aiTap(`${usbFlash}`);
    await agent.aiTap(`文件管理器侧边栏的${usbFlash}`);
    await agent.aiAssert(`外设${usbFlash}中存在file1.txt文件`);
    console.log('外设中存在file1.txt文件');
     
    await system.exec(`rm -rf /media/$USER/${usbFlash}/file*`);
    
    console.log('步骤4：选中多个文件-右键-点击发送到');
    await agent.aiTap(`文件管理器菜单栏向左箭头的回退按钮`);
    await device.keyDown('Ctrl');
    await agent.aiTap('file1.txt');
    await agent.aiTap('file2.txt');
    await device.keyUp('Ctrl');
    await agent.aiRightClick('file1.txt');
    await agent.aiTap('发送到');
    await agent.aiAssert(`发送到二级菜单存在${usbFlash}按钮`);
    await agent.aiTap(`${usbFlash}`);
    await agent.aiTap(`文件管理器侧边栏的${usbFlash}`);
    await agent.aiAssert(`外设${usbFlash}中存在file1.txt和file2.txt文件`);
    console.log('外设中存在file1.txt和file2.txt文件'); 
    
    await system.exec(`rm -rf /media/$USER/${usbFlash}/file*`);

    console.log('步骤5：选中文件和文件夹-右键-点击发送到');
    await agent.aiTap(`文件管理器菜单栏向左箭头的回退按钮`);
    await device.keyDown('Ctrl');
    await agent.aiTap('folder1');
    await agent.aiTap('file1.txt');
    await device.keyUp('Ctrl');
    await agent.aiRightClick('folder1');
    await agent.aiTap('发送到');
    await agent.aiAssert(`发送到二级菜单存在${usbFlash}按钮`);
    await agent.aiTap(`${usbFlash}`);
    await agent.aiTap(`文件管理器侧边栏的${usbFlash}`);
    await agent.aiAssert(`外设${usbFlash}中存在folder1和file1.txt文件`);
    console.log('外设中存在folder1和file1.txt文件'); 
    
    await system.exec(`rm -rf /media/$USER/${usbFlash}/folder* /media/$USER/${usbFlash}/file*`);

    console.log('✅ 1813457用例测试完成');
  }, { timeout: 1200000, tags: ['1813457', 'level3', 'smoke', 'smb_ftp', 'DITT', 'huangtian'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const ip = process.env.SMB_IP;
    const dir = process.env.SMB_DIR;
    const usbFlash = process.env.USB_FLASH;
    
    await system.exec(`rm -rf /media/$USER/smbmounts/smb-share:server=${ip},share=${dir}/1813457_test`);
    await system.exec(`rm -rf /media/$USER/${usbFlash}/folder1 /media/$USER/${usbFlash}/folder2 /media/$USER/${usbFlash}/file1.txt /media/$USER/${usbFlash}/file2.txt`);
    
    const { cleanSmbMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system, 1);

    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await uos.showDesktop();
  });
});