// @ts-nocheck

/**
 * 用例 PMSID: 1805645
 * 用例标题: [117]添加数据到回收站-ftp目录下快捷键delete删除文件/文件夹
 * 生成时间: 2026-08-07
 * 用例编写人: UT000649（黄甜）
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME;
const ip = process.env.FTP_IP;
describe('1805645-[117]添加数据到回收站-ftp目录下快捷键delete删除文件/文件夹', () => {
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

    const { cleanFtpMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanFtpMounts(agent, system, device);

    const { FtpMount } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await FtpMount(agent, system, device, 1);
    
    // 前置条件：在ftp目录下创建测试文件和文件夹
    console.log('创建测试文件和文件夹');
    await system.exec(`mkdir -p /run/user/1000/gvfs/ftp\\:host\\=${ip}/1805645`, 1000);
    await system.exec(`mkdir -p /run/user/1000/gvfs/ftp\\:host\\=${ip}/1805645-2`, 1000);
    await system.exec(`echo "1805645-2" > /run/user/1000/gvfs/ftp\\:host\\=${ip}/1805645-2.txt`, 1000);
    await system.exec(`echo "1805645" > /run/user/1000/gvfs/ftp\\:host\\=${ip}/1805645.txt`, 1000);
    await agent.aiRightClick('文件管理器空白区域');
    await agent.aiTap(`右键菜单中的刷新选项`);
  });

  test('1805645-[117]添加数据到回收站-ftp目录下快捷键delete删除文件/文件夹', async ({ device, agent, uos, system, env }) => {
    console.log(`FTP服务器IP：${ip}`);

    // 进入ftp目录
    console.log('进入ftp目录');
    await agent.aiTap(`侧边栏中的${ip}文本`);
    await agent.aiWaitFor('已进入ftp目录'); 

    // 步骤1：ftp目录下选中单个文件/文件夹-点击键盘delete键
    console.log('步骤1：选中单个文件，按delete键删除');
    await agent.aiTap('1805645.txt文件');
    await device.pressKey('Delete');
    await agent.aiWaitFor('无法将“1805645.txt”放到回收站，你要彻底删除吗？弹窗已显示');
    await agent.aiTap('彻底删除弹窗中的删除按钮');
    await agent.aiTap('1805645文件夹');
    await device.pressKey('Delete');
    await agent.aiWaitFor('无法将“1805645”放到回收站，你要彻底删除吗？弹窗已显示');
    await agent.aiTap('彻底删除弹窗中的删除按钮');
    // 预期1：响应彻底删除，回收站内无此文件    
    await agent.aiAssert('ftp目录下不再显示1805645.txt文件和1805645文件夹');
    await agent.aiTap('文件管理器窗口侧边栏菜单的回收站');
    await agent.aiAssert('回收站内无1805645.txt文件和1805645文件夹');
    console.log('步骤1完成：文件已彻底删除，回收站内无此文件');

    // 返回ftp目录
    await agent.aiTap(`侧边栏中的${ip}文本`);
    await agent.aiWaitFor('已进入ftp目录');

    // 步骤2：ftp目录下选中多个文件/文件夹-点击键盘delete键
    console.log('步骤2：选中多个文件和文件夹，按delete键删除');

    // 选中多个文件
      await device.keyDown('Ctrl');
    await agent.aiTap('1805645-2文件夹');
    await agent.aiTap('1805645-2.txt文件');
    await device.keyUp('Ctrl');
    await device.pressKey('Delete');
    await agent.aiWaitFor('无法将2项内容放到回收站，你要彻底删除吗？弹窗已显示');
    await agent.aiTap('彻底删除弹窗中的删除按钮');
    // 预期2：响应彻底删除，回收站内无此文件/文件夹
    await agent.aiAssert('ftp目录下不再显示1805645-2.txt文件和1805645-2文件夹');
    console.log('步骤2完成：多个文件已彻底删除');

    // 检查回收站
    await agent.aiTap('左侧边栏的回收站');
    await agent.aiWaitFor('回收站页面已显示');
    await agent.aiAssert('回收站内无1805645-2.txt文件和1805645-2文件夹');
    console.log('回收站内无此文件和文件夹');

    console.log('✅ 1805645用例测试完成');
  }, { timeout: 1200000, tags: ['1805645', 'level3', 'smoke', 'smb_ftp', 'DITT', 'huangtian'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 清理ftp目录下的残留测试文件
    const ip = process.env.FTP_IP;
    await system.exec(`rm -f /run/user/1000/gvfs/ftp\\:host\\=${ip}/1805645*`, 500);

    const { cleanFtpMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanFtpMounts(agent, system, device);
    await system.exec("kill -TERM $(pidof dde-file-manager)");
    await uos.showDesktop();
  });
});
