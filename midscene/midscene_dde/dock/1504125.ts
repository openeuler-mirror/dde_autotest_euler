/**
 * 用例 PMSID: 1504125
 * 用例标题: 【任务栏】【托盘区域】【蓝牙】蓝牙开关为关闭状态，蓝牙tips展示
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1504125-【任务栏】【托盘区域】【蓝牙】蓝牙开关为关闭状态，蓝牙tips展示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置条件：关闭蓝牙
    await system.exec(`bluetoothctl power off`);
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1504125-【任务栏】【托盘区域】【蓝牙】蓝牙开关为关闭状态，蓝牙tips展示', async ({ device, agent, uos }) => {
    const pcService = device.getPCService();
    // 步骤1: 鼠标悬浮在任务栏托盘区域的蓝牙图标上
    console.log('步骤1: 悬浮在任务栏托盘区域蓝牙图标上');
    const mon = (await device.monitors())[0];
    let tipShown = false;
    for (let attempt = 1; attempt <= 4 && !tipShown; attempt++) {
      if (attempt > 1) {
        console.log(`第 ${attempt} 次尝试悬浮`);
        await device.pressKey('ESC');
        await uos.showDesktop();
        await new Promise(resolve => setTimeout(resolve, 800));
      }
      const posStr = String(await agent.aiQuery('定位任务栏托盘区域中的蓝牙图标，返回其中心位置的归一化坐标（图片宽和高都归一化到0-1000），仅返回两个数字，格式为 x=<数字> y=<数字>，不要输出其他内容'));
      const mx = (posStr.match(/x=(\d+(?:\.\d+)?)/) || [])[1];
      const my = (posStr.match(/y=(\d+(?:\.\d+)?)/) || [])[1];
      if (!mx || !my) {
        console.log(`第 ${attempt} 次未解析到蓝牙图标坐标: ${posStr}`);
        continue;
      }
      const px = Math.round(Number(mx) / 1000 * mon.width);
      const py = Math.round(Number(my) / 1000 * mon.height);
      // AI 定位可能存在偏移，按偏移量依次悬浮尝试
      const offsets = [0, -20, -40, -55, -70, -85, 20, 40];
      for (const dx of offsets) {
        await pcService.mouse.move([{ x: px + dx, y: py }]);
        await new Promise(resolve => setTimeout(resolve, 2500));
        try {
          await agent.aiAssert('悬浮在任务栏蓝牙图标上时显示tips提示，提示文字中包含"蓝牙关闭"等字样');
          tipShown = true;
          break;
        } catch (e) {
          console.log(`偏移 ${dx}px 悬浮断言未通过: ${e.message}`);
        }
      }
      if (tipShown) break;
    }
    if (!tipShown) {
      throw new Error('多次尝试后蓝牙关闭状态tips未显示或内容不符');
    }
  }, { timeout: 600000, tags: ['1504125', 'level3', 'laptop'] });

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
