/**
 * 用例 PMSID: 1799117
 * 用例标题: 异常情况-追加的压缩包是其自身
 * 生成时间: 2026-11-25 10:55:00
 * 用例编写人: UT002411(胡戬)
 *
 * 说明: 实测追加自身时提示文案为"无法将压缩文件添加到自身"（确定按钮），
 * PMS 写"您无法将归档文件添加到自身"/"关闭"按钮，按实际 UI 适配；
 * 另实测点"打开"后应用先弹"将文件添加到当前压缩包"确认框，需点"确定"。
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_A = 'f1.txt';
const ZIP_NAME = 'selfadd.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799117-异常情况-追加的压缩包是其自身', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：存在压缩包A
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799117-异常情况-追加的压缩包是其自身', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开压缩包A
    console.log('===== 步骤 1: 打开压缩包A =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面');
    await agent.aiAssert(`文件列表中显示${FILE_A}`);

    // 步骤 2: 通过"+"追加压缩包A自身
    console.log('===== 步骤 2: 追加压缩包自身 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    // 实测：点打开后应用先弹"将文件添加到当前压缩包"确认框，点确定后才会触发自身校验
    await agent.aiWaitFor('弹出将文件添加到当前压缩包的确认对话框');
    await agent.aiTap('对话框中的确定按钮');

    // 预期 2: 提示无法将压缩包添加到自身。实测文案为"无法将压缩文件添加到自身"，
    // 按钮为"确定"（PMS 写"您无法将归档文件添加到自身"/"关闭"按钮，按实际 UI 适配）
    console.log('===== 预期: 提示无法添加自身 =====');
    await agent.aiWaitFor('弹出提示框，提示无法将压缩文件添加到自身');
    await agent.aiTap('提示框中的确定按钮');
    await agent.aiAssert('归档管理器显示压缩包文件列表界面');

    // CLI 判据：压缩包内容未被破坏，仍只包含原文件（只匹配清单条目行，
    // 避免误匹配 unzip -l 输出的 "Archive: ...selfadd.zip" 头行）
    const lst = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    const out = String(lst?.stdout || '');
    const entryLines = out.split('\n').filter((l) => /\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}\s/.test(l));
    if (!entryLines.some((l) => l.trimEnd().endsWith(FILE_A))) throw new Error('断言失败：压缩包内容被破坏');
    if (entryLines.some((l) => l.trimEnd().endsWith(ZIP_NAME))) throw new Error('断言失败：压缩包被添加到了自身');
  }, { timeout: 600000, tags: ['1799117', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
