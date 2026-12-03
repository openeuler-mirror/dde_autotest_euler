/**
 * 用例 PMSID: 1799239
 * 用例标题: 添加文件类型2
 * 生成时间: 2026-11-23 18:12:54
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_A = 'f1.txt';
const ZIP_NAME = 'z1.zip';
const ZIP_INNER = 'z1.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${ZIP_INNER}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799239-添加文件类型2', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 压缩包（CLI 创建，包内含单个文件）
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${ZIP_INNER}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q '${ZIP_NAME}' '${ZIP_INNER}'`);
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799239-添加文件类型2', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加单个压缩文件
    // 实测（探针）：空窗口添加压缩包时应用直接打开该压缩包显示文件列表
    console.log('===== 步骤 1: 添加单个压缩文件 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    // 预期 1: 文件被添加到窗口（压缩包在窗口中打开）
    await agent.aiAssert(`归档管理器显示${ZIP_NAME}的文件列表界面`);

    // 步骤 2: 再次添加文件（文件夹中添加普通文件）
    console.log('===== 步骤 2: 继续添加普通文件 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    // 实测（截图）：弹出"将文件添加到当前压缩包"确认对话框，点确定完成添加
    await agent.aiWaitFor('弹出将文件添加到当前压缩包的确认对话框');
    await agent.aiTap('对话框中的确定按钮');
    // 预期 2: 可以添加文件到窗口
    await agent.aiAssert(`窗口列表中显示${FILE_A}`);

    // CLI 判据：添加的文件已进入压缩包
    const lst = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    if (!new RegExp(FILE_A).test(String(lst?.stdout || ''))) throw new Error(`断言失败：${FILE_A} 未添加到压缩包`);
  }, { timeout: 600000, tags: ['1799239', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
