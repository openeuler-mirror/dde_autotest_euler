// @ts-nocheck
/**
 * 用例 PMSID: 1805147
 * 用例标题: 视图-列表视图支持拖拽表头-隐藏表头后，修改表头排序
 * 生成时间: 2026-08-03
 * 用例编写人: UT000649（黄甜）
 */

describe('1805147-视图-列表视图支持拖拽表头-隐藏表头后，修改表头排序', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('killall dde-file-manager', 500);
    await system.cleanupFileManager();
  });
  
  test('1805147-视图-列表视图支持拖拽表头-隐藏表头后，修改表头排序', async ({ device, agent, uos, system }) => {
    // 步骤1：打开文件管理器，进入任意目录（主目录），切换到列表视图
    await uos.openApp("文件管理器");
    await agent.aiTap("左侧导航栏文档");
    await agent.aiTap("菜单栏列表视图按钮");

    // 步骤2：右键点击列表表头区域，取消勾选"修改时间"以隐藏该表头
    await agent.aiRightClick('名称');
    await agent.aiTap("修改时间选项");

    // 步骤3：拖拽"类型"列表头到"大小"列表头前面
    await agent.aiDrag('类型', '大小');
    
    // 步骤4：验证新的表头顺序为：名称，类型，大小
    await agent.aiAssert('列表视图表头顺序为：名称、类型、大小');
    
  }, { timeout: 1800000, tags: ["1805147", "level3", "view", "DITT", "huangtian"] });
  
  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system, env }) => {
    console.log('5. afterAll: 清理测试套件');
    //清理测试目录
    await agent.aiDrag('大小', '名称');
    await agent.aiRightClick('名称');
    await agent.aiTap("修改时间选项");
    await agent.aiTap("菜单栏图标视图按钮");
    await system.cleanupFileManager();
    await system.exec('killall dde-file-manager');
  });
});
