/**
 * 用例 PMSID: 1799235
 * 用例标题: 添加文件类型4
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

describe('1799235-添加文件类型4', () => {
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

  test('1799235-添加文件类型4', async ({ device, uos, agent, system }) => {
    // 步骤 1: 点击界面上"添加"图标，弹出文件选择器选择文件，将文件添加到应用窗口
    console.log('===== 步骤 1: 添加 f1 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    // 预期 1: 文件被添加到压缩窗口
    await agent.aiAssert(`压缩列表中显示${FILE_A}`);

    // 步骤 2: 继续添加上轮已添加的文件（同名）
    console.log('===== 步骤 2: 再次添加同名 f1 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    // 预期 2: 出现同名文件提示框
    await agent.aiWaitFor('出现同名文件提示框');
    // 步骤 3: 点击跳过
    console.log('===== 步骤 3: 点击跳过 =====');
    await agent.aiTap('提示框中的跳过按钮');
    // 预期 3: 不添加该文件（列表中只有一个 f1）
    await agent.aiAssert(`压缩列表中只有一个${FILE_A}，未重复添加`);

    // 步骤 4: 再次添加同名文件，点击替换
    console.log('===== 步骤 4: 再次添加同名 f1 并点替换 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    await agent.aiWaitFor('出现同名文件提示框');
    await agent.aiTap('提示框中的替换按钮');
    // 预期 4: 替换原文件（列表中仍只有一个 f1）
    await agent.aiAssert(`压缩列表中仍只有一个${FILE_A}，无重复项`);
  }, { timeout: 600000, tags: ['1799235', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
