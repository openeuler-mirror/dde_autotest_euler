/**
 * 用例 PMSID: 1674551
 * 用例标题: 检查窗管控制的窗口标题栏默认高度
 * 生成时间: 2026-07-31
 * 用例编写人: UT003620（孙翠）
 */

describe('1674551-检查窗管控制的窗口标题栏默认高度', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    const { cleanDesktopEnvironment } = await import(`${process.cwd()}/apps/midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
    // 确保控制中心标题栏高度为默认配置（中=40px）
    await uos.openApp('控制中心');
    await sleep(1500);
    // 最大化控制中心窗口，确保左侧导航栏完整可见（窗口较小时仅显示底部条目，AI定位不到"个性化"）
    await system.exec('xdotool search --onlyvisible --class dde-control-center windowactivate --sync key super+Up');
    await sleep(500);
    await agent.aiWaitFor('控制中心主页面已显示', { timeout: 10000 });
    // 个性化位于左侧导航栏靠前位置，若窗口较小时仅显示底部条目，需先向上滚动后再点击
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
    await agent.aiTap("中");
    await sleep(1000);
    // 关闭控制中心，避免遮挡后续打开的Qt Creator窗口
    await system.exec('killall dde-control-center 2>/dev/null || true');
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1674551-检查窗管控制的窗口标题栏默认高度', async ({ device, agent, uos, system }) => {
    // 步骤1：安装Qt Creator
    const password = process.env.TEST_PASSWORD;
    const result = await system.exec(`echo "${password}" | sudo -S apt install -y qtcreator`, 180000);
    assertTrue(result.success, `安装失败: ${result.stderr}`);

    // 步骤2：Qt Creator主页面
    console.log('步骤2：打开Qt Creator页面');
    await uos.openApp('Qt Creator');
    await agent.aiAssert('Qt Creator主页面已显示');

    const frame = await system.exec(`xwininfo  -name "Qt Creator" -all|grep 'Frame extents:'`);
    const output = frame.stdout.trim();

    const match = output.match(/Frame extents:\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)/);
    const [left, right, top, bottom] = [
      parseInt(match[1], 10),
      parseInt(match[2], 10),
      parseInt(match[3], 10),
      parseInt(match[4], 10),
    ];

    console.log(`标题栏高度(top): ${top}px`);  // 默认应该是 40
    assertEqual(top, 40);

  }, { timeout: 1000000, tags: ['1674551', 'level1', 'professional_1060', 'win_title'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭qtcreator
    const apps = ['qtcreator', 'dde-control-center'];
    for (const app of apps) {
      await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    };
    await uos.showDesktop();
  });
});