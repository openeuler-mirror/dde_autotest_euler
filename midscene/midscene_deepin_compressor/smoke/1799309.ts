/**
 * 用例 PMSID: 1799309
 * 用例标题: 列表加密
 * 生成时间: 2026-11-23 18:12:54
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 测试数据集中放顶部
const FILE_NAME = 'f1.txt';
const ZIP_NAME = 'listenc.7z';
const PASSWORD = '123';

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -f '${TEST_HOME}/Desktop/${ZIP_NAME}' '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec(`rm -rf '${TEST_HOME}/Desktop/listenc'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799309-列表加密', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：桌面创建文件列表加密压缩包（7z -mhe=on 头部加密）
    await system.exec(`echo 'listenc-check-1799309' > '${TEST_HOME}/Desktop/${FILE_NAME}'`);
    await system.exec(`cd '${TEST_HOME}/Desktop' && 7z a -p'${PASSWORD}' -mhe=on '${ZIP_NAME}' '${FILE_NAME}' >/dev/null && rm -f '${FILE_NAME}'`);
    await system.exec('sync');
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799309-列表加密', async ({ device, uos, agent, system }) => {
    // 步骤 1: 添加一个文件列表加密压缩包文件到应用窗口
    console.log('===== 步骤 1: 添加列表加密压缩包 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('选择文件');
    await agent.aiWaitFor('显示文件管理器窗口');
    await agent.aiTap('窗口左侧边栏的桌面选项');
    await agent.aiTap(ZIP_NAME);
    await agent.aiTap('打开按钮');

    // 预期 1: 弹出解密窗口（列表加密包打开时先要密码）
    console.log('===== 预期 1: 弹出解密窗口 =====');
    await agent.aiAssert('显示解压密码输入弹窗');

    // 步骤 2: 输入正确的密码，点击确定按钮
    console.log('===== 步骤 2: 输入正确密码并确定 =====');
    await device.typeText(PASSWORD);
    await agent.aiTap('确定');

    // 预期 2: 展示压缩包内文件列表
    console.log('===== 预期 2: 展示文件列表 =====');
    await agent.aiAssert(`归档管理器显示文件列表界面，列表中有${FILE_NAME}`);

    // CLI 双验：正确密码可校验通过 + 错误密码解不开
    const ok = await system.exec(`7z t -p'${PASSWORD}' -y '${TEST_HOME}/Desktop/${ZIP_NAME}' >/dev/null 2>&1 && echo good || echo bad`);
    if (!/good/.test(String(ok?.stdout || ''))) throw new Error('断言失败：正确密码无法校验压缩包');
    const bad = await system.exec(`7z t -pwrongpwd -y '${TEST_HOME}/Desktop/${ZIP_NAME}' >/dev/null 2>&1 && echo notenc || echo encrypted`);
    if (!/encrypted/.test(String(bad?.stdout || ''))) throw new Error('断言失败：压缩包未加密');
  }, { timeout: 600000, tags: ['1799309', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
