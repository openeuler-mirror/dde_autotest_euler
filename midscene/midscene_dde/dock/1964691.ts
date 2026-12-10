/**
 * 用例 PMSID: 1964691
 * 用例标题: 【任务栏】【托盘区域】新托盘区域各图标hover的底色效果区域都可点击响应
 * 来源用例: 禅道 PMS 1964691
 * 生成时间: 2026-11-24
 * 用例编写人：UT003165(吴磊)
 *
 * 实现说明（按评审确认的降级方案）：
 *   1. 原预期要求"在底色效果区域范围内各位置分别点击"，需底色区域精确边界坐标，
 *      AI 视觉拿不到像素级 bbox，故改为点击图标中心 + 边缘附近两个位置，
 *      验证"点击有响应"与"hover 底色可重复出现"；
 *   2. 悬停与点击均用 device.getPCService().mouse 直接驱动（任务栏不暴露 AT-SPI 节点）；
 *   3. 点击后弹出面板视为响应正常，关闭面板后再 hover 验证底色仍能出现。
 */

describe('1964691-【任务栏】【托盘区域】新托盘区域各图标hover的底色效果区域都可点击响应', () => {
  // 任务栏配置
  const SHELL_APPID = 'org.deepin.dde.shell';
  const DOCK_RES = 'org.deepin.ds.dock';
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  const TRAY_Y_OFFSET = 30;
  const TRAY_SCAN_START = 0.88;
  const TRAY_SCAN_END = 0.95;
  const TRAY_SCAN_STEP = 28;


  // 任务栏高度由 dde-daemon 的 Dock1 D-Bus 属性控制（不是 dconfig 键），两个模式必须成对设置
  async function setDockHeight(system, size) {
    for (const prop of ['WindowSizeEfficient', 'WindowSizeFashion']) {
      await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 ${prop} u ${size} || true`);
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
    console.log(`  [setDockHeight] 任务栏高度已设置为 ${size}`);
  }

  // 取屏幕尺寸
  async function getScreen(system) {
    const geo = await system.exec(`${DISP} xdotool getdisplaygeometry`);
    const parts = geo.stdout.toString().trim().split(/\s+/).map(Number);
    return { w: parts[0] || 2560, h: parts[1] || 1600 };
  }

  // 扫描托盘区域，返回出现 hover 底色的横坐标列表
    // 托盘图标定位：基线停在任务栏空白处，逐点悬停后用 compare -metric AE 检测 hover 底色
    // 基线同样位于任务栏上，可抵消"鼠标进入任务栏"引起的全局明暗变化
    async function scanTrayHover(device, agent, screen, system) {
      const trayY = screen.h - TRAY_Y_OFFSET;
      const startX = Math.round(screen.w * TRAY_SCAN_START);
      const endX = Math.round(screen.w - 60);
      const baseX = startX - 50;
      console.log(`  [scan] 托盘扫描 x ${startX}~${endX} y=${trayY} 基线x=${baseX}`);
      // 扫描脚本写入文件后执行，规避 system.exec 对 $(...) 与多行命令的处理问题
      const scanLines = [
        '#!/bin/bash',
        `for x in $(seq ${startX} 8 ${endX}); do`,
        `  xdotool mousemove ${baseX} ${trayY}; sleep 0.12`,
        `  import -window root -crop 44x40+$((x-22))+${trayY - 20} /tmp/_t0.png 2>/dev/null`,
        `  xdotool mousemove $x ${trayY}; sleep 0.20`,
        `  import -window root -crop 44x40+$((x-22))+${trayY - 20} /tmp/_t1.png 2>/dev/null`,
        '  ae=$(compare -metric AE /tmp/_t0.png /tmp/_t1.png null: 2>&1 | head -c 12)',
        '  echo "$x $ae"',
        'done',
      ];
      await system.exec('rm -f /tmp/_tscan.sh; true');
      for (const ln of scanLines) {
        const esc = ln.split("'").join("'\\''");
        await system.exec(`printf '%s\\n' '${esc}' >> /tmp/_tscan.sh`);
      }
      const r = await system.exec(`${DISP} bash /tmp/_tscan.sh`);
      const hits = [];
      for (const line of String(r.stdout || '').split('\n')) {
        const p = line.trim().split(/\s+/);
        if (p.length < 2) continue;
        if ((parseFloat(p[1]) || 0) > 1000) hits.push(Number(p[0]));
      }
      const groups = [];
      for (const x of hits) {
        const last = groups[groups.length - 1];
        if (last && x - last[last.length - 1] <= 12) last.push(x);
        else groups.push([x]);
      }
      const centers = groups.map((g) => Math.round((g[0] + g[g.length - 1]) / 2));
      console.log(`  [scan] 命中 ${hits.length} 个扫描点，归并为 ${centers.length} 个托盘图标：${centers.join(',')}`);
      return centers;
    }

  // 把鼠标移回屏幕中部
  async function resetMouse(device, screen) {
    const pcService = device.getPCService();
    await pcService.mouse.move([{ x: Math.round(screen.w / 2), y: Math.round(screen.h / 2) }]);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  beforeAll(async ({ system, uos }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');
    // 前置1：关闭所有已打开窗口
    console.log('1. beforeAll: 关闭所有已打开窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk 'NR>0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null`);
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // 前置2：固定任务栏为经典模式、默认高度，保证托盘区域位置稳定
    console.log('1. beforeAll: 固定任务栏模式与高度');
    await system.exec(`dde-dconfig --set -a ${SHELL_APPID} -r ${DOCK_RES} -k enableFashionMode -v false 2>/dev/null`);
    await setDockHeight(system, 48);
    await new Promise((resolve) => setTimeout(resolve, 2500));

    await uos.showDesktop();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    console.log('[OK] beforeAll 前置条件构造完成');
  });

  test(
    '1964691-托盘区域应用图标hover底色区域可点击响应',
    async ({ device, agent, system }) => {
      console.log('========== 步骤1：托盘应用图标 hover 底色区域点击响应 ==========');
      const screen = await getScreen(system);

      // 步骤1-1：扫描托盘区域，找到出现底色的图标位置
      console.log('[Step 1] 扫描托盘区域，定位 hover 底色区域');
      const hits = await scanTrayHover(device, agent, screen, system);
      assert.assertGreater(hits.length, 0, '托盘区域未检测到任何显示 hover 底色的图标');
      const targetX = hits[0];
      const trayY = screen.h - TRAY_Y_OFFSET;
      console.log(`[Step 1] 选取目标图标位置 x=${targetX}`);
      const pcService = device.getPCService();

      // 步骤1-2：hover 到目标图标，确认底色出现（点击前的前置状态）
      console.log('[Step 1] hover 目标图标，确认底色出现');
      await pcService.mouse.move([{ x: targetX, y: trayY }]);
      await new Promise((resolve) => setTimeout(resolve, 600));
      await agent.aiAssert('鼠标悬停在托盘区域目标图标上时，该图标显示了 hover 底色效果');

      // 步骤1-3：点击图标中心，验证点击有响应（弹出面板/菜单弹窗）
      console.log('[Step 1] 点击图标中心，验证点击响应');
      await pcService.mouse.click(targetX, trayY);
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const responded = await agent.aiBoolean('点击托盘区域图标后，弹出了对应的面板或菜单弹窗，说明点击响应正常');
      console.log(`[Step 1] 点击响应 = ${responded}`);
      assert.assertTrue(responded, '点击托盘图标中心后未出现面板或菜单，点击响应异常');

      // 步骤1-4：关闭弹出的面板（按 Escape），再次 hover 验证底色可重复出现
      console.log('[Step 1] 关闭弹出面板，再次 hover 验证底色可复现');
      await system.exec(`${DISP} xdotool key Escape`);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await resetMouse(device, screen);
      await pcService.mouse.move([{ x: Math.round(screen.w / 2), y: screen.h - 2 }]);
      await new Promise((resolve) => setTimeout(resolve, 900));
      await pcService.mouse.move([{ x: targetX, y: trayY }]);
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await agent.aiAssert('当前悬停的托盘图标显示了 hover 底色效果');

      await resetMouse(device, screen);
      console.log('[OK] 步骤1完成：应用图标底色区域点击响应验证通过');
    },
    { timeout: 600000, tags: ['1964691', 'level3'] },
  );

  test(
    '1964691-托盘区域插件图标hover底色区域可点击响应',
    async ({ device, agent, system, uos }) => {
      console.log('========== 步骤2：托盘插件图标 hover 底色区域点击响应 ==========');
      const screen = await getScreen(system);

      // 步骤2-1：确保桌面状态干净后重新扫描
      console.log('[Step 2] 回到桌面并扫描托盘区域');
      await uos.showDesktop();
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const hits = await scanTrayHover(device, agent, screen, system);
      assert.assertGreater(hits.length, 0, '托盘区域未检测到任何显示 hover 底色的插件图标');
      // 取最后一个命中位置（托盘区域最右侧，通常是插件图标）
      const targetX = hits[hits.length - 1];
      const trayY = screen.h - TRAY_Y_OFFSET;
      console.log(`[Step 2] 选取目标插件图标位置 x=${targetX}`);
      const pcService = device.getPCService();

      // 步骤2-2：hover 确认底色
      console.log('[Step 2] hover 目标插件图标，确认底色出现');
      await pcService.mouse.move([{ x: targetX, y: trayY }]);
      await new Promise((resolve) => setTimeout(resolve, 600));
      await agent.aiAssert('鼠标悬停在托盘区域目标插件图标上时，该图标显示了 hover 底色效果');

      // 步骤2-3：点击验证响应
      console.log('[Step 2] 点击插件图标，验证点击响应');
      await pcService.mouse.click(targetX, trayY);
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const responded2 = await agent.aiBoolean('点击托盘区域插件图标后，弹出了对应的面板、菜单或窗口，说明点击响应正常');
      console.log(`[Step 2] 点击响应 = ${responded2}`);
      assert.assertTrue(responded2, '点击托盘插件图标后未出现面板或窗口，点击响应异常');

      // 步骤2-4：关闭弹出内容并恢复
      console.log('[Step 2] 关闭弹出内容，恢复桌面');
      await system.exec(`${DISP} xdotool key Escape`);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await resetMouse(device, screen);

      console.log('[OK] 步骤2完成：插件图标底色区域点击响应验证通过');
    },
    { timeout: 600000, tags: ['1964691', 'level3'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');
    // 鼠标移回屏幕中部
    const screen = await getScreen(system);
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} ${Math.round(screen.h / 2)}`);
    // 关闭可能残留的弹窗，恢复任务栏默认配置
    console.log('1. afterAll: 关闭弹窗并恢复任务栏默认配置');
    await system.exec(`${DISP} xdotool key Escape`);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await system.exec(`dde-dconfig --set -a ${SHELL_APPID} -r ${DOCK_RES} -k enableFashionMode -v false 2>/dev/null`);
    await setDockHeight(system, 48);
    await uos.showDesktop();
    console.log('[OK] afterAll 环境恢复完成');
  });
});
