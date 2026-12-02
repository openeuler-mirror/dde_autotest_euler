/**
 * 用例 PMSID: 1504067
 * 用例标题: 【任务栏】【托盘区域】【蓝牙】未连接蓝牙设备，检查蓝牙图标显示
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1504067-【任务栏】【托盘区域】【蓝牙】未连接蓝牙设备，检查蓝牙图标显示', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  // 蓝牙图标外观断言：蓝牙开启但未连接设备时，DDE 托盘图标呈现为未点亮/灰调样式（区别于蓝牙关闭态），但图标必须清晰可辨、无缺失无异常
  const BT_ICON_ON_ASSERT = '任务栏右侧托盘区域中显示蓝牙图标，图标清晰可辨认（蓝牙符号，类似字母"B"或芯片形状），无斜线，外观呈现"蓝牙已开启但未连接任何蓝牙设备"的样式：图标为未点亮/灰调（偏灰、偏浅色、非彩色高亮）状态，图标本身完整无缺失、无花屏、无乱码，任务栏能正常展示该蓝牙图标';
  // 仅用于定位蓝牙图标，不限定颜色（兼容开启/关闭两种状态）
  const BT_ICON_LOCATE_PROMPT = '定位任务栏右侧托盘区域中的蓝牙图标（蓝牙符号，类似字母"B"或芯片形状，位于键盘图标和电源图标之间，夹在其他托盘状态图标之间），不要定位到键盘、电池、网络、音量、电源或折叠箭头图标。返回该蓝牙图标中心位置的归一化坐标（宽和高都归一化到0-1000），仅返回两个数字，格式为 x=<数字> y=<数字>，不要输出其他内容';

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

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await uos.showDesktop();
    // 前置条件：开启蓝牙但未连接任何蓝牙设备
    try {
      await system.exec(`bluetoothctl power on`);
    } catch (e) {}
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

  test('1504067-【任务栏】【托盘区域】【蓝牙】未连接蓝牙设备，检查蓝牙图标显示', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const mon = (await device.monitors())[0];
    const screenW = mon.width;
    const screenH = mon.height;

    // 读取蓝牙适配器 Powered 状态（busctl 返回的 JSON 中引号为转义形式 \"Powered\"，需先反转义再匹配）
    const getPower = async () => {
      const r = await system.exec(`busctl --system call org.deepin.dde.Bluetooth1 /org/deepin/dde/Bluetooth1 org.deepin.dde.Bluetooth1 GetAdapters`);
      return /"Powered"\s*:\s*true/.test(r.stdout.replace(/\\"/g, '"'));
    };
    // 等待蓝牙电源状态达到目标，并轮询重试
    const waitPower = async (target) => {
      for (let i = 1; i <= 15; i++) {
        if ((await getPower()) === target) return true;
        await wait(1000);
      }
      return false;
    };
    // 通过 bluetoothctl 设置蓝牙电源状态，失败时打印辅助信息并自动重试
    const setPower = async (target) => {
      const cmd = target ? `bluetoothctl power on` : `bluetoothctl power off`;
      for (let i = 1; i <= 3; i++) {
        try {
          const r = await system.exec(cmd);
          console.log(`执行 ${cmd} 成功（第 ${i} 次）：${(r.stdout || r.stderr || '').trim() || '无输出'}`);
        } catch (e) {
          console.log(`执行 ${cmd} 失败（第 ${i} 次）：${e.message}`);
        }
        await wait(1500);
        if (await waitPower(target)) return true;
        console.log(`第 ${i} 次执行 ${cmd} 后未达到目标状态，重试`);
      }
      return (await getPower()) === target;
    };

    // 回桌面清理界面状态：收起弹窗/菜单，将鼠标移到屏幕中心避免托盘图标悬停高亮，等待界面稳定
    const resetDesktop = async () => {
      await device.pressKey('ESC');
      await uos.showDesktop();
      await wait(600);
      try {
        await pcService.mouse.move([{ x: Math.round(screenW / 2), y: Math.round(screenH / 3) }]);
      } catch (e) {}
      await wait(800);
    };

    // 定位任务栏托盘蓝牙图标（确认图标存在），失败自动重试，成功返回归一化坐标
    const checkBtIconVisible = async (label) => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次重试定位蓝牙图标（${label}）`);
          await resetDesktop();
        }
        try {
          const pos = await agent.aiQuery(BT_ICON_LOCATE_PROMPT);
          const c = parseCoords(pos);
          if (c) {
            console.log(`检查点通过（${label}）：蓝牙图标存在，归一化坐标 x=${c.mx}, y=${c.my}`);
            return c;
          }
          console.log(`第 ${attempt} 次未解析到蓝牙图标坐标: ${String(pos)}`);
        } catch (e) {
          console.log(`第 ${attempt} 次定位蓝牙图标失败: ${e.message}`);
        }
      }
      return null;
    };

    // 断言蓝牙图标外观为"开启但未连接设备"状态（灰调/未点亮样式，图标清晰可辨）
    const assertBtIconAppearanceOn = async () => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次重试断言蓝牙图标外观（开启但未连接）`);
          await resetDesktop();
        }
        try {
          await agent.aiAssert(BT_ICON_ON_ASSERT);
          console.log('检查点通过：任务栏蓝牙图标清晰显示，外观符合"蓝牙已开启但未连接任何设备"状态');
          return true;
        } catch (e) {
          console.log(`第 ${attempt} 次断言失败（开启但未连接外观）：${e.message}`);
        }
      }
      throw new Error('多次尝试后仍未能确认任务栏蓝牙图标外观符合"蓝牙已开启但未连接任何设备"状态');
    };

    // 前置校验：环境中必须存在蓝牙适配器
    const adapterRes = await system.exec(`busctl --system call org.deepin.dde.Bluetooth1 /org/deepin/dde/Bluetooth1 org.deepin.dde.Bluetooth1 GetAdapters`);
    const adapterCount = (adapterRes.stdout.match(/Address/g) || []).length;
    if (adapterCount === 0) {
      throw new Error('当前环境没有蓝牙适配器，无法执行蓝牙图标用例');
    }
    console.log(`环境校验通过：存在 ${adapterCount} 个蓝牙适配器`);

    // 前置检查点：蓝牙必须为开启状态（未连接设备场景）
    console.log('前置检查点：蓝牙必须为开启状态');
    if (!(await setPower(true))) {
      throw new Error('前置条件失败：蓝牙未能处于开启状态（Powered=false）');
    }
    console.log('前置检查点通过：蓝牙已处于开启状态');

    await resetDesktop();

    // 步骤1: 任务栏托盘区域必须显示蓝牙图标
    console.log('步骤1: 检查任务栏托盘区域蓝牙图标存在（蓝牙开启）');
    const iconCoord = await checkBtIconVisible('蓝牙开启');
    if (!iconCoord) {
      throw new Error('步骤1失败：任务栏托盘区域未显示/未能定位到蓝牙图标');
    }

    // 步骤2: 断言蓝牙图标清晰显示，外观符合"蓝牙已开启但未连接任何设备"状态
    console.log('步骤2: 断言蓝牙图标外观为"蓝牙已开启但未连接设备"状态');
    await assertBtIconAppearanceOn();
  }, { timeout: 600000, tags: ['1504067', 'level3', 'laptop'] });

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
