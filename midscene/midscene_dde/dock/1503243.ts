/**
 * 用例 PMSID: 1503243
 * 用例标题: 【任务栏】【托盘区域】【蓝牙】单个蓝牙模块，蓝牙插件右键菜单开关蓝牙
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503243-【任务栏】【托盘区域】【蓝牙】单个蓝牙模块，蓝牙插件右键菜单开关蓝牙', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const BT_MENU_ASSERT = '已弹出蓝牙插件的右键菜单，菜单中包含"蓝牙设置"选项（该菜单还可能包含"开启"/"关闭"或"开启蓝牙"/"关闭蓝牙"以及"移除驻留"等选项）';
  // 关闭状态下的右键菜单，蓝牙开关项应为"开启"（或"开启蓝牙"）
  const BT_TOGGLE_ON_ASSERT = '蓝牙右键菜单中，控制蓝牙开关的菜单项文字是"开启"或"开启蓝牙"（用于开启蓝牙，而不是"关闭"），说明当前蓝牙处于关闭状态';
  // 开启状态下的右键菜单，蓝牙开关项应为"关闭"（或"关闭蓝牙"）
  const BT_TOGGLE_OFF_ASSERT = '蓝牙右键菜单中，控制蓝牙开关的菜单项文字是"关闭"或"关闭蓝牙"（用于关闭蓝牙，而不是"开启"），说明当前蓝牙处于开启状态';

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await uos.showDesktop();
    // 前置条件：确保蓝牙开关为关闭状态
    await system.exec(`bluetoothctl power off`);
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

  test('1503243-【任务栏】【托盘区域】【蓝牙】单个蓝牙模块，蓝牙插件右键菜单开关蓝牙', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const mon = (await device.monitors())[0];

    // 前置校验：仅一个蓝牙模块
    const adapterRes = await system.exec(`busctl --system call org.deepin.dde.Bluetooth1 /org/deepin/dde/Bluetooth1 org.deepin.dde.Bluetooth1 GetAdapters`);
    const adapterCount = (adapterRes.stdout.match(/Address/g) || []).length;
    if (adapterCount !== 1) {
      throw new Error(`当前环境存在 ${adapterCount} 个蓝牙模块，本用例仅适用于单个蓝牙模块环境`);
    }

    const getPower = async () => {
      const r = await system.exec(`busctl --system get-property org.bluez /org/bluez/hci0 org.bluez.Adapter1 Powered`);
      return r.stdout.includes('true');
    };
    const waitPower = async (target) => {
      for (let i = 1; i <= 10; i++) {
        if ((await getPower()) === target) return true;
        await wait(1000);
      }
      return false;
    };
    // 强制检查点：右键菜单中蓝牙开关项的文案必须与当前蓝牙状态一致
    const assertMenuToggle = async (toggleAssert, label) => {
      try {
        await agent.aiAssert(toggleAssert);
        console.log(`检查点通过：${label}`);
      } catch (e) {
        console.log(`检查点失败：${label} - ${e.message}`);
        throw e;
      }
    };
    // 解析 AI 返回的归一化坐标（兼容文本 x=<数字> y=<数字> 与结构化对象两种返回）
    const parseCoords = (pos) => {
      if (typeof pos === 'object' && pos !== null) {
        const nx = Number(pos.x);
        const ny = Number(pos.y);
        if (isFinite(nx) && isFinite(ny)) return { mx: nx, my: ny };
        return null;
      }
      const s = String(pos);
      const mx = (s.match(/x=(\d+(?:\.\d+)?)/) || [])[1];
      const my = (s.match(/y=(\d+(?:\.\d+)?)/) || [])[1];
      if (mx && my) return { mx: Number(mx), my: Number(my) };
      return null;
    };
    // 步骤1检查点：托盘必须显示蓝牙图标（通过定位归一化坐标确认图标存在）
    const checkBtIconVisible = async () => {
      for (let attempt = 1; attempt <= 2; attempt++) {
        if (attempt > 1) {
          await device.pressKey('ESC');
          await uos.showDesktop();
          await wait(800);
        }
        try {
          const pos = await agent.aiQuery('定位任务栏右侧托盘区域中的蓝牙图标（蓝色/白色/灰色蓝牙符号，位于键盘图标和电源图标之间，不要定位到键盘、网络、音量、电源图标）。返回其中心位置的归一化坐标，仅返回 x=<数字> y=<数字>，不要输出其他内容');
          const c = parseCoords(pos);
          if (c) {
            console.log(`步骤1检查点通过：蓝牙图标存在，归一化坐标 x=${c.mx}, y=${c.my}`);
            return true;
          }
          console.log(`第 ${attempt} 次未解析到蓝牙图标坐标: ${String(pos)}`);
        } catch (e) {
          console.log(`第 ${attempt} 次定位蓝牙图标失败: ${e.message}`);
        }
      }
      return false;
    };

    // 检查点：进入控制中心蓝牙页面（控制中心→蓝牙和其他设备→蓝牙），检查蓝牙开关状态与右键菜单操作结果一致
    const checkControlCenterBtToggle = async (expectOn, label) => {
      console.log(`进入控制中心检查蓝牙开关是否为${expectOn ? '开启' : '关闭'}状态（${label}）`);
      // 先收起托盘右键菜单并回到桌面，避免遮挡控制中心
      await device.pressKey('ESC');
      await uos.showDesktop();
      await wait(800);
      // 确保控制中心全新启动
      try {
        await system.exec(`killall dde-control-center 2>/dev/null || true`);
      } catch (e) {}
      await wait(500);
      // 打开控制中心
      await uos.openApp("控制中心", { maximizeWindow: true });
      await wait(2000);
      // 关闭可能弹出的"更新传递优化服务异常"系统弹窗，避免遮挡控制中心界面
      try {
        await device.pressKey('ESC');
        await wait(800);
        if (await agent.aiBoolean('屏幕存在"更新传递优化服务异常"弹窗', { deepThink: true })) {
          await device.pressKey('ESC');
          await wait(800);
        }
      } catch (e) {}
      // 导航进入蓝牙页面：点击"蓝牙和其他设备"→点击"蓝牙"
      let pageOk = false;
      for (let attempt = 1; attempt <= 2 && !pageOk; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次尝试进入控制中心蓝牙页面`);
          await device.pressKey('ESC');
          await wait(600);
        }
        try {
          await agent.aiTap('左侧导航列表中的：蓝牙和其他设备', { deepThink: true });
          await wait(1000);
          await agent.aiTap('点击"蓝牙和其他设备"页面中的"蓝牙"选项（进入蓝牙设置页面，注意不是"蓝牙和其他设备"本身）', { deepThink: true });
          await wait(1500);
          // 确认已进入蓝牙页面
          await agent.aiWaitFor('控制中心已显示蓝牙页面，页面包含蓝牙开关（切换按钮）', { timeoutMs: 8000 });
          pageOk = true;
        } catch (e) {
          console.log(`第 ${attempt} 次导航进入蓝牙页面失败: ${e.message}`);
        }
      }
      if (!pageOk) {
        throw new Error('多次尝试后未能通过"控制中心→蓝牙和其他设备→蓝牙"进入蓝牙页面');
      }
      // 检查控制中心蓝牙开关状态
      const expectText = expectOn ? '开启' : '关闭';
      await agent.aiAssert(`控制中心蓝牙页面中的蓝牙开关（切换按钮）显示为${expectText}状态`);
      console.log(`检查点通过：控制中心蓝牙开关为${expectText}状态（${label}）`);
      // 关闭控制中心并回到桌面
      try {
        await system.exec(`killall dde-control-center 2>/dev/null || true`);
      } catch (e) {}
      await uos.showDesktop();
      await wait(1500);
    };

    // 右键点击指定位置并校验蓝牙菜单是否弹出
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

    // 打开蓝牙右键菜单：优先 AI 直接右键，失败后按坐标偏移扫描
    const openBluetoothMenu = async () => {
      // 方式一：AI 直接定位并右键点击蓝牙图标
      for (let attempt = 1; attempt <= 2; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次直接右键点击蓝牙图标`);
          await device.pressKey('ESC');
          await uos.showDesktop();
          await wait(1000);
        }
        try {
          await agent.aiRightClick('任务栏右侧托盘区域中的蓝牙图标（蓝牙符号，位于键盘图标右侧、电源图标左侧，不要点击键盘、网络、音量、电源等图标）', { deepThink: true });
        } catch (e) {
          console.log(`第 ${attempt} 次 aiRightClick 失败: ${e.message}`);
          continue;
        }
        await wait(1500);
        try {
          await agent.aiAssert(BT_MENU_ASSERT);
          console.log('AI 直接右键成功弹出蓝牙菜单');
          return true;
        } catch (e) {
          console.log(`第 ${attempt} 次 AI 直接右键未弹出蓝牙菜单: ${e.message}`);
          await device.pressKey('ESC');
          await wait(500);
        }
      }

      // 方式二：通过归一化坐标定位蓝牙图标，再按偏移量密集右键扫描
      for (let attempt = 1; attempt <= 2; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次尝试坐标定位蓝牙图标`);
          await device.pressKey('ESC');
          await uos.showDesktop();
          await wait(1000);
        }
        let posStr = '';
        try {
          posStr = String(await agent.aiQuery('定位任务栏右侧托盘区域中的蓝牙图标（蓝色/白色/灰色蓝牙符号，位于键盘图标和电源图标之间），不要定位到键盘、电池、网络、音量、电源或折叠箭头图标。返回该蓝牙图标中心位置的归一化坐标（宽和高都归一化到0-1000），仅返回两个数字，格式为 x=<数字> y=<数字>，不要输出其他内容'));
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

        // AI 定位常偏右（实际蓝牙图标位于报告坐标左侧），优先向左密集扫描
        const offsets = [0, -20, -40, -60, -80, -100, -120, -140, -10, -30, -50, -70, -90, -110, -130, 20, 40, 60, 80, 100, 120];
        for (const dx of offsets) {
          if (await rightClickAndCheckMenu(px + dx, py, `偏移 ${dx}px`)) {
            return true;
          }
        }
      }

      // 方式三：兜底扫描任务栏右侧托盘区域，逐个右键并用菜单内容校验
      console.log('坐标定位失败，改为扫描任务栏右侧托盘区域查找蓝牙图标');
      const scanY = Math.round(mon.height * 0.976);
      const startX = Math.max(0, mon.width - 450);
      const endX = mon.width - 90;
      for (let x = startX; x <= endX; x += 10) {
        if (await rightClickAndCheckMenu(x, scanY, `扫描坐标 (${x}, ${scanY})`)) {
          return true;
        }
      }
      return false;
    };

    // 主流程：每个步骤带明确检查点，右键菜单先"开启蓝牙"再"关闭蓝牙"，可重试3轮
    let testPassed = false;
    for (let round = 1; round <= 3 && !testPassed; round++) {
      if (round > 1) {
        console.log(`第 ${round} 轮重试：重置蓝牙为关闭状态`);
        await device.pressKey('ESC');
        await uos.showDesktop();
        try {
          await system.exec(`killall dde-control-center 2>/dev/null || true`);
        } catch (e) {}
        await system.exec(`bluetoothctl power off`);
        await wait(2000);
      }

      // 前置检查点：蓝牙必须为关闭状态
      if (await getPower()) {
        console.log('蓝牙当前为开启状态，先关闭蓝牙以恢复前置条件');
        await system.exec(`bluetoothctl power off`);
        await wait(2000);
      }
      if (!(await waitPower(false))) {
        console.log(`第 ${round} 轮前置检查点失败：蓝牙未能恢复为关闭状态，重试`);
        continue;
      }

      // 步骤1: 检查任务栏托盘区域显示蓝牙图标（关闭状态）
      console.log('步骤1: 检查任务栏托盘区域蓝牙图标显示');
      if (!(await checkBtIconVisible())) {
        console.log(`第 ${round} 轮步骤1检查点失败：托盘未显示/未能定位到蓝牙图标，重试`);
        continue;
      }

      // 步骤2: 鼠标右键点击任务栏托盘区域的蓝牙图标，弹出右键菜单
      console.log('步骤2: 右键点击任务栏托盘区域的蓝牙图标');
      const menuOpened = await openBluetoothMenu();
      if (!menuOpened) {
        console.log(`第 ${round} 轮步骤2检查点失败：未能弹出蓝牙右键菜单，重试`);
        continue;
      }

      // 检查点2: 关闭状态下菜单中的蓝牙开关项为"开启"
      console.log('步骤2检查点: 菜单中蓝牙开关项显示为"开启"');
      try {
        await assertMenuToggle(BT_TOGGLE_ON_ASSERT, '关闭状态下菜单蓝牙开关项为"开启"');
      } catch (e) {
        await device.pressKey('ESC');
        continue;
      }

      // 步骤3: 在右键菜单中点击"开启蓝牙"
      console.log('步骤3: 点击右键菜单中的"开启蓝牙"');
      try {
        await agent.aiTap('右键菜单中的"开启蓝牙"选项（即"开启"，用于开启蓝牙，与"蓝牙设置""移除驻留"同在一个菜单中）', { deepThink: true });
      } catch (e) {
        console.log(`第 ${round} 轮步骤3失败：点击"开启蓝牙"失败 - ${e.message}`);
        continue;
      }
      await wait(2000);

      // 检查点3: 蓝牙电源状态为开启
      console.log('步骤3检查点: 蓝牙电源状态为开启');
      const poweredOnOk = await waitPower(true);
      if (!poweredOnOk) {
        console.log(`第 ${round} 轮步骤3检查点失败：点击"开启蓝牙"后蓝牙仍处于关闭状态，重试`);
        continue;
      }

      // 检查点3b: 进入控制中心，蓝牙开关显示为开启状态
      try {
        await checkControlCenterBtToggle(true, '右键菜单开启蓝牙后');
      } catch (e) {
        console.log(`第 ${round} 轮步骤3b检查点失败：控制中心蓝牙开关状态校验未通过 - ${e.message}`);
        continue;
      }

      // 步骤4: 收起菜单，再次右键点击蓝牙图标，确认菜单反映蓝牙已开启
      console.log('步骤4: 再次右键点击任务栏托盘区域的蓝牙图标');
      await device.pressKey('ESC');
      await uos.showDesktop();
      await wait(800);
      const menuOpened2 = await openBluetoothMenu();
      if (!menuOpened2) {
        console.log(`第 ${round} 轮步骤4检查点失败：第二次未能弹出蓝牙右键菜单，重试`);
        continue;
      }

      // 检查点4: 开启状态下菜单中的蓝牙开关项为"关闭"
      console.log('步骤4检查点: 菜单中蓝牙开关项显示为"关闭"');
      try {
        await assertMenuToggle(BT_TOGGLE_OFF_ASSERT, '开启状态下菜单蓝牙开关项为"关闭"');
      } catch (e) {
        await device.pressKey('ESC');
        continue;
      }

      // 步骤5: 在右键菜单中点击"关闭蓝牙"
      console.log('步骤5: 点击右键菜单中的"关闭蓝牙"');
      try {
        await agent.aiTap('右键菜单中的"关闭蓝牙"选项（即"关闭"，用于关闭蓝牙，与"蓝牙设置""移除驻留"同在一个菜单中）', { deepThink: true });
      } catch (e) {
        console.log(`第 ${round} 轮步骤5失败：点击"关闭蓝牙"失败 - ${e.message}`);
        continue;
      }
      await wait(2000);

      // 检查点5: 蓝牙电源状态为关闭
      console.log('步骤5检查点: 蓝牙电源状态为关闭');
      const poweredOffOk = await waitPower(false);
      if (!poweredOffOk) {
        console.log(`第 ${round} 轮步骤5检查点失败：点击"关闭蓝牙"后蓝牙仍处于开启状态，重试`);
        continue;
      }

      // 检查点5b: 进入控制中心，蓝牙开关显示为关闭状态
      try {
        await checkControlCenterBtToggle(false, '右键菜单关闭蓝牙后');
      } catch (e) {
        console.log(`第 ${round} 轮步骤5b检查点失败：控制中心蓝牙开关状态校验未通过 - ${e.message}`);
        continue;
      }

      // 步骤6: 收起菜单，再次右键点击蓝牙图标，确认菜单反映蓝牙已关闭
      console.log('步骤6: 再次右键点击任务栏托盘区域的蓝牙图标');
      await device.pressKey('ESC');
      await uos.showDesktop();
      await wait(800);
      const menuOpened3 = await openBluetoothMenu();
      if (!menuOpened3) {
        console.log(`第 ${round} 轮步骤6检查点失败：第三次未能弹出蓝牙右键菜单，重试`);
        continue;
      }

      // 检查点6: 关闭状态下菜单中的蓝牙开关项恢复为"开启"
      console.log('步骤6检查点: 菜单中蓝牙开关项恢复显示为"开启"');
      try {
        await assertMenuToggle(BT_TOGGLE_ON_ASSERT, '关闭后菜单蓝牙开关项恢复为"开启"');
        await device.pressKey('ESC');
      } catch (e) {
        await device.pressKey('ESC');
        continue;
      }

      testPassed = true;
    }

    if (!testPassed) {
      throw new Error('多次尝试后仍未通过蓝牙右键菜单完成"开启蓝牙→关闭蓝牙"操作');
    }
  }, { timeout: 900000, tags: ['1503243', 'level3', 'laptop'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    // 恢复环境：确保蓝牙开启
    try {
      await system.exec(`bluetoothctl power on`);
    } catch (e) {}
    await wait(1500);
    await uos.showDesktop();
  });
});
