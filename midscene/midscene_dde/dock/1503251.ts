/**
 * 用例 PMSID: 1503251
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】单个蓝牙模块，蓝牙插件右键菜单开关蓝牙
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503251-【任务栏】【快捷面板】【蓝牙】单个蓝牙模块，蓝牙插件右键菜单开关蓝牙', () => {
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

  test('1503251-【任务栏】【快捷面板】【蓝牙】单个蓝牙模块，蓝牙插件右键菜单开关蓝牙', async ({ device, agent, uos, system }) => {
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
    // 打开快捷面板：点击任务栏右侧托盘区域的声音图标，带重试
    const openQuickPanel = async () => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次尝试打开快捷面板`);
          await device.pressKey('ESC');
          await uos.showDesktop();
          await wait(800);
        }
        try {
          await agent.aiTap('任务栏右侧托盘区域中的声音图标', { deepThink: true });
        } catch (e) {
          console.log(`第 ${attempt} 次点击声音图标失败: ${e.message}`);
          continue;
        }
        await wait(2000);
        try {
          await agent.aiAssert('快捷面板已打开，面板中显示无线网络、蓝牙等功能图标');
          console.log('快捷面板已成功打开');
          return true;
        } catch (e) {
          console.log(`第 ${attempt} 次快捷面板未打开: ${e.message}`);
        }
      }
      return false;
    };
    // 在快捷面板中右键点击蓝牙图标并校验蓝牙菜单弹出
    const openBluetoothMenuInPanel = async () => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次尝试右键快捷面板蓝牙图标`);
          await device.pressKey('ESC');
          await wait(600);
          if (!(await openQuickPanel())) {
            console.log('重新打开快捷面板失败');
            return false;
          }
        }
        try {
          await agent.aiRightClick('快捷面板中的蓝牙图标（蓝牙符号，位于快捷面板上部功能图标区域，不要点击无线网络、飞行模式、夜间模式等其他图标）', { deepThink: true });
        } catch (e) {
          console.log(`第 ${attempt} 次 aiRightClick 失败: ${e.message}`);
          continue;
        }
        await wait(1500);
        try {
          await agent.aiAssert(BT_MENU_ASSERT);
          console.log('右键快捷面板蓝牙图标成功弹出蓝牙菜单');
          return true;
        } catch (e) {
          console.log(`第 ${attempt} 次右键未弹出蓝牙菜单: ${e.message}`);
          await device.pressKey('ESC');
          await wait(500);
        }
      }
      return false;
    };

    // 检查点：进入控制中心蓝牙页面（控制中心→蓝牙和其他设备→蓝牙），检查蓝牙开关状态与右键菜单操作结果一致
    const checkControlCenterBtToggle = async (expectOn, label) => {
      console.log(`进入控制中心检查蓝牙开关是否为${expectOn ? '开启' : '关闭'}状态（${label}）`);
      // 先收起面板/右键菜单并回到桌面，避免遮挡控制中心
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

      // 步骤1: 打开快捷面板
      console.log('步骤1: 打开快捷面板');
      if (!(await openQuickPanel())) {
        console.log(`第 ${round} 轮步骤1检查点失败：快捷面板未打开，重试`);
        continue;
      }

      // 步骤2: 鼠标右键点击快捷面板中的蓝牙图标，弹出右键菜单
      console.log('步骤2: 右键点击快捷面板中的蓝牙图标');
      const menuOpened = await openBluetoothMenuInPanel();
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

      // 步骤4: 打开快捷面板，右键点击蓝牙图标，确认菜单反映蓝牙已开启
      console.log('步骤4: 打开快捷面板并右键点击蓝牙图标');
      if (!(await openQuickPanel())) {
        console.log(`第 ${round} 轮步骤4检查点失败：快捷面板未打开，重试`);
        continue;
      }
      const menuOpened2 = await openBluetoothMenuInPanel();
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

      testPassed = true;
    }

    if (!testPassed) {
      throw new Error('多次尝试后仍未通过蓝牙右键菜单完成"开启蓝牙→关闭蓝牙"操作');
    }
  }, { timeout: 900000, tags: ['1503251', 'level3', 'laptop'] });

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
