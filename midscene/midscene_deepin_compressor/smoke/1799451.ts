/**
 * 用例 PMSID: 1799451
 * 用例标题: 成功界面点击返回按钮2
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_NAME = 'test.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${FILE_NAME}' '${TEST_HOME}/Desktop/test.zip' '${TEST_HOME}/Desktop/test'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799451-成功界面点击返回按钮2', () => {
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

  test('1799451-成功界面点击返回按钮2', async ({ device, uos, agent, system }) => {
    // 步骤 1: 压缩一个文件成功后在压缩成功界面点击"返回"
    console.log('===== 步骤 1: 压缩成功后点击返回 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${FILE_NAME}`);
    await agent.aiTap('下一步');
    await agent.aiTap('压缩按钮');
    await agent.aiAssert('显示压缩成功界面');
    await agent.aiTap('返回');
    // 首页为"拖拽文件+选择文件"界面（视觉模型对该页面的稳定描述）
    await agent.aiAssert('显示包含拖拽文件提示和选择文件按钮的窗口');

    // 步骤 2: 解压一个zip压缩包成功后在解压成功界面点击"返回"
    console.log('===== 步骤 2: 解压成功后点击返回 =====');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap('test.zip');
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面');
    await agent.aiTap('解压');
    await agent.aiAssert('显示解压成功界面');
    await agent.aiTap('返回');
    await agent.aiAssert('显示包含拖拽文件提示和选择文件按钮的窗口');
  }, { timeout: 600000, tags: ['1799451', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
