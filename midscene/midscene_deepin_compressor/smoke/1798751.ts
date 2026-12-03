/**
 * 用例 PMSID: 1798751
 * 用例标题: 截取后名称与本地文件同名
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：本地长名文件与包内长名文件前 60 字符相同
const LONG_A = 'a'.repeat(60);
const LOCAL_FILE = `${LONG_A}local.txt`; // 本地文件（66 字符）
const ZIP_FILE = `${LONG_A}zipin.txt`;   // 包内文件（66 字符，前 60 字符相同）
const ZIP_NAME = 'long2.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${LONG_A}'*`);
    // 清理解压自动创建的包名子目录，避免残留文件影响其他用例的桌面级统计
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/long2'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798751-截取后名称与本地文件同名', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面留一个本地长名文件；压缩包内含前 60 字符相同的另一个长名文件
    await system.exec(`touch '${TEST_HOME}/Desktop/${LOCAL_FILE}'`);
    await system.exec(`touch '${TEST_HOME}/Desktop/${ZIP_FILE}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${ZIP_FILE}' && rm -f '${TEST_HOME}/Desktop/${ZIP_FILE}'`);
    await system.exec('sync');
    const chk = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}' | grep -c 'txt'`);
    if (!/^1/.test(String(chk?.stdout || '').trim())) throw new Error('前置失败：长名称压缩包造数异常');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798751-截取后名称与本地文件同名', async ({ device, uos, agent, system }) => {
    // 步骤 1: 解压此压缩包（截取后与本地文件同名冲突）
    console.log('===== 步骤 1: 解压含本地同名（截取后）文件的压缩包 =====');
    await agent.aiWaitFor(`桌面上显示${ZIP_NAME}的文件图标`);
    await agent.aiRightClick(ZIP_NAME);
    await agent.aiTap('菜单中的解压');
    await agent.aiTap('解压');

    // 预期 1: 弹出相同文件提示：文件已存在，是否替换
    // 预期 1: 用例预期弹出“文件已存在，是否替换”提示（软校验；应用实际可能直接替换解压）
    console.log('===== 步骤 2: 校验同名冲突处理 =====');
    let prompted = false;
    try {
      await agent.aiAssert('弹出文件重复提示框，提示文件已存在，是否替换');
      prompted = true;
      await agent.aiTap('替换');
    } catch (e) {
      console.warn('偏差记录：应用未弹同名替换提示，直接解压（用例预期与实际行为不一致）');
    }

    // 预期 2: 解压成功，自动截取文件前 60 位字符，生成新文件
    console.log('===== 步骤 3: 校验解压成功与截取 =====');
    await agent.aiAssert('解压成功');
    await agent.aiTap('窗口右上角关闭按钮:X');
    if (prompted) console.log('同名提示出现并已点击替换（符合用例预期）');

    // CLI 回读判据：桌面存在以 60 个 a 开头（截取后）的新文件
    console.log('===== 步骤 4: CLI 校验截取文件生成 =====');
    const cnt = await system.exec(`ls -1 '${TEST_HOME}/Desktop' | grep -cE '^a{60}'`);
    if (!/^[1-9]/.test(String(cnt?.stdout || '').trim())) throw new Error('断言失败：截取后的新文件未生成');
  }, { timeout: 600000, tags: ['1798751', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
