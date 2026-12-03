/**
 * 用例 PMSID: 1798825
 * 用例标题: CPU线程数-tar.gz格式默认状态
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部（文件名控制在 ~12 字符内，避免图标下方折行导致断言恒假）
const FILE_NAME = 't1.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_NAME}' '${TEST_HOME}/Desktop/${FILE_NAME}.tar.gz'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798825-CPU线程数-tar.gz格式默认状态', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建测试文件（shell 造数后文件选择器里可能要刷新才可见）
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    // 双钩子强制保留；无逻辑时保留占位日志
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798825-CPU线程数-tar.gz格式默认状态', async ({ device, uos, agent, system }) => {
    // 步骤 1~2: 启动应用，点击“选择文件”按钮添加任意文件到窗口（预期1：应用启动成功；预期2：文件添加成功）
    console.log('===== 步骤 1~2: 启动应用并添加文件 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor('桌面上显示t1.txt的文件图标');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_NAME);
    await agent.aiTap('打开按钮');
    // 预期 2: 文件添加成功
    await agent.aiAssert(`归档管理器窗口显示${FILE_NAME}`);

    // 步骤 3: 点击下一步按钮进入压缩设置界面（预期3：进入压缩设置界面）
    console.log('===== 步骤 3: 进入压缩设置界面 =====');
    await agent.aiTap('下一步');
    await agent.aiAssert('展示压缩设置界面');

    // 步骤 4: 打开高级选项，设置成tar.gz格式，检查CPU线程数选项
    console.log('===== 步骤 4: 切换tar.gz并检查CPU线程数默认状态 =====');
    await agent.aiTap('zip下拉框');
    await agent.aiTap('tar.gz');
    await agent.aiAssert('格式下拉框显示为tar.gz');
    await agent.aiTap('高级选项右侧的按钮');
    // CPU线程数选项在高级选项面板中，可能需要向下滚动才能看到
    await agent.aiScroll('高级选项', { direction: 'down', distance: 5 });
    // 预期 4: tar.gz格式下CPU线程数选项非置灰状态，下拉框中默认显示“八线程”
    await agent.aiAssert('CPU线程数选项为非置灰状态，下拉框中默认显示八线程');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798825', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
