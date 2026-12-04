/**
 * 用例 PMSID: 1799399
 * 用例标题: 右键菜单检查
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

describe('1799399-右键菜单检查', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建测试文件并 CLI 打包为 zip
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q '${ZIP_NAME}' '${FILE_NAME}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799399-右键菜单检查', async ({ device, uos, agent, system }) => {
    // 步骤 1: 右键任意一个压缩包，检查右键菜单
    // 注意：菜单约 2s 自动消失，右键与断言必须紧密相连
    console.log('===== 步骤 1: 右键压缩包检查菜单 =====');
    await agent.aiRightClick(ZIP_NAME);
    await agent.aiAssert('右键菜单中含有解压、解压到当前文件夹、解压到test选项');
  }, { timeout: 600000, tags: ['1799399', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
