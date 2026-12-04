/**
 * 用例 PMSID: 1799543
 * 用例标题: 推荐选项
 * 生成时间: 2026-11-23 13:50:50
 * 用例编写人: UT002411(胡戬)
 */

// 账号/家目录唯一口径（铁律）：只用 TEST_USER / TEST_HOME
const TEST_USER = ((process.env.TEST_USERNAME || '') + '').trim();
if (!TEST_USER) throw new Error('缺少 TEST_USERNAME，请检查 .env');
const TEST_HOME = `/home/${TEST_USER}`;

// 文件类型关联配置文件（勾选状态持久化位置）
const CONF = `${TEST_HOME}/.config/deepin/deepin-compressor/deepin-compressor.conf`;

// 统计文件类型关联中未勾选（value=false）的数量
async function countUnchecked(system) {
  const r = await system.exec(`grep -c 'value=false' '${CONF}' 2>/dev/null || echo 0`);
  return parseInt(String(r?.stdout || '0').trim(), 10);
}

// 未勾选类型的指纹（哪些类型处于未勾选状态）
async function uncheckedFingerprint(system) {
  const r = await system.exec(`awk '/^\\[file_association/{sect=$0} /value=false/{print sect}' '${CONF}' | sort | md5sum | cut -d' ' -f1`);
  return String(r?.stdout || '').trim();
}

// 归档管理器清场（当前工程无 common.ts，清场逻辑写在脚本内）
async function clearEnv(system) {
  try {
    await system.exec("ps aux | grep deepin-compressor | grep -v grep | awk '{print $2}' | xargs kill -15 || true");
    console.log('归档管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1799543-推荐选项', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1799543-推荐选项', async ({ device, uos, agent, system }) => {
    // 步骤 1: 打开设置界面
    console.log('===== 步骤 1: 打开设置界面 =====');
    await uos.openApp('归档管理器');
    await agent.aiTap('右上角主菜单');
    await agent.aiTap('菜单中的设置');
    await agent.aiWaitFor('显示标题为设置的窗口');

    // 步骤 2: 进入文件类型页签，滚动到底部点击"推荐选项"
    console.log('===== 步骤 2: 点击推荐选项按钮 =====');
    await agent.aiTap('设置窗口中的文件类型选项卡');
    await agent.aiScroll('文件类型选项列表', { direction: 'down', distance: 10 });
    await agent.aiTap('文件类型列表底部的推荐选项按钮');
    await agent.aiTap('设置窗口右上角关闭按钮');

    // 步骤 3: 重启应用后已选中选项不会被改变
    console.log('===== 步骤 3: 重启应用验证选项保持 =====');
    // 优雅退出（X 关闭），确保配置落盘后读取硬判据
    await agent.aiTap('归档管理器窗口右上角关闭按钮:X');
    await agent.aiWaitFor('归档管理器窗口已关闭');
    const n1 = await countUnchecked(system);
    const fp1 = await uncheckedFingerprint(system);
    console.log(`推荐选项后未勾选数量=${n1}`);

    await uos.openApp('归档管理器');
    await agent.aiTap('右上角主菜单');
    await agent.aiTap('菜单中的设置');
    await agent.aiWaitFor('显示标题为设置的窗口');
    await agent.aiTap('设置窗口中的文件类型选项卡');
    // CLI 判据：重启后未勾选类型指纹与重启前一致
    const n2 = await countUnchecked(system);
    const fp2 = await uncheckedFingerprint(system);
    console.log(`重启后未勾选数量=${n2}`);
    if (fp2 !== fp1) throw new Error(`断言失败：重启后未勾选状态改变（前=${fp1}，后=${fp2}）`);
    if (n2 !== n1) throw new Error(`断言失败：重启后未勾选数量=${n2}，与重启前${n1}不一致`);
    // 视觉兜底：仅确认列表正常渲染（勾选状态以配置文件判据为准）
    await agent.aiAssert('文件类型设置列表正常显示多个文件类型复选框选项');
    await agent.aiTap('设置窗口右上角关闭按钮');
  }, { timeout: 600000, tags: ['1799543', 'smoke', 'hujian', 'level1'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await clearEnv(system);
  });
});
