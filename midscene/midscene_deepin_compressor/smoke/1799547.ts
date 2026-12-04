/**
 * 用例 PMSID: 1799547
 * 用例标题: 窗口多开
 * 生成时间: 2026-11-23 13:50:50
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

describe('1799547-窗口多开', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799547-窗口多开', async ({ device, uos, agent, system }) => {
    // 步骤 1: 启动多个应用窗口
    // 注意：视觉模型将首页描述为"拖拽文件（夹)到此+选择文件"界面，描述需与实际UI一致；
    // 第二个窗口与第一个完全重叠，需先按 class 计数确认，再移开窗口供视觉确认
    console.log('===== 步骤 1: 启动多个应用窗口 =====');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor('显示包含拖拽文件提示和选择文件按钮的窗口');
    await uos.openApp('归档管理器');
    await agent.aiWaitFor('显示包含拖拽文件提示和选择文件按钮的窗口');

    // 预期：支持开启多个应用窗口
    // CLI 判据：按窗口 class 精确统计 deepin-compressor 窗口数 >= 2（避免误匹配标题含"归档管理器"的其他窗口）
    const cnt = await system.exec("xdotool search --class 'deepin-compressor' 2>/dev/null | wc -l");
    const n = parseInt(String(cnt?.stdout || '0').trim(), 10);
    if (!(n >= 2)) throw new Error(`断言失败：归档管理器窗口数=${n}，应>=2`);

    // 将两个重叠的窗口分开摆放，供视觉确认
    await system.exec("xdotool search --class 'deepin-compressor' | head -1 | xargs -I{} xdotool windowmove {} 60 150");
    await system.exec("xdotool search --class 'deepin-compressor' | tail -1 | xargs -I{} xdotool windowmove {} 700 300");
    await agent.aiAssert('屏幕上同时显示两个包含拖拽文件提示和选择文件按钮的应用窗口');
  }, { timeout: 600000, tags: ['1799547', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
