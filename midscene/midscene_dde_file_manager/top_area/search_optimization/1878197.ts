/**
 * 用例 PMSID: 1878197
 * 用例标题: 【搜索专项优化-v1.0】更新文件名，立刻能搜索到
 * 生成时间: 2026-09-11 11:04:52
 * 用例编写人: UT002411（胡戬）
 */

async function clearEnv(system) {
  try {
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true');
    await system.exec(`rm -f ~/Desktop/1878197test.txt ~/Desktop/1878197new.txt`);
    console.log('文件管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1878197-【搜索专项优化-v1.0】更新文件名，立刻能搜索到', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：开启"全文搜索"
    await system.exec(`dde-dconfig --set -a org.deepin.dde.file-manager -r org.deepin.dde.file-manager.search -k enableFullTextSearch -v true`);
  });

  test('1878197-更新文件名，立刻能搜索到', async ({ device, agent, uos, system }) => {
    // 步骤1：在桌面上创建1878197test.txt，写入内容
    console.log('步骤1: 在桌面上创建1878197test.txt，写入内容');
    await system.exec(`echo "this is a test file，搜索专项优化测试文档" > ~/Desktop/1878197test.txt`);
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 步骤2：打开文管（默认窗口），进入桌面目录，将1878197test.txt重命名为1878197new.txt
    console.log('步骤2: 打开文管，进入桌面目录，将1878197test.txt重命名为1878197new.txt');
    await uos.openApp('文件管理器');
    await agent.aiTap("文件管理器侧边栏的桌面");

    // 右键重命名
    await agent.aiRightClick("1878197test.txt", { deepThink: true });
    await agent.aiTap("重命名");
    await device.pressKey("Ctrl", "a");
    await device.typeText("1878197new.txt");
    await device.pressKey("Enter");
    await agent.aiWaitFor("文件名已显示为1878197new.txt", { timeout: 10000, deepThink: true });

    // 断言1：重命名成功
    await agent.aiAssert("文件已成功重命名为1878197new.txt，桌面目录中显示1878197new.txt文件");
    console.log('断言1: 重命名成功');

    // 步骤3：在文管右上角搜索栏中输入内容：搜索专项优化测试文档，进行搜索
    console.log('步骤3: 在搜索栏中输入"搜索专项优化测试文档"进行搜索');
    await agent.aiTap("右上角有放大镜的搜索输入框");
    await device.typeText("搜索专项优化测试文档");
    await device.pressKey("Enter");
    await agent.aiWaitFor("搜索结果加载完成", { timeout: 30000, deepThink: true });

    // 断言2：能搜出桌面上的1878197new.txt文档
    await agent.aiAssert("搜索结果中有桌面上的1878197new.txt文档", { deepThink: true });
    console.log('断言2: 能搜出桌面上的1878197new.txt文档');

  }, { timeout: 600000, tags: ['1878197', 'level3', 'search_optimization', 'hujian'] });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('2. afterAll: 清理测试套件');
    await system.exec(`rm -f ~/Desktop/1878197test.txt ~/Desktop/1878197new.txt`);
    await clearEnv(system);
    await uos.showDesktop();
  });
});
