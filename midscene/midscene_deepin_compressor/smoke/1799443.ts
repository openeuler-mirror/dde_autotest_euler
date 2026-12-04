/**
 * 用例 PMSID: 1799443
 * 用例标题: 解压列表删除所有文件
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const ZIP_NAME = 'all1.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799443-解压列表删除所有文件', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：CLI 造一个包含两个文件的压缩包
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q '${ZIP_NAME}' '${FILE_A}' '${FILE_B}' && rm -f '${FILE_A}' '${FILE_B}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799443-解压列表删除所有文件', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开一个压缩包
    console.log('===== 步骤 1: 打开一个压缩包 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面，列表中有f1.txt和f2.txt');

    // 步骤 2: 删除第一个文件（弹出确认对话框需确认）
    console.log('===== 步骤 2: 删除f1.txt =====');
    await agent.aiRightClick(FILE_A);
    await agent.aiTap('菜单中的删除');
    await agent.aiTap('删除确认对话框中的确定按钮');
    await agent.aiAssert('文件列表中f1.txt已消失，仅剩f2.txt');

    // 步骤 3: 删除第二个文件
    console.log('===== 步骤 3: 删除f2.txt =====');
    await agent.aiRightClick(FILE_B);
    await agent.aiTap('菜单中的删除');
    await agent.aiTap('删除确认对话框中的确定按钮');

    // 预期：压缩包文件消失，窗口返回到首页
    console.log('===== 步骤 4: 验证返回首页 =====');
    await agent.aiAssert('文件列表已清空，窗口返回到归档管理器首页');
  }, { timeout: 600000, tags: ['1799443', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
