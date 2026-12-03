/**
 * 用例 PMSID: 1799195
 * 用例标题: 压缩包名称长度测试
 * 生成时间: 2026-11-24 21:05:00
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：200 字符长名称（字母+数字混合，ext4 单文件名上限 255 字节，200+.zip 安全）
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const NAME_PREFIX = 'lenchk195';
const NAME = NAME_PREFIX + 'z9'.repeat(100).slice(0, 200 - NAME_PREFIX.length);

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec(`find '${TEST_HOME}/Desktop' -maxdepth 1 -name '${NAME_PREFIX}*.zip' -delete`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799195-压缩包名称长度测试', () => {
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

  test('1799195-压缩包名称长度测试', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加多个文件到应用窗口
    console.log('===== 步骤 1: 添加多个文件 =====');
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

    // 步骤 2: 点击下一步
    console.log('===== 步骤 2: 点击下一步 =====');
    await agent.aiTap(FILE_A);
    await device.pressKey('ctrl', 'a');
    await agent.aiTap('下一步');

    // 步骤 3: 输入支持的最长字符作为文件名
    console.log('===== 步骤 3: 输入最长字符文件名 =====');
    await agent.aiTap('文件名输入框');
    await device.pressKey('ctrl', 'a');
    await device.typeText(NAME);
    // 注：文件名输入框有最大长度限制，超长输入时可见部分为尾部字符，不做输入内容视觉断言，以压缩结果 CLI 判据为准

    // 步骤 4: 点击压缩按钮
    console.log('===== 步骤 4: 压缩 =====');
    await agent.aiTap('压缩按钮');
    // 预期 4: 可以确认创建压缩文件
    await agent.aiAssert('显示压缩成功界面');
    // CLI 判据：长名称压缩包已生成（名称前缀匹配，兼容应用对超长名的截断）
    let found = '';
    for (let i = 0; i < 5; i++) {
      const chk = await system.exec(`find '${TEST_HOME}/Desktop' -maxdepth 1 -name '${NAME_PREFIX}*.zip' | head -1`);
      found = String(chk?.stdout || '').trim();
      if (found) break;
      await system.exec('sleep 2');
    }
    if (!found) throw new Error('断言失败：长名称压缩包未生成');
    // CLI 判据：压缩包内包含全部文件
    const lst = await system.exec(`unzip -l '${found}'`);
    const out = String(lst?.stdout || '');
    if (!new RegExp(FILE_A).test(out) || !new RegExp(FILE_B).test(out)) throw new Error('断言失败：压缩包内文件缺失');
  }, { timeout: 600000, tags: ['1799195', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
