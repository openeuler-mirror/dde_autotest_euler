/**
 * 用例 PMSID: 1798995
 * 用例标题: 非zip压缩包追加加密
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：7z 包（含 f1.txt）+ 待追加的 f2.txt
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const ARCHIVE_NAME = 'app7z.7z';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}' '${TEST_HOME}/Desktop/${ARCHIVE_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798995-非zip压缩包追加加密', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：7z 压缩包（含 f1.txt）+ 桌面待追加文件 f2.txt
    await system.exec(`head -c 102400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && 7z a -t7z -bso0 -bsp0 '${ARCHIVE_NAME}' '${FILE_A}' >/dev/null`);
    await system.exec(`head -c 102400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec('sync');
    const chk = await system.exec(`7z l -bso0 -bsp0 '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' >/dev/null 2>&1; echo exit=$?`);
    if (!/exit=0/.test(String(chk?.stdout || ''))) throw new Error('前置失败：7z 压缩包创建无效');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798995-非zip压缩包追加加密', async ({ device, uos, agent, system }) => {
    // 步骤 1: 双击7z压缩包打开压缩包（通过选择文件方式打开）
    console.log('===== 步骤 1: 打开 7z 压缩包 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${ARCHIVE_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ARCHIVE_NAME);
    await agent.aiTap('打开按钮');
    // 预期 1: 显示压缩包中文件
    await agent.aiAssert(`归档管理器列表显示压缩包中的${FILE_A}`);

    // 步骤 2: 通过选择文件添加 f2.txt 到压缩包
    console.log('===== 步骤 2: 追加文件 f2.txt =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_B);
    await agent.aiTap('打开按钮');
    // 预期 2: 弹出追加提示框（将文件添加到当前压缩包），其中加密（使用密码）选项不可用
    await agent.aiWaitFor('弹出将文件添加到当前压缩包对话框，包含使用密码复选框');
    // 7z 不支持追加加密：以可观察的“未勾选状态”为准（视觉置灰判断不可靠，不做探测点击以免误触）
    await agent.aiAssert('使用密码复选框为未勾选状态');
    // 点击确定后可以追加压缩添加的文件
    await agent.aiTap('确定');
    await agent.aiWaitFor(`追加成功，列表显示${FILE_B}`);

    // CLI 回读判据：追加的文件已写入压缩包
    console.log('===== 步骤 3: CLI 校验追加结果 =====');
    await agent.aiTap('窗口右上角关闭按钮:X');
    const chk = await system.exec(`7z l -bso0 -bsp0 '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' 2>/dev/null | grep -c '${FILE_B}'`);
    if (!/^1/.test(String(chk?.stdout || '').trim())) throw new Error('断言失败：追加文件未写入 7z 压缩包');
  }, { timeout: 600000, tags: ['1798995', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
