/**
 * 用例 PMSID: 1674913
 * 用例标题: 窗口切换器逐个切换窗口
 * 生成时间: 2026-09-14 17:30:00
 * 用例编写人: UT006415（孙忻心）
 */

describe('1674913-窗口切换器逐个切换窗口', () => {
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

  test('1674913-窗口切换器逐个切换窗口', async ({ device, agent, uos, system }) => {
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

    // 窗口就绪稳定性确认（关键防卡死措施）：窗口映射不等于初始化完成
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
    const preflightRes = await system.exec('timeout 15 /opt/bin/sct -o /tmp/1674913_precheck.png >/dev/null 2>&1; echo $?');
    const preflightCode = (preflightRes.stdout || '').trim();
    assertFalse(preflightCode !== '0', `桌面截图预检失败(退出码:${preflightCode})，桌面可能已卡死，终止用例避免窗口切换器死锁`);

    // 步骤1：键入"Alt+Tab"快捷键，按住快捷键不松
    await device.keyDown('Alt');
    await device.pressKey('Tab');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    // 预期1：所有窗口选择框由左向右逐个切换，选中窗口实时显示在桌面对应位置(窗口切换器层级高于桌面窗口)
    await agent.aiAssert("窗口切换器已打开，蓝色边框选中了一个窗口缩略图，选中的窗口实时显示在桌面上，窗口切换器层级高于桌面窗口");

    // 步骤2：键入"Alt+Tab"快捷键切换窗口，观察失焦窗口不透明度，桌面图标和壁纸
    for (let i = 0; i < 8; i++) {
      await device.pressKey('Tab');
    }
    // 预期2：在聚焦窗口、任务栏、Alt+tab面板图层之下增加一个深色蒙版，50%的黑色，覆盖失焦元素，使焦点窗口突出显示
    await agent.aiAssert("按住Alt键连续按Tab键切换窗口时，聚焦窗口之外的区域(失焦窗口、任务栏、桌面图标和壁纸)上覆盖了一层深色半透明蒙版，焦点窗口突出显示在其上方，没有被蒙版遮挡");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });

    // 步骤3：键入"Alt+shift+Tab"快捷键，按住alt和shift不松，连续按动tab键
    // 注意：按键需用组合形式 pressKey('Shift','Tab')，否则Shift不会作用于Tab
    await device.keyDown('Alt');
    await device.pressKey('Shift', 'Tab');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    for (let i = 0; i < 8; i++) {
      await device.pressKey('Shift', 'Tab');
    }
    // 预期3：相同窗口选择框由左向右逐个切换，选中窗口实时显示在桌面对应位置
    await agent.aiAssert("按住Alt键连续按Shift+Tab键切换窗口，窗口切换器中被蓝色边框选中的窗口选择框发生了移动，选中的窗口实时显示在桌面上");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });

    // 步骤4前确保活动窗口为计算器，使Alt+~能打开同应用切换器
    const calcWidsRes4 = await system.exec('xdotool search --class deepin-calculator 2>/dev/null');
    const calcWids4 = (calcWidsRes4.stdout || '').trim().split(/\s+/).filter(Boolean);
    assertFalse(calcWids4.length < 1, '步骤4前无可用计算器窗口');
    await system.exec(`xdotool windowactivate ${calcWids4[0]} 2>/dev/null`);
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 步骤4：键入"Alt+~"快捷键，按住alt不松，连续按动~键
    await device.keyDown('Alt');
    await device.pressKey('`');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    for (let i = 0; i < 8; i++) {
      await device.pressKey('`');
    }
    // 预期4：相同窗口选择框由左向右逐个切换，选中窗口实时显示在桌面对应位置
    await agent.aiAssert("按住Alt键连续按~键切换窗口，窗口切换器中被蓝色边框选中的相同应用(计算器)窗口选择框发生了移动，选中的计算器窗口实时显示在桌面上");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });

    // 步骤5：键入"Alt+shift+~"快捷键，按住alt和shift不松，连续按动~键（使用组合键 pressKey('Shift','`') 实现反向）
    await device.keyDown('Alt');
    await device.pressKey('Shift', '`');
    await agent.aiWaitFor("屏幕底部窗口切换器已打开", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
    for (let i = 0; i < 8; i++) {
      await device.pressKey('Shift', '`');
    }
    // 预期5：相同窗口选择框由右向左逐个切换，选中窗口实时显示在桌面对应位置
    await agent.aiAssert("按住Alt键连续按Shift+~键切换窗口，窗口切换器中被蓝色边框选中的相同应用(计算器)窗口选择框发生了移动，选中的计算器窗口实时显示在桌面上");
    await device.keyUp('Alt');
    await agent.aiWaitFor("屏幕底部任务栏上方刚刚打开的窗口切换器已关闭", {
      timeoutMs: 120000,
      checkIntervalMs: 5000,
    });
  }, { timeout: 600000, tags: ['1674913', 'level2', 'professional_1071', 'win_switch'] });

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
