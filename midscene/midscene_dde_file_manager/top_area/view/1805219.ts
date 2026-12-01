// @ts-nocheck
/**
 * 用例 PMSID: 1805219
 * 用例标题: 排序-名称排序，数字+字母+汉字
 * 生成时间: 2026-08-03
 * 用例编写人: UT000649（黄甜）
 */

describe('1805219-排序-名称排序，数字+字母+汉字', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await system.cleanupFileManager();
    await system.exec('killall dde-file-manager', 500);
    await system.exec('touch ~/Desktop/1abc测试.txt', 500);
    await system.exec('touch ~/Desktop/2def文件.txt', 500);
    await system.exec('touch ~/Desktop/10ghi目录.txt', 500);
    await system.exec('touch ~/Desktop/11jkl数据.txt', 500);
  });

  test('1805219-排序-名称排序，数字+字母+汉字', async ({ device, agent, uos, system }) => {
    await uos.openApp('文件管理器');

    await agent.aiTap('左侧导航栏桌面');
    await agent.aiTap('地址栏右侧的列表视图按钮');

    await agent.aiAssert('文件管理器桌面目录下1abc测试.txt、2def文件.txt、10ghi目录.txt、11jkl数据.txt按数字整体比较升序排列，顺序为：1abc测试.txt < 2def文件.txt < 10ghi目录.txt < 11jkl数据.txt');

    await agent.aiTap('列表视图中的名称列表头');

    await agent.aiAssert('文件管理器桌面目录下1abc测试.txt、2def文件.txt、10ghi目录.txt、11jkl数据.txt按数字整体比较降序排列，顺序为：11jkl数据.txt > 10ghi目录.txt > 2def文件.txt > 1abc测试.txt');
  }, { timeout: 1800000, tags: ['1805219', 'level3', 'view', 'DITT', 'huangtian'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await system.exec('rm -f ~/Desktop/1abc测试.txt', 500);
    await system.exec('rm -f ~/Desktop/2def文件.txt', 500);
    await system.exec('rm -f ~/Desktop/10ghi目录.txt', 500);
    await system.exec('rm -f ~/Desktop/11jkl数据.txt', 500);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await agent.aiTap("菜单栏图标视图按钮");
    await system.cleanupFileManager();
    await system.exec('killall dde-file-manager');
  });
});