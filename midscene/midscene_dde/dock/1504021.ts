/**
 * 用例 PMSID: 1504021
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标不可移入到任务栏非插件区
 * 生成时间: 2026-11-02 (重写，完全对齐 1504019 结构)
 * 用例编写人: UT001707（陈慧）
 */

describe('1504021-【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标不可移入到任务栏非插件区', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  test('1504021-【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标不可移入到任务栏非插件区', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));

    // —— Step 0: 一次性打开快捷面板（和 1504015/1504019 完全一致） ——
    console.log('\n====== 前置: 打开快捷面板 ======');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 800));

    for (let t = 0; t < 3; t++) {
      await agent.aiTap('任务栏右下角声音图标右侧的快捷设置按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1500));
      if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
    }
    await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await agent.aiAssert('快捷面板已打开，能看到网络、蓝牙、勿扰模式等插件图标，没有返回按钮', { timeout: 10000 });
    console.log('✓ 快捷面板已打开');

    // —— 任务栏非插件区目标坐标 ——
    // 任务栏 y ≈ 1046（屏幕底部），插件接收区在 x≈1600-1800
    // 以下 4 个目标点都在非插件区：
    const TB_LEFT_X = 200,  TB_LEFT_Y = 1046;   // Step1 任务栏左侧应用图标区
    const TB_MID_X  = 1825,  TB_MID_Y  = 1046;   // Step2 任务栏托盘窗口区（插件区与时间区之间）
    const TB_RIGHT_X = 1870, TB_RIGHT_Y = 1046; // Step3 任务栏最右时间显示区（插件区右边）
    const TB_LEFT2_X = 500, TB_LEFT2_Y = 1046;  // Step4 任务栏左侧另一应用区

    // —— Step 0.5: 启动安全中心（让任务栏托盘出现安全中心图标，丰富托盘区域） ——
    console.log('\n====== 前置: 启动安全中心应用 ======');
    await uos.openApp('安全中心');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await system.exec('wmctrl -c 安全中心 2>/dev/null; exit 0');  // 关掉窗口只留托盘图标
    await new Promise(resolve => setTimeout(resolve, 800));
    console.log('✓ 安全中心已启动（托盘区出现其图标）');
    // —— Step 1: 一次性打开快捷面板 ——
    console.log('\n====== 前置: 打开快捷面板 ======');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 800));

    for (let t = 0; t < 3; t++) {
      await agent.aiTap('任务栏右下角声音图标右侧的快捷设置按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1500));
      if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
    }
    await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await agent.aiAssert('快捷面板已打开，能看到网络、蓝牙、勿扰模式等插件图标，没有返回按钮', { timeout: 10000 });
    console.log('✓ 快捷面板已打开');

    // —— Step 1: 网络(1673,574) → 拖到任务栏最左侧应用区(200,1046) → 松开 → 等 → 断言 ——
    console.log('\n====== 步骤1: 拖网络图标(Row1最左、WiFi形状) → 任务栏最左侧应用图标区 ======');
    await system.exec(`xdotool mousemove 1673 574 mousedown 1 sleep 0.3 mousemove ${TB_LEFT_X} ${TB_LEFT_Y}`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert(
      '任务栏最左侧应用图标区域没有出现被拖动的网络插件图标，任务栏图标排列保持拖动前的状态，快捷面板仍然在原位没有消失',
      { timeout: 10000 }
    );
    console.log('✓ 步骤1: 网络图标未出现在任务栏左侧应用区');

    // —— Step 2: 勿扰模式(1628,666) → 拖到任务栏托盘窗口区(1825,1046) → 松开 → 等 → 断言 ——
    console.log('\n====== 步骤2: 拖勿扰模式图标(Row2第一个、月亮形状) → 任务栏托盘窗口区 ======');
    await system.exec(`xdotool mousemove 1628 666 mousedown 1 sleep 0.3 mousemove ${TB_MID_X} ${TB_MID_Y}`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert(
      '任务栏托盘窗口区域没有出现被拖动的勿扰模式插件图标，任务栏图标排列保持拖动前的状态，快捷面板仍然在原位',
      { timeout: 10000 }
    );
    console.log('✓ 步骤2: 勿扰模式图标未出现在任务栏托盘窗口区');

    // —— Step 3: 剪切板(1628,784) → 拖到任务栏最右时间区(1870,1046) → 松开 → 等 → 断言 ——
    console.log('\n====== 步骤3: 拖剪切板图标(Row3左1、剪切板形状) → 任务栏最右侧时间显示区 ======');
    await system.exec(`xdotool mousemove 1628 784 mousedown 1 sleep 0.3 mousemove ${TB_RIGHT_X} ${TB_RIGHT_Y}`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert(
      '任务栏最右侧时间显示区域没有出现被拖动的剪切板插件图标，任务栏图标排列保持拖动前的状态，快捷面板仍然在原位',
      { timeout: 10000 }
    );
    console.log('✓ 步骤3: 剪切板图标未出现在任务栏最右侧时间区');

    // —— Step 4: 亮度按钮(1751,855) → 拖到任务栏左侧另一应用区(500,1046) → 松开 → 等 → 断言 ——
    console.log('\n====== 步骤4: 拖亮度按钮(Row4、亮度调节条右端、笔记本形状) → 任务栏左侧另一应用区 ======');
    await system.exec(`xdotool mousemove 1751 855 mousedown 1 sleep 0.3 mousemove ${TB_LEFT2_X} ${TB_LEFT2_Y}`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert(
      '任务栏左侧应用图标区域没有出现被拖动的亮度插件图标，任务栏图标排列保持拖动前的状态，快捷面板仍然在原位',
      { timeout: 10000 }
    );
    console.log('✓ 步骤4: 亮度按钮未出现在任务栏左侧应用区');

    // —— 关闭面板 ——
    console.log('\n====== 收尾: 关闭快捷面板 ======');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // —— 退出安全中心 ——
    console.log('\n====== 收尾: 退出安全中心 ======');
    await system.exec('pkill -9 -f "deepin-defender"');
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log('✓ 安全中心已退出');

    console.log('\n🎉 全部 4 次"拖到任务栏非插件区"验证完成：插件图标均未出现在非插件区，负向测试通过');
  }, { timeout: 600000, tags: ['1504021', 'level3', 'laptop'] });

  afterEach(async ({ device, agent }) => {
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 800));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
    await system.exec('wmctrl -s 0; exit 0');
  });
});
