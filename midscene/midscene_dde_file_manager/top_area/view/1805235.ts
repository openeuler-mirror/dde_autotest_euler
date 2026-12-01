// @ts-nocheck
/**
 * 用例 PMSID: 1805235
 * 用例标题: 排序-名称排序，特殊字符排序，多特殊字符
 * 生成时间: 2026-08-03
 * 用例编写人: UT000649（黄甜）
 */

describe('1805235-排序-名称排序，特殊字符排序，多特殊字符', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.cleanupFileManager();
    await system.exec('killall dde-file-manager', 500);
    await system.exec("mkdir -p ~/Desktop/'08.27海南寰宇646.92T乌克兰TK10420250831'", 500);
    await system.exec("mkdir -p ~/Desktop/'08.29海南寰宇718T乌克兰103+104'", 500);
    await system.exec("mkdir -p ~/Desktop/'08.30海南寰宇717.92T乌克兰103'", 500);
    await system.exec("mkdir -p ~/Desktop/'08.31.a.b.c'", 500); 

    await system.exec("touch ~/Desktop/'!#$%&()+' .txt", 500);
    await system.exec("touch ~/Desktop/'-.;=@[]' .txt", 500);
    await system.exec("touch ~/Desktop/'^_`{}~' .txt", 500);
  });

  test('1805235-排序-名称排序，特殊字符排序，多特殊字符', async ({ device, agent, uos, system }) => {
    await uos.openApp('文件管理器');
    
    await agent.aiTap('左侧导航栏桌面');
    await agent.aiTap('地址栏右侧的列表视图按钮');

    // 步骤1：确认升序排序（箭头向上）后验证排序结果
    console.log('步骤1：确认升序排序（箭头向上）后验证排序结果');
    try {
      await agent.aiAssert('名称列表头的三角箭头向上');
    } catch (e) {
      console.log('当前为降序，点击切换为升序');
      await agent.aiTap('列表视图中的名称列表头');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    await agent.aiAssert('桌面目录下3个特殊字符文件按名称排列顺序为：-.;=@[]、!#$%&()+、^_`{}~');

    // 步骤2：切换为降序排序（箭头向下）后验证排序结果
    console.log('步骤2：切换为降序排序（箭头向下）后验证排序结果');
    await agent.aiTap('列表视图中的名称列表头')
    await agent.aiAssert('名称列表头的三角箭头向下');
    await agent.aiAssert('桌面目录下3个特殊字符文件按名称排列顺序为：^_`{}~、!#$%&()+、-.;=@[]');

    // 步骤3：切换回升序排序（箭头向上）后验证文件夹排序
    console.log('步骤3：切换回升序排序（箭头向上）后验证文件夹排序');
    await agent.aiTap('列表视图中的名称列表头')
    await agent.aiAssert('名称列表头的三角箭头向上');
    await agent.aiAssert('桌面目录下文件夹按名称排列顺序为：08.27海南寰宇646.92T乌克兰TK10420250831、08.29海南寰宇718T乌克兰103+104、08.30海南寰宇717.92T乌克兰103、08.31.a.b.c');
  }, { timeout: 1800000, tags: ['1805235', 'level3', 'view', 'DITT', 'huangtian'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');   
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await agent.aiTap("菜单栏图标视图按钮");
    await system.exec("rm -rf ~/Desktop/08.27海南寰宇646.92T乌克兰TK10420250831");
    await system.exec("rm -rf ~/Desktop/08.29海南寰宇718T乌克兰103+104");
    await system.exec("rm -rf ~/Desktop/08.30海南寰宇717.92T乌克兰103");
    await system.exec("rm -rf ~/Desktop/08.31.a.b.c");
    await system.exec("rm ~/Desktop/'!#$%&()+' .txt");
    await system.exec("rm ~/Desktop/'-.;=@[]' .txt");
    await system.exec("rm ~/Desktop/'^_`{}~' .txt");
    await system.cleanupFileManager();
    await system.exec('killall dde-file-manager');
  });
});