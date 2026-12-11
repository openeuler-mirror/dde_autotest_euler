/**
 * 用例 PMSID: 1674925
 * 用例标题: 窗口切换器页面布局检查
 * 生成时间: 2026-11-22
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1674925-窗口切换器页面布局检查', () => {
  let suiteStartTime = '';
  let defaultResolution = '';

  beforeAll(async ({ device, uos, agent, system }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();

    // 记录默认分辨率，用例结束后恢复
    const monitorRes = await system.exec(`xrandr --query | grep " connected" | head -n 1 | awk '{print $1}'`);
    const monitor = (monitorRes.stdout || '').trim();
    if (monitor) {
      const starredRes = await system.exec(`xrandr --query | grep -A 30 "^${monitor}" | grep '\\*' | head -1 | awk '{print $1}'`);
      defaultResolution = ((starredRes.stdout || '').trim().match(/\d+x\d+/) || [''])[0];
      console.log('默认分辨率:', defaultResolution, '显示器:', monitor);
    }
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1674925-窗口切换器页面布局检查', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // ========== 前置条件1：设置显示器分辨率为 1920x1080 ==========
    console.log('前置条件1：设置显示器分辨率为 1920x1080');
    const monitorRes = await system.exec(`xrandr --query | grep " connected" | head -n 1 | awk '{print $1}'`);
    const monitor = (monitorRes.stdout || '').trim();
    assertTrue(!!monitor, '未检测到已连接的显示器');
    await system.exec(`xrandr --output ${monitor} --mode 1920x1080`);
    await sleep(3000);
    const screenRes = await system.exec('xdotool getdisplaygeometry');
    const screenParts = screenRes.stdout.trim().split(/\s+/);
    const screenW = parseInt(screenParts[0]);
    const screenH = parseInt(screenParts[1]);
    const screenCenterX = Math.floor(screenW / 2);
    console.log(`当前分辨率: ${screenW}x${screenH}, 屏幕中心X: ${screenCenterX}`);
    assertTrue(screenW === 1920 && screenH === 1080,
      `前置条件不满足：分辨率不是 1920x1080，当前为 ${screenW}x${screenH}`);

    // ========== 前置条件2：打开 10 个终端窗口 ==========
    console.log('前置条件2：打开 10 个终端窗口');
    for (let i = 0; i < 10; i++) {
      await device.pressKey('Ctrl', 'Alt', 'T');
      await sleep(800);
    }
    await sleep(3000);
    const countRes = await system.exec('xdotool search --onlyvisible --class deepin-terminal 2>/dev/null | wc -l');
    const windowCount = parseInt((countRes.stdout || '').trim());
    console.log(`已打开终端窗口数量: ${windowCount}`);
    assertTrue(windowCount >= 10, `前置条件不满足：需打开10个窗口，实际 ${windowCount} 个`);

    // ========== 辅助函数：唤起/松开切换器 ==========
    // 按键方式参考 1674913.ts（已验证可用的完整切换器用例）：
    //   - 每步开始前先 releaseAllKeys() 清理残留按键状态
    //   - Alt 按住不松（keyDown），动作键用 pressKey 单次按下
    //   - Shift+动作键用组合 pressKey('Shift', 'Tab')，不分两步按
    //   - 反引号(~)用 pressKey('`')
    //   - 松开只需 keyUp('Alt')，再 releaseAllKeys() 兜底
    const pressSwitcherKeys = async (pressKeys) => {
      // 每次按键前先清理所有残留按键状态
      await device.releaseAllKeys();
      await sleep(500);
      console.log(`  [按键] 按下: Alt + ${pressKeys.join('+')}`);
      await agent.logScreenshot(`按键前-${pressKeys.join('+')}`);
      await device.keyDown('Alt');
      await sleep(500);
      if (pressKeys.includes('Shift')) {
        if (pressKeys.includes('`')) {
          await device.pressKey('Shift', '`');
        } else {
          await device.pressKey('Shift', 'Tab');
        }
      } else {
        if (pressKeys.includes('`')) {
          await device.pressKey('`');
        } else {
          await device.pressKey('Tab');
        }
      }
      await sleep(1500);
      await agent.logScreenshot(`按键后-${pressKeys.join('+')}`);
    };

    const releaseSwitcherKeys = async (pressKeys) => {
      console.log(`  [按键] 松开: ${pressKeys.join('+')}`);
      await device.keyUp('Alt');
      await sleep(500);
      // 确保所有按键完全释放
      await device.releaseAllKeys();
      await sleep(1000);
    };

    // 辅助函数：确保活动窗口是终端（Alt+~ / Alt+Shift+~ 是同应用切换器，需激活终端）
    const activateTerminal = async (label) => {
      const termIdsRes = await system.exec('xdotool search --class deepin-terminal 2>/dev/null | head -1');
      const termId = (termIdsRes.stdout || '').trim();
      if (termId) {
        console.log(`${label}: 激活终端窗口ID=${termId}`);
        await system.exec(`xdotool windowactivate ${termId} 2>/dev/null`);
        await sleep(1500);
      }
    };

    // ========== 步骤1：Alt+Tab，检查切换器居中显示 ==========
    console.log('步骤1：Alt+Tab 检查窗口切换器页面布局');
    await pressSwitcherKeys(['Tab']);
    await agent.aiAsyncAssert(
      '屏幕显示窗口切换器预览，当前所有窗口以缩略图形式排列显示',
      { startCount: 10, intervalMs: 100, initialDelayMs: 500 }
    );

    // 用 aiLocate 定位切换器缩略图区域的中心点
    let switcherCenterX = null;
    try {
      const loc = await agent.aiLocate(
        '窗口切换器中排列着多个终端窗口缩略图的横向条状区域的中心位置'
      );
      switcherCenterX = Math.round(loc.center[0]);
      const switcherCenterY = Math.round(loc.center[1]);
      console.log(`步骤1: 切换器中心点=(${switcherCenterX}, ${switcherCenterY}), 屏幕中心X=${screenCenterX}, 偏差=${Math.abs(switcherCenterX - screenCenterX)}`);
    } catch (e) {
      console.log(`步骤1: aiLocate 失败: ${(e.message || '').slice(0, 200)}`);
    }

    if (switcherCenterX !== null) {
      assertTrue(
        Math.abs(switcherCenterX - screenCenterX) <= 30,
        `步骤1：Alt+Tab 切换器未居中显示，中心点X=${switcherCenterX}，屏幕中心X=${screenCenterX}，偏差=${Math.abs(switcherCenterX - screenCenterX)}`
      );
    } else {
      console.log('步骤1: aiLocate 失败，退回 aiAssert 定性判断');
      await agent.aiAssert(
        '窗口切换器的缩略图区域在屏幕水平方向居中显示，缩略图区域的中心点位于屏幕正中或接近正中位置',
        '步骤1：Alt+Tab 切换器未居中显示'
      );
    }
    await agent.logScreenshot('步骤1-Alt+Tab-居中检查');
    await releaseSwitcherKeys(['Tab']);

    // ========== 步骤2：Alt+Shift+Tab，检查模糊背景左右间距≥10 ==========
    console.log('步骤2：Alt+Shift+Tab 检查切换器与屏幕左右间距');
    await pressSwitcherKeys(['Shift', 'Tab']);
    await agent.aiAsyncAssert(
      '屏幕显示窗口切换器预览，当前所有窗口以缩略图形式排列显示',
      { startCount: 10, intervalMs: 100, initialDelayMs: 500 }
    );
    await agent.aiAssert(
      '窗口切换器显示时，屏幕背景有模糊效果，模糊背景区域的左边缘没有紧贴屏幕左边缘，右边缘没有紧贴屏幕右边缘，左右两侧都能看到模糊背景与屏幕边缘之间有留白间距',
      '步骤2：Alt+Shift+Tab 模糊背景与屏幕左右间距不足10像素'
    );
    await agent.logScreenshot('步骤2-Alt+Shift+Tab-左右间距检查');
    await releaseSwitcherKeys(['Shift', 'Tab']);

    // ========== 步骤3：Alt+~，检查底部间距=100 ==========
    console.log('步骤3：Alt+~ 检查切换器与屏幕底部间距');
    await sleep(1000);
    // Alt+~ 是同应用窗口切换器，必须确保活动窗口是终端
    await activateTerminal('步骤3');
    await pressSwitcherKeys(['`']);
    await agent.aiAsyncAssert(
      '屏幕显示窗口切换器预览，当前所有窗口以缩略图形式排列显示',
      { startCount: 10, intervalMs: 100, initialDelayMs: 500 }
    );

    try {
      const loc = await agent.aiLocate(
        '窗口切换器中排列着多个终端窗口缩略图的横向条状区域的中心位置'
      );
      const centerY = Math.round(loc.center[1]);
      console.log(`步骤3: 切换器中心Y=${centerY}, 屏幕高=${screenH}`);
    } catch (e) {
      console.log(`步骤3: aiLocate 失败: ${(e.message || '').slice(0, 200)}`);
    }

    // 底部间距=100 断言
    await agent.aiAssert(
      '窗口切换器的缩略图区域底部到屏幕底部（任务栏顶部）之间有明显的间距，间距大约为100像素（约占屏幕高度1080的十分之一），切换器位于屏幕中下部位置，没有紧贴任务栏',
      '步骤3：Alt+~ 切换器底部间距不为100'
    );
    // 顶部间距=782 断言（受分辨率及缩放影响，容差±30）
    await agent.aiAssert(
      '窗口切换器的缩略图区域顶部到屏幕顶部之间有很大的间距，间距大约为782像素（约占屏幕高度1080的百分之七十二），切换器位于屏幕中下部偏下位置，顶部远离屏幕顶部',
      '步骤3：Alt+~ 切换器顶部间距不为782'
    );
    await agent.logScreenshot('步骤3-Alt+~-间距检查');
    await releaseSwitcherKeys(['`']);

    // ========== 补充：Alt+Shift+~，综合检查 ==========
    console.log('补充：Alt+Shift+~ 检查窗口切换器页面布局');
    await sleep(1000);
    // Alt+Shift+~ 同样是同应用切换器，需确保活动窗口是终端
    await activateTerminal('补充');
    await pressSwitcherKeys(['Shift', '`']);
    await agent.aiAsyncAssert(
      '屏幕显示窗口切换器预览，当前所有窗口以缩略图形式排列显示',
      { startCount: 10, intervalMs: 100, initialDelayMs: 500 }
    );

    let switcherCenterX4 = null;
    try {
      const loc = await agent.aiLocate(
        '窗口切换器中排列着多个终端窗口缩略图的横向条状区域的中心位置'
      );
      switcherCenterX4 = Math.round(loc.center[0]);
      console.log(`Alt+Shift+~: 切换器中心点X=${switcherCenterX4}, 屏幕中心X=${screenCenterX}, 偏差=${Math.abs(switcherCenterX4 - screenCenterX)}`);
    } catch (e) {
      console.log(`Alt+Shift+~: aiLocate 失败: ${(e.message || '').slice(0, 200)}`);
    }

    if (switcherCenterX4 !== null) {
      assertTrue(
        Math.abs(switcherCenterX4 - screenCenterX) <= 30,
        `Alt+Shift+~ 切换器未居中显示，中心点X=${switcherCenterX4}，屏幕中心X=${screenCenterX}`
      );
    }
    await agent.aiAssert(
      '窗口切换器模糊背景左右两侧与屏幕边缘有留白间距；缩略图区域底部到屏幕底部（任务栏顶部）有约100像素的间距',
      'Alt+Shift+~ 窗口切换器页面布局不符合预期'
    );
    await agent.logScreenshot('补充-Alt+Shift+~-综合检查');
    await releaseSwitcherKeys(['Shift', '`']);

    // 检查 kwin 崩溃
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);
    assertFalse(hasKwinCrash, '检测到kwin_x11进程崩溃coredump记录，测试失败');

    console.log('所有步骤通过：窗口切换器页面布局检查完成');

  }, { timeout: 1800000, tags: ['1674925', 'level1', 'professional_1071', 'win_switch'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    if (defaultResolution) {
      const monitorRes = await system.exec(`xrandr --query | grep " connected" | head -n 1 | awk '{print $1}'`);
      const monitor = (monitorRes.stdout || '').trim();
      await system.exec(`xrandr --output ${monitor} --mode ${defaultResolution} 2>/dev/null || true`);
    }
    await system.exec('killall -9 deepin-terminal 2>/dev/null || true');
    await uos.showDesktop();
  });
});
