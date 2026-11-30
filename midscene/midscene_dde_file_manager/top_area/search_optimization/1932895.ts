/**
 * 用例 PMSID: 1932895
 * 用例标题: 【搜索专项优化-v1.0】按退格键删除关键词时，检查搜索结果
 * 生成时间: 2026-09-10 13:50:28
 * 用例编写人: UT002411（胡戬）
 */

async function clearEnv(system) {
  try {
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true');
    // 清理测试文件
    await system.exec(`rm -f ~/test-1932895-1.txt ~/Desktop/test-1932895-2.txt`);
    console.log('文件管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1932895-【搜索专项优化-v1.0】按退格键删除关键词时，检查搜索结果', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置准备：创建包含关键词test的测试文件，确保搜索有结果
    await system.exec(`touch ~/test-1932895-1.txt`);
    await system.exec(`touch ~/Desktop/test-1932895-2.txt`);
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1932895-按退格键删除关键词时，检查搜索结果', async ({ device, agent, uos, system }) => {
    // 步骤1：打开文管进入计算机界面，在搜索栏中输入关键词：test
    console.log('步骤1: 打开文管进入计算机界面，在搜索栏中输入关键词：test');
    await uos.openApp('文件管理器', 3000, 20000, true);
    await agent.aiTap("文件管理器侧边栏的计算机");

    await agent.aiTap("右上角有放大镜的搜索输入框");
    // await agent.aiInput("test", "右上角有放大镜的搜索输入框");
    await device.typeText("test");
    await device.pressKey("Enter");
    await agent.aiWaitFor("显示文件名包含test的搜索结果", { timeout: 30000, deepThink: true });
    // 断言1：触发搜索，并且有搜索结果展示
    await agent.aiAssert("已触发搜索，并且搜索结果列表中有搜索结果展示");
    console.log('断言1: 触发搜索，并且有搜索结果展示');

    // 步骤2：在搜索过程中，退格键删除掉所有搜索关键词
    console.log('步骤2: 在搜索过程中，退格键删除掉所有搜索关键词');
    // await agent.aiTap("右上角有放大镜的搜索输入框");
    // 关键词test共4个字符，按退格键逐个删除，多按两次确保全部删除
    for (let i = 0; i < 6; i++) {
      await device.pressKey("Backspace");
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    // 断言2：搜索已停止
    await agent.aiAssert("搜索框中的关键词已全部删除，文件管理器已停止搜索，不再显示搜索结果");
    console.log('断言2: 搜索已停止');

  }, { timeout: 600000, tags: ['1932895', 'level3', 'search_optimization', 'hujian'] });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('2. afterAll: 清理测试套件');
    await clearEnv(system);
    await uos.showDesktop();
  });
});
