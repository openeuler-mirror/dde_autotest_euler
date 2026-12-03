/**
 * 用例 PMSID: 1799177
 * 用例标题: 设置-解压后删除压缩文件3
 * 生成时间: 2026-11-24 21:05:00
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 应用配置目录（删除即恢复首次打开默认状态）
const APP_CONF_DIR = `${TEST_HOME}/.config/deepin/deepin-compressor`;
// 测试数据集中放顶部
const FILE_A = 'f1.txt';
const FILE_B = 'f2.txt';
const ZIP_NAME = 'delchk3.zip';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -rf '${APP_CONF_DIR}'`);
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}' '${TEST_HOME}/Desktop/${ZIP_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${ZIP_NAME.replace(/\.zip$/, '')}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799177-设置-解压后删除压缩文件3', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：CLI 造一个包含两个文件的压缩包
    await system.exec(`touch '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
    await system.exec(`zip -q -j '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}' && rm -f '${TEST_HOME}/Desktop/${FILE_A}' '${TEST_HOME}/Desktop/${FILE_B}'`);
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799177-设置-解压后删除压缩文件3', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开设置界面，选择"询问确认"
    console.log('===== 步骤 1: 设置选择询问确认 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('右上角主菜单');
    await agent.aiTap('设置');
    await agent.aiWaitFor('显示设置窗口');
    await agent.aiTap('解压后删除压缩文件右侧的下拉框');
    await agent.aiTap('下拉列表中的询问确认');
    await agent.aiAssert('解压后删除压缩文件当前显示询问确认');
    await agent.aiTap('设置窗口右上角关闭按钮:X');

    // 步骤 2: 解压一个压缩包，弹出询问对话框后选择"取消"
    console.log('===== 步骤 2: 解压后取消删除 =====');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiAssert('归档管理器显示文件列表界面');
    await agent.aiTap('解压');
    await agent.aiWaitFor('弹出询问是否删除压缩文件的对话框');
    await agent.aiTap('对话框中的取消按钮');
    // CLI 判据：取消后源压缩包未被删除
    let chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${ZIP_NAME}' && echo exists || echo missing`);
    if (!/exists/.test(String(chk?.stdout || ''))) throw new Error('断言失败：选择取消后源压缩包被删除');

    // 步骤 3: 再次解压，弹出询问对话框后选择"确定"
    console.log('===== 步骤 3: 解压后确认删除 =====');
    await agent.aiTap('返回');
    // 删除步骤 2 的解压产物，避免再次解压时先弹出"文件已存在"冲突对话框而非删除询问对话框
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/${ZIP_NAME.replace(/\.zip$/, '')}'`);
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');
    await agent.aiTap('解压');
    await agent.aiWaitFor('弹出询问是否删除压缩文件的对话框');
    await agent.aiTap('对话框中的确定按钮');
    // CLI 判据：确定后源压缩包被删除
    chk = await system.exec(`test -f '${TEST_HOME}/Desktop/${ZIP_NAME}' && echo exists || echo missing`);
    if (/exists/.test(String(chk?.stdout || ''))) throw new Error('断言失败：选择确定后源压缩包未被删除');
  }, { timeout: 600000, tags: ['1799177', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
