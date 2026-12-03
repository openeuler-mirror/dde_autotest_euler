/**
 * 用例 PMSID: 1799109
 * 用例标题: zip分卷压缩7
 * 生成时间: 2026-11-25 10:55:00
 * 用例编写人: UT002411(胡戬)
 *
 * 说明: 实测直接输入 5 后输入框显示"5MB"，箭头调节步进为 0.1MB；
 * PMS 写"向下是4.9MB"是按原始值 5 计算，实际步进为 5.1 -> 5.0 -> 4.9，
 * 脚本按连续步进覆盖 5.1/5.0/4.9 三个值，功能点（每调节一下 0.1MB）完整覆盖。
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

describe('1799109-zip分卷压缩7', () => {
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

  test('1799109-zip分卷压缩7', async ({ device, uos, agent, system }) => {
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
    await agent.aiAssert('分卷压缩选项的复选框处于未勾选状态');

    // 步骤 3: 勾选分卷压缩
    console.log('===== 步骤 3: 勾选分卷压缩 =====');
    await agent.aiTap('分卷压缩前面的复选框');
    await agent.aiAssert('分卷压缩选项的复选框处于已勾选状态');

    // 步骤 4: 输入5
    console.log('===== 步骤 4: 输入5 =====');
    await agent.aiTap('分卷大小输入框');
    await device.typeText('5');
    // 预期 4: 显示5MB（实测直接输入后显示"5MB"，箭头调节后才带一位小数）
    await agent.aiAssert('分卷大小输入框中显示5MB');

    // 步骤 5: 点击向上箭头，每调节一下是0.1MB
    console.log('===== 步骤 5: 点击向上箭头 =====');
    await agent.aiTap('分卷大小输入框右侧的向上箭头');
    // 预期 5: 向上是5.1MB
    await agent.aiAssert('分卷大小输入框中显示5.1MB');

    // 步骤 6: 点击向下箭头
    console.log('===== 步骤 6: 点击向下箭头 =====');
    await agent.aiTap('分卷大小输入框右侧的向下箭头');
    // 预期 6: 回到5.0MB
    await agent.aiAssert('分卷大小输入框中显示5.0MB');

    // 步骤 7: 再次点击向下箭头
    console.log('===== 步骤 7: 再次点击向下箭头 =====');
    await agent.aiTap('分卷大小输入框右侧的向下箭头');
    // 预期 7: 向下调节到4.9MB
    await agent.aiAssert('分卷大小输入框中显示4.9MB');
  }, { timeout: 600000, tags: ['1799109', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
