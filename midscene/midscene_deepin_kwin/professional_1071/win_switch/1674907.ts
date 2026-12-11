/**
 * 用例 PMSID: 1674907
 * 用例标题: 窗口切换器鼠标切换窗口
 * 生成时间: 2026-09-14 16:55:00
 * 用例编写人: UT006415（孙忻心）
 */

describe('1674907-窗口切换器鼠标切换窗口', () => {
  beforeAll(async ({ uos, agent, system, device }) => {
    // 清理上一轮测试可能残留的标准应用窗口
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

  test('1674907-窗口切换器鼠标切换窗口', async ({ device, agent, uos, system }) => {
    // 前置条件：桌面打开十个计算器应用窗口（玲珑应用，用 ll-cli run 逐个启动）
    await system.exec('killall -9 deepin-calculator 2>/dev/null || true');
    let calcCount = 0;
    for (let i = 1; i <= 10; i++) {
      await system.exec('setsid ll-cli run org.deepin.calculator >/dev/null 2>&1 &');
      for (let t = 0; t < 60; t++) {
        const countRes = await system.exec('xdotool search --class deepin-calculator 2>/dev/null | wc -l');
        calcCount = parseInt((countRes.stdout || '0').trim(), 10) || 0;
        if (calcCount >= i) break;
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    assertFalse(calcCount < 10, `桌面上未打开十个计算器窗口，实际数量: ${calcCount}`);

    // 窗口就绪稳定性确认：窗口映射不等于初始化完成，需确认窗口列表稳定后再操作切换器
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
    await new Promise(resolve => setTimeout(resolve, 8000));
    const preflightRes = await system.exec('timeout 15 /opt/bin/sct -o /tmp/1674907_precheck.png >/dev/null 2>&1; echo $?');
    const preflightCode = (preflightRes.stdout || '').trim();
    assertFalse(preflightCode !== '0', `桌面截图预检失败(退出码:${preflightCode})，桌面可能已卡死，终止用例避免窗口切换器死锁`);

    // 步骤1：键入"Alt+Tab"快捷键
    await device.keyDown('Alt');
    await device.pressKey('Tab');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    // 预期1：打开窗口切换器
    await agent.aiAssert("窗口切换器已打开，显示应用窗口缩略图");

    // 步骤2：鼠标点击应用窗口缩略图
    // 预期2：退出窗口切换器，被选中的窗口激活到上层显示
    const before2 = (await system.exec('xdotool getactivewindow 2>/dev/null')).stdout.trim();
    await agent.aiTap("窗口切换器中被蓝色边框选中的窗口缩略图");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    const after2 = (await system.exec('xdotool getactivewindow 2>/dev/null')).stdout.trim();
    assertFalse(after2 === before2, `步骤2 Alt+Tab鼠标点击后活动窗口未变化(切换前:${before2},切换后:${after2})，窗口未激活到上层`);

    // 步骤3：键入"Alt+shift+Tab"快捷键，鼠标点击应用窗口缩略图
    // 预期3：退出窗口切换器，被选中的窗口激活到上层显示
    const before3 = (await system.exec('xdotool getactivewindow 2>/dev/null')).stdout.trim();
    await device.keyDown('Alt');
    await device.pressKey('Shift', 'Tab');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    await agent.aiTap("窗口切换器中被蓝色边框选中的窗口缩略图");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    const after3 = (await system.exec('xdotool getactivewindow 2>/dev/null')).stdout.trim();
    assertFalse(after3 === before3, `步骤3 Alt+Shift+Tab鼠标点击后活动窗口未变化(切换前:${before3},切换后:${after3})，窗口未激活到上层`);

    // 步骤3在所有窗口切换器中点击后，活动窗口可能是非计算器应用(如编辑器/浏览器)，
    // 而步骤4的Alt+~是同应用窗口切换，需要当前活动窗口为计算器才能打开同应用切换器。
    // 因此在步骤4前程序化激活一个计算器窗口，确保Alt+~能打开同应用(计算器)切换器。
    const calcWidsRes = await system.exec('xdotool search --class deepin-calculator 2>/dev/null');
    const calcWids = (calcWidsRes.stdout || '').trim().split(/\s+/).filter(Boolean);
    assertFalse(calcWids.length < 1, '步骤4前无可用计算器窗口');
    await system.exec(`xdotool windowactivate ${calcWids[0]} 2>/dev/null`);
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 步骤4：键入"Alt+~"快捷键，鼠标点击应用窗口缩略图
    // 预期4：退出窗口切换器，被选中的窗口激活到上层显示
    const before4 = (await system.exec('xdotool getactivewindow 2>/dev/null')).stdout.trim();
    await device.keyDown('Alt');
    await device.pressKey('`');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    await agent.aiTap("窗口切换器中被蓝色边框选中的窗口缩略图");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    const after4 = (await system.exec('xdotool getactivewindow 2>/dev/null')).stdout.trim();
    assertFalse(after4 === before4, `步骤4 Alt+~鼠标点击后活动窗口未变化(切换前:${before4},切换后:${after4})，窗口未激活到上层`);

    // 步骤5：键入"Alt+shift+~"快捷键，鼠标点击应用窗口缩略图
    // 预期5：退出窗口切换器，被选中的窗口激活到上层显示
    const before5 = (await system.exec('xdotool getactivewindow 2>/dev/null')).stdout.trim();
    await device.keyDown('Alt');
    await device.pressKey('Shift', '`');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    await agent.aiTap("窗口切换器中被蓝色边框选中的窗口缩略图");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    const after5 = (await system.exec('xdotool getactivewindow 2>/dev/null')).stdout.trim();
    assertFalse(after5 === before5, `步骤5 Alt+Shift+~鼠标点击后活动窗口未变化(切换前:${before5},切换后:${after5})，窗口未激活到上层`);
  }, { timeout: 600000, tags: ['1674907', 'level4', 'professional_1071', 'win_switch'] });

  afterEach(async ({ device }) => {
    // 每个测试后的清理
  });

  afterAll(async ({ device, uos, agent, system }) => {
    // 释放按键并结束测试拉起的应用进程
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
