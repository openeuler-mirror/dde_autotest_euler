/**
 * 用例 PMSID: 1798915
 * 用例标题: 结果界面2
 * 生成时间: 2026-11-26 09:59:14
 * 用例编写人: UT000686(李双双)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME，
// 禁止 /home/xxx 字面量、禁止 $USER/$HOME/~/$(whoami) 写进 shell
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：7z 加密压缩包 + 错误密码
const FILE_A = 'f1.txt';
const ARCHIVE_NAME = 'enc7z.7z';
const PASSWORD = 'abc123';
const WRONG_PASSWORD = 'wrong99';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ARCHIVE_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1798915-结果界面2', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造一个 7z 加密压缩包
    await system.exec(`head -c 102400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && 7z a -t7z -p${PASSWORD} -bso0 -bsp0 '${ARCHIVE_NAME}' '${FILE_A}' >/dev/null && rm -f '${FILE_A}'`);
    await system.exec('sync');
    // 造数自检：加密包可用正确密码列出内容
    const chk = await system.exec(`7z l -p${PASSWORD} -bso0 -bsp0 '${TEST_HOME}/Desktop/${ARCHIVE_NAME}' >/dev/null 2>&1; echo exit=$?`);
    if (!/exit=0/.test(String(chk?.stdout || ''))) throw new Error('前置失败：7z 加密压缩包创建无效');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1798915-结果界面2', async ({ device, uos, agent, system }) => {
    // 步骤 1: 使用归档管理器解压加密7z压缩包（桌面右键压缩包 → 解压）
    console.log('===== 步骤 1: 右键解压加密7z压缩包 =====');
    await agent.aiWaitFor(`桌面上显示${ARCHIVE_NAME}的文件图标`);
    await agent.aiRightClick(ARCHIVE_NAME);
    await agent.aiTap('菜单中的解压');
    await agent.aiTap('解压');

    // 步骤 2: 输入错误密码
    console.log('===== 步骤 2: 输入错误密码 =====');
    await agent.aiAssert('显示解压密码输入弹窗');
    await device.typeText(WRONG_PASSWORD);
    await agent.aiTap('确定');

    // 预期 2: 解压失败，提示文案“解压密码错误，请重试（Wrong password, please retry）”
    console.log('===== 步骤 3: 校验错误密码提示文案 =====');
    await agent.aiAssert('弹窗提示解压密码错误，请重试（Wrong password, please retry）');

    // CLI 佐证：错误密码解不开（桌面不应解出原文件）
    console.log('===== 步骤 4: CLI 佐证解压失败 =====');
    const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${FILE_A}' && echo exists || echo missing`);
    if (/exists/.test(String(chk?.stdout || ''))) throw new Error('断言失败：错误密码竟解出了文件，与预期不符');

    // 收尾：错误弹窗按钮为“重试/返回”，点击返回关闭
    await agent.aiTap('返回');
  }, { timeout: 600000, tags: ['1798915', 'smoke', 'lishuangshuang', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
