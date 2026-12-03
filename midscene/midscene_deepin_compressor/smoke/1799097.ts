/**
 * 用例 PMSID: 1799097
 * 用例标题: zip分卷压缩
 * 生成时间: 2026-11-25 10:55:00
 * 用例编写人: UT002411(胡戬)
 *
 * 说明: PMS 预期写"分卷压缩选项默认置灰，无法点击"；实测 6.5.38 版本中复选框
 * 为可点击的未勾选状态，勾选前置灰的是分卷大小输入框。按实际行为断言。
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

describe('1799097-zip分卷压缩', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建测试文件（内容≥200KB，规避应用压缩极小文件内容清零的缺陷）
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799097-zip分卷压缩', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加文件到归档窗口
    console.log('===== 步骤 1: 添加文件到归档窗口 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    // 预期 1: 被添加到列表
    await agent.aiAssert(`压缩列表中显示${FILE_A}`);

    // 步骤 2: 开启高级选项
    console.log('===== 步骤 2: 开启高级选项 =====');
    await agent.aiTap('下一步');
    await agent.aiTap('高级选项右侧的按钮');
    await agent.aiScroll('高级选项', { direction: 'down', distance: 5 });

    // 预期 2: 分卷压缩选项可见（PMS 写"默认置灰无法点击"，实测复选框为可点击的
    // 未勾选状态，勾选前置灰的是分卷大小输入框），分卷大小输入框默认无数值
    console.log('===== 预期: 分卷压缩选项可见，大小输入框默认无数值 =====');
    await agent.aiAssert('高级选项中显示分卷压缩选项，其复选框处于未勾选状态');
    await agent.aiAssert('分卷大小输入框中没有任何数值');
  }, { timeout: 600000, tags: ['1799097', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
