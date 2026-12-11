/**
 * 用例 PMSID: 1674543
 * 用例标题: 鼠标点击窗口标题栏和控件按钮
 * 生成时间: 2026-07-31
 * 用例编写人: UT003620（孙翠）
 */


describe('1674543-鼠标点击窗口标题栏和控件按钮', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
    // 安装qtcreator
    const password = process.env.TEST_PASSWORD;
    const result = await system.exec(`echo "${password}" | sudo -S apt install -y qtcreator`, 180000);
    assertTrue(result.success, `安装失败: ${result.stderr}`);
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1674543-鼠标点击窗口标题栏和控件按钮', async ({ device, agent, uos, system }) => {
    // 步骤1：控制中心鼠标点击窗口标题栏和控件按钮为极小,打开Qt Creator，最大化/还原、最小化、关闭正常
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    await uos.openApp('控制中心');
    await sleep(1500);
    // 最大化控制中心窗口，确保左侧导航栏完整可见（窗口较小时仅显示底部条目，AI定位不到"个性化"）
    await system.exec('xdotool search --onlyvisible --class dde-control-center windowactivate --sync key super+Up');
    await sleep(500);
    await agent.aiWaitFor('控制中心主页面已显示', { timeout: 10000 });
    try {
      await agent.aiTap("个性化", { deepThink: true, timeout: 5000 });
    } catch (e) {
      console.log('未直接定位到个性化，向上滚动左侧导航栏后重试:', e.message);
      await agent.aiScroll('控制中心左侧导航栏区域', { direction: 'up', distance: 5 });
      await sleep(500);
      await agent.aiTap("个性化", { deepThink: true });
    }
    await agent.aiWaitFor('个性化设置页面已显示', { timeout: 5000 });
    await agent.aiTap("窗口效果");
    await agent.aiWaitFor('窗口效果设置页面已显示', { timeout: 5000 });
    await agent.aiScroll('窗口效果区域', { direction: 'down', distance: 5 });
    await agent.aiTap("标题栏高度下拉箭头选项");
    await agent.aiWaitFor('标题栏高度下拉选项已弹出', { timeout: 5000 });
    await agent.aiTap("极小");
    await sleep(1000);

    console.log('步骤1：控制中心鼠标点击窗口标题栏和控件按钮为极小,打开Qt Creator，最大化/还原、最小化、关闭正常');
    await uos.openApp('Qt Creator');
    await agent.aiAssert('Qt Creator主页面已显示');

    await agent.aiTap("Qt Creator最大化按钮");
    await agent.aiAssert("Qt Creator窗口为最大化状态：窗口上、左、右边缘紧贴屏幕边，右上角按钮为还原按钮（不是最大化按钮）");

    await agent.aiTap("Qt Creator还原按钮");
    await agent.aiAssert("Qt Creator窗口恢复普通大小，窗口四周可以看见桌面区域，右上角按钮切换为最大化按钮");

    await agent.aiTap("Qt Creator最小化按钮");
    await agent.aiAssert("Qt Creator窗口已经最小化，桌面看不到Qt Creator主窗口，程序图标‘绿色QC‘保留在底部任务栏");

    await agent.aiTap("任务栏Qt Creator图标缩略图:‘绿色QC’");
    await agent.aiAssert("Qt Creator窗口正常显示在桌面，窗口内容完整可见");

    await agent.aiTap("Qt Creator关闭按钮");
    await agent.aiAssert("Qt Creator窗口完全关闭，桌面不存在Qt Creator窗口，底部任务栏无绿色QC图标");



    // 步骤2：控制中心鼠标点击窗口标题栏和控件按钮为大,打开Qt Creator，标题栏高度为50px
    await uos.openApp('控制中心');
    await agent.aiWaitFor('窗口效果设置页面已显示', { timeout: 10000 });
    await agent.aiScroll('窗口效果区域', { direction: 'down', distance: 5 });
    await agent.aiTap("标题栏高度下拉箭头选项");
    await agent.aiWaitFor('标题栏高度下拉选项已弹出', { timeout: 5000 });
    await agent.aiTap("大");

    console.log('步骤2：控制中心鼠标点击窗口标题栏和控件按钮为大,打开Qt Creator，最大化/还原、最小化、关闭正常');
    await uos.openApp('Qt Creator');
    await agent.aiAssert('Qt Creator主页面已显示');

    await agent.aiTap("Qt Creator最大化按钮");
    await agent.aiAssert("Qt Creator窗口为最大化状态：窗口上、左、右边缘紧贴屏幕边，右上角按钮为还原按钮（不是最大化按钮）");

    await agent.aiTap("Qt Creator还原按钮");
    await agent.aiAssert("Qt Creator窗口恢复普通大小，窗口四周可以看见桌面区域，右上角按钮切换为最大化按钮");

    await agent.aiTap("Qt Creator最小化按钮");
    await agent.aiAssert("Qt Creator窗口已经最小化，桌面看不到Qt Creator主窗口，程序图标‘绿色QC‘保留在底部任务栏");

    await agent.aiTap("任务栏Qt Creator图标缩略图:‘绿色QC’");
    await agent.aiAssert("Qt Creator窗口正常显示在桌面，窗口内容完整可见");

    await agent.aiTap("Qt Creator关闭按钮");
    await agent.aiAssert("Qt Creator窗口完全关闭，桌面不存在Qt Creator窗口，底部任务栏无绿色QC图标");

  }, { timeout: 1000000, tags: ['1674543', 'level3', 'professional_1060', 'win_title'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭qtcreator
    const apps = ['qtcreator',  'dde-control-center'];
    for (const app of apps) {
        await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    };
    await uos.showDesktop();
  });
});