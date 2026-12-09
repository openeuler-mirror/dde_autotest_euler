/**
 * 用例 PMSID: 1895913
 * 用例标题: 【任务栏】【右键菜单】任务栏设置取消勾选"禁用自由调节"后，在各位置都可调节高度
 * 生成时间: 2026-11-26
 * 用例编写人: UT003165(吴磊)
 *
 * 实现说明：
 *   1. 通过 Dock1 D-Bus 属性控制，避免模拟右键菜单的不稳定性：
 *      - Locked 对应右键菜单的"禁用自由调节"（false = 取消勾选，可自由调节）
 *      - Position 对应任务栏位置（0=上、1=右、2=下、3=左）
 *      - FrontendWindowRect 返回 (x, y, 宽, 高)，据此读取实际像素高度并做数值断言；
 *   2. 高度调节用 xdotool 在任务栏可拖动边界上做"按下-分步移动-抬起"，避免 AI 目测；
 *   3. 连续切换 Position 会让 dde-shell 偶发卡成全屏尺寸，因此每次切换后校验矩形是否正常，
 *      异常时重启 dde-shell@DDE.service 恢复。
 */
describe('1895913-【任务栏】【右键菜单】任务栏设置取消勾选"禁用自由调节"后，在各位置都可调节高度', () => {
  // X11 命令所需的环境前缀
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  // 任务栏四个位置：0=上、1=右、2=下、3=左
  const POSITIONS = [
    { name: '左侧', value: 3 },
    { name: '上方', value: 0 },
    { name: '右侧', value: 1 },
    { name: '下方', value: 2 },
  ];
  // 任务栏厚度的合法上限（配置值 100 对应约 125px），用于识别"卡成全屏"的异常状态
  const MAX_THICKNESS = 200;

  let originPosition = 2;
  let originHeight = 60;
  let originLocked = false;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // 读取 Dock1 的整型属性
  async function getIntProp(system, key) {
    const r = await system.exec(`${DISP} busctl --user get-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 ${key} 2>/dev/null || true`);
    const m = String(r.stdout || '').trim().match(/-?\d+/);
    return m ? Number(m[0]) : -1;
  }

  // 设置 Dock1 的整型属性
  async function setIntProp(system, key, value) {
    await system.exec(`${DISP} busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 ${key} i ${value} 2>/dev/null || true`);
    await sleep(1500);
  }

  // 读取 Locked（"禁用自由调节"勾选状态）
  async function getLocked(system) {
    const r = await system.exec(`${DISP} busctl --user get-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 Locked 2>/dev/null || true`);
    const v = String(r.stdout || '').trim();
    return v.indexOf('true') >= 0;
  }

  // 设置 Locked：false 表示取消勾选"禁用自由调节"
  async function setLocked(system, locked) {
    await system.exec(`${DISP} busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 Locked b ${locked} 2>/dev/null || true`);
    await sleep(1500);
  }

  // 读取任务栏矩形：优先用 wmctrl 读取任务栏窗口几何，D-Bus 属性在位置切换瞬间可能读不到
  async function getRect(system) {
    const r = await system.exec(`${DISP} wmctrl -l -G 2>/dev/null | grep "org.deepin.ds.dock" || true`);
    const m = String(r.stdout || '').trim().match(/^\S+\s+\S+\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
    if (m) {
      return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
    }
    // 兜底：部分状态下窗口列表读不到，退回 D-Bus 的 FrontendWindowRect
    const r2 = await system.exec(`${DISP} busctl --user get-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 FrontendWindowRect 2>/dev/null || true`);
    const m2 = String(r2.stdout || '').match(/\((-?\d+),\s*(-?\d+),\s*(-?\d+),\s*(-?\d+)\)/);
    if (!m2) return { x: -1, y: -1, width: -1, height: -1 };
    return { x: Number(m2[1]), y: Number(m2[2]), width: Number(m2[3]), height: Number(m2[4]) };
  }

  // 校验任务栏矩形是否正常：厚度过小或接近整屏都视为异常
  function isSane(rect) {
    if (rect.width <= 0 || rect.height <= 0) return false;
    return Math.min(rect.width, rect.height) <= MAX_THICKNESS;
  }

  // 等待任务栏进入正常状态；持续异常时重启 dde-shell 恢复
  async function ensureDockSane(system) {
    for (let i = 0; i < 6; i += 1) {
      const rect = await getRect(system);
      if (isSane(rect)) return rect;
      console.log(`  [dock] 第 ${i + 1} 次读到异常矩形 ${rect.width}x${rect.height}，等待恢复`);
      await sleep(1500);
    }
    console.log('  [dock] 任务栏持续异常，重启 dde-shell@DDE.service 恢复');
    await system.exec(`${DISP} systemctl --user restart dde-shell@DDE.service 2>/dev/null || true`);
    await sleep(10000);
    return await getRect(system);
  }

  // 在任务栏可拖动边界上拖拽，改变任务栏高度/宽度
  // grow=true 表示向"变厚"方向拖，false 表示向"变薄"方向拖
  async function dragEdge(system, rect, positionValue, grow) {
    const cx = Math.round(rect.x + rect.width / 2);
    const cy = Math.round(rect.y + rect.height / 2);
    const step = 45;
    let from;
    let to;
    if (positionValue === 2) {
      // 下方任务栏：拖上边缘，向上拖变大
      from = { x: cx, y: rect.y + 2 };
      to = { x: cx, y: rect.y + (grow ? -step : step) };
    } else if (positionValue === 0) {
      // 上方任务栏：拖下边缘，向下拖变大
      from = { x: cx, y: rect.y + rect.height - 2 };
      to = { x: cx, y: rect.y + rect.height + (grow ? step : -step) };
    } else if (positionValue === 3) {
      // 左侧任务栏：拖右边缘，向右拖变大
      from = { x: rect.x + rect.width - 2, y: cy };
      to = { x: rect.x + rect.width + (grow ? step : -step), y: cy };
    } else {
      // 右侧任务栏：拖左边缘，向左拖变大
      from = { x: rect.x + 2, y: cy };
      to = { x: rect.x + (grow ? -step : step), y: cy };
    }
    console.log(`  [drag] 从 (${from.x},${from.y}) 拖到 (${to.x},${to.y})`);
    await system.exec(`${DISP} xdotool mousemove ${from.x} ${from.y} 2>/dev/null || true`);
    await sleep(700);
    await system.exec(`${DISP} xdotool mousedown 1 2>/dev/null || true`);
    await sleep(400);
    // 分步移动，模拟真实拖拽轨迹，避免瞬间跳变被忽略
    for (let i = 1; i <= 5; i += 1) {
      const x = Math.round(from.x + ((to.x - from.x) * i) / 5);
      const y = Math.round(from.y + ((to.y - from.y) * i) / 5);
      await system.exec(`${DISP} xdotool mousemove ${x} ${y} 2>/dev/null || true`);
      await sleep(180);
    }
    await sleep(400);
    await system.exec(`${DISP} xdotool mouseup 1 2>/dev/null || true`);
    await sleep(1800);
  }

  // 任务栏当前厚度：水平任务栏取高，垂直任务栏取宽
  function thicknessOf(rect, positionValue) {
    return positionValue === 0 || positionValue === 2 ? rect.height : rect.width;
  }

  // 在指定位置验证"拖大可增大、拖小可减小"
  async function verifyResizeAtPosition(system, position) {
    // 切到目标位置并等待任务栏恢复正常
    console.log(`  切换到任务栏位置：${position.name}（Position=${position.value}）`);
    await setIntProp(system, 'Position', position.value);
    await sleep(2000);
    const rect0 = await ensureDockSane(system);
    assert.assertTrue(isSane(rect0), `位置=${position.name} 时任务栏应正常显示，实际 ${rect0.width}x${rect0.height}`);
    const t0 = thicknessOf(rect0, position.value);
    console.log(`  [init] 位置=${position.name} 初始厚度=${t0}px`);

    // 向"变厚"方向拖拽，期望厚度增大
    await dragEdge(system, rect0, position.value, true);
    const rect1 = await ensureDockSane(system);
    const t1 = thicknessOf(rect1, position.value);
    console.log(`  [grow] 拖大后厚度=${t1}px（变化 ${t1 - t0}）`);
    assert.assertTrue(t1 > t0, `位置=${position.name} 时向上拖拽后任务栏应变厚，实际 ${t0} -> ${t1}`);

    // 再向"变薄"方向拖拽，期望厚度减小
    await dragEdge(system, rect1, position.value, false);
    const rect2 = await ensureDockSane(system);
    const t2 = thicknessOf(rect2, position.value);
    console.log(`  [shrink] 拖小后厚度=${t2}px（变化 ${t2 - t1}）`);
    assert.assertTrue(t2 < t1, `位置=${position.name} 时向下拖拽后任务栏应变薄，实际 ${t1} -> ${t2}`);
  }

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');

    // 前置1：记录初始状态，供 afterAll 恢复
    console.log('1. beforeAll: 记录任务栏初始位置、高度与"禁用自由调节"状态');
    const rect0 = await ensureDockSane(system);
    originHeight = thicknessOf(rect0, await getIntProp(system, 'Position'));
    originPosition = await getIntProp(system, 'Position');
    originLocked = await getLocked(system);
    console.log(`  [origin] Position=${originPosition} 厚度=${originHeight} Locked=${originLocked}`);

    // 前置2：关闭所有窗口，避免窗口遮挡影响拖拽落点
    console.log('2. beforeAll: 关闭已打开窗口，避免遮挡任务栏边界');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk '$2==0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null || true`);
    await sleep(2500);

    console.log('========== beforeAll 完成 ==========');
  });

  test(
    '1895913-步骤1：任务栏右键菜单取消勾选"禁用自由调节"后，该状态消失',
    async ({ system, agent }) => {
      console.log('========== 步骤1：取消勾选"禁用自由调节" ==========');

      // 步骤1-1：先确保"禁用自由调节"处于勾选（锁定）状态，构造取消勾选的前提
      console.log('步骤1-1：先将任务栏设置为"禁用自由调节"（Locked=true），构造取消勾选前提');
      await setLocked(system, true);
      const lockedBefore = await getLocked(system);
      assert.assertTrue(lockedBefore, '"禁用自由调节"应处于勾选状态');

      // 步骤1-2：取消勾选"禁用自由调节"
      console.log('步骤1-2：取消勾选"禁用自由调节"（Locked=false）');
      await setLocked(system, false);
      const lockedAfter = await getLocked(system);
      assert.assertFalse(lockedAfter, '取消勾选后"禁用自由调节"应为未勾选状态');

      // 步骤1-3：视觉确认任务栏正常显示、右键菜单已收起
      console.log('步骤1-3：视觉确认任务栏在屏幕中正常显示');
      await agent.aiAssert('任务栏在屏幕边缘正常显示，包含应用图标与托盘图标，没有弹出任何菜单');

      console.log('[OK] 步骤1完成："禁用自由调节"已取消勾选');
    },
    600000,
    { tags: ['1895913', 'level1', 'dock'] },
  );

  // 步骤2~5：分别在四个位置验证高度可调节
  for (const position of POSITIONS) {
    const stepNo = POSITIONS.indexOf(position) + 2;
    test(
      `1895913-步骤${stepNo}：任务栏位于${position.name}时，可正常拖动调节高度`,
      async ({ system, agent }) => {
        console.log(`========== 步骤${stepNo}：任务栏位于${position.name}时调节高度 ==========`);

        // 步骤${stepNo}-0：确认"禁用自由调节"已取消勾选，允许自由调节
        console.log(`步骤${stepNo}-0：确认"禁用自由调节"未勾选`);
        const locked = await getLocked(system);
        assert.assertFalse(locked, '调节高度前"禁用自由调节"应为未勾选状态');

        // 步骤${stepNo}-1：在目标位置拖动边界，验证可增大也可减小
        console.log(`步骤${stepNo}-1：在${position.name}拖动任务栏边界，验证高度可增大也可减小`);
        await verifyResizeAtPosition(system, position);

        // 步骤${stepNo}-2：视觉确认该位置下各区域图标显示正常
        console.log(`步骤${stepNo}-2：视觉确认任务栏位于${position.name}时各区域图标显示正常`);
        await agent.aiAssert(`任务栏当前位于屏幕${position.name.replace('侧', '侧')}，任务栏中的应用图标和托盘图标都完整显示，没有被压缩变形或裁切`);

        console.log(`[OK] 步骤${stepNo}完成：${position.name}位置下高度调节正常`);
      },
      600000,
      { tags: ['1895913', 'level2', 'dock'] },
    );
  }

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');

    // 恢复1：还原任务栏位置
    console.log('1. afterAll: 恢复任务栏初始位置');
    await setIntProp(system, 'Position', originPosition);
    await sleep(2000);
    await ensureDockSane(system);

    // 恢复2：还原任务栏高度（配置值 48 对应默认 60px）
    console.log('2. afterAll: 恢复任务栏默认高度');
    for (const prop of ['WindowSizeEfficient', 'WindowSizeFashion']) {
      await system.exec(`${DISP} busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 ${prop} u 48 2>/dev/null || true`);
    }
    await sleep(2000);

    // 恢复3：还原"禁用自由调节"勾选状态
    console.log('3. afterAll: 恢复"禁用自由调节"初始状态');
    await setLocked(system, originLocked);

    // 恢复4：回到桌面，保证任务栏处于正常显示状态
    console.log('4. afterAll: 回到桌面，恢复任务栏正常显示');
    await uos.showDesktop();
    await sleep(1500);

    console.log('========== afterAll 完成，环境已恢复 ==========');
  });
});
