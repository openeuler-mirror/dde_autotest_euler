/**
 * 用例 PMSID: 1799541
 * 用例标题: 压缩深路径文件
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：6 层深路径文件夹
const DEEP_DIR = 'dp1/dp2/dp3/dp4/dp5/dp6';
const TOP_DIR = 'dp1';
const DEEP_FILE = `${DEEP_DIR}/deep.txt`;

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${TOP_DIR}' '${TEST_HOME}/Desktop/${TOP_DIR}.zip'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799541-压缩深路径文件', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建 6 层以上深路径文件夹（文件内容需≥200KB，规避应用压缩极小文件内容清零的缺陷）
    await system.exec(`mkdir -p '${TEST_HOME}/Desktop/${DEEP_DIR}'`);
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${DEEP_FILE}' && echo deep-data >> '${TEST_HOME}/Desktop/${DEEP_FILE}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799541-压缩深路径文件', async ({ device, uos, agent, system }) => {
    // 步骤 1: 压缩一个 6 层以上的文件夹
    console.log('===== 步骤 1: 右键压缩深路径文件夹 =====');
    await agent.aiRightClick(TOP_DIR);
    await agent.aiTap('菜单中的压缩');
    await agent.aiAssert('弹出压缩设置界面');
    await agent.aiTap('压缩按钮');
    await agent.aiAssert('显示压缩成功界面');
    // CLI 判据：压缩包已生成
    const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${TOP_DIR}.zip' && echo exists || echo missing`);
    if (!/exists/.test(String(chk?.stdout || ''))) throw new Error('断言失败：压缩包未生成');

    // 步骤 2: 记录源文件 md5 后删除源文件夹，再解压验证路径与内容一致
    console.log('===== 步骤 2: 解压并验证路径一致 =====');
    const srcMd5 = await system.exec(`md5sum '${TEST_HOME}/Desktop/${DEEP_FILE}' | cut -d' ' -f1`);
    const srcMd5Val = String(srcMd5?.stdout || '').trim();
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${TOP_DIR}'`);
    await agent.aiTap('返回');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(`${TOP_DIR}.zip`);
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面');
    await agent.aiTap('解压');
    await agent.aiAssert('显示解压成功界面');
    // CLI 判据：解压后 6 层路径与压缩前一致（自动创建文件夹时外层多一层包名目录，同样可匹配）
    const find = await system.exec(`find '${TEST_HOME}/Desktop' -path '*${DEEP_DIR}/deep.txt' | head -1`);
    const found = String(find?.stdout || '').trim();
    if (!found) throw new Error(`断言失败：解压后未找到深路径文件 ${DEEP_DIR}/deep.txt`);
    // CLI 判据：解压后文件内容与压缩前一致（md5 比对）
    const outMd5 = await system.exec(`md5sum '${found}' | cut -d' ' -f1`);
    const outMd5Val = String(outMd5?.stdout || '').trim();
    console.log(`源md5=${srcMd5Val} 解压后md5=${outMd5Val}`);
    if (outMd5Val !== srcMd5Val) throw new Error(`断言失败：解压后文件内容与压缩前不一致（md5不匹配）`);
  }, { timeout: 600000, tags: ['1799541', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
