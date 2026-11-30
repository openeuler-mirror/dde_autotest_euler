/**
 * 用例 PMSID: 1878195
 * 用例标题: 【搜索专项优化-v1.0】更新索引过程中关闭全文检索
 * 生成时间: 2026-09-11 11:04:52
 * 用例编写人: UT002411（胡戬）
 */

async function clearEnv(system) {
  try {
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true');
    await system.exec(`rm -f ~/Desktop/1878195search.txt`);
    console.log('文件管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1878195-【搜索专项优化-v1.0】更新索引过程中关闭全文检索', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件1：关闭"全文搜索"
    await system.exec(`dde-dconfig --set -a org.deepin.dde.file-manager -r org.deepin.dde.file-manager.search -k enableFullTextSearch -v false`);
    // 前置条件2：在桌面上创建1878195search.txt，写入内容
    await system.exec(`echo "这个是搜索专项优化测试文档" > ~/Desktop/1878195search.txt`);
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1878195-更新索引过程中关闭全文检索', async ({ device, agent, uos, system }) => {
    // 步骤1：打开文管（非最大化），设置-高级设置中勾选开启全文搜索，然后立刻取消勾选关闭
    console.log('步骤1: 打开文管，设置-高级设置中勾选开启全文搜索，然后立刻取消勾选');
    await uos.openApp('文件管理器');

    await agent.aiTap("文件管理器右上角菜单按钮", { deepThink: true });
    await agent.aiTap("设置");
    await agent.aiTap("侧边栏的高级设置", { deepThink: true });

    // 确认全文搜索当前为未勾选状态
    const isUnchecked = await agent.aiBoolean("全文搜索左侧复选框为未勾选状态");
    if (!isUnchecked) {
      await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true });
      await agent.aiWaitFor("全文搜索左侧复选框为未勾选状态", { timeout: 10000 });
    }

    // 勾选开启全文搜索（开始更新索引）
    await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true });
    console.log('已勾选开启全文搜索');

    // 立刻取消勾选关闭全文搜索
    await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true });
    await agent.aiWaitFor("全文搜索左侧复选框为未勾选状态", { timeout: 10000 });
    console.log('已立刻取消勾选关闭全文搜索');

    // 断言1：全文搜索关闭成功
    await agent.aiAssert("全文搜索左侧复选框为未勾选状态，全文搜索已关闭");
    console.log('断言1: 全文搜索关闭成功');

    // 步骤2：关闭设置窗口
    console.log('步骤2: 关闭设置窗口');
    await device.pressKey("Alt", "F4");

    // 步骤3：在文管右上角搜索栏中输入内容："这个是搜索专项优化测试文档"
    console.log('步骤3: 在文管搜索栏中输入内容"这个是搜索专项优化测试文档"');
    await agent.aiTap("右上角有放大镜的搜索输入框");
    await agent.aiInput("这个是搜索专项优化测试文档", "右上角有放大镜的搜索输入框");
    await device.pressKey("Enter");
    await agent.aiWaitFor("搜索结果加载完毕", { timeout: 30000, deepThink: true });

    // 断言2：无法搜索到1878195search.txt文档
    await agent.aiAssert("搜索结果中没有1878195search.txt文档");
    console.log('断言2: 无法搜索到1878195search.txt文档');

    // 步骤4：设置中开启全文检索
    console.log('步骤4: 设置中开启全文检索');
    await agent.aiTap("文件管理器右上角菜单按钮", { deepThink: true });
    await agent.aiTap("设置");
    await agent.aiTap("侧边栏的高级设置", { deepThink: true });

    // 勾选开启全文搜索
    await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true });
    console.log('已开启全文搜索');

    // 断言3：开启成功
    await agent.aiAssert("全文搜索左侧复选框为勾选状态，全文搜索已开启成功");
    console.log('断言3: 开启成功');

    // 关闭设置窗口
    await device.pressKey("Alt", "F4");

  }, { timeout: 600000, tags: ['1878195', 'level3', 'search_optimization', 'hujian'] });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('2. afterAll: 清理测试套件');
    await system.exec(`rm -f ~/Desktop/1878195search.txt`);
    await clearEnv(system);
    await uos.showDesktop();
  });
});
