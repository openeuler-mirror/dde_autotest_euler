/**
 * 用例 PMSID: 1799133
 * 用例标题: 解压-右键菜单检查1
 * 生成时间: 2026-11-24 21:05:00
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const ZIP_NAME = 'rchk.zip';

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

describe('1799133-解压-右键菜单检查1', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面造一个压缩包文件
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}' && rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799133-解压-右键菜单检查1', async ({ device, uos, agent, system }) => {
    // 步骤 1: 在桌面选择一个压缩格式文件
    console.log('===== 步骤 1: 桌面右键压缩包 =====');
    // 等待桌面图标刷新可见（shell 造数后桌面可能延迟显示新文件）
    await agent.aiWaitFor(`桌面上显示${ZIP_NAME}的文件图标`);
    await agent.aiRightClick(ZIP_NAME);

    // 步骤 2: 点击右键，检查菜单项
    console.log('===== 预期: 右键菜单包含解压相关菜单项 =====');
    // 预期 2: 正常显示右键菜单，包括"解压""解压到当前文件夹""解压到<压缩包名称>"
    await agent.aiAssert(`右键菜单中显示解压、解压到当前文件夹和解压到${ZIP_NAME.replace(/\.zip$/, '')}选项`);

    // 收尾：按 Esc 关闭右键菜单
    await device.pressKey('escape');
  }, { timeout: 600000, tags: ['1799133', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
