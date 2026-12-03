/**
 * 用例 PMSID: 1799045
 * 用例标题: 解压过程添加注释-输入检查
 * 生成时间: 2026-11-25 16:45:00
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部：带注释的 zip 包 + 追加输入的汉字
const FILE_A = 'f1.txt';
const ZIP_NAME = 'cmt.zip';
const INIT_COMMENT = '初始注释内容';
const INPUT_TEXT = '测试汉字注释';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799045-解压过程添加注释-输入检查', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：造一个带注释的 zip 压缩包（zip -z 写入注释）
    await system.exec(`head -c 102400 /dev/urandom > '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_A}' && printf '${INIT_COMMENT}\n' | zip -z '${TEST_HOME}/Desktop/${ZIP_NAME}' >/dev/null && rm -f '${TEST_HOME}/Desktop/${FILE_A}'`);
    await system.exec('sync');
    // 造数自检：注释确实写入压缩包
    const zc = await system.exec(`unzip -z '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    if (!String(zc?.stdout || '').includes(INIT_COMMENT)) throw new Error('前置失败：压缩包注释未写入');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799045-解压过程添加注释-输入检查', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加有注释的zip压缩包到应用
    console.log('===== 步骤 1: 打开带注释的压缩包 =====');
    // 等待桌面图标刷新可见（shell 造数后桌面可能延迟显示新文件）
    await agent.aiWaitFor(`桌面上显示${ZIP_NAME}的文件图标`);
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面');

    // 步骤 2: 打开注释窗口，输入一些汉字
    console.log('===== 步骤 2: 注释窗口输入汉字 =====');
    // 沿用存量 1799033 验证过的注释窗口入口：标题栏信息图标
    await agent.aiTap('标题栏上方的图标①，位于＋右侧', { deepThink: true });
    await agent.aiWaitFor('文件信息窗口已显示');
    await agent.aiTap('注释内容');
    await device.typeText(INPUT_TEXT);
    // 预期 1: 可以输入汉字，并在界面正常显示（注：注释框原有造数注释，新输入内容追加其后）
    await agent.aiAssert(`注释区域中包含新输入的汉字"${INPUT_TEXT}"`);

    // 收尾：关闭文件信息窗口与主窗口
    await agent.aiTap('文件信息窗口右上角x按钮');
    await agent.aiTap('窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1799045', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
