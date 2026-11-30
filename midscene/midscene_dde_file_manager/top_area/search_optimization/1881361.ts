/**
 * 用例 PMSID: 1881361
 * 用例标题: 【搜索专项优化-v1.0】命中文件内容后重命名文件，再次搜索
 * 生成时间: 2026-09-10 16:12:11
 * 用例编写人: UT002411（胡戬）
 */

async function clearEnv(system) {
  try {
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true');
    // 清理测试文件
    await system.exec(`rm -f ~/1881361a.txt ~/1881361a-new.txt`);
    console.log('文件管理器环境清理完成');
  } catch (err) {
    console.error('清理环境失败:', err);
  }
}

async function updateSearch(system, agent) {
  try {
    await agent.aiTap("文件管理器右上角菜单按钮");
    await agent.aiTap("菜单中的设置");
    await agent.aiTap("侧边栏的高级设置");
    const isUpdate = await agent.aiBoolean("全文搜索下方提示正在更新索引");
    if (isUpdate) {
      await agent.aiWaitFor("全文搜索下方提示索引更新完成", { timeout: 10000 });
    }
    else
      await agent.aiTap("全文搜索下方的立即更新索引", { deepThink: true }); 
      await agent.aiWaitFor("全文搜索下方提示索引更新完成", { timeout: 10000 });
    console.log('全文检索已更新');
    // 关闭设置窗口
    await device.pressKey("Alt", "F4");
  } catch (err) {
    console.error('索引更新失败:', err);
  }
}

describe('1881361-【搜索专项优化-v1.0】命中文件内容后重命名文件，再次搜索', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await clearEnv(system);
    await uos.showDesktop();
    // 前置条件1：开启"全文搜索"
    await system.exec(`dde-dconfig --set -a org.deepin.dde.file-manager -r org.deepin.dde.file-manager.search -k enableFullTextSearch -v true`);
    // 等待配置生效
    await new Promise(resolve => setTimeout(resolve, 3000));
    // 前置条件2：在主目录创建一个1881361a.txt，内容为：全文检索已经被搜索到
    await system.exec(`echo "全文检索已经被搜索到" > ~/1881361a.txt`);
    // 等待文件被索引
    await new Promise(resolve => setTimeout(resolve, 3000));
  });

  test('1881361-命中文件内容后重命名文件，再次搜索', async ({ device, agent, uos, system }) => {
    // 步骤1：打开文管，搜索框中输入"全文检索已经被搜索到"
    console.log('步骤1: 打开文管，搜索框中输入"全文检索已经被搜索到"');
    await uos.openApp('文件管理器');
    // await updateSearch(system, agent);
    await agent.aiTap("文件管理器侧边栏的主目录");
    await agent.aiTap("右上角有放大镜的搜索输入框");
    await device.typeText("全文检索已经被搜索到");
    await device.pressKey("Enter");
    await agent.aiWaitFor("搜索结果中有1881361a.txt文件", { timeout: 60000, deepThink: true });
    // 断言1：搜索结果中有1881361a.txt
    await agent.aiAssert("搜索结果中有1881361a.txt文件");
    console.log('断言1: 搜索结果中有1881361a.txt');

    // 步骤2：在当前搜索结果界面，将1881361a.txt重命名为1881361a-new.txt
    console.log('步骤2: 在当前搜索结果界面，将1881361a.txt重命名为1881361a-new.txt');
    await agent.aiRightClick("搜索结果中的1881361a.txt文件", { deepThink: true });
    await agent.aiTap("重命名");
    await device.typeText("1881361a-new");
    await device.pressKey("Enter");
    console.log('重命名完成: 1881361a.txt已重命名为1881361a-new.txt');

    // 步骤3：按esc退出搜索，在设置-高级设置中，关闭全文检索再打开，等待索引更新完成，关闭设置窗口
    console.log('步骤3: 按esc退出搜索，在设置-高级设置中关闭全文检索再打开，等待索引更新完成');
    await agent.aiTap("右上角有放大镜的搜索输入框");
    await device.pressKey("Esc");
    await agent.aiTap("文件管理器右上角菜单按钮");
    await agent.aiTap("菜单中的设置");
    await agent.aiTap("侧边栏的高级设置");

    // 检查全文搜索当前状态，若已勾选则先关闭
    const isFullTextChecked = await agent.aiBoolean("全文搜索左侧复选框为勾选状态");
    if (isFullTextChecked) {
      // 关闭全文检索
      await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true }); 
      // await agent.aiWaitFor("全文搜索左侧复选框为未勾选状态", { timeout: 10000 });
      console.log('全文检索已关闭');
    }

    // 再打开全文检索
    await agent.aiTap("全文搜索左侧复选框的中心", { deepThink: true });
    // await agent.aiWaitFor("全文搜索左侧复选框为勾选状态", { timeout: 10000 });
    console.log('全文检索已重新打开');
    // 等待索引更新完成
    await agent.aiWaitFor("全文搜索下方提示索引更新完成", { timeoutMs: 300000 });
    console.log('索引更新完成');
    // 关闭设置窗口
    await device.pressKey("Alt", "F4");

    // 步骤4：在计算机界面，点击主目录，在右上角搜索栏中再次输入"全文检索已经被搜索到"
    console.log('步骤4: 在计算机界面，点击主目录，再次搜索"全文检索已经被搜索到"');
    await agent.aiTap("文件管理器侧边栏的主目录");
    await agent.aiTap("右上角有放大镜的搜索输入框");
    await device.typeText("全文检索已经被搜索到");
    await device.pressKey("Enter");
    await agent.aiWaitFor("搜索结果中有1881361a-new.txt文件", { timeout: 60000, deepThink: true });
    // 断言2：只能搜索到1881361a-new.txt，搜不到1881361a.txt
    await agent.aiAssert("搜索结果中有1881361a-new.txt文件");
    await agent.aiAssert("搜索结果中没有名为1881361a.txt的文件");
    console.log('断言2: 只能搜索到1881361a-new.txt，搜不到1881361a.txt');

  }, { timeout: 900000, tags: ['1881361', 'level3', 'search_optimization', 'hujian'] });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('2. afterAll: 清理测试套件');
    // 删除测试文件
    await clearEnv(system);
    await uos.showDesktop();
  });
});
