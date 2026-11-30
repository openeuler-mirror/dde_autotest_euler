/**
 * 用例 PMSID: 1805333
 * 用例标题: 搜索地址前缀补全-手动输入完整地址访问共享文件
 * 生成时间: 2026-10-29 20:00:00
 * 用例编写人: UT005160(蓝雁玲)
 */

const caseDir = process.env.TESTCASE_DIR;

const smbIp = process.env.SMB_IP;
const smbDir = process.env.SMB_DIR;
const smbName = process.env.SMB_USERNAME;
const smbPwd = process.env.SMB_PASSWORD;

const ftpIp = process.env.FTP_IP;
const ftpUsername = process.env.FTP_USERNAME;
const ftpPassword = process.env.FTP_PASSWORD;

const sftpIp = process.env.SFTP_IP;
const sftpUsername = process.env.SFTP_USERNAME;
const sftpPassword = process.env.SFTP_PASSWORD;

describe('1805333-【搜索地址前缀补全】手动输入完整地址访问共享文件', () => {
  beforeAll(async ({ device, uos, system, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的环境清理');
    const { clearEnvironment,cleanSmbMounts, cleanSftpMounts, cleanFtpMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await uos.openApp("文件管理器", 3000, 20000, true);
    await clearEnvironment(system);
    await cleanSmbMounts(agent, system);
    await cleanFtpMounts(agent, system);
    await cleanSftpMounts(agent, system);
  });

  test('1805333-搜索地址前缀补全-手动输入完整地址访问共享文件', async ({ device, system, agent, uos }) => {

    // 公共函数：打开文件管理器并在搜索输入框输入完整地址后回车访问
    async function accessByFullAddress(address, assertText) {
      console.log(`===== 输入完整地址访问: ${address} =====`);
      await uos.openApp("文件管理器", 3000, 20000, true);
      await new Promise(resolve => setTimeout(resolve, 2000));
      // 打开搜索输入框（Ctrl+L 定位到地址/搜索栏）
      await device.pressKey('Ctrl', 'l');
      await device.pressKey('Ctrl', 'a');
      await device.pressKey('Delete');
      await device.typeText(address, true);
      await device.pressKey('Enter');
      await new Promise(resolve => setTimeout(resolve, 5000));
      await agent.aiDoubleClick(`${smbDir}`);
      // 若触发认证弹窗，输入凭据
      const needAuth = await agent.aiBoolean("看到'需要授权来访问'窗口");
      if (needAuth) {
        console.log('触发认证弹窗，输入凭据');
        await device.typeText(`${smbName}`);
        await device.pressKey('Tab');
        await device.pressKey('Tab');
        await device.typeText(`${smbPwd}`);
        await agent.aiTap("连接按钮");
        await new Promise(resolve => setTimeout(resolve, 3000));
      } else {
        console.log('未触发认证弹窗');
      }
      await agent.aiAssert(assertText);
    }

    // 步骤1：搜索输入框输入 smb://10.8.11.132 按 Enter 访问
    console.log('========== 步骤1：输入 smb 地址访问 ==========');
    await accessByFullAddress(`smb://${smbIp}`, `成功挂载并访问${smbDir}共享目录`);

    // 步骤2：搜索输入框输入 ftp://10.8.11.132 按 Enter 访问
    console.log('========== 步骤2：输入 ftp 地址访问 ==========');
    await device.pressKey('Ctrl', 'l');
    await device.pressKey('Ctrl', 'a');
    await device.pressKey('Delete');
    await device.typeText(`ftp://${ftpIp}`);
    await device.pressKey('Enter');
    await new Promise(resolve => setTimeout(resolve, 5000));
    const needFtpAuth = await agent.aiBoolean("出现需要认证窗口");
    if (needFtpAuth) {
      console.log('触发FTP认证弹窗，输入凭据');
      await device.typeText(`${ftpUsername}`);
      await device.pressKey('Tab');
      await device.typeText(`${ftpPassword}`);
      await agent.aiTap("连接按钮");
      await new Promise(resolve => setTimeout(resolve, 3000));
    } else {
      console.log('FTP未触发认证弹窗');
    }
    await agent.aiAssert(`成功挂载并访问ftp://${ftpIp}共享目录`);

    // 步骤3：搜索输入框输入 sftp://10.8.11.132 按 Enter 访问
    console.log('========== 步骤3：输入 sftp 地址访问 ==========');
    await device.pressKey('Ctrl', 'l');
    await device.pressKey('Ctrl', 'a');
    await device.pressKey('Delete');
    await device.typeText(`sftp://${sftpIp}`);
    await device.pressKey('Enter');
    await new Promise(resolve => setTimeout(resolve, 5000));
    const needSftpAuth = await agent.aiBoolean("出现需要认证窗口");
    if (needSftpAuth) {
      console.log('触发SFTP认证弹窗，输入凭据');
      await device.typeText(`${sftpUsername}`);
      await device.pressKey('Tab');
      await device.typeText(`${sftpPassword}`);
      await agent.aiTap("连接按钮");
      await new Promise(resolve => setTimeout(resolve, 3000));
    } else {
      console.log('SFTP未触发认证弹窗');
    }
    await agent.aiAssert(`成功挂载并访问sftp://${sftpIp}共享目录`);
    await device.pressKey('Alt', 'F4');

  }, { timeout: 1800000, tags: ['1805333', 'level2', 'smoke','searchs','2500u1', 'DITT', 'lanyanling'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ device, system, agent, uos }) => {
    console.log('5. afterAll: 清理测试套件，卸载所有共享挂载');
    // 清理所有挂载
    const { cleanSmbMounts, cleanFtpMounts, cleanSftpMounts } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await cleanSmbMounts(agent, system);
    await cleanFtpMounts(agent, system);
    await cleanSftpMounts(agent, system);
    // 关闭所有文件管理器窗口
    await system.exec("kill -TERM $(pidof dde-file-manager)");
  });
});