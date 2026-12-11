/**
 * 用例 PMSID: 1674911
 * 用例标题: 窗口切换器连续切换窗口
 * 生成时间: 2026-09-10 08:22:26
 * 用例编写人: UT006415（孙忻心）
 */

describe('1674911-窗口切换器连续切换窗口', () => {
  beforeAll(async ({ uos, agent, system, device }) => {
    // 清理上一轮测试可能残留的标准应用窗口，避免混入窗口切换器；
    // 注意：不在此处调用 cleanDesktopEnvironment（其会用 Alt+F4 关闭所有展开窗口，
    // 会连带关闭启动本测试的终端/编辑器窗口，导致测试进程被杀），桌面残留的
    // 用户窗口（如编辑器、浏览器）由 aiWaitFor 的宽松条件与程序化窗口数断言兜底。
    const apps = ['deepin-terminal', 'dde-file-manager', 'deepin-editor',
      'dde-control-center', 'deepin-calculator', 'deepin-draw',
      'dde-calendar', 'deepin-image-viewer', 'deepin-album', 'deepin-music'];
    for (const app of apps) {
      await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    }
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });

  test('1674911-窗口切换器连续切换窗口', async ({ device, agent, uos, system }) => {
    // 前置条件：桌面打开十个计算器应用窗口
    // 计算器是玲珑(linglong)应用，可执行文件不在 PATH 中，用 ll-cli run org.deepin.calculator 启动；
    // 每次 ll-cli run 会新建一个计算器窗口(WM_CLASS=deepin-calculator)，但并发启动会被 linglong 运行时去重，
    // 因此逐个启动并在每次启动后轮询窗口数确认新增，既避免并发去重又无需固定长等待。
    await system.exec('killall -9 deepin-calculator 2>/dev/null || true');
    let calcCount = 0;
    for (let i = 1; i <= 10; i++) {
      await system.exec('setsid ll-cli run org.deepin.calculator >/dev/null 2>&1 &');
      // 轮询等待窗口数增加到 i（单个窗口启动约 0.5s，无需固定长等待）
      for (let t = 0; t < 60; t++) {
        const countRes = await system.exec('xdotool search --class deepin-calculator 2>/dev/null | wc -l');
        calcCount = parseInt((countRes.stdout || '0').trim(), 10) || 0;
        if (calcCount >= i) break;
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    // 用程序化断言确认窗口数量，避免视觉计数 10 个重叠窗口不可靠
    assertFalse(calcCount < 10, `桌面上未打开十个计算器窗口，实际数量: ${calcCount}`);

    // 窗口就绪稳定性确认（关键防卡死措施）：
    // 窗口映射(xdotool可见)不等于应用初始化完成，玲珑计算器窗口映射后仍需数秒完成DTK/GPU/AM初始化。
    // 实测在最后一个窗口映射后约1秒内按Alt+Tab，kwin窗口切换器会因渲染未就绪窗口缩略图而卡死整个桌面。
    // 因此先确认窗口ID列表连续3次(间隔2秒)完全一致(无窗口增减/重映射)，再额外等待初始化完成。
    let prevList = '';
    let stableTimes = 0;
    for (let t = 0; t < 12; t++) {
      const listRes = await system.exec('xdotool search --class deepin-calculator 2>/dev/null');
      const curList = (listRes.stdout || '').trim();
      if (curList && curList === prevList) {
        stableTimes++;
      } else {
        prevList = curList;
        stableTimes = 1;
      }
      if (stableTimes >= 3) break;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    // 额外缓冲：让最后启动的计算器完成初始化（实测≥14秒就绪后切换器可正常打开/循环/关闭）
    await new Promise(resolve => setTimeout(resolve, 8000));
    // 桌面可用性预检：截图工具可用说明桌面未被卡死，再进行窗口切换，避免按出Alt+Tab后死锁
    const preflightRes = await system.exec('timeout 15 /opt/bin/sct -o /tmp/1674911_precheck.png >/dev/null 2>&1; echo $?');
    const preflightCode = (preflightRes.stdout || '').trim();
    assertFalse(preflightCode !== '0', `桌面截图预检失败(退出码:${preflightCode})，桌面可能已卡死，终止用例避免窗口切换器死锁`);

    // 步骤1：键入"Alt+Tab"快捷键，按住快捷键不松
    await device.keyDown('Alt');
    await device.pressKey('Tab');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    for (let i = 0; i < 8; i++) {
      await device.pressKey('Tab');
    }
    // 预期1：所有窗口选择框由左向右连续切换
    await agent.aiAssert("按住Alt键连续按Tab键，窗口切换器中被蓝色边框选中的窗口选择框由左侧向右侧依次连续切换，覆盖所有计算器窗口");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });

    // 步骤2：键入"Alt+shift+Tab"快捷键，按住快捷键不松
    // 注意：按键需用组合形式 pressKey('Shift','Tab')（与参考用例1674909的 pressKey("Shift","`") 一致）；
    // 若用 keyDown('Alt','Shift') 后单独按 Tab，Shift 修饰键不会作用于 Tab，切换器选中框会停在原处不动
    await device.keyDown('Alt');
    await device.pressKey('Shift', 'Tab');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    for (let i = 0; i < 8; i++) {
      await device.pressKey('Shift', 'Tab');
    }
    // 预期2：所有窗口选择框由右向左连续切换
    await agent.aiAssert("按住Alt键连续按Shift+Tab键，窗口切换器中被蓝色边框选中的窗口选择框由右侧向左侧依次连续切换，覆盖所有计算器窗口，蓝色选中框当前位于切换器左侧区域");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });

    // 步骤3：键入"Alt+~"快捷键，按住快捷键不松
    // 以 Alt+Tab 打开切换器后当前选中即计算器窗口，按 ~ 直接在同应用(计算器)窗口间连续切换
    await device.keyDown('Alt');
    await device.pressKey('Tab');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    for (let i = 0; i < 8; i++) {
      await device.pressKey('`');
    }
    // 预期3：相同窗口选择框由左向右连续切换
    await agent.aiAssert("按住Alt键连续按~键，窗口切换器中被蓝色边框选中的相同应用(计算器)窗口选择框由左侧向右侧依次连续切换");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });

    // 步骤4：键入"Alt+shift+~"快捷键，按住快捷键不松（使用组合键 pressKey('Shift','`') 实现反向，
    // 已通过探针验证 Alt+Shift+` 为同应用反向切换）
    // 程序化方向校验：先按固定顺序依次激活各计算器窗口，构造确定性MRU环序，
    // 打开切换器(Tab选中环序第1位)后连按8次Shift+`反向回退，松开Alt提交的活动窗口
    // 应为环序第 (1-8) mod 10 = 3 位，即激活序列中的第7个窗口，据此精确验证"由右向左反向连续切换"
    const calcWidsRes4 = await system.exec('xdotool search --class deepin-calculator 2>/dev/null');
    const calcWids4 = (calcWidsRes4.stdout || '').trim().split(/\s+/).filter(Boolean);
    assertFalse(calcWids4.length < 10, `计算器窗口数量异常: ${calcWids4.length}`);
    for (const w of calcWids4) {
      await system.exec(`xdotool windowactivate ${w} 2>/dev/null`);
      await new Promise(resolve => setTimeout(resolve, 600));
    }
    const expectedWid4 = calcWids4[6];
    await device.keyDown('Alt');
    await device.pressKey('Tab');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    for (let i = 0; i < 8; i++) {
      await device.pressKey('Shift', '`');
    }
    // 预期4：相同窗口选择框由右向左连续切换（视觉确认选中框为计算器窗口）
    await agent.aiAssert("按住Alt键连续按Shift+~键，窗口切换器中被蓝色边框选中的是相同应用(计算器)的窗口选择框");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    // 程序化校验反向同应用切换：提交的活动窗口应为激活序列中的第7个计算器窗口
    const activeRes4 = await system.exec('xdotool getactivewindow 2>/dev/null');
    const activeWid4 = (activeRes4.stdout || '').trim();
    assertFalse(activeWid4 !== expectedWid4,
      `按Shift+~反向连续切换8次后，提交的活动窗口(${activeWid4})不是预期的第7个计算器窗口(${expectedWid4})，反向同应用切换异常`);
  }, { timeout: 600000, tags: ['1674911', 'level3', 'professional_1071', 'win_switch'] });

  afterEach(async ({ device }) => {
    // 每个测试后的清理
  });

  afterAll(async ({ device, uos, agent, system }) => {
    // 释放按键并结束测试拉起的应用进程；不调用 cleanDesktopEnvironment，
    // 避免其 Alt+F4 关闭启动测试的终端/编辑器窗口导致进程被连带终止（同 beforeAll 说明）
    await device.releaseAllKeys();
    const apps = ['deepin-terminal', 'dde-file-manager', 'deepin-editor',
      'dde-control-center', 'deepin-calculator', 'deepin-draw',
      'dde-calendar', 'deepin-image-viewer', 'deepin-album', 'deepin-music'];
    for (const app of apps) {
      await system.exec(`killall -9 ${app} 2>/dev/null || true`);
    }
    await uos.setWindowEffect("最佳视觉");
    await uos.showDesktop();
  });
});
