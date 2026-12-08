/**
 * 用例 PMSID: 1503897
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-大图标类插件支持多区域点击响应不同功能
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1503897
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/快捷面板
 */

describe('1503897-【任务栏】【快捷面板】快捷面板插件图标操作-大图标类插件支持多区域点击响应不同功能', () => {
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

  test('1503897-【任务栏】【快捷面板】快捷面板插件图标操作-大图标类插件支持多区域点击响应不同功能', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1503897: 【任务栏】【快捷面板】快捷面板插件图标操作-大图标类插件支持多区域点击响应不同功能');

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
    const getQuickPanelRect = async () => {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      for (const line of (r.stdout || '').split('\n')) {
        if (!line.includes('dde-shell/panelpopup')) continue;
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!m) continue;
        const width = Number(m[1]);
        const height = Number(m[2]);
        if (width <= 10 || height <= 10) continue;
        const abs = line.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
        return { width, height, x: abs ? Number(abs[1]) : Number(m[3]), y: abs ? Number(abs[2]) : Number(m[4]) };
      }
      return null;
    };
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const isWifiTileOff = async () => agent.aiBoolean('快捷面板第一行最左边“无线网络”条目当前显示“关闭”状态', { deepThink: true });
    const isBluetoothTileOff = async () => agent.aiBoolean('快捷面板第一行“蓝牙”条目当前显示“关闭”状态', { deepThink: true });
    const panelRect = await getQuickPanelRect();
    assert.assertTrue(!!panelRect, '前置条件：快捷面板应处于展开状态');
    const verifyTileIconToggle = async ({ name, isOff, iconRatio }) => {
      const rect = (await getQuickPanelRect()) || panelRect;
      assert.assertTrue(!!rect, '前置条件：快捷面板应处于展开状态');
      const iconX = rect.x + Math.round(rect.width * iconRatio);
      const iconY = rect.y + Math.round(rect.height * 0.12);
      const clickIcon = async () => {
        await system.exec(`DISPLAY=:0 xdotool mousemove ${iconX} ${iconY} click 1`);
        await sleep(1500);
      };
      const wasOff = await isOff();
      if (wasOff) {
        await clickIcon();
        assert.assertTrue(!(await isOff()), `${name}：点击左侧图标区域应开启开关`);
      }
      await clickIcon();
      assert.assertTrue(await isOff(), `${name}：点击左侧图标区域应关闭开关`);
      await clickIcon();
      assert.assertTrue(!(await isOff()), `${name}：再次点击左侧图标区域应开启开关`);
      if (wasOff) {
        await clickIcon();
        assert.assertTrue(await isOff(), `${name}：再次点击左侧图标区域应恢复初始关闭状态`);
      }
    };
    await verifyTileIconToggle({ name: '无线网络', isOff: isWifiTileOff, iconRatio: 0.08 });
    await verifyTileIconToggle({ name: '蓝牙', isOff: isBluetoothTileOff, iconRatio: 0.63 });
    await cleanupQuickPanelOverlays();
    await ensureQuickPanelOpen(agent, device, system);
    const openTileDetailByText = async (tileLabel, expectText) => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await agent.aiTap(`快捷面板中“${tileLabel}”插件图标右侧的${tileLabel}文案处`, { deepThink: true });
        } catch (e) {
          console.log(`点击${tileLabel}文案区域失败: ${e.message}`);
        }
        try {
          await agent.aiWaitFor(expectText, { timeout: 8000 });
          await agent.aiAssert(expectText, { timeout: 5000 });
          return;
        } catch (e) {
          console.log(`第${attempt}次点击${tileLabel}文案区域后未进入二级窗口: ${e.message}`);
          await cleanupQuickPanelOverlays();
          await ensureQuickPanelOpen(agent, device, system);
        }
      }
      throw new Error(`点击${tileLabel}插件文案区域后未进入对应的二级窗口`);
    };
    const backToMainPanel = async () => {
      await agent.aiTap('快捷面板内二级窗口左上角的返回按钮', { deepThink: true });
      await agent.aiWaitFor('快捷面板已回到包含无线网络、蓝牙、勿扰模式模块的主界面', { timeout: 10000 });
    };
    await openTileDetailByText('网络', '快捷面板内展示了网络设置的二级窗口界面，包含无线网络开关及可用 WiFi 列表，左上角有返回按钮');
    await backToMainPanel();
    await openTileDetailByText('蓝牙', '快捷面板内展示了蓝牙的二级窗口界面，左上角有返回按钮');
    await backToMainPanel();
        await closeQuickPanel(agent, device, system);

    console.log('用例 1503897 执行完毕');
  }, { timeout: 600000, tags: ['1503897', 'level3', 'laptop'] });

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
