/**
 * 用例 PMSID: 1504127
 * 用例标题: 【任务栏】【托盘区域】【蓝牙】未连接蓝牙设备，蓝牙tips展示
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1504127-【任务栏】【托盘区域】【蓝牙】未连接蓝牙设备，蓝牙tips展示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置条件：开启蓝牙但未连接任何蓝牙设备
    await system.exec(`bluetoothctl power on`);
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1504127-【任务栏】【托盘区域】【蓝牙】未连接蓝牙设备，蓝牙tips展示', async ({ device, agent, uos }) => {
    // 步骤1: 鼠标悬浮在任务栏托盘区域的蓝牙图标上
    console.log('步骤1: 悬浮在任务栏托盘区域蓝牙图标上');
    let tipShown = false;
    for (let attempt = 1; attempt <= 5 && !tipShown; attempt++) {
      if (attempt > 1) {
        console.log(`第 ${attempt} 次尝试悬浮`);
        await device.pressKey('ESC');
        await uos.showDesktop();
        await new Promise(resolve => setTimeout(resolve, 800));
      }
      await agent.aiHover('任务栏托盘区域的蓝牙图标', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 800));
      try {
        await agent.aiAssert('悬浮在任务栏蓝牙图标上时显示tips提示，提示文字中包含"未连接"等字样');
        tipShown = true;
      } catch (e) {
        console.log(`第 ${attempt} 次悬浮断言未通过: ${e.message}`);
      }
    }
    if (!tipShown) {
      throw new Error('多次尝试后蓝牙开启tips未显示或内容不符');
    }
  }, { timeout: 600000, tags: ['1504127', 'level3', 'laptop'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      await system.exec(`bluetoothctl power on`);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1000));
    await uos.showDesktop();
  });
});
