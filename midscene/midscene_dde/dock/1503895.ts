/**
 * 用例 PMSID: 1503895
 * 用例标题: 【任务栏】【快捷面板】打开快捷面板后，右键操作打开相应设置窗口后会即时消失
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1503895
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/快捷面板
 */

describe('1503895-【任务栏】【快捷面板】打开快捷面板后，右键操作打开相应设置窗口后会即时消失', () => {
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

  test('1503895-【任务栏】【快捷面板】打开快捷面板后，右键操作打开相应设置窗口后会即时消失', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1503895: 【任务栏】【快捷面板】打开快捷面板后，右键操作打开相应设置窗口后会即时消失');

        const caseDir = process.env.TESTCASE_DIR;
        const { ensureQuickPanelOpen, closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
        const cleanupQuickPanelOverlays = async () => {
          await system.exec('DISPLAY=:0 xdotool key Escape');
          const ids = (await system.exec(`DISPLAY=:0 xdotool search --name 'notification' 2>/dev/null || true`)).stdout.split('\n').map(s => s.trim()).filter(Boolean);
          for (const id of ids) await system.exec(`DISPLAY=:0 xdotool windowclose ${id} 2>/dev/null || true`);
          await system.exec('DISPLAY=:0 busctl --user call org.deepin.dde.Launcher1 /org/deepin/dde/Launcher1 org.deepin.dde.Launcher1 Hide 2>/dev/null || true');
          await new Promise(resolve => setTimeout(resolve, 500));
        };
        await cleanupQuickPanelOverlays();
        await ensureQuickPanelOpen(agent, device, system);
    assert.assertTrue((await system.exec("nmcli -t -f TYPE device status | grep -qx 'wifi' && echo yes || echo no")).stdout.trim() === 'yes', '前置条件：系统存在 wifi 模块');
    assert.assertTrue((await system.exec("rfkill list | grep -q 'Bluetooth' && echo yes || echo no")).stdout.trim() === 'yes', '前置条件：系统存在蓝牙模块');
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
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
    const expandedPanelMenus = async () => {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      const list = [];
      for (const line of (r.stdout || '').split('\n')) {
        if (!line.includes('dde-shell/panelmenu')) continue;
        const idm = line.match(/^\s*(0x[0-9a-f]+)/);
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!idm || !m) continue;
        const width = Number(m[1]);
        const height = Number(m[2]);
        if (width <= 10 || height <= 10) continue;
        const abs = line.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
        list.push({ id: idm[1], width, height, x: abs ? Number(abs[1]) : Number(m[3]), y: abs ? Number(abs[2]) : Number(m[4]) });
      }
      return list;
    };
    const clickFirstPanelMenu = async (menuLabel) => {
      const menus = await expandedPanelMenus();
      if (!menus.length) return false;
      try {
        await agent.aiWaitFor(`快捷面板中出现右键菜单，菜单中包含“${menuLabel}”选项`, { timeout: 5000 });
      } catch (e) {
        console.log(`未能在右键菜单中定位“${menuLabel}”选项: ${e.message}`);
        return false;
      }
      await agent.aiTap(`右键菜单中的“${menuLabel}”选项`, { deepThink: true });
      await sleep(1500);
      return true;
    };
    const rightClickTileAndOpenSetting = async (tileName, menuLabel, locatePrompt) => {
      const resolvedMenuLabel = menuLabel || `${tileName}设置`;
      for (let attempt = 1; attempt <= 4; attempt++) {
        let panel = await getQuickPanelRect();
        if (!panel || panel.width <= 10 || panel.height <= 10) {
          await ensureQuickPanelOpen(agent, device, system);
          panel = await getQuickPanelRect();
          if (!panel || panel.width <= 10 || panel.height <= 10) continue;
        }
        if ((await expandedPanelMenus()).length) {
          await system.exec('DISPLAY=:0 xdotool key Escape');
          await sleep(500);
          if ((await expandedPanelMenus()).length) continue;
        }
        let located = null;
        try {
          located = await agent.aiLocate(locatePrompt, { deepThink: true });
        } catch (e) {
          console.log(`定位快捷面板插件失败: ${e.message}`);
        }
        try {
          await agent.aiRightClick(locatePrompt, { deepThink: true });
          await sleep(1200);
        } catch (e) {
          console.log(`agent.aiRightClick 失败: ${e.message}`);
        }
        if (!(await expandedPanelMenus()).length && located && located.center) {
          const tx = Math.round(located.center[0]);
          const ty = Math.round(located.center[1]);
          if (tx >= panel.x && tx <= panel.x + panel.width && ty >= panel.y && ty <= panel.y + panel.height) {
            await system.exec(`DISPLAY=:0 xdotool mousemove ${tx - 8} ${ty} sleep 0.15 mousemove ${tx} ${ty} sleep 0.25 click 3`);
            await sleep(1200);
          }
        }
        const menus = await expandedPanelMenus();
        if (menus.length) {
          await system.exec(`DISPLAY=:0 sh -c "wmctrl -ia ${menus[0].id} 2>/dev/null || xdotool windowraise ${menus[0].id} 2>/dev/null || true"`);
          await sleep(400);
        }
        if (await clickFirstPanelMenu(resolvedMenuLabel)) {
          const after = await getQuickPanelRect();
          if (!after || after.width <= 10 || after.height <= 10) return;
        }
        await sleep(600);
      }
      throw new Error('右键快捷面板插件后未出现设置菜单');
    };
    const isQuickPanelVisible = async () => {
      const panel = await getQuickPanelRect();
      return !!(panel && panel.width > 10 && panel.height > 10);
    };
    const assertQuickPanelGone = async (label) => {
      // 即时消失：点击设置菜单后仅做短时轮询（最多约 2s）等待收起动画结束，超时即判定未即时消失
      let panelVisible = await isQuickPanelVisible();
      for (let i = 0; i < 4 && panelVisible; i++) {
        await sleep(500);
        panelVisible = await isQuickPanelVisible();
      }
      assert.assertTrue(!panelVisible, `${label}：右键打开设置窗口后快捷面板应即时消失（仍有 panelpopup 残留）`);
      const menus = await expandedPanelMenus();
      assert.assertTrue(!menus.length, `${label}：右键打开设置窗口后右键菜单应即时消失（仍残留 ${menus.length} 个 panelmenu）`);
    };
    const assertQuickPanelGoneImmediately = async (label) => {
      await assertQuickPanelGone(label);
      await agent.aiAssert('快捷面板及右键菜单已即时消失，屏幕右侧不再显示快捷面板', { timeout: 10000 });
    };
    await rightClickTileAndOpenSetting('网络', '网络设置', '快捷面板第一行最左边的“无线网络”开关条目');
    await assertQuickPanelGoneImmediately('网络');
    await agent.aiWaitFor('控制中心的网络设置界面已打开', { timeout: 15000 });
    await agent.aiAssert('系统设置的网络设置界面已打开并在前台显示', { timeout: 10000 });
    await uos.closeCurrentWindow();
    await cleanupQuickPanelOverlays();
    await ensureQuickPanelOpen(agent, device, system);
    await rightClickTileAndOpenSetting('蓝牙', '蓝牙设置', '快捷面板第一行中部的“蓝牙”开关条目');
    await assertQuickPanelGoneImmediately('蓝牙');
    await agent.aiWaitFor('系统设置的蓝牙设置界面已打开', { timeout: 15000 });
    await agent.aiAssert('系统设置的蓝牙设置界面已打开并在前台显示', { timeout: 10000 });
    await uos.closeCurrentWindow();
    await cleanupQuickPanelOverlays();
    await ensureQuickPanelOpen(agent, device, system);
    await rightClickTileAndOpenSetting('护眼模式', '显示设置', '快捷面板中的护眼模式按钮');
    await assertQuickPanelGoneImmediately('护眼模式');
    await agent.aiWaitFor('系统设置的显示设置界面已打开并定位到护眼模式', { timeout: 15000 });
    await agent.aiAssert('系统设置的显示设置界面已打开并在前台显示，页面包含护眼模式设置', { timeout: 10000 });
    await uos.closeCurrentWindow();
        await closeQuickPanel(agent, device, system);

    console.log('用例 1503895 执行完毕');
  }, { timeout: 600000, tags: ['1503895', 'level3', 'laptop'] });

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
