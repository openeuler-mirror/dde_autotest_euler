/**
 * 用例 PMSID: 1798821
 * 用例标题: 并行压缩支持的格式（tar.lzma）
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_NAME = 't1.txt';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_NAME}' '${TEST_HOME}/Desktop/${FILE_NAME}.tar.lzma'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798821-并行压缩支持的格式-tar.lzma', () => {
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

  test('1798821-并行压缩支持的格式-tar.lzma', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加文件，进入压缩设置界面，打开高级选项
    console.log('===== 步骤 1: 添加文件并进入压缩设置界面 =====');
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
    await agent.aiTap('tar.lzma');
    await agent.aiAssert('格式下拉框显示为tar.lzma');
    await agent.aiTap('高级选项右侧的按钮');
    await agent.aiScroll('高级选项', { direction: 'down', distance: 5 });
    // 预期 2: CPU线程数（并行压缩）选项置灰显示，无法点击选中
    // 判据1：非tar.gz格式下下拉框显示单线程
    await agent.aiAssert('CPU线程数下拉框中显示单线程');
    // 判据2（客观行为判据）：置灰时点击不展开选项列表
    await agent.aiTap('CPU线程数下拉框');
    try {
      await agent.aiAssert('CPU线程数下拉菜单未展开选项列表，没有出现单线程/双线程/四线程/八线程的选项菜单');
      console.log('CPU线程数在tar.lzma格式下置灰有效（点击不展开选项菜单）');
    } catch (e) {
      await device.pressKey('esc');
      throw new Error('断言失败：CPU线程数选项在tar.lzma格式下可点击展开选项菜单，未被置灰禁用');
    }

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798821', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
