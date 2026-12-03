/**
 * 用例 PMSID: 1799333
 * 用例标题: 分卷压缩
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：2MB 文件，按 1MB 分卷应产生 2 个分卷
const FILE_NAME = 'vol1.bin';
const VOLUME_SIZE = '1';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    // vol1* 兜底覆盖：vol1.zip（历史普通包）、vol1.zip.001 分卷、vol1.bin.zip.* 等所有命名
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_NAME}' && rm -f '${TEST_HOME}/Desktop/'vol1*`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799333-分卷压缩', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建 2MB 测试文件
    await system.exec(`dd if=/dev/urandom of='${TEST_HOME}/Desktop/${FILE_NAME}' bs=1M count=2 2>/dev/null`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799333-分卷压缩', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加文件到应用窗口
    console.log('===== 步骤 1: 添加文件到应用窗口 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${FILE_NAME}`);

    // 步骤 2: 点击下一步
    console.log('===== 步骤 2: 点击下一步 =====');
    await agent.aiTap('下一步');

    // 步骤 3: 开启高级选项
    console.log('===== 步骤 3: 开启高级选项 =====');
    await agent.aiTap('高级选项右侧的按钮');
    // 分卷压缩选项在面板可视区外，需先向下滚动
    await agent.aiScroll('高级选项面板', { direction: 'down', distance: 5 });
    await agent.aiAssert('高级选项面板已展开，显示分卷压缩选项');

    // 步骤 4: 勾选"分卷压缩"选项并设置分卷大小
    // 实测（截图）：勾选后大小输入框为灰色空值态（非禁用），点击输入后正常显示"1MB"
    console.log('===== 步骤 4: 勾选分卷压缩并设置大小 =====');
    await agent.aiTap('分卷压缩选项前面的复选框', { deepThink: true });
    await agent.aiAssert('分卷压缩已勾选');
    await agent.aiTap('分卷大小输入框', { deepThink: true });
    await device.pressKey('ctrl', 'a');
    await device.typeText(VOLUME_SIZE);
    // 实测（截图）：输入后输入框显示"1MB"（带单位后缀）
    await agent.aiAssert('分卷大小输入框中显示1MB');

    // 步骤 5: 压缩并验证分卷产物
    console.log('===== 步骤 5: 压缩并验证分卷 =====');
    await agent.aiTap('压缩按钮');
    await agent.aiAssert('显示压缩成功界面');
    // CLI 判据：生成 .zip.001/.zip.002 分卷（2MB 按 1MB 分卷至少 2 卷；默认包名可能去掉 .bin 扩展名，两种命名均兼容）
    const ls = await system.exec(`ls '${TEST_HOME}/Desktop/' | grep -E '^vol1(\\.bin)?\\.zip\\.[0-9]{3}$' | wc -l`);
    const n = parseInt(String(ls?.stdout || '0').trim(), 10);
    if (!(n >= 2)) throw new Error(`断言失败：分卷数量=${n}，应>=2`);
    const v1 = await system.exec(`ls '${TEST_HOME}/Desktop/'vol1*.zip.001 >/dev/null 2>&1 && echo exists || echo missing`);
    if (!/exists/.test(String(v1?.stdout || ''))) throw new Error('断言失败：未生成 vol1.bin.zip.001 分卷');
  }, { timeout: 600000, tags: ['1799333', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
