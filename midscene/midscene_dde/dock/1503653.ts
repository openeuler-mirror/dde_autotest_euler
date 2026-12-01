/**
 * 用例 PMSID: 1503653
 * 用例标题: 【任务栏】【托盘区域】【蓝牙】蓝牙开关为关闭状态，蓝牙列表显示检查
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503653-【任务栏】【托盘区域】【蓝牙】蓝牙开关为关闭状态，蓝牙列表显示检查', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置条件：关闭蓝牙
    await system.exec(`bluetoothctl power off`);
    await new Promise(resolve => setTimeout(resolve, 3000));
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1503653-【任务栏】【托盘区域】【蓝牙】蓝牙开关为关闭状态，蓝牙列表显示检查', async ({ device, agent, uos }) => {
    const pcService = device.getPCService();
    const mon = (await device.monitors())[0];

    // 步骤1: 点击任务栏托盘区域的蓝牙图标（打开蓝牙状态面板）
    console.log('步骤1: 点击任务栏托盘区域的蓝牙图标');
    let panelOk = false;
    for (let attempt = 1; attempt <= 5 && !panelOk; attempt++) {
      if (attempt > 1) {
        console.log(`第 ${attempt} 次尝试点击蓝牙图标`);
        await device.pressKey('ESC');
        await uos.showDesktop();
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      // 通过归一化坐标定位蓝牙图标，使用鼠标精确左键点击，避免误点相邻图标
      const posStr = String(await agent.aiQuery('定位任务栏托盘区域中的蓝牙图标（在键盘图标和电池/电源图标之间的蓝牙标识），返回其中心位置的归一化坐标（宽和高都归一化到0-1000），仅返回两个数字，格式为 x=<数字> y=<数字>，不要输出其他内容'));
      const mx = (posStr.match(/x=(\d+(?:\.\d+)?)/) || [])[1];
      const my = (posStr.match(/y=(\d+(?:\.\d+)?)/) || [])[1];
      if (!mx || !my) {
        console.log(`第 ${attempt} 次未解析到蓝牙图标坐标: ${posStr}`);
        continue;
      }
      const px = Math.round(Number(mx) / 1000 * mon.width);
      const py = Math.round(Number(my) / 1000 * mon.height);
      // AI 定位可能存在偏移，按偏移量依次尝试点击，命中蓝牙面板即成功
      const offsets = [-20, -40, -55, -70, 0, 20, 40];
      for (const dx of offsets) {
        await pcService.mouse.move([{ x: px + dx, y: py }]);
        await new Promise(resolve => setTimeout(resolve, 500));
        await pcService.mouse.pressButton(0);
        await new Promise(resolve => setTimeout(resolve, 200));
        await pcService.mouse.releaseButton(0);
        await new Promise(resolve => setTimeout(resolve, 1800));
        try {
          await agent.aiAssert('已弹出蓝牙状态面板，面板顶部显示本机蓝牙名称（如 uos-PC）以及蓝牙开关');
          panelOk = true;
          break;
        } catch (e) {
          console.log(`偏移 ${dx}px 点击后未弹出蓝牙面板: ${e.message}`);
          await device.pressKey('ESC');
          await new Promise(resolve => setTimeout(resolve, 600));
        }
      }
    }
    if (!panelOk) {
      throw new Error('多次尝试后蓝牙状态面板未弹出');
    }

    // 步骤2: 检查蓝牙列表顶部显示蓝牙名称及蓝牙开关状态
    console.log('步骤2: 检查蓝牙列表顶部显示蓝牙名称及蓝牙开关状态');
    await agent.aiAssert('蓝牙状态面板顶部区域显示本机蓝牙名称（如 uos-PC），并显示蓝牙开关，且蓝牙开关处于关闭状态（灰色/未开启）');

    // 步骤3: 检查蓝牙列表中间显示蓝牙已关闭图标及文案
    console.log('步骤3: 检查蓝牙列表中间显示蓝牙已关闭图标及文案');
    await agent.aiAssert('蓝牙状态面板中间区域显示蓝牙已关闭的图标（带禁用/斜杠标识），并显示“蓝牙关闭”或“蓝牙已关闭”的提示文案');

    // 步骤4: 检查蓝牙列表底部显示蓝牙设置入口
    console.log('步骤4: 检查蓝牙列表底部显示蓝牙设置');
    await agent.aiAssert('蓝牙状态面板底部区域显示“蓝牙设置”入口（文字或按钮）');
  }, { timeout: 600000, tags: ['1503653', 'level3', 'laptop'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    // 恢复环境：开启蓝牙
    try {
      await system.exec(`bluetoothctl power on`);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1500));
    await uos.showDesktop();
  });
});
