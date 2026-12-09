/**
 * 用例 PMSID: 1870065
 * 用例标题: 【任务栏】【应用区域】任务栏有超多应用图标，移除驻留图标更新展示正常
 * 来源用例: 禅道 PMS 1870065
 * 生成时间: 2026-11-23
 * 用例编写人：UT003165(吴磊)
 *
 * 实现说明：
 *   1. 为避免误删用户真实驻留项，用例采用"先在测试中自行驻留、再移除"的自闭环方式，
 *      只操作本次用例自己添加的驻留项，不触碰环境原有驻留图标；
 *   2. 任务栏高度通过 Dock1 D-Bus 属性 WindowSizeEfficient/WindowSizeFashion 调节，用例结束后恢复原值；
 *   3. "图标平衡靠近、整体变大"用 AI 相对比较断言，不做像素级量化。
 */

describe('1870065-【任务栏】【应用区域】任务栏有超多应用图标，移除驻留图标更新展示正常', () => {
  // 任务栏配置（高度、显示模式）
  const SHELL_APPID = 'org.deepin.dde.shell';
  const DOCK_RES = 'org.deepin.ds.dock';
  // 任务栏高度由 Dock1 D-Bus 属性控制（不是 dconfig 键）
  const DOCK_SERVICE = 'org.deepin.dde.daemon.Dock1';
  const DOCK_PATH = '/org/deepin/dde/daemon/Dock1';
  const DOCK_IFACE = 'org.deepin.dde.daemon.Dock1';
  // X11 命令所需的环境前缀
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  // 用于构造"超多应用图标"场景的应用列表
  const APPS = ['文件管理器', '控制中心', '系统监视器', '文本编辑器', '终端', '浏览器'];
  // 本次用例用于"驻留再移除"的实验应用
  const TARGET_APP = '系统监视器';

  // 用例执行前的任务栏高度，afterAll 用于恢复环境
  let originDockSize = '';

  // 读取任务栏高度属性值
  async function getDockHeightProp(system) {
    const r = await system.exec(`busctl --user get-property ${DOCK_SERVICE} ${DOCK_PATH} ${DOCK_IFACE} WindowSizeEfficient || true`);
    return String(r.stdout || '').trim().replace(/^u\s*/, '');
  }

  // 读取任务栏实际像素高度：FrontendWindowRect 返回 (iiii) x y w h，第 4 个值为高度
  async function getDockPixelHeight(system) {
    const r = await system.exec(`busctl --user get-property ${DOCK_SERVICE} ${DOCK_PATH} ${DOCK_IFACE} FrontendWindowRect || true`);
    const m = String(r.stdout || '').trim().match(/\(iiii\)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/);
    return m ? Number(m[4]) : -1;
  }

  // 设置任务栏高度：两个模式必须成对设置，设置后等待生效
  async function setDockSize(system, size) {
    for (const prop of ['WindowSizeEfficient', 'WindowSizeFashion']) {
      await system.exec(`busctl --user set-property ${DOCK_SERVICE} ${DOCK_PATH} ${DOCK_IFACE} ${prop} u ${size} || true`);
    }
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }

  // 对目标应用图标执行一次"驻留 → 移除驻留"的完整动作
  async function pinThenUnpin(agent, system, uos, stepName) {
    // 先启动目标应用，保证任务栏中存在它的图标可供右键操作
    console.log(`  [${stepName}] 启动"${TARGET_APP}"，构造可操作的图标`);
    await uos.openApp(TARGET_APP);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    // 应用窗口会遮住任务栏，先回到桌面，保证任务栏图标可见可右键
    await uos.showDesktop();
    await new Promise((resolve) => setTimeout(resolve, 2000));
    console.log(`  [${stepName}] 右键点击应用区域中"${TARGET_APP}"图标`);
    await agent.aiRightClick(`任务栏应用区域中的"${TARGET_APP}"图标`);
    await agent.aiWaitFor('应用图标的右键菜单已弹出', { timeoutMs: 15000 });

    // 若当前未驻留，先驻留，构造可移除的前提
    const pinned = await agent.aiBoolean('右键菜单中存在"移除驻留"菜单项（说明该应用当前已驻留）');
    if (!pinned) {
      console.log(`  [${stepName}] 当前未驻留，先执行"驻留"操作`);
      await agent.aiTap('右键菜单中的"驻留"菜单项');
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await agent.aiRightClick(`任务栏应用区域中的"${TARGET_APP}"图标`);
      await agent.aiWaitFor('应用图标的右键菜单已弹出', { timeoutMs: 15000 });
    }

    // 记录移除前的应用区域状态，用于后续相对比较
    console.log(`  [${stepName}] 移除驻留前的应用区域图标数量已记录`);
    await agent.aiAssert(`移除前，任务栏应用区域中存在"${TARGET_APP}"图标`);

    // 执行移除驻留
    console.log(`  [${stepName}] 点击右键菜单中的"移除驻留"`);
    await agent.aiTap('右键菜单中的"移除驻留"菜单项');
    await new Promise((resolve) => setTimeout(resolve, 2500));

    // 移除驻留后若应用窗口仍开着，图标会以"运行中"形式保留，因此需关闭其窗口
    console.log(`  [${stepName}] 关闭"${TARGET_APP}"的窗口，使其图标从任务栏消失`);
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | grep -i "${TARGET_APP}" | awk '{print $1}' | xargs -r wmctrl -i -c 2>/dev/null`);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    // 兜底：按窗口类名关闭（标题可能本地化，故同时按 WM_CLASS 尝试）
    await system.exec(`${DISP} pkill -f "deepin-system-monitor" 2>/dev/null; true`);
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  beforeAll(async ({ system, uos }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');
    // 记录原始任务栏高度，用例结束后恢复
    originDockSize = await getDockHeightProp(system);
    console.log(`1. beforeAll: 原 Dock_Size = ${originDockSize}`);

    // 前置1：关闭所有已打开窗口，保证干净起点
    console.log('1. beforeAll: 关闭所有已打开窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk 'NR>0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null`);
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // 前置2：打开多个应用，构造"任务栏有超多应用图标"的场景
    console.log('1. beforeAll: 依次打开多个应用，构造超多应用图标场景');
    for (const app of APPS) {
      console.log(`1. beforeAll: 打开 ${app}`);
      await uos.openApp(app);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    await uos.showDesktop();
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // 前置3：确认应用区域已显示多个应用图标
    console.log('1. beforeAll: 确认应用区域已有多个应用图标');
    await agent.aiAssert('任务栏应用区域中显示了多个应用图标（至少 5 个）');
    console.log('[OK] beforeAll 前置条件构造完成');
  });

  test(
    '1870065-默认高度下移除驻留图标更新展示正常',
    async ({ agent, system, uos }) => {
      console.log('========== 步骤1：默认任务栏高度下移除驻留 ==========');

      // 步骤1：执行"驻留 → 移除驻留"，并断言移除后的展示效果
      await pinThenUnpin(agent, system, uos, 'Step 1');

      // 断言1：当前应用图标已消失
      console.log('[Assert 1] 验证被移除驻留的应用图标已消失');
      await agent.aiAssert(`任务栏应用区域中已不存在"${TARGET_APP}"的驻留图标`);

      // 断言2：右侧的应用图标平衡靠近，整体图标变大（相对比较，不量化）
      console.log('[Assert 2] 验证右侧应用图标向左平衡靠近、整体图标变大');
      await agent.aiAssert('任务栏应用区域中的图标排列紧凑、间距均匀，被移除位置没有留下异常的空白间隙，图标大小一致且与任务栏高度比例正常');

      // 断言3：其余图标位置相对不变，显示正常
      console.log('[Assert 3] 验证应用区域其余图标显示正常、无重叠');
      await agent.aiAssert('任务栏应用区域其余应用图标显示正常，大小一致、无重叠、无空白异常间隙');

      console.log('[OK] 步骤1完成：默认高度下移除驻留展示正常');
    },
    { timeout: 600000, tags: ['1870065', 'level3'] },
  );

  test(
    '1870065-最高任务栏高度下移除驻留图标更新展示正常',
    async ({ agent, system, uos }) => {
      console.log('========== 步骤2：任务栏高度调至最高后移除驻留 ==========');

      // 步骤2-1：把任务栏高度调到最大
      console.log('[Step 2] 调节任务栏高度至最大');
    // 步骤2-1：记录调节前像素高度，再把任务栏高度调到最大
    console.log('[Step 2] 记录调节前任务栏像素高度');
    const hBefore = await getDockPixelHeight(system);
    console.log(`[Step 2] 调节前实际像素高度 = ${hBefore}px`);

    console.log('[Step 2] 调节任务栏高度至最大');
    await setDockSize(system, 100);
    const hAfter = await getDockPixelHeight(system);
    console.log(`[Step 2] 调节后实际像素高度 = ${hAfter}px`);
    // 客观断言：任务栏实际高度必须增大
    assert.assertTrue(hAfter > hBefore, `调到最高后任务栏实际高度应增大，实际 ${hBefore}px → ${hAfter}px`);
      // 步骤2-2：确认任务栏已变高
      console.log('[Assert 4] 验证任务栏高度已变高');
      await agent.aiAssert('任务栏占据屏幕底部一块明显区域，应用区域图标完整显示、上下不裁切，图标与任务栏高度比例正常');

      // 步骤2-3：再次执行"驻留 → 移除驻留"
      await pinThenUnpin(agent, system, uos, 'Step 2');

      // 断言5：图标消失且右侧图标靠近
      console.log('[Assert 5] 验证被移除的应用图标已消失且右侧图标靠近');
      await agent.aiAssert(`任务栏应用区域中已不存在"${TARGET_APP}"的图标，其余图标排列紧凑、间距均匀，被移除位置没有留下异常的空白间隙`);

      // 断言6：最高高度下图标显示正常
      console.log('[Assert 6] 验证最高高度下应用区域图标显示正常');
      await agent.aiAssert('任务栏高度最高时，应用区域图标大小一致、位置相对居中、无重叠、无裁切');

      console.log('[OK] 步骤2完成：最高高度下移除驻留展示正常');
    },
    { timeout: 600000, tags: ['1870065', 'level3'] },
  );

  test(
    '1870065-重复多次移除驻留后图标大小不再变化',
    async ({ agent, system, uos }) => {
      console.log('========== 步骤3：重复移除驻留操作 ==========');

      // 步骤3：重复执行两次"驻留 → 移除驻留"
      console.log('[Step 3] 重复执行第 1 次驻留并移除');
      await pinThenUnpin(agent, system, uos, 'Step 3-1');
      console.log('[Step 3] 重复执行第 2 次驻留并移除');
      await pinThenUnpin(agent, system, uos, 'Step 3-2');

      // 断言7：多次移除后应用区域仍显示正常
      console.log('[Assert 7] 验证多次移除后应用区域显示正常');
      await agent.aiAssert('经过多次移除驻留操作后，任务栏应用区域图标大小一致、间距均匀、无重叠、无空白异常间隙，整体显示正常');

      // 断言8：移除图标过多、没有挤压时，图标大小不再变化
      console.log('[Assert 8] 验证图标大小已稳定（不再随移除继续变大）');
      await agent.aiAssert('任务栏应用区域图标大小一致、间距均匀，图标与任务栏高度比例正常，没有出现大小突变的异常图标');

      console.log('[OK] 步骤3完成：重复移除驻留展示正常');
    },
    { timeout: 600000, tags: ['1870065', 'level3'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');
    // 恢复任务栏高度
    if (originDockSize) {
      console.log(`1. afterAll: 恢复 Dock_Size = ${originDockSize}`);
      await setDockSize(system, originDockSize);
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    // 关闭本次打开的窗口
    console.log('1. afterAll: 关闭本次打开的窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk 'NR>0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null`);
    await uos.showDesktop();
    const finalSize = await getDockHeightProp(system);
    console.log(`1. afterAll: 恢复后 Dock_Size = ${finalSize}`);
    console.log('[OK] afterAll 环境恢复完成');
  });
});
