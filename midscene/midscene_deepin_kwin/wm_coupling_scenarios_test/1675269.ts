/**
 * 用例 PMSID: 1675269
 * 用例标题: 【235169bug转】锁屏界面键入"ALT+F4"组合键
 * 生成时间: 2026-09-07
 * 用例编写人: UT003620（孙翠）
 */

describe('1675269-【235169bug转】锁屏界面键入"ALT+F4"组合键', () => {
  let suiteStartTime = '';
  beforeAll(async ({ device, uos, agent }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1675269-【235169bug转】锁屏界面键入"ALT+F4"组合键', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：键入super+L，进入锁屏登录界面
    console.log('步骤1：键入super+L，进入锁屏登录界面');
    await device.pressKey('LeftMeta', 'l');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiWaitFor('锁屏登录界面已显示', { timeout: 10000 });

    // 步骤2：在锁屏登录界面键入ALT+F4组合键，验证无响应
    console.log('步骤2：键入ALT+F4组合键，验证无响应');
    await system.exec('xdotool key alt+F4');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('当前屏幕仍然显示锁屏登录界面，包含用户名、密码输入框、时间日期等锁屏元素，没有关闭锁屏界面或出现其他窗口/弹窗', { timeout: 10000 });

    // 后置条件：输入系统密码，回车进入系统桌面
    console.log('后置条件：输入系统密码，回车进入系统桌面');
    const systemPassword = process.env.TEST_PASSWORD || '';

    // 先清空可能残留的输入内容
    await system.exec('xdotool key --repeat 20 BackSpace');
    await new Promise(resolve => setTimeout(resolve, 500));

    // 使用 xdotool type 输入密码（锁屏界面不支持剪贴板粘贴）
    if (systemPassword) {
      await system.exec(`xdotool type --clearmodifiers '${systemPassword}'`);
      await new Promise(resolve => setTimeout(resolve, 500));
      await device.pressKey('Enter');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    // 验证已回到桌面
    await agent.aiAssert('已回到系统桌面，锁屏登录界面已消失', { timeout: 10000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675269', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 安全保障：如果测试异常中断导致仍处于锁屏界面，则解锁回到桌面
    const systemPassword = process.env.TEST_PASSWORD || '';
    await system.exec('xdotool key --repeat 20 BackSpace');
    await new Promise(resolve => setTimeout(resolve, 500));
    if (systemPassword) {
      await system.exec(`xdotool type --clearmodifiers '${systemPassword}'`);
      await new Promise(resolve => setTimeout(resolve, 500));
      await device.pressKey('Enter');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
