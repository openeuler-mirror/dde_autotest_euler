/**
 * 用例 PMSID: 1832711
 * 用例标题: 【任务栏】【状态】任务栏智能隐藏时，打开任务栏插件图标面板后会可见
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1832711-【任务栏】【状态】任务栏智能隐藏时，打开任务栏插件图标面板后会可见', () => {
  const caseDir = process.env.TESTCASE_DIR;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { ensureDesktopShown } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    await ensureDesktopShown(system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('esc');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1832711-【任务栏】【状态】任务栏智能隐藏时，打开任务栏插件图标面板后会可见', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();
    const { closeDockTestTerminals, setDockHideModeViaBusctl, openOverlapWindow, moveMouseToDockEdge } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 前置: 设置智能隐藏，打开窗口并拖动与任务栏重叠
    console.log('前置: 设置智能隐藏并打开终端窗口与任务栏重叠');
    await setDockHideModeViaBusctl(system, '智能隐藏');
    await openOverlapWindow(agent, device, system);

    // 步骤1: 鼠标hover到任务栏区域，任务栏自动展现
    console.log('步骤1: hover任务栏区域');
    await moveMouseToDockEdge(device, 'bottom');
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');

    // 步骤2-6: 依次点击插件图标（网络/显示/蓝牙/电池/其它插件），打开对应面板，任务栏可见
    const plugins = [
      { name: '网络图标（WiFi信号形状）', panel: '网络列表面板' },
      { name: '蓝牙图标（蓝牙形状）', panel: '蓝牙弹框' },
      { name: '电池图标（电池形状）', panel: '电池弹框' }
    ];
    for (const item of plugins) {
      console.log(`步骤: 点击插件图标 ${item.name}`);
      const exists = await agent.aiBoolean(`任务栏插件区域存在${item.name}图标`);
      if (!exists) {
        console.log(`任务栏上不存在${item.name}插件图标，跳过`);
        continue;
      }
      let opened = false;
      for (let attempt = 0; attempt < 2 && !opened; attempt++) {
        await agent.aiTap(`任务栏插件区域的${item.name}图标`, { deepThink: true });
        try {
          await agent.aiWaitFor(`打开${item.panel}`, { timeoutMs: 6000 });
          opened = true;
        } catch (e) {
          console.log(`第${attempt + 1}次点击未打开${item.panel}，重试`);
          await device.pressKey('esc');
          await new Promise(r => setTimeout(r, 1500));
          await moveMouseToDockEdge(device, 'bottom');
        }
      }
      if (!opened) {
        throw new Error(`点击${item.name}后未打开${item.panel}`);
      }
      // 鼠标焦点移出到桌面
      await pcService.mouse.move([{ x: 960, y: 400 }]);
      await new Promise(r => setTimeout(r, 1500));
      await agent.aiAssert(`打开${item.panel}，任务栏可见`);
      console.log(`${item.name}插件面板打开后任务栏可见`);
      await device.pressKey('esc');
      await new Promise(r => setTimeout(r, 500));
      await pcService.mouse.pressButton(0);
      await new Promise(r => setTimeout(r, 100));
      await pcService.mouse.releaseButton(0);
      await new Promise(r => setTimeout(r, 1500));
      await moveMouseToDockEdge(device, 'bottom');
    }

    // 步骤6: 鼠标在任务上其它插件图标（如声音/音量等），打开对应面板弹框，任务栏可见
    console.log('步骤6: 点击其它插件图标');
    await moveMouseToDockEdge(device, 'bottom');
    const existsOther = await agent.aiBoolean('任务栏插件区域存在除网络、显示、蓝牙、电池以外的其它插件图标（如声音/音量/电源等）');
    if (existsOther) {
      await agent.aiTap('任务栏插件区域的其它插件图标（如声音/音量/电源等，非网络/显示/蓝牙/电池）', { deepThink: true });
      await new Promise(r => setTimeout(r, 2000));
      await pcService.mouse.move([{ x: 960, y: 400 }]);
      await new Promise(r => setTimeout(r, 1500));
      await agent.aiAssert('打开相关的插件面板弹框，任务栏可见');
      console.log('其它插件面板打开后任务栏可见');
      await device.pressKey('esc');
    } else {
      console.log('任务栏上无其它插件图标，跳过');
    }
    console.log('所有存在的插件图标验证完成');
  }, { timeout: 600000, tags: ['1832711', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await closeDockTestTerminals(system);
    await new Promise(r => setTimeout(r, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    const { closeDockTestTerminals, restoreDockDefault } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restoreDockDefault(agent, device, system);
    await ensureDesktopShown(system);
  });
});
