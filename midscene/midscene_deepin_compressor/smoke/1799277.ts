/**
 * 用例 PMSID: 1799277
 * 用例标题: 提取文件
 * 生成时间: 2026-11-23 18:12:54
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_NAME = 'f1.txt';
const ZIP_NAME = 'z1.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/z1'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799277-提取文件', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建压缩包（包内含单个文件）
    await system.exec(`echo 'extract-check-1799277' > '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q '${ZIP_NAME}' '${FILE_NAME}' && rm -f '${FILE_NAME}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799277-提取文件', async ({ device, uos, agent, system }) => {
    // 步骤 1: 选择一个压缩包文件到应用窗口
    console.log('===== 步骤 1: 选择压缩包到应用窗口 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器显示文件列表界面，列表中有${FILE_NAME}`);

    // 预期: 单选文件点击右键，出现右键菜单（提取文件、提取文件到当前文件夹）
    // 右键菜单约 2s 自动消失，右键后紧点菜单项验证
    console.log('===== 步骤 2: 右键单选文件并提取到当前文件夹 =====');
    await agent.aiRightClick(FILE_NAME);
    await agent.aiTap('菜单中的提取到当前文件夹');

    // CLI 判据：文件提取到当前文件夹（压缩包所在目录），内容无损失
    let ok = false;
    for (let i = 0; i < 5; i++) {
      const chk = await system.exec(`find '${TEST_HOME}/Desktop' -name '${FILE_NAME}' | head -1`);
      const f = String(chk?.stdout || '').trim();
      if (f) {
        const cat = await system.exec(`grep -q 'extract-check-1799277' '${f}' && echo ok || echo no`);
        if (/ok/.test(String(cat?.stdout || ''))) { ok = true; break; }
      }
      await system.exec('sleep 2');
    }
    if (!ok) throw new Error('断言失败：提取文件到当前文件夹失败或内容损坏');
  }, { timeout: 600000, tags: ['1799277', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
