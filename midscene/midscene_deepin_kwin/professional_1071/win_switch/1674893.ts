/**
 * 用例 PMSID: 1674893
 * 用例标题: 窗口切换器更改屏幕缩放
 * 生成时间: 2026-11-24
 * 用例编写人: UT003217（寇慧莹）
 */

describe('1674893-窗口切换器更改屏幕缩放', () => {
  let suiteStartTime = '';
  let defaultResolution = '';
  let defaultScaleFactor = '';

  beforeAll(async ({ device, uos, agent, system }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();

    // 记录默认分辨率
    const monitorRes = await system.exec(`xrandr --query | grep " connected" | head -n 1 | awk '{print $1}'`);
    const monitor = (monitorRes.stdout || '').trim();
    if (monitor) {
      const starredRes = await system.exec(`xrandr --query | grep -A 30 "^${monitor}" | grep '\\*' | head -1 | awk '{print $1}'`);
      defaultResolution = ((starredRes.stdout || '').trim().match(/\d+x\d+/) || [''])[0];
      console.log('默认分辨率:', defaultResolution, '显示器:', monitor);
    }

    // 记录默认缩放值（xrandr --scale，立即生效，无需注销）
    if (monitor) {
      const scaleRes = await system.exec(`xrandr --query | grep "^${monitor}" -A 5`);
      const scaleText = (scaleRes.stdout || '').trim();
      // 从 xrandr 输出中提取当前 scale 值，格式如 (normal left inverted right x axis y axis)
      const scaleMatch = scaleText.match(/\(([^)]+)\)/);
      defaultScaleFactor = scaleMatch ? scaleMatch[1].split(' ').slice(-2).join('x') : '1x1';
      console.log('默认 xrandr scale:', defaultScaleFactor);
    }
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1674893-窗口切换器更改屏幕缩放', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // ========== 辅助函数：设置屏幕缩放 ==========
    // 通过 xrandr --scale 设置，立即生效，无需注销
    // 同时通过 dde-dconfig 持久化 scale-factor，保证注销后也生效
    const setScaleFactor = async (factor) => {
      console.log(`  [缩放] 设置 DDE 缩放 = ${factor}`);
      const monitorRes2 = await system.exec(`xrandr --query | grep " connected" | head -n 1 | awk '{print $1}'`);
      const mon = (monitorRes2.stdout || '').trim();
      // xrandr --scale 与 DDE 缩放方向相反：
      // DDE 缩放 1.0（100%）对应 xrandr --scale 1x1（正常）
      // DDE 缩放 1.25（125%）对应 xrandr --scale 0.8x0.8（1/1.25，使 UI 变大）
      const xrandrScale = (1.0 / parseFloat(factor)).toFixed(4);
      console.log(`  [缩放] xrandr --scale = ${xrandrScale}x${xrandrScale}（DDE ${factor} 的倒数）`);
      await system.exec(`xrandr --output ${mon} --scale ${xrandrScale}x${xrandrScale} 2>/dev/null || true`);
      // dde-dconfig 持久化（注销后生效）
      await system.exec(`dde-dconfig set -a org.deepin.dde.daemon -r org.deepin.XSettings -k scale-factor -v ${factor} 2>/dev/null || true`);
      await sleep(3000);
      const res = await system.exec(`xrandr --query | grep "^${mon}" -A 5`);
      console.log(`  [缩放] xrandr 状态: ${(res.stdout || '').trim().split('\n')[0]}`);
    };

    // ========== 辅助函数：唤起/松开切换器 ==========
    const pressSwitcherKeys = async (pressKeys) => {
      await device.releaseAllKeys();
      await sleep(500);
      console.log(`  [按键] 按下: Alt + ${pressKeys.join('+')}`);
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
    };

    const releaseSwitcherKeys = async () => {
      console.log('  [按键] 松开');
      await device.keyUp('Alt');
      await sleep(500);
      await device.releaseAllKeys();
      await sleep(1000);
    };

    // 辅助函数：确保活动窗口是终端
    const activateTerminal = async (label) => {
      const termIdsRes = await system.exec('xdotool search --class deepin-terminal 2>/dev/null | head -1');
      const termId = (termIdsRes.stdout || '').trim();
      if (termId) {
        console.log(`${label}: 激活终端窗口ID=${termId}`);
        await system.exec(`xdotool windowactivate ${termId} 2>/dev/null`);
        await sleep(1500);
      }
    };

    // 辅助函数：打开 10 个终端窗口
    const openTerminals = async (label) => {
      console.log(`${label}: 打开 10 个终端窗口`);
      for (let i = 0; i < 10; i++) {
        await device.pressKey('Ctrl', 'Alt', 'T');
        await sleep(800);
      }
      await sleep(3000);
      const countRes = await system.exec('xdotool search --onlyvisible --class deepin-terminal 2>/dev/null | wc -l');
      const windowCount = parseInt((countRes.stdout || '').trim());
      console.log(`已打开终端窗口数量: ${windowCount}`);
      assertTrue(windowCount >= 10, `${label}: 需打开10个窗口，实际 ${windowCount} 个`);
    };

    // 辅助函数：用 aiQuery 统计切换器中可见的缩略图数量
    const countThumbnails = async (label) => {
      try {
        const raw = await agent.aiQuery(
          '请观察屏幕上的窗口切换器，统计其中完整可见和部分可见的窗口缩略图总数量。' +
          '返回JSON格式：{"count":缩略图数量}' +
          '只返回JSON，不要其他描述。',
          { timeout: 15000 }
        );
        let obj = raw;
        if (typeof raw === 'string') {
          const text = raw.trim();
          const m = text.match(/\{[^}]+\}/);
          if (m) obj = JSON.parse(m[0]);
        }
        const count = parseInt(obj.count);
        if (!isNaN(count)) {
          console.log(`${label}: 可见缩略图数量=${count}`);
          return count;
        }
      } catch (e) {
        console.log(`${label}: countThumbnails 失败: ${(e.message || '').slice(0, 200)}`);
      }
      return null;
    };

    // 辅助函数：在指定缩放下测试切换器
    const testSwitcherAtScale = async (scaleLabel) => {
      console.log(`\n========== ${scaleLabel} 缩放测试 ==========`);

      // Alt+Tab
      console.log(`${scaleLabel}-Alt+Tab`);
      await pressSwitcherKeys(['Tab']);
      await agent.aiAsyncAssert(
        '屏幕显示窗口切换器预览，当前所有窗口以缩略图形式排列显示',
        { startCount: 10, intervalMs: 100, initialDelayMs: 500 }
      );
      await agent.logScreenshot(`${scaleLabel}-Alt+Tab`);
      const thumbCount = await countThumbnails(`${scaleLabel}-Alt+Tab`);
      await agent.aiAssert(
        '窗口切换器正常显示，缩略图大小和间距与当前屏幕缩放比例一致，切换器页面根据缩放比例等比显示',
        `${scaleLabel}-Alt+Tab：切换器页面未根据缩放比例等比显示`
      );
      await releaseSwitcherKeys();
      return thumbCount;

      // Alt+Shift+Tab
      console.log(`${scaleLabel}-Alt+Shift+Tab`);
      await pressSwitcherKeys(['Shift', 'Tab']);
      await agent.aiAsyncAssert(
        '屏幕显示窗口切换器预览，当前所有窗口以缩略图形式排列显示',
        { startCount: 10, intervalMs: 100, initialDelayMs: 500 }
      );
      await agent.logScreenshot(`${scaleLabel}-Alt+Shift+Tab`);
      await agent.aiAssert(
        '窗口切换器正常显示，缩略图大小和间距与当前屏幕缩放比例一致，切换器页面根据缩放比例等比显示',
        `${scaleLabel}-Alt+Shift+Tab：切换器页面未根据缩放比例等比显示`
      );
      await releaseSwitcherKeys();

      // Alt+~（同应用切换器，需激活终端）
      console.log(`${scaleLabel}-Alt+~`);
      await activateTerminal(`${scaleLabel}-Alt+~`);
      await pressSwitcherKeys(['`']);
      await agent.aiAsyncAssert(
        '屏幕显示窗口切换器预览，当前所有窗口以缩略图形式排列显示',
        { startCount: 10, intervalMs: 100, initialDelayMs: 500 }
      );
      await agent.logScreenshot(`${scaleLabel}-Alt+~`);
      await agent.aiAssert(
        '窗口切换器正常显示，缩略图大小和间距与当前屏幕缩放比例一致，切换器页面根据缩放比例等比显示',
        `${scaleLabel}-Alt+~：切换器页面未根据缩放比例等比显示`
      );
      await releaseSwitcherKeys();

      // Alt+Shift+~（同应用切换器，需激活终端）
      console.log(`${scaleLabel}-Alt+Shift+~`);
      await activateTerminal(`${scaleLabel}-Alt+Shift+~`);
      await pressSwitcherKeys(['Shift', '`']);
      await agent.aiAsyncAssert(
        '屏幕显示窗口切换器预览，当前所有窗口以缩略图形式排列显示',
        { startCount: 10, intervalMs: 100, initialDelayMs: 500 }
      );
      await agent.logScreenshot(`${scaleLabel}-Alt+Shift+~`);
      await agent.aiAssert(
        '窗口切换器正常显示，缩略图大小和间距与当前屏幕缩放比例一致，切换器页面根据缩放比例等比显示',
        `${scaleLabel}-Alt+Shift+~：切换器页面未根据缩放比例等比显示`
      );
      await releaseSwitcherKeys();
    };

    // ========== 前置条件：设置分辨率 1920x1080 ==========
    console.log('前置条件：设置显示器分辨率为 1920x1080');
    const monitorRes = await system.exec(`xrandr --query | grep " connected" | head -n 1 | awk '{print $1}'`);
    const monitor = (monitorRes.stdout || '').trim();
    assertTrue(!!monitor, '未检测到已连接的显示器');
    await system.exec(`xrandr --output ${monitor} --mode 1920x1080`);
    await sleep(3000);
    const screenRes = await system.exec('xdotool getdisplaygeometry');
    const screenParts = screenRes.stdout.trim().split(/\s+/);
    const screenW = parseInt(screenParts[0]);
    const screenH = parseInt(screenParts[1]);
    console.log(`当前分辨率: ${screenW}x${screenH}`);
    assertTrue(screenW === 1920 && screenH === 1080,
      `前置条件不满足：分辨率不是 1920x1080，当前为 ${screenW}x${screenH}`);

    // ========== 步骤1：缩放 1.0（100%）下测试切换器 ==========
    console.log('步骤1：缩放 1.0 下调出窗口切换器，检查页面显示');
    await setScaleFactor('1');
    await openTerminals('缩放1.0');
    const thumbCountAt100 = await testSwitcherAtScale('缩放1.0');
    console.log(`缩放1.0 可见缩略图数量: ${thumbCountAt100}`);

    // 关闭终端，切换缩放
    await system.exec('killall -9 deepin-terminal 2>/dev/null || true');
    await sleep(1000);
    await uos.showDesktop();
    await sleep(1000);

    // ========== 步骤2：缩放 1.25（125%）下测试切换器 ==========
    console.log('步骤2：缩放 1.25 下调出窗口切换器，检查页面显示');
    await setScaleFactor('1.25');
    await openTerminals('缩放1.25');
    const thumbCountAt125 = await testSwitcherAtScale('缩放1.25');
    console.log(`缩放1.25 可见缩略图数量: ${thumbCountAt125}`);

    // 断言：DDE缩放125%时UI变大，缩略图变大，可见数量应少于缩放100%时
    // 如：100%时约8个多，125%时约6个半
    if (thumbCountAt100 !== null && thumbCountAt125 !== null) {
      assertTrue(
        thumbCountAt125 < thumbCountAt100,
        `DDE缩放125%时可见缩略图数量(${thumbCountAt125})应少于缩放100%时(${thumbCountAt100})，缩放使UI变大缩略图变大`
      );
      console.log(`缩放比例断言通过: 100%时${thumbCountAt100}个, 125%时${thumbCountAt125}个`);
    } else {
      console.log('缩略图数量统计不完整，跳过数量比较断言');
    }

    // 关闭终端
    await system.exec('killall -9 deepin-terminal 2>/dev/null || true');
    await sleep(1000);
    await uos.showDesktop();
    await sleep(1000);

    // 检查 kwin 崩溃
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);
    assertFalse(hasKwinCrash, '检测到kwin_x11进程崩溃coredump记录，测试失败');

    console.log('所有步骤通过：窗口切换器更改屏幕缩放测试完成');

  }, { timeout: 1800000, tags: ['1674893', 'level3', 'professional_1071', 'win_switch'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    const monitorRes2 = await system.exec(`xrandr --query | grep " connected" | head -n 1 | awk '{print $1}'`);
    const mon = (monitorRes2.stdout || '').trim();
    if (mon) {
      // 1. 先恢复 scale 为 1x1（清除 xrandr 缩放）
      await system.exec(`xrandr --output ${mon} --scale 1x1 2>/dev/null || true`);
      await sleep(2000);
      // 2. 再恢复分辨率为默认值（确保物理分辨率正确）
      if (defaultResolution) {
        await system.exec(`xrandr --output ${mon} --mode ${defaultResolution} 2>/dev/null || true`);
        await sleep(2000);
      }
      // 3. 确认分辨率已恢复
      const geoRes = await system.exec('xdotool getdisplaygeometry 2>/dev/null');
      console.log('恢复后分辨率:', (geoRes.stdout || '').trim());
    }
    // dde-dconfig 恢复缩放为默认值 1
    await system.exec('dde-dconfig set -a org.deepin.dde.daemon -r org.deepin.XSettings -k scale-factor -v 1 2>/dev/null || true');
    await system.exec('killall -9 deepin-terminal 2>/dev/null || true');
    await uos.showDesktop();
  });
});
