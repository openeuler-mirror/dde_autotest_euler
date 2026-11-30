/**
 * 用例 PMSID: 1816695
 * 用例标题: 视图选项-调整图标大小
 * 生成时间：2026-07-18
 * 用例编写人：UT006487(王薇)
 */

describe('1816695-视图选项-调整图标大小', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('killall dde-file-manager', 500);
  });

  beforeEach(async ({ device, agent, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.showDesktop();
  });

  test('1816695-视图选项-调整图标大小', async ({ device, agent, uos, system }) => {
    console.log('===== 前置条件: 打开文件管理器，侧边栏选择主目录，右上角图标视图 =====');
    await uos.openApp('文件管理器', { maximizeWindow: true });
    await agent.aiWaitFor('文件管理器窗口已打开');
    await agent.aiTap('侧边栏主目录选项');
    await agent.aiWaitFor('主目录页面已显示');
    await agent.aiTap('右上角四个点的图标视图按钮');

    console.log('===== 步骤1: 主目录下，点击视图选项，鼠标拖动图标大小滑动条 =====');
    await agent.aiTap('点击↑↓按钮左边一个的图标:一个圆圈圈住四个点图标');
    await agent.aiWaitFor('视图选项菜单已显示');
    await agent.aiAction('在拖动范围内拖动图标到滑动条的右半侧即可');
    await agent.aiAssert('图标大小滑动条可以正常拖动');
    console.log('===== 预期1: 可以正常拖动 =====');

    console.log('===== 步骤2: 滑动条调小时 =====');
    const iconSizeBeforeSmall = await agent.aiQuery('当前界面单个图标的大小, 单位: 底边大概的长度');
    await agent.aiAction('在拖动范围内拖动图标到滑动条的左半侧即可');
    const iconSizeAfterSmall = await agent.aiQuery('当前界面单个图标的大小, 单位: 底边大概的长度');
    await agent.aiAssert(`调小前数值减去调小后数值大于80即可。调小前: ${iconSizeBeforeSmall}, 调小后: ${iconSizeAfterSmall}`);
    console.log('===== 预期2: 主目录图标变小 =====');

    console.log('===== 步骤3: 滑动条调大时 =====');
    const iconSizeBeforeLarge = await agent.aiQuery('当前界面单个图标的大小, 单位: 底边大概的长度');
    await agent.aiAction('在拖动范围内拖动图标到滑动条的右半侧即可');
    const iconSizeAfterLarge = await agent.aiQuery('当前界面单个图标的大小, 单位: 底边大概的长度');
    await agent.aiAssert(`调大后数值减去调大前数值大于80即可。调大前: ${iconSizeBeforeLarge}, 调大后: ${iconSizeAfterLarge}`);
    console.log('===== 预期3: 主目录下图标变大 =====');

    //console.log('===== 步骤4: 记录当前界面单个图标大小后，在侧边栏再切换到桌面目录下 =====');
    //const iconSizeInHome = await agent.aiQuery('当前界面单个图标的大小, 单位: 像素');
    //await agent.aiTap('最左侧的侧边栏桌面选项');
    //await agent.aiWaitFor('桌面页面已显示');
    //const iconSizeInDesktop = await agent.aiQuery('当前界面单个图标的大小');
    //await agent.aiAssert(`桌面目录下的图标和切换前记录的图标大小一致。主目录图标大小: ${iconSizeInHome}, 桌面图标大小: ${iconSizeInDesktop}`);
    //console.log('===== 预期4: 桌面目录下的图标和切换前记录的图标大小一致 =====');

    await device.pressKey('Alt+F4');
    console.log('✅ 测试用例执行完成');

  }, { timeout: 1200000, tags: ['1816695', 'level2', 'smoke', 'view_tab', 'wangwei'] });

  afterEach(async ({ device, uos, agent, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await system.exec('killall dde-file-manager', 500);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    console.log('5. afterAll: 恢复图标大小');
    await uos.openApp('文件管理器', { maximizeWindow: true });
    await agent.aiWaitFor('文件管理器窗口已打开');
    await agent.aiTap('侧边栏主目录选项');
    await agent.aiWaitFor('主目录页面已显示');
    await agent.aiTap('右上角四个点的图标视图按钮');
    await agent.aiTap('点击↑↓按钮左边一个的图标');
    await agent.aiWaitFor('视图选项菜单已显示');
    await agent.aiAction('在拖动范围内拖动图标到滑动条的约左1/4处');
    await device.pressKey('Alt+F4');
    await system.exec('killall dde-file-manager', 500);
  });
});