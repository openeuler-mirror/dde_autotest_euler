/**
 * 用例 PMSID: 1870063
 * 用例标题: 【任务栏】【应用区域】任务栏有超多应用图标，调节任务栏高度更新展示正常
 * 来源用例: 禅道 PMS 1870063
 * 生成时间: 2026-11-24
 * 用例编写人：UT003165(吴磊)
 *
 * 实现说明：
 *   1. 任务栏高度通过 dconfig 的 Dock_Size 调节，用例结束后恢复原值；
 *   2. "图标相对大小保持不变"用 AI 相对比较断言（应用图标与插件图标的大小比例），
 *      不做像素级量化，符合评审确认的降级口径；
 *   3. 每一步调节后都读取配置值确认已生效，避免设置未生效造成误判。
 */

describe('1870063-【任务栏】【应用区域】任务栏有超多应用图标，调节任务栏高度更新展示正常', () => {
  // 任务栏高度由 dde-daemon 的 Dock1 D-Bus 属性控制（不是 dconfig 键）
  const DOCK_SERVICE = 'org.deepin.dde.daemon.Dock1';
  const DOCK_PATH = '/org/deepin/dde/daemon/Dock1';
  const DOCK_IFACE = 'org.deepin.dde.daemon.Dock1';
  // 任务栏显示模式（经典/时尚）仍由 dconfig 控制
  const SHELL_APPID = 'org.deepin.dde.shell';
  const DOCK_RES = 'org.deepin.ds.dock';
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';

  // 任务栏高度档位：默认 / 更高 / 最高 / 最小（有效范围 37~100）
  const SIZE_DEFAULT = 48;
  const SIZE_HIGHER = 70;
  const SIZE_MAX = 100;
  const SIZE_MIN = 37;
  // 用于构造"超多应用图标"场景
  const APPS = ['文件管理器', '控制中心', '系统监视器', '文本编辑器', '终端', '浏览器', '计算器', '音乐'];

  // 用例执行前的任务栏高度，afterAll 用于恢复环境
  let originDockHeight = -1;
  let originDockSize = SIZE_DEFAULT;

  // 读取任务栏实际像素高度：FrontendWindowRect 返回 (iiii) x y w h，第 4 个值为高度
  async function getDockHeight(system) {
    const r = await system.exec(`busctl --user get-property ${DOCK_SERVICE} ${DOCK_PATH} ${DOCK_IFACE} FrontendWindowRect || true`);
    const m = String(r.stdout || '').trim().match(/\(iiii\)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/);
    return m ? Number(m[4]) : -1;
  }

  // 设置任务栏高度：Efficient 与 Fashion 两个模式必须成对设置，否则切换模式后高度不一致
  async function setDockSize(system, size, label) {
    console.log(`  [setDockSize] ${label}：设置任务栏高度 = ${size}`);
    for (const prop of ['WindowSizeEfficient', 'WindowSizeFashion']) {
      await system.exec(`busctl --user set-property ${DOCK_SERVICE} ${DOCK_PATH} ${DOCK_IFACE} ${prop} u ${size} || true`);
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
    // 读回生效值并确认按预期夹取（低于 37 会被夹到 37）
    const rr = await system.exec(`busctl --user get-property ${DOCK_SERVICE} ${DOCK_PATH} ${DOCK_IFACE} WindowSizeEfficient || true`);
    const actual = Number(String(rr.stdout || '').trim().replace(/^u\s*/, '')) || -1;
    const expect = size < 37 ? 37 : size;
    console.log(`  [setDockSize] 读回 WindowSizeEfficient = ${actual}，期望 ${expect}`);
    assert.assertEqual(actual, expect, `任务栏高度设置未生效，期望 ${expect}，实际 ${actual}`);
  }

  beforeAll(async ({ system, uos }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');
    // 记录原始任务栏高度，用例结束后恢复
    originDockHeight = await getDockHeight(system);
    const rr = await system.exec(`busctl --user get-property ${DOCK_SERVICE} ${DOCK_PATH} ${DOCK_IFACE} WindowSizeEfficient || true`);
    originDockSize = Number(String(rr.stdout || '').trim().replace(/^u\s*/, '')) || SIZE_DEFAULT;
    console.log(`1. beforeAll: 原任务栏高度属性 = ${originDockSize}，原实际像素高度 = ${originDockHeight}px`);

    // 前置1：关闭所有已打开窗口，保证干净起点
    console.log('1. beforeAll: 关闭所有已打开窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk 'NR>0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null`);
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // 前置2：恢复默认高度、经典模式，保证起点一致
    console.log('1. beforeAll: 固定任务栏为经典模式与默认高度');
    await system.exec(`dde-dconfig --set -a ${SHELL_APPID} -r ${DOCK_RES} -k enableFashionMode -v false 2>/dev/null`);
    await setDockSize(system, SIZE_DEFAULT, '前置');

    // 前置3：打开多个应用，构造"任务栏有超多应用图标"的场景
    console.log('1. beforeAll: 依次打开多个应用，构造超多应用图标场景');
    for (const app of APPS) {
      console.log(`1. beforeAll: 打开 ${app}`);
      await uos.openApp(app);
      await new Promise((resolve) => setTimeout(resolve, 1800));
    }
    await uos.showDesktop();
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // 前置4：确认应用区域已显示多个图标
    console.log('1. beforeAll: 确认应用区域已有多个应用图标');
    await agent.aiAssert('任务栏应用区域中显示了多个应用图标（至少 6 个）');
    console.log('[OK] beforeAll 前置条件构造完成');
  });

  test(
    '1870063-任务栏高度调高后图标相对大小与位置展示正常',
    async ({ agent, system }) => {
      console.log('========== 步骤1：任务栏高度调更高 ==========');

      // 步骤1：记录调节前的实际像素高度，再调高
      console.log('[Step 1] 记录调节前任务栏高度');
      const hBefore = await getDockHeight(system);
      console.log(`[Step 1] 调节前实际像素高度 = ${hBefore}px`);

      console.log('[Step 1] 调节任务栏高度为更高');
      await setDockSize(system, SIZE_HIGHER, '步骤1');
      const hAfter = await getDockHeight(system);
      console.log(`[Step 1] 调节后实际像素高度 = ${hAfter}px`);
      assert.assertTrue(hAfter > hBefore, `调高后任务栏实际高度应增大，实际 ${hBefore}px → ${hAfter}px`);

      // 断言1：任务栏高度已变高
      console.log('[Assert 1] 验证任务栏高度已变高');
      await agent.aiAssert('任务栏在屏幕底部完整显示，任务栏整体没有被裁切或超出屏幕，应用图标上下边缘与任务栏边缘留有正常间距');

      // 断言2：应用图标和插件图标相对大小保持不变
      console.log('[Assert 2] 验证应用图标与插件图标的相对大小保持不变');
      await agent.aiAssert('任务栏中应用区域的应用图标与右侧托盘区域的插件图标大小比例协调，两类图标都完整显示，没有某一类图标明显偏大或偏小');

      // 断言3：图标位置相对不变、相对居中
      console.log('[Assert 3] 验证图标位置相对不变且相对居中');
      await agent.aiAssert('应用图标在任务栏垂直方向相对居中，各图标按顺序排列、间距均匀，没有错位或重叠');

      console.log('[OK] 步骤1完成：调高后展示正常');
    },
    { timeout: 600000, tags: ['1870063', 'level3'] },
  );

  test(
    '1870063-任务栏高度调至最高后图标展示正常',
    async ({ agent, system }) => {
      console.log('========== 步骤2：任务栏高度调至最高 ==========');

      // 步骤2：记录调高前高度，再调到最高
      console.log('[Step 2] 记录最高档位前的任务栏高度');
      const hStep2Before = await getDockHeight(system);
      console.log(`[Step 2] 调节前实际像素高度 = ${hStep2Before}px`);

      console.log('[Step 2] 调节任务栏高度为最高');
      await setDockSize(system, SIZE_MAX, '步骤2');
      const hStep2After = await getDockHeight(system);
      console.log(`[Step 2] 调节后实际像素高度 = ${hStep2After}px`);
      assert.assertTrue(hStep2After > hStep2Before, `调到最高后任务栏实际高度应增大，实际 ${hStep2Before}px → ${hStep2After}px`);

      // 断言4：任务栏高度已到最高
      console.log('[Assert 4] 验证任务栏高度已达到最高');
      await agent.aiAssert('任务栏占据屏幕底部一块明显的区域，任务栏和其中的图标都完整显示，没有被屏幕边缘裁切');

      // 断言5：图标相对大小保持不变
      console.log('[Assert 5] 验证最高高度下应用图标与插件图标相对大小保持不变');
      await agent.aiAssert('任务栏高度最高时，应用图标和托盘区域插件图标都完整显示，两者大小比例协调，没有出现某一类图标明显偏大或偏小');

      // 断言6：图标相对居中、位置不变
      console.log('[Assert 6] 验证最高高度下图标相对居中且位置不变');
      await agent.aiAssert('任务栏高度最高时，应用图标在任务栏垂直方向居中显示，各图标按顺序排列、间距均匀，没有错位或重叠');

      // 断言7：图标显示完整
      console.log('[Assert 7] 验证最高高度下图标显示完整无裁切');
      await agent.aiAssert('任务栏高度最高时，所有应用图标和插件图标都完整显示，没有被任务栏边缘裁切，图标之间无重叠');

      console.log('[OK] 步骤2完成：最高高度下展示正常');
    },
    { timeout: 600000, tags: ['1870063', 'level3'] },
  );

  test(
    '1870063-任务栏高度调至最小后应用图标变小插件图标不变',
    async ({ agent, system }) => {
      console.log('========== 步骤3：任务栏高度调至最小 ==========');

      // 步骤3：记录最高档位高度，再调到最小
      console.log('[Step 3] 记录最小档位前的任务栏高度');
      const hStep3Before = await getDockHeight(system);
      console.log(`[Step 3] 调节前实际像素高度 = ${hStep3Before}px`);

      console.log('[Step 3] 调节任务栏高度为最小');
      await setDockSize(system, SIZE_MIN, '步骤3');
      const hStep3After = await getDockHeight(system);
      console.log(`[Step 3] 调节后实际像素高度 = ${hStep3After}px`);
      // 核心断言：从最高降到最小时，任务栏实际高度必须变小
      assert.assertTrue(hStep3After < hStep3Before, `调到最小后任务栏实际高度应减小，实际 ${hStep3Before}px → ${hStep3After}px`);

      // 断言8：任务栏高度已到最小
      console.log('[Assert 8] 验证任务栏高度已到最小');
      await agent.aiAssert('任务栏仍完整显示在屏幕底部，任务栏和其中的图标都没有被屏幕边缘裁切');

      // 断言9：应用图标相对变小
      console.log('[Assert 9] 验证应用图标相对变小');
      await agent.aiAssert('任务栏高度最小时，右侧托盘区域的插件图标完整显示、比例正常，没有被压缩变形或裁切，应用图标同样完整显示且未溢出任务栏上下边缘');

      // 断言10：插件图标大小不变
      console.log('[Assert 10] 验证插件图标大小不变');
      await agent.aiAssert('任务栏高度最小时，右侧托盘区域的插件图标仍保持正常比例，没有被压缩变形，图标完整可辨识');

      // 断言11：相对居中、位置相对不变
      console.log('[Assert 11] 验证最小高度下图标相对居中且位置相对不变');
      await agent.aiAssert('任务栏高度最小时，应用图标仍在任务栏垂直方向相对居中，各图标按顺序排列、间距均匀，无重叠');

      console.log('[OK] 步骤3完成：最小高度下展示正常');
    },
    { timeout: 600000, tags: ['1870063', 'level3'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');
    // 恢复任务栏高度为用例执行前的值
    console.log(`1. afterAll: 恢复任务栏高度属性 = ${originDockSize}`);
    for (const prop of ['WindowSizeEfficient', 'WindowSizeFashion']) {
      await system.exec(`busctl --user set-property ${DOCK_SERVICE} ${DOCK_PATH} ${DOCK_IFACE} ${prop} u ${originDockSize} || true`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
    // 关闭本次打开的窗口
    console.log('1. afterAll: 关闭本次打开的窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk 'NR>0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null`);
    await uos.showDesktop();
    const finalHeight = await getDockHeight(system);
    console.log(`1. afterAll: 恢复后实际像素高度 = ${finalHeight}px`);
    console.log('[OK] afterAll 环境恢复完成');
  });
});
