// @ts-nocheck
/**
 * 用例 PMSID: 1805105
 * 用例标题: 排序 - 列表视图下，拖动表头列名调整顺序 - 拖动修改时间列
 * 生成时间: 2026-08-03
 * 用例编写人: UT000649（黄甜）
 */

describe('1805105-排序 - 列表视图下，拖动表头列名调整顺序 - 拖动修改时间列', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('killall dde-file-manager', 500);
  });
  
  test('1805105-排序 - 列表视图下，拖动表头列名调整顺序 - 拖动修改时间列', async ({ device, agent, uos, system }) => {
    // 步骤1：创建测试目录结构
    await system.exec('mkdir -p ~/Documents/1805105测试目录/1805105test');
    await system.exec('mkdir -p ~/Documents/1805105测试目录2/1805105test2');

    // 步骤2：打开文件管理器，进入文档，进入1805105测试目录，切换到列表视图
    await uos.openApp("文件管理器");
    await agent.aiTap("左侧导航栏文档");
    await agent.aiTap("菜单栏列表视图按钮");

    // 步骤3：拖拽"修改时间"列表头调整顺序，验证列可以被拖拽
    await agent.aiDrag('修改时间', '类型');
    await agent.aiAssert('修改时间显示在大小右侧');

    // 步骤4：进入子目录1，验证子目录使用默认列顺序（不受父目录拖拽影响）
    await agent.aiTap("左侧导航栏文档");
    await agent.aiDoubleClick("1805105测试目录");
    await agent.aiTap("菜单栏列表视图按钮");
    await agent.aiAssert('修改时间显示在大小左侧');

    // 步骤5：导航到文档，进入1805105其他目录，验证其他目录也使用默认列顺序
    await agent.aiTap("左侧导航栏文档");
    await agent.aiDoubleClick("1805105测试目录2");
    await agent.aiTap("菜单栏列表视图按钮");
    await agent.aiAssert('修改时间显示在大小左侧');
    
  }, { timeout: 1800000, tags: ["1805105", "level3", "view", "DITT", "huangtian"] });
  
  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system, env }) => {
    console.log('5. afterAll: 清理测试套件');
    //清理测试目录
    await agent.aiTap("左侧导航栏文档");
    await agent.aiDrag('修改时间', '名称');
    await agent.aiTap("菜单栏图标视图按钮");
    await system.exec('rm -rf ~/Documents/1805105测试目录');
    await system.exec('rm -rf ~/Documents/1805105测试目录2');
    await system.cleanupFileManager();
    await system.exec('killall dde-file-manager');
  });
});
