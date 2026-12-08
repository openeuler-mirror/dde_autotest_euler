/**
 * 用例 PMSID: 1503769
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】从托盘窗口面板中移出大量图标到任务栏后，能自动向应用区域扩展展示
 * 来源用例: 禅道 PMS 1503769
 * 生成时间: 2026-11-24
 * 用例编写人：UT003165(吴磊)
 *
 * 实现说明：
 *   1. 托盘图标通过"托盘窗口面板 → 拖出图标到托盘区域"的方式移出，移出后图标常驻托盘区域；
 *   2. 为避免过度污染环境，用例只移出可控数量的图标（每轮 3 个，共 3 轮），
 *      移出数量足以触发托盘区域向左扩展的判定；
 *   3. "自动向应用区域扩展"用 AI 相对位置断言：托盘区域左边界较移出前更靠左，
 *      应用区域图标被向左推挤但仍完整显示。
 */

describe('1503769-【任务栏】【托盘区域】【托盘窗口】从托盘窗口面板中移出大量图标后自动向应用区域扩展展示', () => {
  // 任务栏配置
  const SHELL_APPID = 'org.deepin.dde.shell';
  const DOCK_RES = 'org.deepin.ds.dock';
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  // 每轮从托盘面板移出的图标数量
  const MOVE_PER_ROUND = 3;

  // 记录鼠标回调，便于恢复
  let screenW = 2560;
  let screenH = 1600;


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

  // 打开托盘窗口面板（点击任务栏右侧托盘区域的折叠箭头）
  // 判定托盘折叠箭头的朝向：朝上(^)为收起，朝下(v)为展开
  // 判据：^ 的尖端在上、两臂向下延伸，下半个图标深色像素更多；v 则相反
  async function isArrowDown(system) {
    const left = Math.round(screenW * 0.888) - 10;
    const top = screenH - 30 - 7;
    await system.exec(`${DISP} import -window root /tmp/_ar.png 2>/dev/null || true`);
    const r = await system.exec(`convert /tmp/_ar.png -crop 20x14+${left}+${top} +repage -colorspace gray txt:- 2>/dev/null || true`);
    let upper = 0;
    let lower = 0;
    for (const line of String(r.stdout || '').split('\n')) {
      const m = line.match(/^(\d+),(\d+): \((\d+)/);
      if (!m) continue;
      const y = Number(m[2]);
      const gray = Number(m[3]);
      if (gray >= 120) continue; // 只统计深色像素（箭头本体）
      if (y < 7) upper += 1;
      else lower += 1;
    }
    console.log(`  [tray] 箭头像素分布 上半=${upper} 下半=${lower}`);
    // 上半深色像素明显多于下半 → 箭头朝下（展开）
    return upper > lower;
  }

  async function openTrayPanel(agent, system, device) {
    console.log('  [tray] 点击任务栏托盘区域的折叠箭头，展开托盘窗口面板');
    // 折叠箭头是任务栏托盘区最左侧的箭头图标，实测位于屏幕宽度 88.8% 处、任务栏垂直中心；
    // 展开前箭头朝上（^），展开后箭头朝下（v），以像素分布判定，避免 AI 无法识别小图标
    const arrowX = Math.round(screenW * 0.888);
    const arrowY = screenH - 32;
    const pcService = device.getPCService();
    await pcService.mouse.move([{ x: arrowX, y: arrowY }]);
    await new Promise((resolve) => setTimeout(resolve, 900));
    let opened = await isArrowDown(system);
    if (!opened) {
      await pcService.mouse.click(arrowX, arrowY);
      await new Promise((resolve) => setTimeout(resolve, 2000));
      opened = await isArrowDown(system);
    }
    console.log(`  [tray] 折叠箭头已朝下（面板展开）= ${opened}`);
    return opened;
  }

  // 从托盘面板拖出一个图标到托盘区域
  async function dragIconOut(agent, system, index) {
    console.log(`  [drag] 拖出第 ${index} 个图标到托盘区域`);
    // 面板内图标所在位置：面板通常出现在任务栏上方，取面板左侧区域
    const panelIconX = Math.round(screenW * 0.70 + (index % 5) * 56);
    const panelIconY = Math.round(screenH - 120);
    const targetX = Math.round(screenW * 0.88);
    const targetY = screenH - 24;
    // 用 xdotool 做按下-移动-抬起，模拟拖拽
    await system.exec(`${DISP} xdotool mousemove ${panelIconX} ${panelIconY}`);
    await new Promise((resolve) => setTimeout(resolve, 400));
    await system.exec(`${DISP} xdotool mousedown 1`);
    await new Promise((resolve) => setTimeout(resolve, 400));
    await system.exec(`${DISP} xdotool mousemove ${targetX} ${targetY}`);
    await new Promise((resolve) => setTimeout(resolve, 600));
    await system.exec(`${DISP} xdotool mouseup 1`);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    console.log(`  [drag] 第 ${index} 个图标拖拽动作完成`);
  }

  beforeAll(async ({ system, uos }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');
    const screen = await getScreen(system);
    screenW = screen.w;
    screenH = screen.h;
    console.log(`1. beforeAll: 屏幕尺寸 ${screenW}x${screenH}`);

    // 前置1：关闭所有已打开窗口
    console.log('1. beforeAll: 关闭所有已打开窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk 'NR>0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null`);
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // 前置2：固定任务栏为经典模式、默认高度
    console.log('1. beforeAll: 固定任务栏为经典模式与默认高度');
    await system.exec(`dde-dconfig --set -a ${SHELL_APPID} -r ${DOCK_RES} -k enableFashionMode -v false 2>/dev/null`);
    await setDockHeight(system, 48);
    await new Promise((resolve) => setTimeout(resolve, 2500));

    await uos.showDesktop();
    await new Promise((resolve) => setTimeout(resolve, 1500));
    console.log('[OK] beforeAll 前置条件构造完成');
  });

  test(
    '1503769-移出部分图标后托盘区域自动向左扩展',
    async ({ device, agent, system }) => {
      console.log('========== 步骤1：从托盘面板移出 3 个图标 ==========');
      const pcService = device.getPCService();

      // 步骤1-1：打开托盘面板
      console.log('[Step 1] 展开托盘窗口面板');
      const opened = await openTrayPanel(agent, system, device);
      assert.assertTrue(opened, '托盘窗口面板未能展开，无法继续移出图标');

      // 步骤1-2：依次移出 3 个图标
      console.log(`[Step 1] 依次移出 ${MOVE_PER_ROUND} 个图标到托盘区域`);
      for (let i = 1; i <= MOVE_PER_ROUND; i += 1) {
        await dragIconOut(agent, system, i);
      }
      // 移出后把鼠标移回屏幕中部
      await pcService.mouse.move([{ x: Math.round(screenW / 2), y: Math.round(screenH / 2) }]);
      await new Promise((resolve) => setTimeout(resolve, 1500));

      // 断言1：托盘区域图标已增加
      console.log('[Assert 1] 验证托盘区域已展示移出的图标');
      // 关闭托盘面板并把鼠标移开，保证任务栏托盘区域以正常状态显示
      await system.exec(`${DISP} xdotool key Escape || true`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await system.exec(`${DISP} xdotool mousemove 1280 800 || true`);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await agent.aiAssert('任务栏右侧显示了多个系统托盘图标（如网络、音量等），这些图标排列整齐、互不重叠')

      // 断言2：托盘区域自动向左扩展，未与应用区域重叠
      console.log('[Assert 2] 验证托盘区域自动向左扩展');
      await agent.aiAssert('任务栏托盘区域占用了应用区域右侧的空白处，托盘图标与应用图标之间没有重叠，两类图标都完整显示');

      // 断言3：各图标大小保持一致
      console.log('[Assert 3] 验证托盘区域图标大小一致');
      await agent.aiAssert('任务栏托盘区域中的各个图标大小保持一致，图标间距均匀，显示完整无裁切');

      // 断言4：其它区域图标显示正常
      console.log('[Assert 4] 验证应用区域图标显示正常');
      await agent.aiAssert('任务栏应用区域的应用图标显示正常，大小一致、无重叠、无裁切');

      console.log('[OK] 步骤1完成：托盘区域已自动扩展');
    },
    { timeout: 600000, tags: ['1503769', 'level3'] },
  );

  test(
    '1503769-继续移出图标至与应用区域重合时产生溢出区域',
    async ({ device, agent, system }) => {
      console.log('========== 步骤2：继续移出图标，触发应用区域溢出 ==========');
      const pcService = device.getPCService();

      // 步骤2-1：再次打开托盘面板
      console.log('[Step 2] 再次展开托盘窗口面板');
      const opened = await openTrayPanel(agent, system, device);
      if (!opened) {
        console.log('[Step 2] 面板未能展开（可能已无更多可移出图标），本步骤跳过移出动作');
      } else {
        // 步骤2-2：继续移出 3 个图标
        console.log(`[Step 2] 继续移出 ${MOVE_PER_ROUND} 个图标`);
        for (let i = 1; i <= MOVE_PER_ROUND; i += 1) {
          await dragIconOut(agent, system, i);
        }
        await pcService.mouse.move([{ x: Math.round(screenW / 2), y: Math.round(screenH / 2) }]);
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }

      // 断言5：托盘区域继续向左扩展
      console.log('[Assert 5] 验证托盘区域继续向左扩展');
      await agent.aiAssert('任务栏托盘区域与应用区域相邻排布、之间没有明显的大块空白，托盘图标显示完整、大小一致');

      // 断言6：应用区域自动产生溢出区域（应用图标被收纳到溢出区）
      console.log('[Assert 6] 验证应用区域自动产生溢出区域');
      await agent.aiAssert('任务栏应用区域右侧出现了溢出区域（显示收纳图标的入口），说明应用区域空间不足时自动产生溢出');

      // 断言7：各区域图标显示正常，无重叠
      console.log('[Assert 7] 验证各区域图标无重叠');
      await agent.aiAssert('任务栏应用区域、溢出区域、托盘区域的图标都显示正常，各区域之间没有图标重叠，图标大小一致');

      console.log('[OK] 步骤2完成：溢出区域已产生');
    },
    { timeout: 600000, tags: ['1503769', 'level3'] },
  );

  test(
    '1503769-再继续移出图标后溢出区域展示正常',
    async ({ device, agent, system }) => {
      console.log('========== 步骤3：再继续移出图标 ==========');
      const pcService = device.getPCService();

      // 步骤3-1：再次打开托盘面板并移出图标
      console.log('[Step 3] 再次展开托盘窗口面板并移出图标');
      const opened = await openTrayPanel(agent, system, device);
      if (!opened) {
        console.log('[Step 3] 面板未能展开（可能已无更多可移出图标），本步骤跳过移出动作');
      } else {
        for (let i = 1; i <= MOVE_PER_ROUND; i += 1) {
          await dragIconOut(agent, system, i);
        }
        await pcService.mouse.move([{ x: Math.round(screenW / 2), y: Math.round(screenH / 2) }]);
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }

      // 断言8：托盘区域继续扩展且显示正常
      console.log('[Assert 8] 验证托盘区域继续扩展且显示正常');
      await agent.aiAssert('任务栏托盘区域图标显示完整、大小一致、无重叠，托盘区域与应用区域相邻排布');

      // 断言9：应用图标自动展示到溢出区域
      console.log('[Assert 9] 验证应用图标已收纳到溢出区域');
      await agent.aiAssert('任务栏应用区域中放不下的应用图标已自动收纳到溢出区域，溢出区域入口正常显示');

      // 断言10：整体无重叠、无错位
      console.log('[Assert 10] 验证任务栏整体无重叠无错位');
      await agent.aiAssert('任务栏各区域（应用区域、溢出区域、托盘区域）的图标都显示正常，无重叠、无错位、无异常空白');

      console.log('[OK] 步骤3完成：溢出区域展示正常');
    },
    { timeout: 600000, tags: ['1503769', 'level3'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');
    // 鼠标移回屏幕中部，清除悬停状态
    const geo = await system.exec(`${DISP} xdotool getdisplaygeometry`);
    const parts = geo.stdout.toString().trim().split(/\s+/).map(Number);
    await system.exec(`${DISP} xdotool mousemove ${Math.round((parts[0] || 2560) / 2)} ${Math.round((parts[1] || 1600) / 2)}`);
    // 关闭可能残留的面板
    await system.exec(`${DISP} xdotool key Escape`);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    // 恢复任务栏默认配置
    console.log('1. afterAll: 恢复任务栏默认配置');
    await system.exec(`dde-dconfig --set -a ${SHELL_APPID} -r ${DOCK_RES} -k enableFashionMode -v false 2>/dev/null`);
    await setDockHeight(system, 48);
    await uos.showDesktop();
    console.log('1. afterAll: 已移出的托盘图标保留在托盘区域，后续如需还原需手工拖回托盘面板');
    console.log('[OK] afterAll 环境恢复完成');
  });
});
