/**
 * 用例 PMSID: 1799113
 * 用例标题: 压缩包移除文件
 * 生成时间: 2026-11-25 10:55:00
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const ZIP_NAME = 'deltest.zip';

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

describe('1799113-压缩包移除文件', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：CLI 造一个包含两个文件的压缩包
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799113-压缩包移除文件', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开压缩包，选中文件列表中的一个文件
    console.log('===== 步骤 1: 打开压缩包并选中文件 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面');
    await agent.aiAssert(`文件列表中显示${FILE_A}和${FILE_B}`);
    await agent.aiTap(FILE_A);

    // 步骤 2: 右键弹出菜单，选中"删除"菜单
    console.log('===== 步骤 2: 右键选择删除 =====');
    await agent.aiRightClick(FILE_A);
    await agent.aiTap('菜单中的删除');

    // 预期 2: 弹出提示框"删除已选定文件？"
    console.log('===== 预期: 弹出删除确认框，点击取消 =====');
    await agent.aiWaitFor('弹出删除已选定文件的确认对话框');
    await agent.aiTap('对话框中的取消按钮');
    // CLI 判据：取消后文件仍在压缩包中
    await system.exec('sleep 2');
    const lst1 = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    if (!new RegExp(FILE_A).test(String(lst1?.stdout || ''))) throw new Error('断言失败：取消删除后文件却从压缩包中消失了');

    // 步骤 3: 支持快捷键 Delete 删除
    console.log('===== 步骤 3: Delete快捷键删除 =====');
    await agent.aiTap(FILE_A);
    await device.pressKey('delete');
    await agent.aiWaitFor('弹出删除已选定文件的确认对话框');
    await agent.aiTap('对话框中的删除按钮');
    // CLI 判据：f1.txt 已从压缩包中删除，f2.txt 仍保留
    let gone = false;
    for (let i = 0; i < 5; i++) {
      await system.exec('sleep 2');
      const lst2 = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
      const out = String(lst2?.stdout || '');
      if (!new RegExp(FILE_A).test(out) && new RegExp(FILE_B).test(out)) { gone = true; break; }
    }
    if (!gone) throw new Error('断言失败：确认删除后文件未从压缩包中移除');
  }, { timeout: 600000, tags: ['1799113', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
