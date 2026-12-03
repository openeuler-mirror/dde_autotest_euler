/**
 * 用例 PMSID: 1798907
 * 用例标题: 初始界面提示语2
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：空压缩包（仅 22 字节 EOCD 结尾的标准空 zip）
const EMPTY_ZIP = 'empty.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${EMPTY_ZIP}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798907-初始界面提示语2', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造一个空压缩包（写入 22 字节 zip EOCD 结尾记录，即标准空 zip）
    await system.exec(`printf 'PK\\005\\006\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000\\000' > '${TEST_HOME}/Desktop/${EMPTY_ZIP}'`);
    await system.exec('sync');
    // 造数自检：文件应为 22 字节（wc -c 避免嵌套反引号跨 shell 解析问题）
    const chk = await system.exec(`wc -c < '${TEST_HOME}/Desktop/${EMPTY_ZIP}'`);
    const sz = parseInt(String(chk?.stdout || '0').trim(), 10) || 0;
    if (sz !== 22) throw new Error(`前置失败：空压缩包造数异常（size=${sz}）`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798907-初始界面提示语2', async ({ device, uos, agent, system }) => {
    // 步骤 1: 使用归档管理器打开空压缩包
    console.log('===== 步骤 1: 打开空压缩包 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor(`桌面上显示${EMPTY_ZIP}的文件图标`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(EMPTY_ZIP);
    await agent.aiTap('打开按钮');

    // 预期 1: 初始页面出现提示框，提示文案“压缩包无数据（No data in it）”
    console.log('===== 步骤 2: 校验“压缩包无数据”提示框 =====');
    await agent.aiAssert('出现提示框，提示文案为压缩包无数据（No data in it）');

    // 用户点击“确定”按钮关闭提示框
    console.log('===== 步骤 3: 点击确定关闭提示框 =====');
    await agent.aiTap('确定');
    await agent.aiAssert('提示框已关闭，归档管理器回到初始页面');

    // 收尾：关闭主窗口
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1798907', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
