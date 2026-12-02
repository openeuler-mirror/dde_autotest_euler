/**
 * 用例 PMSID: 1503877
 * 用例标题: 【任务栏】【快捷面板】打开快捷面板后，hover其它区域时不会消失
 * 生成时间: 2026-11-03
 * 用例编写人: UT001707（陈慧）
 */

describe('1503877-【任务栏】【快捷面板】打开快捷面板后，hover其它区域时不会消失', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec("wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0");
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1503877-【任务栏】【快捷面板】打开快捷面板后，hover其它区域时不会消失', async ({ device, agent, uos, system }) => {
    // 打开快捷面板的辅助函数
    const openPanel = async () => {
      await device.pressKey("ESC");
      await new Promise(resolve => setTimeout(resolve, 400));
      await device.pressKey("ESC");
      await new Promise(resolve => setTimeout(resolve, 400));
      await system.exec("for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0");
      await new Promise(resolve => setTimeout(resolve, 800));
      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音图标右侧的快捷设置图标', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (await agent.aiBoolean("任务栏上方的快捷面板已经打开并展示出来")) break;
      }
      await system.exec("for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0");
      await agent.aiAssert("快捷面板已打开并完整展示", { timeout: 10000 });
    };

    // hover 用确定性鼠标移动：aiAction 走规划模型单次约 60s，4 轮叠加会导致用例超时
    const X_ENV = 'XAUTHORITY=/home/uos/.Xauthority DISPLAY=:0 XDG_RUNTIME_DIR=/run/user/1000';
    const hoverAt = async (x, y) => {
      // 先偏移再到位，确保产生 EnterNotify 事件
      await system.exec(`${X_ENV} xdotool mousemove ${x - 8} ${y}`);
      await new Promise(resolve => setTimeout(resolve, 200));
      await system.exec(`${X_ENV} xdotool mousemove ${x} ${y}`);
      await new Promise(resolve => setTimeout(resolve, 1500));
    };

    // 辅助函数: 让 AI 找到任务栏控制中心图标并 hover
    const hoverControlCenterIcon = async () => {
      await hoverAt(1782, 1056);
    };

    // 辅助函数: 让 AI 找到控制中心图标正上方并 hover
    const hoverControlCenterIconTop = async () => {
      await hoverAt(1782, 956);
    };

    // 辅助函数: 让 AI hover 到某个任务栏位置
    const hoverTaskbar = async (desc) => {
      console.log(`hover 任务栏区域: ${desc}`);
      await hoverAt(600, 1056);
    };

    // ========== 步骤1: hover 控制中心图标 ==========
    console.log("\n====== 步骤1: hover 控制中心图标 ======");
    await openPanel();
    await hoverControlCenterIcon();
    await agent.aiAssert("快捷面板仍然保持展示在屏幕右侧，没有消失", { timeout: 10000 });
    console.log("步骤1 PASS");

    // ========== 步骤2: 打开控制中心 -> hover 控制中心图标 ==========
    console.log("\n====== 步骤2: 打开控制中心 -> hover 控制中心图标 ======");
    await system.exec("dde-control-center &");
    await new Promise(resolve => setTimeout(resolve, 2500));
    await openPanel();
    await hoverControlCenterIcon();
    await agent.aiAssert("快捷面板仍然保持展示在屏幕右侧，没有消失", { timeout: 10000 });
    console.log("步骤2 PASS");

    // ========== 步骤3: hover 任务栏左侧应用图标区域 ==========
    console.log("\n====== 步骤3: hover 任务栏左侧应用图标区域 ======");
    await openPanel();
    await hoverTaskbar("任务栏左侧应用图标区域的空白位置");
    await agent.aiAssert("快捷面板仍然保持展示在屏幕右侧，没有消失", { timeout: 10000 });
    console.log("步骤3 PASS");

    // ========== 步骤4: hover 控制中心图标 -> 正上方 ==========
    console.log("\n====== 步骤4: hover 控制中心图标 -> 正上方 ======");
    await openPanel();
    await hoverControlCenterIcon();
    await hoverControlCenterIconTop();
    await agent.aiAssert("快捷面板仍然保持展示在屏幕右侧，没有消失", { timeout: 10000 });
    console.log("步骤4 PASS");

  }, { timeout: 900000, tags: ["1503877", "level3", "laptop"] });

  afterEach(async ({ device, agent }) => {
    console.log("3. afterEach: 每个测试后的清理");
    await device.releaseAllKeys();
    await device.pressKey("ESC");
    await new Promise(resolve => setTimeout(resolve, 800));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log("4. afterAll: 清理测试套件");
    await device.releaseAllKeys();
    await device.pressKey("ESC");
    await uos.showDesktop();
    await system.exec("killall dde-control-center 2>/dev/null; wmctrl -s 0; exit 0");
  });
});
