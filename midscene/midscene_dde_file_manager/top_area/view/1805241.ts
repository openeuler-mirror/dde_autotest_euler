// @ts-nocheck
/**
 * 用例 PMSID: 1805241
 * 用例标题: 排序-名称排序，汉字排序，多汉字
 * 生成时间: 2026-08-03
 * 用例编写人: UT000649（黄甜）
 */

describe('1805241-排序-名称排序，汉字排序，多汉字', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.cleanupFileManager();
    await system.exec('killall dde-file-manager', 500);
    await system.exec('touch ~/Desktop/测试文件甲.txt', 500);
    await system.exec('touch ~/Desktop/测试文件乙.txt', 500);
    await system.exec('touch ~/Desktop/测试文件丙.txt', 500);
    await system.exec('touch ~/Desktop/测试文件丁.txt', 500);
  });

  test('1805241-排序-名称排序，汉字排序，多汉字', async ({ device, agent, uos, system }) => {
    await uos.openApp('文件管理器');

    await agent.aiTap('左侧导航栏桌面');
    await agent.aiTap('地址栏右侧的列表视图按钮');

    // 步骤1：升序排序（箭头向上）验证
    console.log('步骤1：升序排序（箭头向上）验证');
    try {
      await agent.aiAssert('名称列表头的三角箭头向上');
    } catch (e) {
      console.log('当前为降序，点击切换为升序');
      await agent.aiTap('列表视图中的名称列表头');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    await agent.aiAssert('桌面目录下排序为：测试文件丙.txt、测试文件丁.txt、测试文件甲.txt、测试文件乙.txt');

    // 步骤2：降序排序（箭头向下）验证
    console.log('步骤2：降序排序（箭头向下）验证');
    try {
      await agent.aiAssert('名称列表头的三角箭头向下');
    } catch (e) {
      console.log('当前为升序，点击切换为降序');
      await agent.aiTap('列表视图中的名称列表头');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    await agent.aiAssert('桌面目录下排序为：测试文件乙.txt、测试文件甲.txt、测试文件丁.txt、测试文件丙.txt');
  }, { timeout: 1800000, tags: ['1805241', 'level3', 'view', 'DITT', 'huangtian'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await agent.aiTap("菜单栏图标视图按钮");
    await system.exec('rm -f ~/Desktop/测试文件甲.txt', 500);
    await system.exec('rm -f ~/Desktop/测试文件乙.txt', 500);
    await system.exec('rm -f ~/Desktop/测试文件丙.txt', 500);
    await system.exec('rm -f ~/Desktop/测试文件丁.txt', 500);
    await system.cleanupFileManager();
    await system.exec('killall dde-file-manager');
  });
});