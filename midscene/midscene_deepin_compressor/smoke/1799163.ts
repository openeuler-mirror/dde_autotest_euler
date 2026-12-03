/**
 * 用例 PMSID: 1799163
 * 用例标题: 设置-压缩后删除原来的文件1
 * 生成时间: 2026-11-24 21:05:00
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 应用配置目录（删除即恢复首次打开默认状态）
const APP_CONF_DIR = `${TEST_HOME}/.config/deepin/deepin-compressor`;

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    await system.exec(`rm -rf '${APP_CONF_DIR}'`);
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799163-设置-压缩后删除原来的文件1', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799163-设置-压缩后删除原来的文件1', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开设置界面，检查"压缩后删除原来的文件"选项
    console.log('===== 步骤 1: 打开设置界面检查选项 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('右上角主菜单');
    await agent.aiTap('设置');
    await agent.aiWaitFor('显示设置窗口');

    // 预期 1: 有勾选和不勾选2种选项可以选择，点击后立即生效
    console.log('===== 预期: 勾选后立即生效 =====');
    // 配置已重置，默认未勾选
    await agent.aiAssert('压缩后删除原来的文件复选框显示未勾选');
    await agent.aiTap('压缩后删除原来的文件前面的复选框');
    await agent.aiAssert('压缩后删除原来的文件复选框显示已勾选');

    console.log('===== 预期: 取消勾选后立即生效 =====');
    await agent.aiTap('压缩后删除原来的文件前面的复选框');
    await agent.aiAssert('压缩后删除原来的文件复选框显示未勾选');

    await agent.aiTap('设置窗口右上角关闭按钮:X');
  }, { timeout: 600000, tags: ['1799163', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
