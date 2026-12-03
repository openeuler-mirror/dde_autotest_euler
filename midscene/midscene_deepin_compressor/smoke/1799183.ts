/**
 * 用例 PMSID: 1799183
 * 用例标题: zip压缩支持中文密码2
 * 生成时间: 2026-11-24 21:05:00
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：非中文密码（数字+字母+符号）
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const PASSWORD = 'Ab@123';
const ZIP_NAME = 'encpwd2.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${ZIP_NAME.replace(/\.zip$/, '')}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799183-zip压缩支持中文密码2', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799183-zip压缩支持中文密码2', async ({ device, uos, agent, system }) => {
    // 步骤 1: 压缩一些文件，选择zip格式
    console.log('===== 步骤 1: 添加文件并压缩 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_B);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`压缩列表中显示${FILE_A}和${FILE_B}`);
    await agent.aiTap(FILE_A);
    await device.pressKey('ctrl', 'a');
    await agent.aiTap('下一步');
    // 设置压缩包名称，避免依赖默认名
    await agent.aiTap('文件名输入框');
    await device.pressKey('ctrl', 'a');
    await device.typeText(ZIP_NAME.replace(/\.zip$/, ''));

    // 步骤 2: 开启加密功能，输入非中文作为密码
    console.log('===== 步骤 2: 设置非中文密码 =====');
    await agent.aiTap('高级选项右侧的按钮');
    await agent.aiScroll('高级选项', { direction: 'down', distance: 5 });
    await agent.aiTap('加密文件下方的输入框');
    await device.typeText(PASSWORD);
    // 注：不做掩码点数量断言（AI 计数掩码点不可靠），密码有效性由后续 CLI 双验与解压流程验证
    await agent.aiTap('压缩按钮');
    // 预期 2.1: 压缩成功
    await agent.aiAssert('显示压缩成功界面');
    // CLI 判据：压缩包生成；正确密码可校验通过、错误密码校验失败（加密有效性双验）
    let ok = false;
    for (let i = 0; i < 5; i++) {
      const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${ZIP_NAME}' && echo exists || echo missing`);
      if (/exists/.test(String(chk?.stdout || ''))) { ok = true; break; }
      await system.exec('sleep 2');
    }
    if (!ok) throw new Error('断言失败：加密压缩包未生成');
    const good = await system.exec(`7z t -p'${PASSWORD}' '${TEST_HOME}/Desktop/${ZIP_NAME}' >/dev/null 2>&1 && echo ok || echo bad`);
    if (!/ok/.test(String(good?.stdout || ''))) throw new Error('断言失败：正确密码校验未通过');
    const bad = await system.exec(`7z t -p'wrongpwd' '${TEST_HOME}/Desktop/${ZIP_NAME}' >/dev/null 2>&1 && echo ok || echo bad`);
    if (/ok/.test(String(bad?.stdout || ''))) throw new Error('断言失败：错误密码竟然校验通过，说明未加密');

    // 预期 2.2: 输入正确密码提示解压成功
    console.log('===== 步骤 3: 正确密码解压 =====');
    await agent.aiTap('返回');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面');
    await agent.aiTap('解压');
    await agent.aiAssert('显示解压密码输入弹窗');
    await device.typeText(PASSWORD);
    await agent.aiTap('确定');
    await agent.aiAssert('显示解压成功界面');
    // CLI 判据：解压出的文件存在
    const ext = await system.exec(`find '${TEST_HOME}/Desktop/${ZIP_NAME.replace(/\.zip$/, '')}' -name '${FILE_A}' | head -1`);
    if (!String(ext?.stdout || '').trim()) throw new Error('断言失败：正确密码解压后文件缺失');

    // 预期 2.3: 输入错误密码会再次弹出解密窗口
    // 注：同一应用会话内再次解压同一压缩包时密码被会话缓存，需先重启应用清除缓存，才能再次弹出解密窗口
    console.log('===== 步骤 4: 重启应用后错误密码解压 =====');
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec('sleep 2');
    // 删除首次解压产物，避免再次解压时先弹出"文件已存在"冲突对话框而非密码输入框
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${ZIP_NAME.replace(/\.zip$/, '')}'`);
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiTap('解压');
    await agent.aiAssert('显示解压密码输入弹窗');
    await device.typeText('wrongpwd');
    await agent.aiTap('确定');
    // 实际行为：错误密码弹出"解压失败"提示窗口（解压密码错误，请重试），提供重试/返回按钮
    await agent.aiAssert('显示解压失败提示窗口，提示解压密码错误请重试');
    // 实际行为：点击重试后返回解压预览窗口，再次点击解压可重新弹出密码输入弹窗（对应预期"再次弹出解密窗口，用户可再次输入密码"）
    await agent.aiTap('解压失败提示窗口中的重试按钮');
    await agent.aiAssert('归档管理器显示压缩包文件列表预览界面');
    await agent.aiTap('解压');
    await agent.aiAssert('再次弹出解压密码输入弹窗');
  }, { timeout: 900000, tags: ['1799183', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
