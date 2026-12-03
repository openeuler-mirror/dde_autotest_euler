/**
 * 用例 PMSID: 1799169
 * 用例标题: 设置-压缩后删除原来的文件4
 * 生成时间: 2026-11-24 21:05:00
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 应用配置目录（删除即恢复首次打开默认状态）
const APP_CONF_DIR = `${TEST_HOME}/.config/deepin/deepin-compressor`;
// 测试数据集中放顶部
const FILE_A = 'f1.txt';
const ZIP_NAME = 'f1.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -rf '${APP_CONF_DIR}'`);
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799169-设置-压缩后删除原来的文件4', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建一个测试文件（内容≥200KB，规避应用压缩极小文件内容清零的缺陷）
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799169-设置-压缩后删除原来的文件4', async ({ device, uos, agent, system }) => {
    // 步骤 1: 勾选"压缩后删除原来的文件"
    console.log('===== 步骤 1: 勾选压缩后删除原来的文件 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('右上角主菜单');
    await agent.aiTap('设置');
    await agent.aiWaitFor('显示设置窗口');
    await agent.aiTap('压缩后删除原来的文件前面的复选框');
    await agent.aiAssert('压缩后删除原来的文件复选框显示已勾选');
    await agent.aiTap('设置窗口右上角关闭按钮:X');

    // 步骤 2: 压缩一个文件
    console.log('===== 步骤 2: 压缩一个文件 =====');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`压缩列表中显示${FILE_A}`);
    await agent.aiTap('下一步');
    await agent.aiTap('压缩按钮');
    await agent.aiAssert('显示压缩成功界面');

    // 预期 2: 压缩成功后，原文件被删除
    console.log('===== 预期: 原文件被删除 =====');
    // CLI 判据：压缩包生成且原文件被删除
    let ok = false;
    for (let i = 0; i < 5; i++) {
      const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${ZIP_NAME}' && echo exists || echo missing`);
      if (/exists/.test(String(chk?.stdout || ''))) { ok = true; break; }
      await system.exec('sleep 2');
    }
    if (!ok) throw new Error('断言失败：压缩包未生成');
    const src = await system.exec(`test -f '${TEST_HOME}/Desktop/${FILE_A}' && echo exists || echo missing`);
    if (/exists/.test(String(src?.stdout || ''))) throw new Error('断言失败：原文件未被删除');
  }, { timeout: 600000, tags: ['1799169', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
