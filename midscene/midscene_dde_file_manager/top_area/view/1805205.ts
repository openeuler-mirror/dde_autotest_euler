// @ts-nocheck
/**
 * 用例 PMSID: 1805205
 * 用例标题: 视图-列表视图支持拖拽-"名称"列不支持改变顺序
 * 生成时间: 2026-08-03
 * 用例编写人: UT000649（黄甜）
 */

describe('1805205-视图-列表视图支持拖拽-"名称"列不支持改变顺序', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.exec('killall dde-file-manager', 500);
    await system.cleanupFileManager();
  });
  
  test('1805205-视图-列表视图支持拖拽-"名称"列不支持改变顺序', async ({ device, agent, uos, system }) => {
    // 步骤1：打开文件管理器，进入主目录，切换到列表视图
    await uos.openApp("文件管理器");
    await agent.aiTap("左侧导航栏文档");
    await agent.aiTap("菜单栏列表视图按钮");

    // 步骤2：尝试拖拽"名称"列表头到"大小"列表头后面，验证名称列无法被拖拽，位置不变
    await agent.aiAssert('名称列表头位于列表视图第一列');
    await agent.aiDrag('名称', '大小');
    await agent.aiAssert('名称列表头仍位于列表视图第一列');

    // 步骤3：尝试拖拽"类型"列表头到"名称"列表头前面，验证无法拖到名称列之前，名称仍为第一列
    await agent.aiDrag('类型', '名称');
    await agent.aiAssert('名称列表头仍位于列表视图第一列');
    
  }, { timeout: 1800000, tags: ["1805205", "level3", "view", "DITT", "huangtian"] });
  
  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system, env }) => {
    console.log('5. afterAll: 清理测试套件');
    await agent.aiTap("菜单栏图标视图按钮");
    await system.cleanupFileManager();
    await system.exec('killall dde-file-manager');
  });
});
