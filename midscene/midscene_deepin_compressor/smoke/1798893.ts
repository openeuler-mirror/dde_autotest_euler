/**
 * 用例 PMSID: 1798893
 * 用例标题: 解压路径下存在同名文件或文件夹
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：压缩包 a1.zip（内含 f1.txt，内容 AAA）
const FILE_A = 'f1.txt';
const ZIP_NAME = 'a1.zip';
const CONTENT = 'AAA';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    // 解压默认“自动创建文件夹”，会生成以包名命名的目录，一并清理
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/a1'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

// 读取解压产物内容（优先 自动创建的 a1/ 目录，兜底桌面根目录）
async function readExtracted(system) {
  const out = await system.exec(`cat '${TEST_HOME}/Desktop/a1/${FILE_A}' 2>/dev/null || cat '${TEST_HOME}/Desktop/${FILE_A}' 2>/dev/null`);
  return String(out?.stdout || '');
}

describe('1798893-解压路径下存在同名文件或文件夹', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造压缩包 a1.zip（内含 f1.txt 内容 AAA）
    await system.exec(`printf '${CONTENT}' > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_A}' && rm -f '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec('sync');
    const chk = await system.exec(`unzip -l '${TEST_HOME}/Desktop/${ZIP_NAME}' | grep -c '${FILE_A}'`);
    if (!/^1/.test(String(chk?.stdout || '').trim())) throw new Error('前置失败：压缩包造数异常');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798893-解压路径下存在同名文件或文件夹', async ({ device, uos, agent, system }) => {
    // 步骤 1: 第一次解压压缩包A（路径下无同名文件，正常解出）
    console.log('===== 步骤 1: 第一次解压压缩包A =====');
    await agent.aiWaitFor(`桌面上显示${ZIP_NAME}的文件图标`);
    await agent.aiRightClick(ZIP_NAME);
    await agent.aiTap('菜单中的解压');
    await agent.aiTap('解压');
    await agent.aiAssert('解压成功');
    await agent.aiTap('窗口右上角关闭按钮:X');
    const c1 = await readExtracted(system);
    if (!c1.includes(CONTENT)) throw new Error('断言失败：第一次解压未解出原文件');

    // 步骤 2: 修改同名文件内容后再次解压，点“替换”，用新文件（包内文件）替换旧文件
    console.log('===== 步骤 2: 再次解压并点击替换 =====');
    // 覆盖解压目录内的同名文件（自动创建文件夹模式下产物在 a1/ 内）
    await system.exec(`mkdir -p '${TEST_HOME}/Desktop/a1' && printf 'BBB' > '${TEST_HOME}/Desktop/a1/${FILE_A}' && printf 'BBB' > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await agent.aiRightClick(ZIP_NAME);
    await agent.aiTap('菜单中的解压');
    await agent.aiTap('解压');
    // 预期 2: 出现文件重复提示框，按钮有“替换”、“跳过”
    await agent.aiWaitFor('出现文件重复提示框，提示文件已存在，提供替换和跳过按钮');
    await agent.aiTap('替换');
    await agent.aiAssert('解压成功');
    await agent.aiTap('窗口右上角关闭按钮:X');
    const c2 = await readExtracted(system);
    if (!c2.includes(CONTENT)) throw new Error('断言失败：点击替换后文件未被包内文件替换');

    // 步骤 3: 修改同名文件内容后再次解压，点“跳过”，文件不做修改
    console.log('===== 步骤 3: 再次解压并点击跳过 =====');
    await system.exec(`printf 'CCC' > '${TEST_HOME}/Desktop/a1/${FILE_A}' 2>/dev/null || printf 'CCC' > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await agent.aiRightClick(ZIP_NAME);
    await agent.aiTap('菜单中的解压');
    await agent.aiTap('解压');
    await agent.aiWaitFor('出现文件重复提示框，提示文件已存在，提供替换和跳过按钮');
    await agent.aiTap('跳过');
    const c3 = await readExtracted(system);
    if (!c3.includes('CCC')) throw new Error('断言失败：点击跳过后文件被修改，与预期不符');

    // 收尾：关闭可能残留的窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798893', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
