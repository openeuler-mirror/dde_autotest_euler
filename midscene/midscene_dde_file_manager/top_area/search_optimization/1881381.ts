/**
 * 用例 PMSID: 1881381
 * 用例标题: 【搜索专项优化-v1.0】不同视图下都能高亮显示命中的搜索内容
 * 生成时间: 2026-11-06 10:10:00
 * 用例编写人: UT006487（王薇）
 */

const keyword = '1881381高亮';
const testDirName = '1881381搜索高亮';
const testDirPath = `~/Desktop/${testDirName}`;
const testFiles = [
  '1881381高亮1.txt',
  '1881381高亮2.txt',
  '1881381高亮3.txt',
];

async function clearEnv(system) {
  try {
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true');
    await system.exec(`rm -rf ${testDirPath}`);
    console.log('文件管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

// 通过搜索结果空白处右键菜单切换显示方式（图标视图 / 列表视图）
async function switchSearchView(agent, viewName) {
  await agent.aiRightClick('搜索结果界面空白处', { deepThink: true });
  await agent.aiWaitFor('弹出右键菜单', { timeoutMs: 10000, deepThink: true });
  await agent.aiTap('右键菜单中的显示方式', { deepThink: true });
  await agent.aiWaitFor('显示方式子菜单已展开，可见图标视图和列表视图', { timeoutMs: 10000, deepThink: true });
  await agent.aiTap(`显示方式子菜单中的${viewName}`, { deepThink: true });
  await agent.aiWaitFor(`搜索结果已切换为${viewName}显示`, { timeoutMs: 20000, deepThink: true });
}

// 通过搜索结果空白处右键菜单点击"排序方式-名称"，用于切换升序/降序
async function sortByName(agent) {
  await agent.aiRightClick('搜索结果界面空白处', { deepThink: true });
  await agent.aiWaitFor('弹出右键菜单', { timeoutMs: 10000, deepThink: true });
  await agent.aiTap('右键菜单中的排序方式', { deepThink: true });
  await agent.aiWaitFor('排序方式子菜单已展开，可见名称、大小、类型、修改时间', { timeoutMs: 10000, deepThink: true });
  await agent.aiTap('排序方式子菜单中的名称', { deepThink: true });
  await agent.aiWaitFor('排序操作已执行，右键菜单已关闭且搜索结果列表已刷新', { timeoutMs: 20000, deepThink: true });
}

describe('1881381-【搜索专项优化-v1.0】不同视图下都能高亮显示命中的搜索内容', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置数据：准备 3 个文件名都含同一关键词的文件，保证至少 3 个搜索结果
    await system.exec(`mkdir -p ${testDirPath}`);
    for (const file of testFiles) {
      await system.exec(`echo "1881381 搜索专项优化 高亮显示" > ${testDirPath}/${file}`);
    }
    console.log('测试文件准备完成');
  });

  test('1881381-【搜索专项优化-v1.0】不同视图下都能高亮显示命中的搜索内容', async ({ device, agent, uos, system }) => {
    // 前置准备：进入测试目录，搜索出至少 3 个结果，停留在搜索结果界面
    console.log('前置准备: 进入测试目录并搜索关键词，得到至少3个搜索结果');
    await uos.openApp('文件管理器', 2000, 20000, true);
    await agent.aiWaitFor('文件管理器窗口已显示', { timeoutMs: 30000 });
    await agent.aiTap('文件管理器侧边栏的主目录', { deepThink: true });
    await agent.aiTap('文件管理器侧边栏的桌面目录', { deepThink: true });
    await agent.aiDoubleClick(`桌面上的“${testDirName}”文件夹`, { deepThink: true });
    await agent.aiWaitFor('测试目录已打开，可见3个含“1881381高亮”的文件', { timeoutMs: 20000, deepThink: true });
    await device.pressKey('F5');
    await agent.aiTap('右上角有放大镜的搜索输入框', { deepThink: true });
    await device.typeText(keyword);
    await device.pressKey('Enter');
    await agent.aiWaitFor('搜索结果中显示3个文件名含“1881381高亮”的文件', { timeoutMs: 90000, deepThink: true });
    await agent.aiAssert('搜索结果中有3个文件名包含“1881381高亮”的文件，且当前处于搜索结果界面');
    console.log('前置准备完成: 已得到3个搜索结果');

    // 步骤1：切换到图标视图，检查是否高亮显示命中的搜索内容
    console.log('步骤1: 切换到图标视图，检查命中关键词是否高亮显示');
    await switchSearchView(agent, '图标视图');
    await agent.aiAssert('图标视图下搜索结果的文件名中，与搜索关键词“1881381高亮”相同的文字以蓝色高亮显示');
    await agent.logScreenshot('步骤1-图标视图下关键词高亮', { content: '图标视图搜索结果关键词高亮' });
    console.log('步骤1完成: 图标视图下关键词高亮显示');

    // 步骤2：切换到列表视图，检查是否高亮显示命中的搜索内容
    console.log('步骤2: 切换到列表视图，检查命中关键词是否高亮显示');
    await switchSearchView(agent, '列表视图');
    await agent.aiAssert('列表视图下搜索结果的文件名中，与搜索关键词“1881381高亮”相同的文字以蓝色高亮显示');
    await agent.logScreenshot('步骤2-列表视图下关键词高亮', { content: '列表视图搜索结果关键词高亮' });
    console.log('步骤2完成: 列表视图下关键词高亮显示');

    // 步骤3：点击排列方式进行升降序排序，检查排序过程中是否高亮显示命中的搜索内容
    console.log('步骤3: 点击排序方式，先进行一次名称排序，检查关键词高亮');
    await sortByName(agent);
    await agent.aiAssert('搜索结果已按文件名称排序，文件名按名称递增或递减排列');
    await agent.aiAssert('搜索结果已按文件名称排序，且文件名中与搜索关键词“1881381高亮”相同的文字以蓝色高亮显示');
    await agent.logScreenshot('步骤3-升序排序后关键词高亮', { content: '排序后关键词仍高亮' });

    console.log('步骤3: 再次点击排序方式中的名称，切换升降序，检查关键词高亮');
    await sortByName(agent);
    await agent.aiAssert('搜索结果仍按文件名称排列，文件名按名称递增或递减排列');
    await agent.aiAssert('搜索结果已按文件名称排序，且文件名中与搜索关键词“1881381高亮”相同的文字以蓝色高亮显示');
    await agent.logScreenshot('步骤3-降序排序后关键词高亮', { content: '升降序切换后关键词仍高亮' });
    console.log('步骤3完成: 排序过程中关键词始终高亮显示');

  }, { timeout: 600000, tags: ['1881381', 'level3', 'search_optimization', 'wangwei'] });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('2. afterAll: 清理测试套件');
    await agent.aiTap('搜索结果界面空白处', { deepThink: true });
    await device.pressKey('Escape');
    await clearEnv(system);
    await uos.showDesktop();
  });
});
