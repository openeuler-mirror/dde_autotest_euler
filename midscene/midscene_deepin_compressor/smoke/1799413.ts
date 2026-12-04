/**
 * 用例 PMSID: 1799413
 * 用例标题: 右键解压缩
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_NAME = 'test.txt';
const ZIP_NAME = 'test.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_NAME}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799413-右键解压缩', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建测试文件并 CLI 打包为 zip（不依赖 UI 压缩流程）
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q '${ZIP_NAME}' '${FILE_NAME}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799413-右键解压缩', async ({ device, uos, agent, system }) => {
    // 步骤 1: 右键任意一个压缩包
    console.log('===== 步骤 1: 右键任意一个压缩包 =====');
    await agent.aiRightClick(ZIP_NAME);

    // 步骤 2: 右键菜单选择"解压"
    console.log('===== 步骤 2: 右键菜单选择"解压" =====');
    await agent.aiTap('菜单中的解压');

    // 预期：显示文件列表界面
    await agent.aiAssert('归档管理器显示文件列表界面，列表中有test.txt');
    // CLI 判据：压缩包真实存在且包含 test.txt
    const chk = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}' | grep '${FILE_NAME}' && echo found || echo missing`);
    if (!/found/.test(String(chk?.stdout || ''))) throw new Error('断言失败：压缩包清单中无test.txt');
  }, { timeout: 600000, tags: ['1799413', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
