/**
 * 用例 PMSID: 1799305
 * 用例标题: 解压路径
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
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_NAME}' '${TEST_HOME}/Documents/${FILE_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/z1' '${TEST_HOME}/Documents/z1'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799305-解压路径', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建压缩包（包内含单个文件）
    await system.exec(`echo 'path-check-1799305' > '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q '${ZIP_NAME}' '${FILE_NAME}' && rm -f '${FILE_NAME}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799305-解压路径', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加一个压缩包文件到应用窗口
    console.log('===== 步骤 1: 添加压缩包到应用窗口 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器显示文件列表界面，列表中有${FILE_NAME}`);

    // 预期（默认路径）：直接解压，文件解压到默认解压目录（当前目录=桌面）
    console.log('===== 验证默认解压目录（当前目录） =====');
    await agent.aiTap('解压');
    await agent.aiAssert('解压成功');
    let ok = false;
    for (let i = 0; i < 5; i++) {
      const chk = await system.exec(`find '${TEST_HOME}/Desktop' -name '${FILE_NAME}' | head -1`);
      if (String(chk?.stdout || '').trim()) { ok = true; break; }
      await system.exec('sleep 2');
    }
    if (!ok) throw new Error('断言失败：默认解压目录（当前目录）中未找到解压文件');
    await agent.aiTap('返回');

    // 步骤 2: 选择目录（点击解压路径出现文件选择器，切换新的解压目录）
    console.log('===== 步骤 2: 切换解压目录为文档 =====');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器显示文件列表界面，列表中有${FILE_NAME}`);
    await agent.aiTap('底部的解压路径', { deepThink: true });
    await agent.aiWaitFor('显示带有打开和取消按钮的文件选择对话框');
    await agent.aiTap('窗口左侧边栏的文档选项');
    await agent.aiTap('打开按钮');

    // 步骤 3: 点击解压按钮
    console.log('===== 步骤 3: 解压到新目录 =====');
    await agent.aiTap('解压');
    await agent.aiAssert('解压成功');

    // CLI 判据：文件解压到切换后的目录（文档）
    let ok2 = false;
    for (let i = 0; i < 5; i++) {
      const chk = await system.exec(`find '${TEST_HOME}/Documents' -name '${FILE_NAME}' | head -1`);
      if (String(chk?.stdout || '').trim()) { ok2 = true; break; }
      await system.exec('sleep 2');
    }
    if (!ok2) throw new Error('断言失败：切换后的解压目录（文档）中未找到解压文件');
  }, { timeout: 600000, tags: ['1799305', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
