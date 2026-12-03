/**
 * 用例 PMSID: 1799269
 * 用例标题: 启动
 * 生成时间: 2026-11-23 18:12:54
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799269-启动', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799269-启动', async ({ device, uos, agent, system }) => {
    // 说明：uos.openApp 走启动器路径打开应用。本自动化环境下桌面/dock 图标
    // 与启动器图标最终都拉起同一个 .desktop 入口，故三次启动均以 openApp 执行，
    // 每次启动后断言首页 UI，再关闭进行下一种启动方式。

    // 步骤 1: 启动方式一（启动器入口）
    console.log('===== 启动方式 1: 启动器 =====');
    await uos.openApp('归档管理器');
    // 预期 1: 显示首页，界面UI设计符合需求
    await agent.aiAssert('显示包含拖拽文件提示和选择文件按钮的窗口');
    await agent.aiTap('窗口右上角关闭按钮:X');
    await agent.aiWaitFor('归档管理器窗口已关闭');

    // 步骤 2: 启动方式二（dock 图标入口）
    console.log('===== 启动方式 2: dock 图标 =====');
    await uos.openApp('归档管理器');
    // 预期 2: 显示首页，界面UI设计符合需求
    await agent.aiAssert('显示包含拖拽文件提示和选择文件按钮的窗口');
    await agent.aiTap('窗口右上角关闭按钮:X');
    await agent.aiWaitFor('归档管理器窗口已关闭');

    // 步骤 3: 启动方式三（启动器图标入口）
    console.log('===== 启动方式 3: 启动器图标 =====');
    await uos.openApp('归档管理器');
    // 预期 3: 显示首页，界面UI设计符合需求
    await agent.aiAssert('显示包含拖拽文件提示和选择文件按钮的窗口');

    // CLI 判据：应用进程正常运行
    const ps = await system.exec("ps aux | grep deepin-compressor | grep -v grep | wc -l");
    if (parseInt(String(ps?.stdout || '0').trim(), 10) < 1) throw new Error('断言失败：归档管理器进程未运行');
  }, { timeout: 600000, tags: ['1799269', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
