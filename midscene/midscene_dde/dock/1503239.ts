/**
 * 用例 PMSID: 1503239
 * 用例标题: 【任务栏】【托盘区域】【蓝牙】飞行模式开启，检查蓝牙右键菜单显示
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503239-【任务栏】【托盘区域】【蓝牙】飞行模式开启，检查蓝牙右键菜单显示', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const AIRPLANE_ON = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b true`;
  const AIRPLANE_OFF = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b false`;
  const GET_AIRPLANE_ENABLED = `busctl --system get-property org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enabled`;
  const GET_BT_POWER = `busctl --system get-property org.bluez /org/bluez/hci0 org.bluez.Adapter1 Powered`;
  // 飞行模式开启时的蓝牙右键菜单：包含"开启"、"蓝牙设置"、"移除驻留"三个菜单项
  const BT_MENU_ASSERT = '已弹出蓝牙插件的右键菜单，菜单从上到下包含三个菜单项："开启"（控制蓝牙开关）、"蓝牙设置"、"移除驻留"';
  // 置灰对比断言：飞行模式开启时，"开启"项文字呈灰色/置灰状态，明显区别于"蓝牙设置"和"移除驻留"的正常文字颜色
  const BT_TOGGLE_DISABLED_ASSERT = '右键菜单中，"开启"（或"开启蓝牙"）菜单项的文字颜色呈现灰色/置灰变淡状态，而"蓝牙设置"和"移除驻留"两个菜单项文字颜色正常（与"开启"项颜色明显不同、更清晰），说明飞行模式下"开启"项置灰不可点击';

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await uos.showDesktop();
    // 前置条件：开启飞行模式，并自校验飞行模式确实处于开启状态
    await system.exec(AIRPLANE_ON);
    await wait(3000);
    let airplaneOn = false;
    for (let i = 1; i <= 3 && !airplaneOn; i++) {
      const r = await system.exec(GET_AIRPLANE_ENABLED);
      if (r.stdout.includes('true')) {
        airplaneOn = true;
      } else {
        console.log(`第 ${i} 次自检飞行模式未开启，重新开启`);
        await system.exec(AIRPLANE_ON);
        await wait(2000);
      }
    }
    if (!airplaneOn) {
      throw new Error('前置条件失败：飞行模式未能开启');
    }
    console.log('前置条件校验通过：飞行模式已开启');
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await wait(1000);
  });

  test('1503239-【任务栏】【托盘区域】【蓝牙】飞行模式开启，检查蓝牙右键菜单显示', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const mon = (await device.monitors())[0];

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
        console.log(`${label} 右键点击未弹出蓝牙菜单: ${e.message.split('\n')[0]}`);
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
          await agent.aiRightClick('任务栏右侧托盘区域中的蓝牙图标（蓝牙符号，位于键盘图标右侧、电源图标左侧，飞行模式下可能显示为灰色，不要点击键盘、网络、音量、电源等图标）', { deepThink: true });
        } catch (e) {
          console.log(`第 ${attempt} 次 aiRightClick 失败: ${e.message.split('\n')[0]}`);
          continue;
        }
        await wait(1500);
        try {
          await agent.aiAssert(BT_MENU_ASSERT);
          console.log('AI 直接右键成功弹出蓝牙菜单');
          return true;
        } catch (e) {
          console.log(`第 ${attempt} 次 AI 直接右键未弹出蓝牙菜单: ${e.message.split('\n')[0]}`);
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
          console.log(`第 ${attempt} 次定位蓝牙图标失败: ${e.message.split('\n')[0]}`);
          continue;
        }
        const c = parseCoords(posStr);
        if (!c) {
          console.log(`第 ${attempt} 次未解析到蓝牙图标坐标: ${posStr}`);
          continue;
        }
        const px = Math.round(c.mx / 1000 * mon.width);
        const py = Math.round(c.my / 1000 * mon.height);
        console.log(`蓝牙图标归一化坐标: x=${c.mx}, y=${c.my}; 实际坐标: (${px}, ${py})`);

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

    // 主流程：打开蓝牙右键菜单，校验三项菜单项 + "开启"置灰对比 + 点击"开启"无响应，可重试3轮
    let testPassed = false;
    for (let round = 1; round <= 3 && !testPassed; round++) {
      if (round > 1) {
        console.log(`第 ${round} 轮重试：重新开启飞行模式`);
        await device.pressKey('ESC');
        await uos.showDesktop();
        await system.exec(AIRPLANE_ON);
        await wait(2000);
      }

      // 步骤1: 鼠标右键点击任务栏托盘区域的蓝牙图标
      console.log('步骤1: 右键点击任务栏托盘区域的蓝牙图标');
      const menuOpened = await openBluetoothMenu();
      if (!menuOpened) {
        console.log(`第 ${round} 轮步骤1检查点失败：未能弹出蓝牙右键菜单，重试`);
        continue;
      }

      // 检查点2: 菜单包含"开启"、"蓝牙设置"、"移除驻留"三个菜单项
      console.log('步骤2: 检查菜单包含"开启"、"蓝牙设置"、"移除驻留"三项');
      try {
        await agent.aiAssert(BT_MENU_ASSERT);
        console.log('检查点通过：菜单包含"开启"、"蓝牙设置"、"移除驻留"三项');
      } catch (e) {
        console.log(`第 ${round} 轮步骤2检查点失败 - ${e.message.split('\n')[0]}`);
        await device.pressKey('ESC');
        continue;
      }

      // 检查点3: "开启"项置灰，与"蓝牙设置"、"移除驻留"文字颜色对比明显不同
      console.log('步骤3: 对比验证"开启"项置灰（与"蓝牙设置""移除驻留"文字颜色对比）');
      try {
        await agent.aiAssert(BT_TOGGLE_DISABLED_ASSERT);
        console.log('检查点通过："开启"项呈置灰状态，与"蓝牙设置""移除驻留"颜色对比明显不同');
      } catch (e) {
        console.log(`第 ${round} 轮步骤3检查点失败："开启"项未呈现置灰状态 - ${e.message.split('\n')[0]}`);
        await device.pressKey('ESC');
        continue;
      }

      // 步骤4: 点击右键菜单中的"开启"项
      console.log('步骤4: 点击右键菜单中的"开启"项');
      try {
        await agent.aiTap('右键菜单中的"开启"或"开启蓝牙"菜单项（用于开启蓝牙，与"蓝牙设置""移除驻留"同在一个菜单中）', { deepThink: true });
      } catch (e) {
        console.log(`第 ${round} 轮步骤4失败：点击"开启"失败 - ${e.message.split('\n')[0]}`);
        await device.pressKey('ESC');
        continue;
      }
      await wait(2500);

      // 检查点4: 点击"开启"无响应——蓝牙仍处于关闭状态
      console.log('步骤4检查点: 点击"开启"后蓝牙应无响应，仍处于关闭状态');
      const poweredRes = await system.exec(GET_BT_POWER);
      if (poweredRes.stdout.includes('true')) {
        console.log(`第 ${round} 轮步骤4检查点失败：点击"开启"后蓝牙竟然开启了，不符合"无响应"预期`);
        await device.pressKey('ESC');
        continue;
      }
      console.log('检查点通过：点击"开启"后蓝牙仍处于关闭状态，无响应');

      // 检查点4b: 点击"开启"无响应——飞行模式仍应处于开启状态
      const airRes = await system.exec(GET_AIRPLANE_ENABLED);
      if (!airRes.stdout.includes('true')) {
        console.log(`第 ${round} 轮步骤4b检查点失败：点击"开启"后飞行模式被关闭，不符合"无响应"预期`);
        await device.pressKey('ESC');
        continue;
      }
      console.log('检查点通过：点击"开启"后飞行模式仍处于开启状态，无响应');

      testPassed = true;
    }

    if (!testPassed) {
      throw new Error('多次尝试后仍未通过：飞行模式开启时，蓝牙右键菜单应显示"开启"(置灰不可点击)、"蓝牙设置"、"移除驻留"，且点击"开启"无响应');
    }
  }, { timeout: 600000, tags: ['1503239', 'level3', 'laptop'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    // 恢复环境：关闭飞行模式
    try {
      await system.exec(AIRPLANE_OFF);
    } catch (e) {}
    await wait(2000);
    await uos.showDesktop();
  });
});
