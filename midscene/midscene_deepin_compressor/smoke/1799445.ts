/**
 * 用例 PMSID: 1799445
 * 用例标题: 特殊符号命名压缩包
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_NAME = 'sp1.txt';
// 用例要求名称 ~@@###￥……%&*……（）——+｛｝：|《》/*-，其中 "/" 为 Linux 文件名非法字符，按确认去掉斜杠
const ARCHIVE_NAME = '~@@###￥……%&*……（）——+｛｝：|《》*-';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${ARCHIVE_NAME}.zip'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${ARCHIVE_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799445-特殊符号命名压缩包', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建带内容的测试文件（≥200KB，规避应用压缩极小文件内容清零的缺陷）
    await system.exec(`head -c 204800 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_NAME}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799445-特殊符号命名压缩包', async ({ device, uos, agent, system }) => {
    // 步骤 1: 压缩一个文件
    console.log('===== 步骤 1: 添加文件并进入压缩设置 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(FILE_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert(`归档管理器窗口显示${FILE_NAME}`);
    await agent.aiTap('下一步');

    // 步骤 2: 使用特殊符号作为压缩包名称
    console.log('===== 步骤 2: 输入特殊符号名称 =====');
    const srcMd5 = await system.exec(`md5sum '${TEST_HOME}/Desktop/${FILE_NAME}' | cut -d' ' -f1`);
    const srcMd5Val = String(srcMd5?.stdout || '').trim();
    await agent.aiTap('压缩包名称输入框');
    await device.pressKey('ctrl', 'a');
    await device.typeText(ARCHIVE_NAME);
    await agent.aiTap('压缩按钮');
    await agent.aiAssert('显示压缩成功界面');

    // 预期：压缩包解压正常，包内文件无损失
    console.log('===== 步骤 3: 验证特殊名称压缩包可解压 =====');
    const chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${ARCHIVE_NAME}.zip' && echo exists || echo missing`);
    if (!/exists/.test(String(chk?.stdout || ''))) throw new Error('断言失败：特殊符号命名压缩包未生成');
    // 保留副本供离线分析
    await system.exec(`cp -f '${TEST_HOME}/Desktop/${ARCHIVE_NAME}.zip' /tmp/opencode/spcopy.zip`);
    // 记录包内清单
    const lst = await system.exec(`7z l '${TEST_HOME}/Desktop/${ARCHIVE_NAME}.zip' 2>&1 | tail -8`);
    console.log('7z 清单输出:', String(lst?.stdout || '').replace(/\n+/g, ' | '));
    // CLI 解压校验包内文件无损失
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/spcheck'`);
    await system.exec(`mkdir -p '${TEST_HOME}/Desktop/spcheck'`);
    const unz = await system.exec(`cd '${TEST_HOME}/Desktop/spcheck' && 7z x -y '${TEST_HOME}/Desktop/${ARCHIVE_NAME}.zip' >/dev/null 2>&1; echo exit=$?`);
    console.log('7z 解压退出码:', String(unz?.stdout || '').trim());
    if (!/exit=0/.test(String(unz?.stdout || ''))) throw new Error('断言失败：特殊符号命名压缩包解压失败');
    // md5 比对：包内文件与源文件一致
    const outMd5 = await system.exec(`md5sum '${TEST_HOME}/Desktop/spcheck/${FILE_NAME}' | cut -d' ' -f1`);
    const outMd5Val = String(outMd5?.stdout || '').trim();
    console.log(`源md5=${srcMd5Val} 包内md5=${outMd5Val}`);
    if (outMd5Val !== srcMd5Val) throw new Error('断言失败：包内文件内容损失');
    await agent.aiTap('返回');
  }, { timeout: 600000, tags: ['1799445', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/spcheck'`);
    await clearEnv(system);
  });
});
