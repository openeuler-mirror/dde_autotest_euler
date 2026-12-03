/**
 * 用例 PMSID: 1798739
 * 用例标题: 打开含有长名称文件的zip压缩包
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：含 69 字符长名称文件的 zip 压缩包
const LONG_A = 'a'.repeat(60);
const LONG_FILE = `${LONG_A}long.txt`;
const ZIP_NAME = 'longzip.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${LONG_A}'*`);
    await system.exec('pkill -f deepin-editor || true');
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798739-打开含有长名称文件的zip压缩包', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造含长名称文件的 zip 压缩包
    await system.exec(`printf 'long name file content' > '${TEST_HOME}/Desktop/${LONG_FILE}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${LONG_FILE}' && rm -f '${TEST_HOME}/Desktop/${LONG_FILE}'`);
    await system.exec('sync');
    const chk = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}' | grep -c 'txt'`);
    if (!/^1/.test(String(chk?.stdout || '').trim())) throw new Error('前置失败：zip 压缩包创建无效');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798739-打开含有长名称文件的zip压缩包', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开压缩包
    console.log('===== 步骤 1: 打开含长名称文件的 zip 压缩包 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${ZIP_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    // 预期 1: 显示列表页面
    await agent.aiAssert('归档管理器列表页面显示长名称文件（名称以大量a字符开头的txt文件）');

    // 步骤 2: 鼠标双击长名称文件
    console.log('===== 步骤 2: 双击长名称文件打开 =====');
    await agent.aiDoubleClick('列表中的长名称文件（名称以大量a字符开头的txt文件）');
    // 预期 2: 可以打开
    await agent.aiAssert('长名称文件已打开（出现文本编辑器或预览窗口显示文件内容）');
    await system.exec('pkill -f deepin-editor || true');

    // 步骤 3: 鼠标右击长名称文件，选择“打开”
    console.log('===== 步骤 3: 右键菜单打开长名称文件 =====');
    await agent.aiRightClick('列表中的长名称文件（名称以大量a字符开头的txt文件）');
    await agent.aiTap('菜单中的打开');
    // 预期 3: 可以打开
    await agent.aiAssert('长名称文件已再次打开（出现文本编辑器或预览窗口显示文件内容）');
    await system.exec('pkill -f deepin-editor || true');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798739', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
