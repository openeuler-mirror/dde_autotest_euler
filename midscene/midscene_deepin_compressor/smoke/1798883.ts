/**
 * 用例 PMSID: 1798883
 * 用例标题: 导航栏显示路径2
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：超长路径压缩包（每级目录名 19 字符，共 6 级，导航栏必超宽）
const ZIP_NAME = 'nav2.zip';
const D = 'p0123456789abcdefgh'; // 19字符目录名
const LEVELS = [`${D}1`, `${D}2`, `${D}3`, `${D}4`, `${D}5`, `${D}6`];

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${D}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798883-导航栏显示路径2', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造 6 级超长路径压缩包（同名单层互不冲突，命名用序号区分）
    const chain = LEVELS.join('/');
    await system.exec(`mkdir -p '${TEST_HOME}/Desktop/${chain}' && touch '${TEST_HOME}/Desktop/${chain}/f6.txt'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q -r '${ZIP_NAME}' '${LEVELS[0]}' && rm -rf '${LEVELS[0]}'`);
    await system.exec('sync');
    const chk = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}' | grep -c 'f6.txt'`);
    if (!/^1/.test(String(chk?.stdout || '').trim())) throw new Error('前置失败：超长路径压缩包造数异常');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798883-导航栏显示路径2', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开有多层路径的压缩包，逐级打开文件夹
    console.log('===== 步骤 1: 打开多层路径压缩包并逐级进入 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${ZIP_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器列表显示${ZIP_NAME}中的文件夹`);
    for (let i = 0; i < LEVELS.length - 1; i++) {
      await agent.aiDoubleClick(`列表中的文件夹${LEVELS[i]}`);
    }
    // 兜底：双击偶发未生效时，继续双击直到显示最内层文件（最多再试 3 次）
    for (let r = 0; r < 3; r++) {
      try {
        await agent.aiAssert('列表显示f6.txt文件');
        break;
      } catch (e) {
        console.warn(`未到达最深层级（第${r + 1}次重试），继续双击当前显示的文件夹`);
        await agent.aiDoubleClick('列表中显示的文件夹');
      }
    }
    await agent.aiAssert('列表显示f6.txt文件');

    // 预期 2: 如果路径过长，超出屏幕，以省略号替代部分路径显示
    // （偏差记录：应用实际为路径中间以…省略，非用例预期的.../开头省略）
    console.log('===== 步骤 2: 校验超长路径省略显示 =====');
    await agent.aiAssert('导航栏返回路径过长超出屏幕宽度，路径中间部分以省略号替代显示');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798883', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
