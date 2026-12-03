/**
 * 用例 PMSID: 1798993
 * 用例标题: 多次zip压缩包追加加密
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：zip 包（含 f1.txt）+ 两次待追加文件（各自不同密码）
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const FILE_C = 'f3.txt';
const ARCHIVE_NAME = 'app1.zip';
const PWD1 = 'pwd1';
const PWD2 = 'pwd2';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}' '${TEST_HOME}/Desktop/${FILE_C}' '${TEST_HOME}/Desktop/${ARCHIVE_NAME}'`);
    await system.exec('rm -rf /tmp/appx1 /tmp/appx2 /tmp/appx3');
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

// 追加加密：勾选使用密码 → 点击密码框聚焦 → 输入 → 视觉确认已输入（未确认则重试一次）
// 注意：不要在输入后盲目点击其他控件（易误触复选框取消勾选），以掩码显示与 CLI 校验为准
async function appendWithPassword(agent, device, pwd) {
  await agent.aiTap('使用密码前面的复选框');
  let ok = false;
  for (let i = 0; i < 2 && !ok; i++) {
    await agent.aiTap('密码输入框');
    await device.typeText(pwd);
    try {
      await agent.aiAssert('密码输入框中已显示密码掩码圆点或输入的密码字符');
      ok = true;
    } catch (e) {
      console.warn('密码输入未通过视觉确认，清空后重试');
      await device.pressKey('ctrl', 'a');
      await device.pressKey('Delete');
    }
  }
  if (!ok) console.warn('警告：密码输入未获视觉确认，继续执行（最终以 CLI 解密校验为准）');
  await agent.aiTap('确定');
}

describe('1798993-多次zip压缩包追加加密', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：zip 压缩包（含 f1.txt）+ 桌面待追加文件 f2.txt / f3.txt
    await system.exec(`head -c 102400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`head -c 102400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec(`head -c 102400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_C}'`);
    await system.exec('sync');
    const chk = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' | grep -c '${FILE_A}'`);
    if (!/^1/.test(String(chk?.stdout || '').trim())) throw new Error('前置失败：zip 压缩包创建无效');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798993-多次zip压缩包追加加密', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开 zip 压缩包
    console.log('===== 步骤 1: 打开 zip 压缩包 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${ARCHIVE_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ARCHIVE_NAME);
    await agent.aiTap('打开按钮');
    // 预期 1: 显示压缩包中文件
    await agent.aiAssert(`归档管理器列表显示压缩包中的${FILE_A}`);

    // 步骤 2: 第一次追加 f2.txt，使用密码 pwd1 加密
    console.log('===== 步骤 2: 第一次追加并用 pwd1 加密 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_B);
    await agent.aiTap('打开按钮');
    // 预期 2: 弹出追加提示框（将文件添加到当前压缩包），勾选“使用密码”并输入密码后确定加密
    await agent.aiWaitFor('弹出将文件添加到当前压缩包对话框，包含使用密码复选框');
    await appendWithPassword(agent, device, PWD1);
    await agent.aiWaitFor(`追加成功，列表显示${FILE_B}`);

    // 步骤 3: 第二次追加 f3.txt，使用不同密码 pwd2 加密
    console.log('===== 步骤 3: 第二次追加并用 pwd2 加密 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_C);
    await agent.aiTap('打开按钮');
    // 预期 3: 再次出现追加提示框；每次追加可使用不同密码加密追加的文件
    await agent.aiWaitFor('再次弹出将文件添加到当前压缩包对话框，包含使用密码复选框');
    await appendWithPassword(agent, device, PWD2);
    await agent.aiWaitFor(`追加成功，列表显示${FILE_C}`);

    // CLI 双验：不同文件各自可用对应密码解开（证明每次追加用了不同密码）
    console.log('===== 步骤 4: CLI 校验两个不同密码 =====');
    await agent.aiTap('窗口右上角关闭按钮:X');
    const g1 = await system.exec(`rm -rf /tmp/appx1 && 7z e -p${PWD1} -y -o/tmp/appx1 '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' '${FILE_B}' >/dev/null 2>&1 && test -f /tmp/appx1/${FILE_B} && echo ok || echo fail`);
    if (!/ok/.test(String(g1?.stdout || ''))) {
      const diag = await system.exec(`7z l -slt '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' 2>/dev/null | grep -E '^Path|^Encrypted' | head -8`);
      throw new Error(`断言失败：f2.txt 无法用 pwd1 解出，第一次加密无效。包内加密状态：${String(diag?.stdout || '（无法读取包信息）').replace(/\n/g, '; ')}`);
    }
    const b1 = await system.exec(`rm -rf /tmp/appx2 && 7z e -p${PWD2} -y -o/tmp/appx2 '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' '${FILE_B}' >/dev/null 2>&1 && echo exit0 || echo exitN`);
    if (/exit0/.test(String(b1?.stdout || ''))) throw new Error('断言失败：f2.txt 用 pwd2 竟然解出，密码不独立');
    const g2 = await system.exec(`rm -rf /tmp/appx3 && 7z e -p${PWD2} -y -o/tmp/appx3 '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' '${FILE_C}' >/dev/null 2>&1 && test -f /tmp/appx3/${FILE_C} && echo ok || echo fail`);
    if (!/ok/.test(String(g2?.stdout || ''))) throw new Error('断言失败：f3.txt 无法用 pwd2 解出，第二次加密无效');
  }, { timeout: 600000, tags: ['1798993', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
