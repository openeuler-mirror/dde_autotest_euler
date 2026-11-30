/**
 * 用例 PMSID: 1878193
 * 用例标题: 【搜索专项优化-v1.0】更新索引过程中关闭全文检索
 * 生成时间: 2026-09-11 11:04:52
 * 用例编写人: UT002411（胡戬）
 */

async function clearEnv(system) {
  try {
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true');
    // 清理桌面测试文件
    for (let i = 1; i <= 10; i++) {
      await system.exec(`rm -f ~/Desktop/1878193-test-${i}.txt`);
    }
    console.log('文件管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

describe('1878193-【搜索专项优化-v1.0】更新索引过程中关闭全文检索', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件：关闭"全文搜索"
    await system.exec(`dde-dconfig --set -a org.deepin.dde.file-manager -r org.deepin.dde.file-manager.search -k enableFullTextSearch -v false`);
    // await new Promise(resolve => setTimeout(resolve, 3000));
  });

  test('1878193-更新索引过程中关闭全文检索', async ({ device, agent, uos, system }) => {
    // 步骤1：打开文管（非最大化），设置-高级设置中，勾选开启全文搜索，然后立刻取消勾选关闭全文搜索
    console.log('步骤1: 打开文管，设置-高级设置中勾选开启全文搜索，然后立刻取消勾选');
    await uos.openApp('文件管理器');
    // await agent.aiWaitFor("文件管理器窗口已显示");

    // 打开设置
    await agent.aiTap("文件管理器右上角菜单按钮", { deepThink: true });
    await agent.aiTap("设置");
    // await agent.aiWaitFor("设置窗口已打开", { timeout: 10000 });

    // 进入高级设置下的搜索
    await agent.aiTap("侧边栏的高级设置", { deepThink: true });

    // 确认全文搜索当前为未勾选状态
    const isUnchecked = await agent.aiBoolean("全文搜索左侧复选框为未勾选状态");
    if (!isUnchecked) {
      // 如果已勾选，先取消勾选
      await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true });
      await agent.aiWaitFor("全文搜索左侧复选框为未勾选状态", { timeout: 10000 });
    }

    // 勾选开启全文搜索（开始更新索引）
    await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true });
    // await agent.aiWaitFor("全文搜索左侧复选框为勾选状态", { timeout: 10000 });
    console.log('已勾选开启全文搜索');

    // 立刻取消勾选关闭全文搜索
    await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true });
    await agent.aiWaitFor("全文搜索左侧复选框为未勾选状态", { timeout: 10000 });
    console.log('已立刻取消勾选关闭全文搜索');

    // 断言1：全文搜索关闭成功
    await agent.aiAssert("全文搜索左侧复选框为未勾选状态，全文搜索已关闭");
    console.log('断言1: 全文搜索关闭成功');

    // 关闭设置窗口
    await device.pressKey("Alt", "F4");

    // 步骤2：在桌面上新建10个测试文件，再次打开全文检索，检查更新索引是否正常
    console.log('步骤2: 在桌面上新建10个测试文件，再次打开全文检索，检查索引更新');

    // 创建10个测试文件
    for (let i = 1; i <= 10; i++) {
      await system.exec(`echo "1878193测试文件${i}，全文检索测试内容" > ~/Desktop/1878193-test-${i}.txt`);
    }
    console.log('已创建10个测试文件');
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 再次打开设置，开启全文检索
    await agent.aiTap("文件管理器右上角菜单按钮", { deepThink: true });
    await agent.aiTap("设置");
    // await agent.aiWaitFor("设置窗口已打开", { timeout: 10000 });
    await agent.aiTap("侧边栏的高级设置", { deepThink: true });

    // 勾选开启全文搜索
    await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true });
    // await agent.aiWaitFor("全文搜索左侧复选框为勾选状态", { timeout: 10000 });
    console.log('已再次开启全文搜索');

    // 等待索引更新完成
    await agent.aiWaitFor("全文搜索下方提示索引更新完成", { timeoutMs: 300000 });
    console.log('索引更新已完成');

    // 断言2：索引更新成功
    await agent.aiAssert("全文搜索左侧复选框为勾选状态，且下方提示索引更新完成");
    console.log('断言2: 索引更新成功');

    // 关闭设置窗口
    await device.pressKey("Alt", "F4");

  }, { timeout: 600000, tags: ['1878193', 'level3', 'search_optimization', 'hujian'] });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('2. afterAll: 清理测试套件');
    // 删除测试文件
    for (let i = 1; i <= 10; i++) {
      await system.exec(`rm -f ~/Desktop/1878193-test-${i}.txt`);
    }
    await clearEnv(system);
    await uos.showDesktop();
  });
});
