/**
 * 用例 PMSID: 1799217
 * 用例标题: 文件默认名称2
 * 生成时间: 2026-11-23 18:12:54
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799217-文件默认名称2', () => {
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

  test('1799217-文件默认名称2', async ({ device, uos, agent, system }) => {
    // 步骤 1: 拖动多个文件到应用窗口
    console.log('===== 步骤 1: 拖拽两个文件到应用窗口 =====');
    await uos.openApp('归档管理器');
    await agent.aiAct(`将桌面上的${FILE_A}文件拖拽到归档管理器窗口中`);
    await agent.aiAct(`将桌面上的${FILE_B}文件拖拽到归档管理器窗口中`);
    await agent.aiAssert(`压缩列表中显示${FILE_A}和${FILE_B}`);

    // 步骤 2: 点击下一步
    console.log('===== 步骤 2: 点击下一步 =====');
    await agent.aiTap('下一步');

    // 预期 3: 文件名称默认显示为"新建归档文件"，名称为被选中状态方便修改
    console.log('===== 预期: 默认名称为新建归档文件 =====');
    await agent.aiAssert('文件名输入框中显示新建归档文件，且名称文字处于被选中高亮状态');
  }, { timeout: 600000, tags: ['1799217', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
