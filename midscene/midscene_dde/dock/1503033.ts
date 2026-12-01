/**
 * 用例 PMSID: 1503033
 * 用例标题: 【任务栏】【托盘区域】【蓝牙】飞行模式开启，检查蓝牙列表界面飞行模式文案显示
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503033-【任务栏】【托盘区域】【蓝牙】飞行模式开启，检查蓝牙列表界面飞行模式文案显示', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const AIRPLANE_ON = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b true`;
  const AIRPLANE_OFF = `busctl --system call org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enable b false`;
  const AIRPLANE_GET = `busctl --system get-property org.deepin.dde.AirplaneMode1 /org/deepin/dde/AirplaneMode1 org.deepin.dde.AirplaneMode1 Enabled`;

  // 蓝牙列表界面（飞行模式开启时）应显示的提示文案：强调打开的是“蓝牙列表界面”本身，而非快捷面板等其他界面
  const BT_PANEL_AIRPLANE_ASSERT = '点击任务栏蓝牙图标后打开的是蓝牙列表界面（蓝牙插件弹窗，不是快捷设置面板、网络面板或音量面板）：该界面顶部显示蓝牙列表标题（如本机蓝牙名称“uos-PC”）或蓝牙开关，且界面中显示提示文案“若要使用蓝牙功能，请先关闭飞行模式”（提示文案包含“飞行模式”字样，说明蓝牙因飞行模式开启而不可用）';
  // 点击“飞行模式”文字后，应打开飞行模式设置界面（UOS 中控制中心/系统设置为同一应用的“网络-飞行模式”页面）
  const CC_AIRPLANE_PAGE_ASSERT = '已打开飞行模式设置界面（控制中心或系统设置中的“网络-飞行模式”页面）：页面中包含“飞行模式”标题或入口，且飞行模式开关处于开启状态';

  const getAirplaneEnabled = async (system) => {
    const r = await system.exec(AIRPLANE_GET);
    return (r.stdout || '').includes('true');
  };

  const ensureAirplaneOn = async (system, label) => {
    for (let i = 1; i <= 5; i++) {
      if (await getAirplaneEnabled(system)) {
        console.log(`${label}: 飞行模式已开启`);
        return true;
      }
      await system.exec(AIRPLANE_ON);
      await wait(2000);
    }
    console.log(`${label}: 飞行模式仍未能开启`);
    return false;
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置条件：开启飞行模式
    await system.exec(AIRPLANE_ON);
    await wait(3000);
    await ensureAirplaneOn(system, 'beforeAll');
  });

  beforeEach(async ({ device, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await wait(1000);
    // 确保飞行模式仍处于开启状态
    await ensureAirplaneOn(system, 'beforeEach');
  });

  test('1503033-【任务栏】【托盘区域】【蓝牙】飞行模式开启，检查蓝牙列表界面飞行模式文案显示', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const mon = (await device.monitors())[0];

    // 步骤1: 点击任务栏托盘区域的蓝牙图标，打开蓝牙列表界面
    console.log('步骤1: 点击任务栏托盘区域的蓝牙图标');

    // 在指定坐标左键点击，并用 AI 校验是否弹出蓝牙列表界面
    const openPanelWithClick = async (x, y, label) => {
      await pcService.mouse.move([{ x, y }]);
      await wait(500);
      await pcService.mouse.pressButton(0);
      await wait(200);
      await pcService.mouse.releaseButton(0);
      await wait(1800);
      try {
        await agent.aiAssert(BT_PANEL_AIRPLANE_ASSERT);
        console.log(`${label} 点击后成功打开蓝牙列表界面并显示飞行模式提示文案`);
        return true;
      } catch (e) {
        console.log(`${label} 点击后未出现蓝牙列表飞行模式提示文案: ${e.message}`);
        await device.pressKey('ESC');
        await wait(600);
        return false;
      }
    };

    // 按一组水平偏移依次左键点击（蓝牙图标实际位置常比 AI 报告坐标偏左约 40px）
    const clickOffsets = async (cx, cy, label) => {
      const offsets = [-40, -20, -55, -70, 0, 20, 40];
      for (const dx of offsets) {
        if (await openPanelWithClick(cx + dx, cy, `${label} 偏移 ${dx}px`)) {
          return true;
        }
      }
      return false;
    };

    let panelOk = false;

    // 方式一：AI 归一化坐标定位 + 偏移点击（带连接错误重试）
    for (let attempt = 1; attempt <= 3 && !panelOk; attempt++) {
      if (attempt > 1) {
        console.log(`第 ${attempt} 次尝试 AI 定位蓝牙图标`);
        await device.pressKey('ESC');
        await uos.showDesktop();
        await wait(1000);
      }
      let posStr = '';
      try {
        posStr = String(await agent.aiQuery('定位任务栏右侧托盘区域中的蓝牙图标（蓝牙符号，位于键盘图标和电源/电池图标之间），不要定位到键盘、电池、网络、音量、电源或折叠箭头图标。返回该蓝牙图标中心位置的归一化坐标（宽和高都归一化到0-1000），仅返回两个数字，格式为 x=<数字> y=<数字>，不要输出其他内容'));
      } catch (e) {
        console.log(`第 ${attempt} 次定位蓝牙图标失败: ${e.message}`);
        await wait(2000);
        continue;
      }
      const mx = (posStr.match(/x=(\d+(?:\.\d+)?)/) || [])[1];
      const my = (posStr.match(/y=(\d+(?:\.\d+)?)/) || [])[1];
      if (!mx || !my) {
        console.log(`第 ${attempt} 次未解析到蓝牙图标坐标: ${posStr}`);
        await wait(2000);
        continue;
      }
      const px = Math.round(Number(mx) / 1000 * mon.width);
      const py = Math.round(Number(my) / 1000 * mon.height);
      console.log(`蓝牙图标归一化坐标: x=${mx}, y=${my}; 实际坐标: (${px}, ${py})`);
      if (await clickOffsets(px, py, 'AI坐标')) {
        panelOk = true;
      }
    }

    // 方式二：AI 定位失败时，使用实测固定的托盘蓝牙图标坐标（约在宽度 0.876、高度 0.976 处）直接点击
    if (!panelOk) {
      console.log('AI 定位蓝牙图标失败，改用固定坐标直接点击托盘蓝牙图标');
      const fx = Math.round(mon.width * 0.876);
      const fy = Math.round(mon.height * 0.976);
      if (await clickOffsets(fx, fy, '固定坐标')) {
        panelOk = true;
      }
    }

    // 方式三：兜底扫描任务栏右侧托盘区域，逐个左键点击并用 AI 校验
    if (!panelOk) {
      console.log('固定坐标点击失败，改为扫描任务栏右侧托盘区域查找蓝牙图标');
      const scanY = Math.round(mon.height * 0.976);
      const startX = Math.max(0, mon.width - 450);
      const endX = mon.width - 90;
      for (let x = startX; x <= endX && !panelOk; x += 12) {
        if (await openPanelWithClick(x, scanY, `扫描坐标 (${x}, ${scanY})`)) {
          panelOk = true;
        }
      }
    }

    if (!panelOk) {
      throw new Error('多次尝试后仍未打开蓝牙列表界面或未显示飞行模式提示文案');
    }

    // 检查点1: 蓝牙列表界面（而非其他界面）显示“若要使用蓝牙功能，请先关闭飞行模式”提示文案
    // 注：截图无法从视觉样式判断“飞行模式”是否可点击（无链接样式/下划线），点击能力由步骤2的实际点击+跳转结果来验证，不依赖视觉外观
    console.log('检查点1: 校验蓝牙列表界面飞行模式提示文案');
    await agent.aiAssert('当前打开的确实是蓝牙列表界面（蓝牙插件弹窗，不是快捷面板、网络面板或音量面板），且该蓝牙列表界面中显示提示文案“若要使用蓝牙功能，请先关闭飞行模式”');

    // 步骤2: 点击提示文案中的“飞行模式”文字，验证其可点击行为并进入控制中心飞行模式界面
    console.log('步骤2: 点击提示文案中的“飞行模式”文字（通过实际点击并校验跳转结果验证其可点击性）');
    let ccOk = false;
    for (let attempt = 1; attempt <= 3 && !ccOk; attempt++) {
      if (attempt === 1) {
        try {
          await agent.aiTap('蓝牙列表界面（点击任务栏蓝牙图标弹出的蓝牙列表/状态弹窗）提示文案“若要使用蓝牙功能，请先关闭飞行模式”中的“飞行模式”文字（无需其具备链接视觉样式，直接点击该文字本身，注意不要点击其他位置的飞行模式图标或开关）', { deepThink: true });
        } catch (e) {
          console.log(`点击“飞行模式”文字失败: ${e.message}`);
          // 定位失败说明当前界面状态异常，不再按 ESC/点击托盘重新打开，避免误点其他插件
          break;
        }
        await wait(3000);
      }
      // 检查点2: 已打开飞行模式设置界面（校验阶段不做任何点击，避免误点其他插件）
      try {
        await agent.aiAssert(CC_AIRPLANE_PAGE_ASSERT);
        ccOk = true;
        console.log('检查点2通过: 已打开控制中心并显示飞行模式设置界面');
      } catch (e) {
        console.log(`第 ${attempt} 次校验未打开飞行模式设置界面: ${e.message}`);
        await wait(1500);
      }
    }
    if (!ccOk) {
      throw new Error('点击“飞行模式”文字后，未能打开飞行模式设置界面');
    }
  }, { timeout: 600000, tags: ['1503033', 'level3', 'laptop'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
    // 关闭可能打开的控制中心
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await wait(800);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    // 恢复环境：关闭飞行模式
    try {
      await system.exec(AIRPLANE_OFF);
      await wait(2000);
      for (let i = 1; i <= 5; i++) {
        if (!(await getAirplaneEnabled(system))) break;
        await system.exec(AIRPLANE_OFF);
        await wait(1000);
      }
    } catch (e) {}
    await uos.showDesktop();
  });
});
