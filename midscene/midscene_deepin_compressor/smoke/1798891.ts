/**
 * 用例 PMSID: 1798891
 * 用例标题: 追加压缩时候添加重复文件或文件夹
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：zip 包（f1.txt=AAA, d1/d1f.txt=AAA）
// 追加用重复文件：桌面 f1.txt=BBB、d1/d1f.txt=BBB、d1/d2f.txt=NEW
const FILE_A = 'f1.txt';
const DIR_A = 'd1';
const FILE_IN_DIR = 'd1f.txt';
const FILE_NEW_IN_DIR = 'd2f.txt';
const ARCHIVE_NAME = 'dup1.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ARCHIVE_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${DIR_A}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798891-追加压缩时候添加重复文件或文件夹', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：先造 zip 包（f1.txt=AAA, d1/d1f.txt=AAA），再把同名文件/文件夹内容改成 BBB 并加新文件
    await system.exec(`printf 'AAA' > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`mkdir -p '${TEST_HOME}/Desktop/${DIR_A}' && printf 'AAA' > '${TEST_HOME}/Desktop/${DIR_A}/${FILE_IN_DIR}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q -r '${ARCHIVE_NAME}' '${FILE_A}' '${DIR_A}'`);
    await system.exec(`printf 'BBB' > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`printf 'BBB' > '${TEST_HOME}/Desktop/${DIR_A}/${FILE_IN_DIR}'`);
    await system.exec(`printf 'NEW' > '${TEST_HOME}/Desktop/${DIR_A}/${FILE_NEW_IN_DIR}'`);
    await system.exec('sync');
    const chk = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' | grep -c '${FILE_IN_DIR}'`);
    if (!/^1/.test(String(chk?.stdout || '').trim())) throw new Error('前置失败：zip 压缩包创建无效');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798891-追加压缩时候添加重复文件或文件夹', async ({ device, uos, agent, system }) => {
    // 步骤 1: 使用归档管理器打开 zip 压缩包
    console.log('===== 步骤 1: 打开 zip 压缩包 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${ARCHIVE_NAME}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ARCHIVE_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器列表显示压缩包中的${FILE_A}和文件夹${DIR_A}`);

    // 步骤 2: 添加重复文件到压缩包
    console.log('===== 步骤 2: 追加重复文件并点击替换 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_A);
    await agent.aiTap('打开按钮');
    // 先弹出“将文件添加到当前压缩包”对话框（不使用密码），点确定继续
    await agent.aiWaitFor('弹出将文件添加到当前压缩包对话框，包含使用密码复选框');
    await agent.aiTap('确定');
    // 预期 2: 文件重复，提示框按钮“替换”、“跳过”
    await agent.aiWaitFor('文件重复提示框出现，提供替换和跳过按钮');
    await agent.aiTap('替换');
    await agent.aiAssert(`列表显示${FILE_A}条目`);

    // 步骤 3: 添加重复文件夹到压缩包
    console.log('===== 步骤 3: 追加重复文件夹并点击合并 =====');
    await agent.aiTap('左上角添加按钮');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(DIR_A);
    await agent.aiTap('打开按钮');
    // 先弹出“将文件添加到当前压缩包”对话框，点确定继续
    await agent.aiWaitFor('弹出将文件添加到当前压缩包对话框，包含使用密码复选框');
    await agent.aiTap('确定');
    // 预期 3: 文件夹重复，提示框按钮“合并”、“跳过”
    await agent.aiWaitFor('文件夹重复提示框出现，提供合并和跳过按钮');
    await agent.aiTap('合并');
    await agent.aiAssert(`列表显示文件夹${DIR_A}条目`);

    // CLI 回读判据：同名文件被新文件替换，文件夹合并后新增文件进入包内
    console.log('===== 步骤 4: CLI 校验替换与合并结果 =====');
    await agent.aiTap('窗口右上角关闭按钮:X');
    const rf = await system.exec(`unzip -p '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' '${FILE_A}'`);
    if (!/BBB/.test(String(rf?.stdout || ''))) throw new Error('断言失败：点击替换后包内文件未被新文件替换');
    const mf = await system.exec(`unzip -p '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' '${DIR_A}/${FILE_IN_DIR}'`);
    if (!/BBB/.test(String(mf?.stdout || ''))) throw new Error('断言失败：合并后同名文件未被新文件替换');
    const nl = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' | grep -c '${FILE_NEW_IN_DIR}'`);
    if (!/^1/.test(String(nl?.stdout || '').trim())) throw new Error('断言失败：合并后新增文件未进入压缩包');
  }, { timeout: 600000, tags: ['1798891', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
