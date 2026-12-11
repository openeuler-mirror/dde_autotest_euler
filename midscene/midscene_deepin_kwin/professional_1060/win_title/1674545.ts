/**
 * 用例 PMSID: 1674545
 * 用例标题: 调整标题栏高度
 * 生成时间: 2026-07-31
 * 用例编写人: UT003620（孙翠）
 */

/**
 * 获取窗口标题栏高度
 * @param system  Midscene-UOS system 实例
 * @param winname 窗口名称
 * @returns {top }
 */

async function get_window_title(system,winname) {
    const frame = await system.exec(`xwininfo  -name "${winname}" -all|grep 'Frame extents:'`);
    const output = frame.stdout.trim();
    console.log(output)

    const match = output.match(/Frame extents:\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)/);
    const [left, right, top, bottom] = [
      parseInt(match[1], 10),
      parseInt(match[2], 10),
      parseInt(match[3], 10),
      parseInt(match[4], 10),
    ];
    return top;
}


describe('1674545-调整标题栏高度', () => {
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

  test('1674545-调整标题栏高度', async ({ device, agent, uos, system }) => {
    // 步骤1：控制中心调整标题栏高度为极小,打开Qt Creator，标题栏高度为24px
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

    // 
    console.log('步骤1：控制中心调整标题栏高度为极小,打开Qt Creator，标题栏高度为24px');
    await uos.openApp('Qt Creator');
    await agent.aiAssert('Qt Creator主页面已显示');

    const top1 = await get_window_title(system, "Qt Creator");
    assertEqual(top1, 24);
    console.log(`标题栏高度(top1): ${top1}px`);  
    await system.exec('pkill -9 -f qtcreator');

    // 步骤2：控制中心调整标题栏高度为小,打开Qt Creator，标题栏高度为32px
    await uos.openApp('控制中心');
    await agent.aiWaitFor('窗口效果设置页面已显示', { timeout: 10000 });
    await agent.aiScroll('窗口效果区域', { direction: 'down', distance: 5 });
    await agent.aiTap("标题栏高度下拉箭头选项");
    await agent.aiWaitFor('标题栏高度下拉选项已弹出', { timeout: 5000 });
    await agent.aiTap("小");

    console.log('步骤2：控制中心调整标题栏高度为小,打开Qt Creator，标题栏高度为32px');
    await uos.openApp('Qt Creator');
    await agent.aiAssert('Qt Creator主页面已显示');

    const top2 = await get_window_title(system, "Qt Creator");
    assertEqual(top2, 32);
    console.log(`标题栏高度(top2): ${top2}px`); 
    await system.exec('pkill -9 -f qtcreator');

    // 步骤3：控制中心调整标题栏高度为中,打开Qt Creator，标题栏高度为40px
    await uos.openApp('控制中心');
    await agent.aiWaitFor('窗口效果设置页面已显示', { timeout: 10000 });
    await agent.aiScroll('窗口效果区域', { direction: 'down', distance: 5 });
    await agent.aiTap("标题栏高度下拉箭头选项");
    await agent.aiWaitFor('标题栏高度下拉选项已弹出', { timeout: 5000 });
    await agent.aiTap("中");

    console.log('步骤3：控制中心调整标题栏高度为中,打开Qt Creator，标题栏高度为40px');
    await uos.openApp('Qt Creator');
    await agent.aiAssert('Qt Creator主页面已显示');

    const top3 = await get_window_title(system, "Qt Creator");
    assertEqual(top3, 40);
    console.log(`标题栏高度(top3): ${top3}px`); 
    await system.exec('pkill -9 -f qtcreator');


    // 步骤4：控制中心调整标题栏高度为大,打开Qt Creator，标题栏高度为50px
    await uos.openApp('控制中心');
    await agent.aiWaitFor('窗口效果设置页面已显示', { timeout: 10000 });
    await agent.aiScroll('窗口效果区域', { direction: 'down', distance: 5 });
    await agent.aiTap("标题栏高度下拉箭头选项");
    await agent.aiWaitFor('标题栏高度下拉选项已弹出', { timeout: 5000 });
    await agent.aiTap("大");

    console.log('步骤4：控制中心调整标题栏高度为大,打开Qt Creator，标题栏高度为50px');
    await uos.openApp('Qt Creator');
    await agent.aiAssert('Qt Creator主页面已显示');

    const top4 = await get_window_title(system, "Qt Creator");
    assertEqual(top4, 50);
    console.log(`标题栏高度(top4): ${top4}px`); 

  }, { timeout: 1000000, tags: ['1674545', 'level1', 'professional_1060', 'win_title'] });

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