/**
 * 用例 PMSID: 1798837
 * 用例标题: CPU线程数-八线程
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部（注意：应用默认去掉源文件扩展名，包名为 t1.tar.gz）
const FILE_NAME = 't1.txt';
const ARCHIVE_NAME = 't1.tar.gz';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_NAME}' '${TEST_HOME}/Desktop/${ARCHIVE_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798837-CPU线程数-八线程', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798837-CPU线程数-八线程', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加文件，进入压缩设置界面，打开高级选项，选择 tar.gz 格式
    console.log('===== 步骤 1: 添加文件并选择 tar.gz 格式 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${FILE_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${FILE_NAME}`);
    await agent.aiTap('下一步');
    // 预期 1: 展示压缩设置界面
    await agent.aiAssert('展示压缩设置界面');
    await agent.aiTap('zip下拉框');
    await agent.aiTap('tar.gz');
    await agent.aiAssert('格式下拉框显示为tar.gz');
    await agent.aiTap('高级选项右侧的按钮');

    // 步骤 2: CPU线程数设置“八线程”
    console.log('===== 步骤 2: CPU线程数设置为八线程 =====');
    await agent.aiScroll('高级选项', { direction: 'down', distance: 5 });
    await agent.aiTap('CPU线程数下拉框');
    await agent.aiTap('八线程');
    // 预期 2: CPU线程数选项非置灰状态，下拉框中显示“八线程”
    await agent.aiAssert('CPU线程数选项为非置灰状态，下拉框中显示八线程');

    // 步骤 3: 点击压缩按钮
    console.log('===== 步骤 3: 执行压缩并校验 =====');
    await agent.aiTap('压缩');
    // 预期 3: 开始压缩并且压缩成功（CLI 轮询回读，等待压缩落盘完成）
    let made = false;
    for (let i = 0; i < 20; i++) {
      const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' && echo exists || echo missing`);
      if (/exists/.test(String(chk?.stdout || ''))) { made = true; break; }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!made) throw new Error('断言失败：tar.gz 压缩包未生成');
    await agent.aiAssert('压缩成功');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798837', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
