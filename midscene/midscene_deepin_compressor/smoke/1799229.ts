/**
 * 用例 PMSID: 1799229
 * 用例标题: 删除文件2
 * 生成时间: 2026-11-23 18:12:54
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_A = 'f1.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799229-删除文件2', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799229-删除文件2', async ({ device, uos, agent, system }) => {
    // 前置：添加文件到压缩列表
    console.log('===== 前置: 添加 f1 到压缩列表 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`压缩列表中显示${FILE_A}`);

    // 步骤 1: 选中已添加到压缩列表中的文件
    console.log('===== 步骤 1: 选中列表中的 f1 =====');
    await agent.aiTap(FILE_A);

    // 步骤 2: 按"delete"键
    console.log('===== 步骤 2: 按 delete 键 =====');
    await device.pressKey('delete');

    // 预期: 可以直接删除已添加到压缩列表的文件
    await agent.aiAssert(`压缩列表中${FILE_A}已消失，列表为空`);
  }, { timeout: 600000, tags: ['1799229', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
