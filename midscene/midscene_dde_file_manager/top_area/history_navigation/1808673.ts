/**
 * 用例 PMSID: 1808673
 * 用例标题: 【复制远程路径】smb服务器使用非默认端口，复制粘贴smb远程路径，检查smb路径地址
 * 生成时间: 2026-11-16
 * 用例编写人: UT000686(李双双)
 * 参考: top_area/history_navigation/1808675.ts（smb挂载/复制路径/剪贴板断言）、1808663.ts
 * 追溯: PMS 1808673 步骤1-5 与期望1-5
 * 前置实现说明: 用例原文要求在smb服务器修改/etc/samba/smb.conf添加smb ports=1390；
 *              自动化以本机隔离smbd实例（临时配置，端口1390，guest共享）等价实现，
 *              不修改/etc/samba/smb.conf、不影响系统smbd服务，afterAll清理实例与临时目录
 */
const caseDir = process.env.TESTCASE_DIR;
const SMB_HOST = '127.0.0.1';
const SMB_PORT = '1390';
const SHARE_NAME = 'share1808673';
const SMB_URL = `smb://${SMB_HOST}:${SMB_PORT}/${SHARE_NAME}`;
const WORKDIR = '/tmp/smbd_1808673';
const CONF_FILE = `${WORKDIR}/smb.conf`;
const PASSWD = process.env.TEST_PASSWORD;
// shell 安全转义后的 sudo 密码（用于 umount 提权清理）
const escPass = String(PASSWD || '').replace(/'/g, `'\\''`);

// 启动本机隔离smbd实例（端口1390，guest共享），返回是否启动成功
async function startTempSmbd(system) {
  const esc = (s) => String(s).replace(/'/g, `'\\''`);
  const user = process.env.TEST_USERNAME;
  console.log('前置：清理1390端口残留进程与陈旧CIFS挂载（旧挂载残留会导致文管显示"文件已被移动或删除"）');
  await system.exec(`fuser -k ${SMB_PORT}/tcp 2>/dev/null || true`, 10000);
  await system.exec(`mount | grep '/media/' | grep -i 'smbmounts' | grep -oE '//[^ ]+' | while read m; do echo '${escPass}' | sudo -S umount "$m" 2>/dev/null || true; done`, 20000);
  await new Promise(resolve => setTimeout(resolve, 1000));
  console.log('前置：准备临时smbd工作目录与配置（端口1390）');
  await system.exec(`rm -rf '${esc(WORKDIR)}'`, 10000);
  // 注意：路径带引号时花括号不会展开，必须逐个显式创建子目录
  await system.exec(`mkdir -p '${esc(WORKDIR)}/locks' '${esc(WORKDIR)}/state' '${esc(WORKDIR)}/cache' '${esc(WORKDIR)}/run' '${esc(WORKDIR)}/private' '${esc(WORKDIR)}/usershares' '${esc(WORKDIR)}/ncalrpc' '${esc(WORKDIR)}/share' && echo portmarker > '${esc(WORKDIR)}/share/port_1808673.txt'`, 10000);
  const conf = [
    '[global]',
    'workgroup = WORKGROUP',
    'server string = smbd-1808673',
    `smb ports = ${SMB_PORT}`,
    'map to guest = Bad User',
    `log file = ${WORKDIR}/log.%m`,
    'log level = 1',
    'max log size = 1000',
    `lock directory = ${WORKDIR}/locks`,
    `state directory = ${WORKDIR}/state`,
    `cache directory = ${WORKDIR}/cache`,
    `pid directory = ${WORKDIR}/run`,
    `private dir = ${WORKDIR}/private`,
    `smb passwd file = ${WORKDIR}/private/smbpasswd`,
    `usershare path = ${WORKDIR}/usershares`,
    `guest account = ${user}`,
    `ncalrpc dir = ${WORKDIR}/ncalrpc`,
    '',
    `[${SHARE_NAME}]`,
    `path = ${WORKDIR}/share`,
    'guest ok = yes',
    'read only = no',
    'browseable = yes',
    `force user = ${user}`,
  ].join('\n');
  await system.exec(`printf '%s\n' '${esc(conf)}' > '${esc(CONF_FILE)}'`, 10000);
  console.log('前置：启动临时smbd实例（3次启动尝试，每次带端口轮询+功能校验）');
  const waitPort = async () => {
    for (let i = 0; i < 10; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const pc = await system.exec(`ss -tln 2>/dev/null | grep -c ':${SMB_PORT} ' || true`, 10000);
      if (parseInt(((pc && pc.stdout) || '0').trim(), 10) > 0) return true;
    }
    return false;
  };
  let listening = false;
  for (let attempt = 1; attempt <= 3 && !listening; attempt++) {
    console.log(`临时smbd启动尝试第${attempt}次`);
    await system.exec(`fuser -k ${SMB_PORT}/tcp 2>/dev/null || true`, 10000);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec(`rm -f '${esc(WORKDIR)}/run/smbd.pid'`, 5000);
    await system.exec(`smbd -s '${esc(CONF_FILE)}' -D --no-process-group -l '${esc(WORKDIR)}'`, 15000);
    listening = await waitPort();
    if (!listening) {
      const lg = await system.exec(`tail -4 '${esc(WORKDIR)}/log.smbd' 2>/dev/null || echo NO_LOG`, 10000);
      console.log(`第${attempt}次启动未监听，smbd日志尾部: ${String((lg && lg.stdout) || '').split('\n').join(' | ')}`);
    }
  }
  assertTrue(listening, `临时smbd未监听端口${SMB_PORT}，前置搭建失败`);
  console.log(`前置：临时smbd已监听端口${SMB_PORT}`);
  // 功能性预检：guest 会话可列出共享内容（连接重置等问题在此尽早暴露）
  const smbCheck = await system.exec(`smbclient //${SMB_HOST}/${SHARE_NAME} -N -p ${SMB_PORT} -c ls 2>&1 | head -3`, 20000);
  const smbOut = `${(smbCheck && smbCheck.stdout) || ''}`;
  console.log(`前置smbclient预检: ${smbOut.split('\n').join(' | ')}`);
  assertTrue(smbOut.includes('port_1808673.txt'), '临时smbd功能性预检失败（smbclient 无法列出共享内容）');
}

// 停止临时smbd实例（按pid文件，不触碰系统smbd）
async function stopTempSmbd(system) {
  const esc = (s) => String(s).replace(/'/g, `'\\''`);
  // 先卸载对应的CIFS挂载再杀服务器，避免死挂载残留影响后续运行
  await system.exec(`mount | grep -i 'smbmounts' | grep -i '${SHARE_NAME}' | grep -oE '//[^ ]+' | while read m; do echo '${escPass}' | sudo -S umount "$m" 2>/dev/null || true; done`, 30000);
  await system.exec(`test -f '${esc(WORKDIR)}/run/smbd.pid' && kill $(cat '${esc(WORKDIR)}/run/smbd.pid') 2>/dev/null; true`, 10000);
  // 按端口清理孤立子进程（父进程被杀后 per-connection 子进程可能残留并占用端口）
  await system.exec(`fuser -k ${SMB_PORT}/tcp 2>/dev/null || true`, 10000);
  await system.exec(`rm -rf '${esc(WORKDIR)}'`, 10000);
}

describe('1808673-【复制远程路径】smb非默认端口复制粘贴smb远程路径', () => {
  let common = null;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    common = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await common.closeFileManager(system);
    await common.clearEnvironment(system);
    // 前置1/2：搭建非默认端口(1390)的smb服务
    await startTempSmbd(system);
  });

  beforeEach(async ({ device, uos, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await common.closeFileManager(system);
    // 清理本机残留的1390挂载（gio mount -u 对内核CIFS挂载无效，需umount兜底）
    await system.exec(`gio mount -u '${SMB_URL}' 2>/dev/null || true`, 10000);
    await system.exec(`mount | grep -i 'smbmounts' | grep -i '${SHARE_NAME}' | grep -oE '//[^ ]+' | while read m; do echo '${escPass}' | sudo -S umount "$m" 2>/dev/null || true; done`, 15000);
    await uos.showDesktop();
    await uos.openApp('文本编辑器', { maximizeWindow: true });
    await agent.aiWaitFor('文本编辑器界面已显示', { timeoutMs: 20000 });
    await agent.aiTap('右上角最小化按钮');
    await uos.openApp('文件管理器', { maximizeWindow: true });
    await agent.aiWaitFor('文件管理器界面已显示', { timeoutMs: 30000 });
  });

  test('1808673-【复制远程路径】smb非默认端口复制粘贴smb远程路径', async ({ device, agent, uos, system }) => {
    // 步骤1：在文管中输入smb地址 smb://127.0.0.1:1390/share1808673
    console.log('===== 步骤1：地址栏输入非默认端口smb地址并打开 =====');
    // 对齐成功探针节奏：ctrl+l 后紧凑完成全选-输入-回车，避免编辑态超时回落（不做中间模型校验）
    await device.pressKey('ctrl+l');
    await new Promise(resolve => setTimeout(resolve, 800));
    await device.pressKey('ctrl+a');
    await device.typeText(SMB_URL, true);
    await new Promise(resolve => setTimeout(resolve, 500));
    await device.pressKey('enter');
    // 匿名连接（临时smbd为guest共享；凭据可能已被gvfs会话记住，弹窗出现才处理）
    const hasAuth = await agent.aiBoolean('当前界面出现需要授权来访问的账号密码认证弹窗');
    if (hasAuth) {
      await agent.aiTap('认证弹窗中的匿名选项');
      await new Promise(resolve => setTimeout(resolve, 1000));
      await agent.aiTap('认证弹窗中的连接按钮');
    }
    // 期望1：打开正常（共享内容可见；V25 地址栏为面包屑分段显示，完整带端口路径的显示在步骤2"编辑地址"中验证）
    await new Promise(resolve => setTimeout(resolve, 6000));
    let contentVisible = await agent.aiBoolean('文件列表中存在文件名以port_1808673开头的txt文件');
    if (!contentVisible) {
      // 诊断转储：gvfs挂载状态/端口状态/smbd日志
      const diag1 = await system.exec(`gio mount -l 2>/dev/null | grep -i smb || echo NO_SMB_MOUNT`, 10000);
      const diag2 = await system.exec(`ss -tln 2>/dev/null | grep -c ':${SMB_PORT} ' || true`, 10000);
      const diag3 = await system.exec(`tail -6 '${WORKDIR}/log.smbd' 2>/dev/null || echo NO_LOG`, 10000);
      console.log(`DIAG mounts=${String((diag1 && diag1.stdout) || '').split('\n').join(' | ')} port=${String((diag2 && diag2.stdout) || '').trim()} smbdlog=${String((diag3 && diag3.stdout) || '').split('\n').join(' | ')}`);
      // 挂载失败静默回首页时重试一次输入
      console.log('第一次打开未成功，重试输入smb地址');
      await device.pressKey('ctrl+l');
      await new Promise(resolve => setTimeout(resolve, 800));
      await device.pressKey('ctrl+a');
      await device.typeText(SMB_URL, true);
      await new Promise(resolve => setTimeout(resolve, 500));
      await device.pressKey('enter');
      await new Promise(resolve => setTimeout(resolve, 6000));
      const hasAuth2 = await agent.aiBoolean('当前界面出现需要授权来访问的账号密码认证弹窗');
      if (hasAuth2) {
        await agent.aiTap('认证弹窗中的匿名选项');
        await new Promise(resolve => setTimeout(resolve, 1000));
        await agent.aiTap('认证弹窗中的连接按钮');
      }
      await agent.aiWaitFor('文件列表中存在文件名以port_1808673开头的txt文件', { timeoutMs: 60000 });
    }
    await agent.aiAssert('地址栏显示share1808673且共享目录内容已打开（存在port_1808673开头的txt文件）');
    console.log('期望1通过：smb地址打开正常');

    // 步骤2：选中文管顶部smb地址，鼠标右键编辑地址
    console.log('===== 步骤2：右键地址栏选择编辑地址 =====');
    await agent.aiRightClick('文件管理器顶部地址栏中的smb地址');
    await agent.aiWaitFor('地址栏右键菜单已弹出', { timeoutMs: 10000 });
    await agent.aiTap('地址栏右键菜单中的编辑地址');
    await agent.aiWaitFor('地址栏已进入可编辑状态并显示完整smb路径', { timeoutMs: 10000 });
    // 期望2：编辑地址显示 smb://ip:xxxx/xxx:1390，显示端口号
    await agent.aiAssert('地址栏编辑状态显示的路径为smb://127.0.0.1:1390/share1808673，包含端口号1390');
    console.log('期望2通过：编辑地址显示端口号');

    // 步骤3：将smb路径复制粘贴到文本编辑器中
    console.log('===== 步骤3：编辑态复制路径并粘贴到文本编辑器 =====');
    await device.pressKey('ctrl+a');
    await device.pressKey('ctrl+c');
    await agent.aiTap('任务栏上的文本编辑器');
    await agent.aiWaitFor('文本编辑器窗口已显示', { timeoutMs: 15000 });
    await device.pressKey('ctrl+v');
    // 期望3：粘贴路径显示 smb://ip:xxxx/xxx:1390，显示端口号
    await agent.aiAssert('文本编辑器中显示smb://127.0.0.1:1390/share1808673，包含端口号1390');
    console.log('期望3通过：粘贴路径显示端口号');
    // 清空编辑器内容，为步骤5准备
    await device.pressKey('ctrl+a');
    await device.pressKey('Delete');

    // 步骤4：选中文管顶部smb地址，鼠标右键复制地址
    console.log('===== 步骤4：右键地址栏选择复制地址 =====');
    await agent.aiTap('任务栏上的文件管理器');
    await agent.aiWaitFor('文件管理器窗口已显示', { timeoutMs: 15000 });
    await agent.aiRightClick('文件管理器顶部地址栏中的smb地址');
    await agent.aiWaitFor('地址栏右键菜单已弹出', { timeoutMs: 10000 });
    // 期望4：复制正常（V25 地址栏右键菜单该项文案为"复制路径"，对应用例原文"复制地址"）
    await agent.aiAssert('地址栏右键菜单中包含复制路径选项');
    await agent.aiTap('地址栏右键菜单中的复制路径');
    console.log('期望4通过：复制地址成功');

    // 步骤5：将smb路径粘贴到文本编辑器中
    console.log('===== 步骤5：粘贴复制地址结果到文本编辑器 =====');
    await agent.aiTap('任务栏上的文本编辑器');
    await agent.aiWaitFor('文本编辑器窗口已显示', { timeoutMs: 15000 });
    await device.pressKey('ctrl+v');
    // 期望5：粘贴路径显示 smb://ip:xxxx/xxx:1390，显示端口号
    await agent.aiAssert('文本编辑器中显示smb://127.0.0.1:1390/share1808673，包含端口号1390');
    console.log('期望5通过：粘贴路径显示端口号');

    console.log('===== 测试全部通过 =====');
  }, { timeout: 1200000, tags: ['1808673', 'level3', 'history_navigation', 'DITT', 'lishuangshuang'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('Esc');
    // 卸载1390挂载并关闭文本编辑器
    await system.exec(`gio mount -u '${SMB_URL}' 2>/dev/null || true`, 10000);
    await system.exec('killall deepin-editor 2>/dev/null; true', 10000);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 停止临时smbd实例并清理临时目录
    await stopTempSmbd(system);
    await common.closeFileManager(system);
    await common.clearEnvironment(system);
    await uos.showDesktop();
  });
});
