/**
 * 用例 PMSID: 1503893
 * 用例标题: 【任务栏】【快捷面板】打开快捷面板后，点击有二级窗口的插件类图标会更新切换界面
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1503893
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/快捷面板
 */

describe('1503893-【任务栏】【快捷面板】打开快捷面板后，点击有二级窗口的插件类图标会更新切换界面', () => {
  let pasi73Env;

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const { snapshotPasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    pasi73Env = await snapshotPasi73Env(system);
    await uos.showDesktop();
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503893-【任务栏】【快捷面板】打开快捷面板后，点击有二级窗口的插件类图标会更新切换界面', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1503893: 【任务栏】【快捷面板】打开快捷面板后，点击有二级窗口的插件类图标会更新切换界面');

        const caseDir = process.env.TESTCASE_DIR;
        const { ensureQuickPanelOpen, closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
        const cleanupQuickPanelOverlays = async () => {
          await system.exec('DISPLAY=:0 xdotool key Escape');
          for (const name of ['launchpad', 'notification']) {
            const ids = (await system.exec(`DISPLAY=:0 xdotool search --name '${name}' 2>/dev/null || true`)).stdout.split('\n').map(s => s.trim()).filter(Boolean);
            for (const id of ids) await system.exec(`DISPLAY=:0 xdotool windowclose ${id} 2>/dev/null || true`);
          }
          await new Promise(resolve => setTimeout(resolve, 500));
        };
        await cleanupQuickPanelOverlays();
        await ensureQuickPanelOpen(agent, device, system);
    assert.assertTrue((await system.exec("nmcli -t -f TYPE device status | grep -qx 'wifi' && echo yes || echo no")).stdout.trim() === 'yes', '前置条件：系统存在 wifi 模块');
    assert.assertTrue((await system.exec("rfkill list | grep -q 'Bluetooth' && echo yes || echo no")).stdout.trim() === 'yes', '前置条件：系统存在蓝牙模块');
    await agent.aiTap('快捷面板中网络插件图标右侧的网络文案处', { deepThink: true });
    await agent.aiWaitFor('快捷面板内展示了网络设置的二级窗口界面，包含无线网络开关及可用 WiFi 列表，左上角有返回按钮', { timeout: 15000 });
    await agent.aiAssert('快捷面板内展示了网络设置的二级窗口界面，包含无线网络开关及可用 WiFi 列表，左上角有返回按钮', { timeout: 10000 });
    await agent.aiTap('快捷面板内无线网络二级窗口左上角的返回按钮', { deepThink: true });
    await agent.aiWaitFor('快捷面板已回到包含无线网络、蓝牙、勿扰模式模块的主界面', { timeout: 10000 });
    await agent.aiTap('快捷面板中蓝牙插件图标右侧的蓝牙文案处', { deepThink: true });
    await agent.aiWaitFor('快捷面板内展示了蓝牙的二级窗口界面，左上角有返回按钮', { timeout: 15000 });
    await agent.aiAssert('快捷面板内展示了蓝牙的二级窗口界面，左上角有返回按钮', { timeout: 10000 });
    await agent.aiTap('快捷面板内蓝牙二级窗口左上角的返回按钮', { deepThink: true });
    await agent.aiWaitFor('快捷面板已回到包含无线网络、蓝牙、勿扰模式模块的主界面', { timeout: 10000 });
    await agent.aiTap('快捷面板内声音调节条最右端的喇叭形状功能按钮', { deepThink: true });
    await agent.aiWaitFor('快捷面板内展示了声音的二级窗口界面，左上角有返回按钮', { timeout: 15000 });
    await agent.aiAssert('快捷面板内展示了声音的二级窗口界面，左上角有返回按钮', { timeout: 10000 });
    await agent.aiTap('快捷面板内声音二级窗口左上角的返回按钮', { deepThink: true });
    await agent.aiWaitFor('快捷面板已回到包含无线网络、蓝牙、勿扰模式模块的主界面', { timeout: 10000 });
    await agent.aiTap('UOS系统控制中心快捷面板内，亮度调节条右端的笔记本形状功能按钮', { deepThink: true });
    await agent.aiWaitFor('快捷面板内展示了显示的二级窗口界面，左上角有返回按钮', { timeout: 15000 });
    await agent.aiAssert('快捷面板内展示了显示的二级窗口界面，左上角有返回按钮', { timeout: 10000 });
    await agent.aiTap('快捷面板内显示二级窗口左上角的返回按钮', { deepThink: true });
        await closeQuickPanel(agent, device, system);

    console.log('用例 1503893 执行完毕');
  }, { timeout: 600000, tags: ['1503893', 'level3', 'laptop'] });

  afterEach(async ({ device, agent, uos, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
  });

  afterAll(async ({ uos, device, agent, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
    await uos.showDesktop();
  });
});
