/**
 * 用例 PMSID: 1798881
 * 用例标题: 导航栏显示路径
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：多层路径压缩包 d1/d2/d3
const ZIP_NAME = 'nav1.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/d1'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798881-导航栏显示路径', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造多层路径压缩包 d1/d2/d3
    await system.exec(`mkdir -p '${TEST_HOME}/Desktop/d1/d2/d3' && touch '${TEST_HOME}/Desktop/d1/f1.txt' '${TEST_HOME}/Desktop/d1/d2/f2.txt' '${TEST_HOME}/Desktop/d1/d2/d3/f3.txt'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q -r '${ZIP_NAME}' d1 && rm -rf d1`);
    await system.exec('sync');
    const chk = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}' | grep -c 'd2/d3'`);
    if (!/^1/.test(String(chk?.stdout || '').trim())) throw new Error('前置失败：多层路径压缩包造数异常');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798881-导航栏显示路径', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开有多层路径的压缩包，选择一个文件夹打开
    console.log('===== 步骤 1: 打开多层路径压缩包并进入文件夹 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${ZIP_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器列表显示${ZIP_NAME}中的文件夹d1`);
    await agent.aiDoubleClick('列表中的文件夹d1');
    await agent.aiAssert('列表显示d2文件夹和f1.txt文件');

    // 步骤 2: 再次打开一个文件夹
    console.log('===== 步骤 2: 再次打开一个文件夹 =====');
    await agent.aiDoubleClick('列表中的文件夹d2');
    await agent.aiAssert('列表显示d3文件夹和f2.txt文件');

    // 预期 2: 导航栏显示当前列表的上一级路径；文案“返回到：xxx”
    console.log('===== 步骤 3: 校验导航栏返回路径文案 =====');
    await agent.aiAssert('导航栏显示“返回到：”开头的上一级路径文案');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798881', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
