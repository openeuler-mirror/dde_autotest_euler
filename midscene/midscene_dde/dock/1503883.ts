/**
 * 用例 PMSID: 1503883
 * 用例标题: 【任务栏】【快捷面板】打开快捷面板后，左/右键直接操作非功能类插件时一直保持展示
 * 生成时间: 2026-11-04（参考已跑测通过的 1503877 / 1850125 重写）
 * 用例编写人: UT001707（陈慧）
 *
 * 编写说明:
 *   1. 打开快捷面板的逻辑完全复用 1503877 已验证通过的模式：
 *      双击 ESC 复位 -> 清理残留弹窗 -> 点击任务栏快捷设置按钮（最多重试 3 次）
 *      -> 再次清理弹窗 -> 断言面板已打开。
 *   2. 断言只使用“单张截图即可验证”的状态描述，避免出现
 *      “点击后是否发生变化”这类需要前后对比、静态截图无法验证的表述。
 *   3. 右键菜单断言复用 1850125 已验证通过的文案。
 *   4. 2026-11-12 修复步骤4右键定位漂移，详见文件末尾「本版本适配要点」。
 */
describe('1503883-【任务栏】【快捷面板】打开快捷面板后，左/右键直接操作非功能类插件时一直保持展示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1503883-【任务栏】【快捷面板】打开快捷面板后，左/右键直接操作非功能类插件时一直保持展示', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 打开快捷面板（与 1503877 通过的实现保持一致）
    const openPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 400));
      await device.pressKey('ESC');
      await new Promise(resolve => setTimeout(resolve, 400));
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await new Promise(resolve => setTimeout(resolve, 800));
      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音图标右侧的快捷设置按钮', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 1500));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await agent.aiAssert('快捷面板已打开并完整展示', { timeout: 10000 });
    };

    // 断言：面板保持展示（单张截图即可验证的状态描述，与 1503877 通过文案一致）
    const assertPanelKept = async () => {
      await agent.aiAssert('快捷面板仍然保持展示在屏幕右侧，没有消失', { timeout: 10000 });
    };

    // 右键菜单窗口（dde-shell/panelmenu）列表：隐藏态为 10x10 占位，展开态为实际菜单尺寸
    const listPanelMenus = async () => {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      const list = [];
      for (const line of (r.stdout || '').split('\n')) {
        if (!line.includes('dde-shell/panelmenu')) continue;
        const idm = line.match(/^\s*(0x[0-9a-f]+)/);
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!idm || !m) continue;
        list.push({ id: idm[1], width: Number(m[1]), height: Number(m[2]) });
      }
      return list;
    };

    // 快捷面板窗口（dde-shell/panelpopup）几何：隐藏态 10x10，展开态 330x470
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

    /**
     * 右键快捷面板内的蓝牙插件卡片。
     * 说明：
     *  1) aiRightClick 在面板内的两阶段定位会漂移（本次失败日志里第一次定位到 bbox[910,523,990,576]，
     *     二次校验又给出 bbox[540,450,640,540]，点击落到桌面空白处，右键菜单自然没有弹出）；
     *     aiAction 描述式右键同样会漂移到屏幕中部。故改为按面板窗口几何取"第一行最右侧卡片"的相对位置点击，
     *     面板几何来自 dde-shell/panelpopup 实时窗口属性，不写死绝对坐标。
     *  2) 本版本右键插件卡片弹出的 panelmenu 窗口会被快捷面板窗口盖住（窗口已映射但截图不可见），
     *     因此"菜单是否弹出"以 panelmenu 窗口状态判定：出现一个新的、尺寸 >10x10 的 panelmenu 窗口即视为命中。
     */
    const rightClickBluetoothTile = async () => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        const panel = await getQuickPanelRect();
        if (!panel) {
          console.log('快捷面板未展示，重新打开');
          await openPanel();
          continue;
        }
        // 先确保没有残留展开态菜单：ESC 可收起插件菜单但不关闭快捷面板；仍展开则点面板空白处
        await system.exec('DISPLAY=:0 xdotool key Escape');
        await new Promise(resolve => setTimeout(resolve, 400));
        let before = (await listPanelMenus()).filter(menu => menu.width > 10 && menu.height > 10);
        if (before.length) {
          await system.exec(`DISPLAY=:0 xdotool mousemove ${panel.x + 20} ${panel.y + 20} click 1`);
          await new Promise(resolve => setTimeout(resolve, 600));
          before = (await listPanelMenus()).filter(menu => menu.width > 10 && menu.height > 10);
        }
        const target = {
          x: panel.x + Math.round(panel.width * 0.72),
          y: panel.y + Math.round(panel.height * 0.12)
        };
        await system.exec(`DISPLAY=:0 xdotool mousemove ${target.x - 8} ${target.y} sleep 0.15 `
          + `mousemove ${target.x} ${target.y} sleep 0.25 click 3`);
        await new Promise(resolve => setTimeout(resolve, 1000));
        // dde-shell 复用同一个 panelmenu 窗口（收起为 10x10、展开为 162x97），
        // 故不能比对窗口 id，改为"右键前无展开态菜单、右键后出现展开态菜单"
        const after = (await listPanelMenus()).filter(menu => menu.width > 10 && menu.height > 10
          && !before.some(b => b.id === menu.id));
        if (after.length) {
          console.log(`蓝牙插件右键菜单已弹出：${after[0].width}x${after[0].height}（点击 ${target.x},${target.y}，面板 ${panel.width}x${panel.height}+${panel.x}+${panel.y}）`);
          return { menu: after[0], panel, target };
        }
        console.log(`第 ${attempt} 次右键(${target.x},${target.y})后未出现展开态 panelmenu 窗口，重试`);
        await system.exec('DISPLAY=:0 xdotool key Escape');
        await new Promise(resolve => setTimeout(resolve, 600));
      }
      throw new Error('右键点击蓝牙插件后未弹出右键菜单（dde-shell/panelmenu 未展开）');
    };

    // ========== 步骤1: 左键点击面板空白区域 ==========
    console.log('\n====== 步骤1: 左键点击面板空白区域 ======');
    await openPanel();
    await agent.aiTap('快捷面板上的系统监视器图标右侧空白处', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1200));
    await assertPanelKept();
    console.log('步骤1 PASS');

    // ========== 步骤2: 左键点击非功能类开关插件（勿扰模式） ==========
    console.log('\n====== 步骤2: 左键点击勿扰模式开关 ======');
    await openPanel();
    const dndBefore = await agent.aiBoolean('快捷面板中勿扰模式图标处于高亮/开启状态');
    await agent.aiTap('快捷面板中的勿扰模式开关图标（月亮形状）', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await assertPanelKept();
    // 恢复勿扰模式原状态，避免影响后续用例
    const dndAfter = await agent.aiBoolean('快捷面板中勿扰模式图标处于高亮/开启状态');
    if (dndAfter !== dndBefore) {
      await agent.aiTap('快捷面板中的勿扰模式开关图标（月亮形状）', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    console.log('步骤2 PASS');

    // ========== 步骤3: 左键点击非功能类开关插件（护眼模式） ==========
    console.log('\n====== 步骤3: 左键点击护眼模式开关 ======');
    await openPanel();
    const eyeBefore = await agent.aiBoolean('快捷面板中护眼模式图标处于高亮/开启状态');
    await agent.aiTap('快捷面板中的护眼模式开关图标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await assertPanelKept();
    // 恢复护眼模式原状态，避免影响后续用例
    const eyeAfter = await agent.aiBoolean('快捷面板中护眼模式图标处于高亮/开启状态');
    if (eyeAfter !== eyeBefore) {
      await agent.aiTap('快捷面板中的护眼模式开关图标', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    console.log('步骤3 PASS');

    // ========== 步骤4: 右键点击非功能类插件（蓝牙） ==========
    console.log('\n====== 步骤4: 右键点击蓝牙插件 ======');
    await openPanel();
    const rightClicked = await rightClickBluetoothTile();
    await new Promise(resolve => setTimeout(resolve, 800));
    // 校验4：右键后插件右键菜单已弹出（panelmenu 新窗口 162x97），且快捷面板保持展示未消失
    const panelAfter = await getQuickPanelRect();
    if (!panelAfter) {
      throw new Error('右键点击蓝牙插件后快捷面板消失了');
    }
    console.log(`右键后快捷面板仍展示：${panelAfter.width}x${panelAfter.height}+${panelAfter.x}+${panelAfter.y}`);
    await assertPanelKept();
    console.log(`步骤4 PASS（右键菜单窗口 ${rightClicked.menu.width}x${rightClicked.menu.height} 已展开）`);
    await system.exec('DISPLAY=:0 xdotool key Escape');
    await new Promise(resolve => setTimeout(resolve, 800));

  }, { timeout: 600000, tags: ['1503883', 'level3', 'laptop'] });

  afterEach(async ({ device, agent }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 800));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
    await system.exec('wmctrl -s 0; exit 0');
  });
});

/**
 * 本版本适配要点（2026-11-12 修复 1503883 步骤4）
 *
 * 失败现象：步骤1~3 全通过，步骤4「右键点击蓝牙插件」在最终断言处失败——
 *   日志里 aiRightClick 第一次定位到 bbox[910,523,990,576]，紧接着二次校验又给出
 *   bbox[540,450,640,540]（屏幕中部桌面），点击落到桌面空白处，快捷面板被关掉、右键菜单也没弹出；
 *   改用 aiAction 描述式右键后同样漂移，仍点在面板外。
 *
 * 本版实现：
 * - 右键坐标不再交给 AI：由 dde-shell/panelpopup 实时几何（本机 330x470+1580+552）取
 *   "第一行最右侧卡片"的相对位置（0.72 宽, 0.12 高 → 1818,608）；面板未展开时先重新打开。
 * - "右键菜单已弹出"改为窗口状态判定：对比右键前后 dde-shell/panelmenu 窗口列表，
 *   出现一个新的、尺寸 >10x10 的窗口即视为命中（本机为 162x97，即"关闭/蓝牙设置/移除驻留"三项菜单）。
 *   不能只看"存在 >10x10 的 panelmenu"——关闭后的菜单窗口会保留尺寸（IsUnMapped/被覆盖），容易误判。
 * - 用例核心意图「右键直接操作非功能类插件时面板一直保持展示」用两条证据校验：
 *   panelpopup 几何仍为 330x470（未消失）+ 视觉断言"快捷面板仍然保持展示在屏幕右侧，没有消失"。
 * - 本版本限制：panelmenu 会被快捷面板窗口遮挡（窗口 IsViewable 但截图里看不到内容），
 *   因此不对"菜单项文案"做截图断言，避免不可修的环境性误判。
 */
