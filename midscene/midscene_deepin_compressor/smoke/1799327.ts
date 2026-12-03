/**
 * 用例 PMSID: 1799327
 * 用例标题: 压缩成功
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部（文件名控制在 ~12 字符内）
const FILE_NAME = 'test.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_NAME}' '${TEST_HOME}/Desktop/test.zip'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799327-压缩成功', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建测试文件
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_NAME}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799327-压缩成功', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加文件到应用窗口
    console.log('===== 步骤 1: 添加文件到应用窗口 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${FILE_NAME}`);

    // 步骤 2: 点击下一步
    console.log('===== 步骤 2: 点击下一步 =====');
    await agent.aiTap('下一步');

    // 步骤 3: 点击压缩按钮
    console.log('===== 步骤 3: 点击压缩按钮 =====');
    await agent.aiTap('压缩按钮');

    // 步骤 4: 等待压缩完成，观察界面
    console.log('===== 步骤 4: 等待压缩完成，观察界面 =====');
    await agent.aiAssert('显示压缩成功界面');
    // CLI 判据：压缩包已生成（默认包名去掉源文件扩展名，test.txt → test.zip）
    const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/test.zip' && echo exists || echo missing`);
    if (!/exists/.test(String(chk?.stdout || ''))) throw new Error('断言失败：压缩包未生成');

    // 点击查看文件，可在文件管理器中显示文件
    await agent.aiTap('查看文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiAssert('文件管理器中显示test.zip');
    await agent.aiTap('文件管理器窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1799327', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
