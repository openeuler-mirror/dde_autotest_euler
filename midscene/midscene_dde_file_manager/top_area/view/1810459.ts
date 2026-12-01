// @ts-nocheck

/**
 * 用例 PMSID: 1810459
 * 用例标题: 视图-图标视图/列表视图-文件名称超长时tooltip显示
 * 生成时间: 2026-08-03
 * 用例编写人: UT000649（黄甜）
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME;

const longFileName = '这是一个非常长的文件名用于测试tooltip显示功能这是一个非常长的文件名用于测试tooltip显示功能这是一个非常长的文件名用于测试tooltip显示功能这是一个非常长的文件名用于测试tooltip显示功能这是一个非常长的文件名用于测试tooltip显示功能.txt';

describe('1810459-视图-图标视图/列表视图-文件名称超长时tooltip显示', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent, system, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    const { clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await clearEnvironment(system);
    await uos.showDesktop();
  });

  test('1810459-视图-图标视图/列表视图-文件名称超长时tooltip显示', async ({ device, agent, uos, system }) => {
    // 步骤1：在桌面创建一个超长文件名的文件
    console.log('===== 步骤1：在桌面创建超长文件名文件 =====');
    await system.exec(`touch "/home/${userName}/Desktop/${longFileName}"`);
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 步骤2：打开文件管理器，进入桌面，切换到列表视图
    console.log('===== 步骤2：打开文件管理器并切换到列表视图 =====');
    await uos.openApp("文件管理器", 3000, 20000, true);
    await agent.aiTap("文件管理器左侧栏上的桌面");
    await agent.aiTap("地址栏右侧的列表视图按钮");

    // 步骤3：缩小"名称"列宽度，悬浮在被截断的文件名上，验证tooltip显示
    console.log('===== 步骤3：列表视图下缩小列宽并悬浮文件名 =====');
    await agent.aiAction('向右拖动名称列表头右侧分割线向左拖动1厘米');

    // 等待拖动动画完成
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('名称列宽度已缩小，文件名被截断显示为...');
    await agent.aiHover(longFileName);
    await agent.aiAssert(`鼠标旁边显示tooltip窗口，显示完整文件名，包含txt扩展名`);

    // 步骤4：鼠标移开文件名，验证tooltip消失
    console.log('===== 步骤4：鼠标移开文件名，tooltip消失 =====');
    await agent.aiHover('列表视图空白区域');
    await agent.aiAssert('鼠标旁边无tooltip窗口');

    // 步骤5：切换到图标视图，悬浮在被截断的文件名上，验证tooltip显示
    console.log('===== 步骤5：图标视图下悬浮被截断文件名 =====');
    await agent.aiTap("地址栏右侧的图标视图按钮");
    // 等待视图切换动画完成
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiHover(longFileName);
    await agent.aiAssert(`鼠标旁边显示tooltip窗口，显示完整文件名，包含txt扩展名`);

    // 步骤6：鼠标移开文件名，验证tooltip消失
    console.log('===== 步骤6：图标视图下鼠标移开文件名，tooltip消失 =====');
    await agent.aiHover('图标视图空白区域');
    await agent.aiAssert('鼠标旁边无tooltip窗口');

    // 步骤7：关闭文件管理器
    console.log('===== 步骤7：关闭文件管理器 =====');
    await agent.aiTap("文件管理器窗口右上角的关闭按钮");

  }, { timeout: 600000, tags: ['1810459', 'level3', 'view', 'DITT', 'huangtian'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 清理进程');
  });

  afterAll(async ({ device, system, agent, uos }) => {
    console.log('5. afterAll: 清理测试环境');
    // 清理桌面超长文件名文件
    await system.exec(`rm -f "/home/${userName}/Desktop/${longFileName}"`);
    // 关闭所有测试相关进程
    await system.exec('killall dde-file-manager', 500);
    await uos.showDesktop();
  });
});