/**
 * 用例 PMSID: 1799411
 * 用例标题: 右键解压到当前文件夹
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_NAME = 'src.txt';
const ZIP_NAME = 'test.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_NAME}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799411-右键解压到当前文件夹', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建文件并 CLI 打包，随后删除源文件（解压后用于校验）
    await system.exec(`echo 'extract-check' > '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && zip -q '${ZIP_NAME}' '${FILE_NAME}' && rm -f '${FILE_NAME}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799411-右键解压到当前文件夹', async ({ device, uos, agent, system }) => {
    // 步骤 1: 右键任意一个压缩包
    console.log('===== 步骤 1: 右键任意一个压缩包 =====');
    await agent.aiRightClick(ZIP_NAME);

    // 步骤 2: 右键菜单选择"解压到当前文件夹"
    console.log('===== 步骤 2: 右键菜单选择"解压到当前文件夹" =====');
    await agent.aiTap('菜单中的解压到当前文件夹');

    // 预期：开始解压，解压成功（源文件打包前已删除，解压成功后桌面应重新出现该文件）
    await agent.aiAssert(`桌面上显示解压出的${FILE_NAME}文件`);

    // 桌面右键解压无结果界面，再以 CLI 落盘判据复核
    console.log('===== 步骤 3: CLI 验证解压结果 =====');
    let ok = false;
    for (let i = 0; i < 5; i++) {
      const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${FILE_NAME}' && grep -q 'extract-check' '${TEST_HOME}/Desktop/${FILE_NAME}' && echo ok || echo no`);
      if (/ok/.test(String(chk?.stdout || ''))) { ok = true; break; }
      await system.exec('sleep 2');
    }
    if (!ok) throw new Error('断言失败：解压后文件未出现在当前文件夹或内容损坏');
  }, { timeout: 600000, tags: ['1799411', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
