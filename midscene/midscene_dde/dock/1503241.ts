/**
 * 用例 PMSID: 1503241
 * 用例标题: 【任务栏】【托盘区域】【蓝牙】蓝牙插件右键菜单选择蓝牙设置
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503241-【任务栏】【托盘区域】【蓝牙】蓝牙插件右键菜单选择蓝牙设置', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const BT_MENU_ASSERT = '已弹出蓝牙插件的右键菜单，菜单中包含"蓝牙设置"选项（可能同时包含"开启蓝牙/关闭蓝牙""移除驻留"等选项）';
  const BT_SETTINGS_ASSERT = '系统设置（设置）已打开，显示"蓝牙和其他设备/蓝牙"页面，包含蓝牙开关及蓝牙设备列表';

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    // 前置条件：确保蓝牙开启
    await system.exec(`bluetoothctl power on`);
    await wait(2000);
  });

  beforeEach(async ({ device, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await wait(1000);
  });

  test('1503241-【任务栏】【托盘区域】【蓝牙】蓝牙插件右键菜单选择蓝牙设置', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const mon = (await device.monitors())[0];

    const rightClickAndCheckMenu = async (x, y, label) => {
      await pcService.mouse.move([{ x, y }]);
      await wait(350);
      await pcService.mouse.pressButton(2);
      await wait(200);
      await pcService.mouse.releaseButton(2);
      await wait(1400);
      try {
        await agent.aiAssert(BT_MENU_ASSERT);
        console.log(`${label} 右键点击成功弹出蓝牙菜单`);
        return true;
      } catch (e) {
        console.log(`${label} 右键点击未弹出蓝牙菜单: ${e.message}`);
        await device.pressKey('ESC');
        await wait(500);
        return false;
      }
    };

    const openBluetoothMenu = async () => {
      for (let attempt = 1; attempt <= 4; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次尝试定位蓝牙图标`);
          await device.pressKey('ESC');
          await uos.showDesktop();
          await wait(1000);
        }
        // 通过归一化坐标定位蓝牙图标：明确排除相邻的键盘、电池、音量、网络、电源及折叠箭头图标
        let posStr = '';
        try {
          posStr = String(await agent.aiQuery('定位任务栏右侧托盘区域中的蓝牙图标（白色蓝牙符号，形状类似字母"B"或芯片，夹在其他托盘状态图标之间），不要定位到键盘、电池、网络、音量、电源或折叠箭头图标。返回该蓝牙图标中心位置的归一化坐标（宽和高都归一化到0-1000），仅返回两个数字，格式为 x=<数字> y=<数字>，不要输出其他内容'));
        } catch (e) {
          console.log(`第 ${attempt} 次定位蓝牙图标失败: ${e.message}`);
          continue;
        }
        const mx = (posStr.match(/x=(\d+(?:\.\d+)?)/) || [])[1];
        const my = (posStr.match(/y=(\d+(?:\.\d+)?)/) || [])[1];
        if (!mx || !my) {
          console.log(`第 ${attempt} 次未解析到蓝牙图标坐标: ${posStr}`);
          continue;
        }
        const px = Math.round(Number(mx) / 1000 * mon.width);
        const py = Math.round(Number(my) / 1000 * mon.height);
        console.log(`蓝牙图标归一化坐标: x=${mx}, y=${my}; 实际坐标: (${px}, ${py})`);

        // AI 定位可能存在横向偏移，托盘图标水平排列，按偏移量依次右键点击并用菜单内容校验
        for (const dx of [0, -20, 20, -40, 40, -60, 60, -80, 80, -100, 100, -120, 120]) {
          if (await rightClickAndCheckMenu(px + dx, py, `偏移 ${dx}px`)) {
            return true;
          }
        }
      }

      // AI 多次无法定位时，兜底扫描任务栏右侧托盘区域，逐个右键并用菜单内容校验
      console.log('AI定位蓝牙图标失败，改为扫描任务栏右侧托盘区域查找蓝牙图标');
      const scanY = Math.round(mon.height * 0.976);
      const startX = Math.max(0, mon.width - 400);
      const endX = mon.width - 90;
      for (let x = startX; x <= endX; x += 20) {
        if (await rightClickAndCheckMenu(x, scanY, `扫描坐标 (${x}, ${scanY})`)) {
          return true;
        }
      }
      return false;
    };

    let settingsOpened = false;
    for (let round = 1; round <= 3 && !settingsOpened; round++) {
      if (round > 1) {
        console.log(`第 ${round} 轮：重新打开蓝牙右键菜单`);
        await device.pressKey('ESC');
        await uos.showDesktop();
        try {
          await system.exec(`killall dde-control-center 2>/dev/null || true`);
        } catch (e) {}
        await wait(1000);
      }

      // 步骤1: 鼠标右键点击任务栏托盘区域的蓝牙图标
      console.log('步骤1: 右键点击任务栏托盘区域的蓝牙图标');
      const menuOpened = await openBluetoothMenu();
      if (!menuOpened) {
        console.log(`第 ${round} 轮未能弹出蓝牙右键菜单，重试`);
        continue;
      }

      // 步骤2: 在右键菜单中点击"蓝牙设置"
      console.log('步骤2: 点击右键菜单中的"蓝牙设置"');
      try {
        await agent.aiTap('右键菜单中的"蓝牙设置"选项', { deepThink: true });
      } catch (e) {
        console.log(`点击"蓝牙设置"失败: ${e.message}`);
        continue;
      }
      await wait(4000);

      // 检查: 跳转到系统设置蓝牙页面
      console.log('步骤3: 检查跳转系统设置蓝牙页面');
      try {
        await agent.aiAssert(BT_SETTINGS_ASSERT);
        settingsOpened = true;
      } catch (e) {
        console.log(`第 ${round} 轮未跳转到系统设置蓝牙页面: ${e.message}`);
      }
    }

    if (!settingsOpened) {
      throw new Error('多次尝试后仍未通过蓝牙右键菜单进入系统设置蓝牙页面');
    }
  }, { timeout: 600000, tags: ['1503241', 'level3', 'laptop'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    try {
      await system.exec(`bluetoothctl power on`);
    } catch (e) {}
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await wait(1000);
    try {
      await uos.closeCurrentWindow();
    } catch (e) {}
  });
});
