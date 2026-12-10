/**
 * 用例 PMSID: 1964699
 * 用例标题: 【任务栏】【应用区域】应用区域已打开应用图标的底色区域大小和效果一致
 * 生成时间: 2026-11-25
 * 用例编写人: UT003165(吴磊)
 *
 * 实现说明：
 *   1. 当前版本任务栏（dde-shell）中，已打开应用的"打开态"标识为图标下方的一段运行指示条，
 *      实测尺寸约 13~14px（宽）× 5px（高），位于任务栏底部。用例通过像素扫描逐一测出
 *      各已打开应用的指示条宽度，用数值断言判定"大小一致"，避免 AI 对细微色差的误判；
 *   2. 任务栏为半透明毛玻璃，窗口状态变化会导致整个任务栏像素变化，因此不使用跨窗口
 *      状态的截图差分，改为单帧图像内直接测量指示条几何尺寸；
 *   3. 任务栏几何通过 wmctrl 读取窗口 org.deepin.ds.dock 获取，比按屏幕比例估算准确；
 *   4. 主题切换走 dde-dconfig，避免控制中心界面操作不稳定。
 */
describe('1964699-【任务栏】【应用区域】应用区域已打开应用图标的底色区域大小和效果一致', () => {
  // X11 命令所需的环境前缀
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  // 用于构造"多个已打开应用"的驻留应用
  const TARGET_APPS = ['dde-file-manager', 'deepin-system-monitor', 'deepin-terminal'];
  // 指示条允许的最大宽度极差（像素），超过则认为大小不一致
  const WIDTH_TOLERANCE = 3;

  let originTheme = '';

  // 读取任务栏窗口矩形：wmctrl 输出列为 窗口ID 桌面 x y 宽 高 主机 标题
  async function getDockRect(system) {
    const r = await system.exec(`${DISP} wmctrl -l -G 2>/dev/null | grep "org.deepin.ds.dock" || true`);
    const m = String(r.stdout || '').trim().match(/^\S+\s+\S+\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/);
    if (!m) {
      console.log('  [dock] 未读取到任务栏窗口矩形');
      return { x: -1, top: -1, width: -1, height: -1 };
    }
    const rect = { x: Number(m[1]), top: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
    console.log(`  [dock] 任务栏矩形 x=${rect.x} top=${rect.top} 宽=${rect.width} 高=${rect.height}`);
    return rect;
  }

  // 读取当前全局主题：custom.light 为浅色，custom 为深色
  async function getTheme(system) {
    const r = await system.exec(`${DISP} dde-dconfig get -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Global_Theme 2>/dev/null || true`);
    // dde-dconfig get 的输出带双引号，需去除后再比较
    const v = String(r.stdout || '').trim().replace(/"/g, '');
    console.log(`  [theme] 当前主题 = ${v}`);
    return v;
  }

  // 切换全局主题：必须先关闭自动主题，再设置具体主题，顺序不能颠倒
  async function setTheme(system, theme) {
    await system.exec(`${DISP} dde-dconfig set -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Theme_Auto -v false 2>/dev/null || true`);
    await system.exec(`${DISP} dde-dconfig set -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Global_Theme -v ${theme} 2>/dev/null || true`);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    console.log(`  [theme] 主题已切换为 ${theme}`);
  }

  // 测量任务栏底部运行指示条：扫描指示条所在像素行，按与任务栏底色的色差提取连续区段
  async function measureIndicators(system, rect) {
    // 指示条位于任务栏底部，实测偏移量为 51px（任务栏高 60px 时约在 1589~1593）
    const rowY = rect.top + 51;
    await system.exec(`${DISP} import -window root /tmp/_ind.png 2>/dev/null || true`);
    const r = await system.exec(`convert /tmp/_ind.png -crop 1200x1+0+${rowY} +repage txt:- 2>/dev/null || true`);
    const pixels = [];
    for (const line of String(r.stdout || '').split('\n')) {
      const m = line.match(/^(\d+),0: \((\d+),(\d+),(\d+)\)/);
      if (m) pixels.push({ x: Number(m[1]), r: Number(m[2]), g: Number(m[3]), b: Number(m[4]) });
    }
    if (!pixels.length) {
      console.log('  [indicator] 未取到像素数据');
      return [];
    }
    // 取该行最右侧像素作为任务栏底色基准（该处无应用图标，为纯背景）
    const base = pixels[pixels.length - 1];
    const runs = [];
    let cur = null;
    for (const p of pixels) {
      const d = Math.max(Math.abs(p.r - base.r), Math.abs(p.g - base.g), Math.abs(p.b - base.b));
      if (d > 25) {
        if (!cur) cur = { from: p.x, to: p.x };
        else cur.to = p.x;
      } else {
        if (cur && cur.to - cur.from > 4) {
          const w = cur.to - cur.from + 1;
          // 指示条实测宽 13~14px；超出该范围的区段是图标本体或壁纸透出，需排除
          if (w >= 8 && w <= 24) runs.push({ from: cur.from, to: cur.to, width: w });
        }
        cur = null;
      }
    }
    if (cur && cur.to - cur.from > 4) {
      const w = cur.to - cur.from + 1;
      if (w >= 8 && w <= 24) runs.push({ from: cur.from, to: cur.to, width: w });
    }
    console.log(`  [indicator] 扫描行 y=${rowY}，检出指示条 ${runs.length} 段：${runs.map((s) => `x${s.from}~${s.to}(宽${s.width})`).join(' ')}`);
    return runs;
  }

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');

    // 前置1：记录原始主题，供 afterAll 恢复
    console.log('1. beforeAll: 记录当前全局主题，便于用例结束后恢复');
    originTheme = await getTheme(system);

    // 前置2：关闭所有已打开窗口，保证后续打开的每个应用都单独产生一个运行指示条
    console.log('2. beforeAll: 关闭所有已打开窗口，清理环境');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk '$2==0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null || true`);
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // 前置3：依次打开多个驻留应用，使应用区域出现多个已打开应用的运行指示条
    console.log('3. beforeAll: 依次打开驻留应用，构造多个已打开应用');
    for (const app of TARGET_APPS) {
      await system.exec(`${DISP} setsid nohup ${app} >/dev/null 2>&1 </dev/null & sleep 6; true`);
      console.log(`  [open] 已启动 ${app}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // 前置4：把鼠标移开，避免悬停底色干扰指示条测量
    console.log('4. beforeAll: 鼠标移开任务栏区域，避免悬停效果影响测量');
    await system.exec(`${DISP} xdotool mousemove 1280 800 || true`);
    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log('========== beforeAll 完成 ==========');
  });

  test(
    '1964699-步骤1：浅色主题下，应用区域已打开应用的运行指示条正常显示且大小一致',
    async ({ system, agent }) => {
      console.log('========== 步骤1：浅色主题下检查已打开应用的运行指示条 ==========');

      // 步骤1-1：切换为浅色主题，保证本步骤处于浅色环境
      console.log('步骤1-1：切换全局主题为浅色');
      await setTheme(system, 'custom.light');
      const themeNow = await getTheme(system);
      assert.assertEqual(themeNow, 'custom.light', '当前应已切换为浅色主题');

      // 步骤1-2：读取任务栏矩形，确认任务栏正常显示
      console.log('步骤1-2：读取任务栏矩形，确认任务栏正常显示');
      const rect = await getDockRect(system);
      assert.assertTrue(rect.top > 0, `任务栏应正常显示，实际 top=${rect.top}`);

      // 步骤1-3：视觉确认应用区域中已打开应用的图标与指示条显示正常
      console.log('步骤1-3：视觉确认应用区域图标与运行指示条显示正常');
      await agent.aiAssert('任务栏应用区域中，已打开应用的图标完整显示，图标下方可以看到表示运行状态的短横条指示');

      // 步骤1-4：像素扫描测出每一段运行指示条的尺寸
      console.log('步骤1-4：扫描任务栏底部像素行，测量各运行指示条宽度');
      const indicators = await measureIndicators(system, rect);
      assert.assertTrue(
        indicators.length >= TARGET_APPS.length,
        `应至少检出 ${TARGET_APPS.length} 段运行指示条，实际 ${indicators.length} 段`,
      );

      // 步骤1-5：核心断言——各指示条宽度一致（极差不超过容差）
      console.log('步骤1-5：断言各运行指示条大小一致');
      const widths = indicators.map((s) => s.width);
      const maxW = Math.max(...widths);
      const minW = Math.min(...widths);
      console.log(`  [assert] 指示条宽度集合 = ${widths.join(',')}，最大 ${maxW}，最小 ${minW}，极差 ${maxW - minW}`);
      assert.assertTrue(
        maxW - minW <= WIDTH_TOLERANCE,
        `各运行指示条宽度应一致（极差不超过 ${WIDTH_TOLERANCE}px），实际极差 ${maxW - minW}px`,
      );

      // 步骤1-6：指示条必须完整位于任务栏范围内，不越界
      console.log('步骤1-6：断言运行指示条不超出任务栏边界');
      const outOfDock = indicators.filter((s) => s.to > rect.x + rect.width || s.from < rect.x);
      assert.assertEqual(outOfDock.length, 0, '所有运行指示条都应完整位于任务栏范围内');

      console.log('[OK] 步骤1完成：浅色主题下运行指示条显示正常且大小一致');
    },
    600000,
    { tags: ['1964699', 'level1', 'dock'] },
  );

  test(
    '1964699-步骤2：深色主题下，应用区域已打开应用的运行指示条正常显示且大小一致',
    async ({ system, agent }) => {
      console.log('========== 步骤2：深色主题下检查已打开应用的运行指示条 ==========');

      // 步骤2-1：切换为深色主题
      console.log('步骤2-1：切换全局主题为深色');
      await setTheme(system, 'custom');
      const themeNow = await getTheme(system);
      assert.assertEqual(themeNow, 'custom', '当前应已切换为深色主题');

      // 步骤2-2：重新读取任务栏矩形，确认主题切换后任务栏仍正常显示
      console.log('步骤2-2：重新读取任务栏矩形，确认任务栏仍正常显示');
      const rect = await getDockRect(system);
      assert.assertTrue(rect.top > 0, `任务栏应正常显示，实际 top=${rect.top}`);

      // 步骤2-3：视觉确认深色主题下图标与指示条依然清晰可见
      console.log('步骤2-3：视觉确认深色主题下图标与运行指示条显示正常');
      await agent.aiAssert('任务栏在屏幕底部正常显示，应用区域中可以看到多个应用图标');

      // 步骤2-4：像素扫描测量深色主题下各指示条尺寸
      console.log('步骤2-4：扫描任务栏底部像素行，测量深色主题下各运行指示条宽度');
      const indicators = await measureIndicators(system, rect);
      assert.assertTrue(
        indicators.length >= TARGET_APPS.length,
        `应至少检出 ${TARGET_APPS.length} 段运行指示条，实际 ${indicators.length} 段`,
      );

      // 步骤2-5：核心断言——深色主题下各指示条宽度同样保持一致
      console.log('步骤2-5：断言深色主题下各运行指示条大小一致');
      const widths = indicators.map((s) => s.width);
      const maxW = Math.max(...widths);
      const minW = Math.min(...widths);
      console.log(`  [assert] 深色主题指示条宽度集合 = ${widths.join(',')}，最大 ${maxW}，最小 ${minW}，极差 ${maxW - minW}`);
      assert.assertTrue(
        maxW - minW <= WIDTH_TOLERANCE,
        `深色主题下各运行指示条宽度应一致（极差不超过 ${WIDTH_TOLERANCE}px），实际极差 ${maxW - minW}px`,
      );

      console.log('[OK] 步骤2完成：深色主题下运行指示条显示正常且大小一致');
    },
    600000,
    { tags: ['1964699', 'level1', 'dock'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');

    // 恢复1：关闭本用例打开的应用窗口
    console.log('1. afterAll: 关闭用例过程中打开的应用窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk '$2==0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null || true`);
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // 恢复2：还原用例执行前的全局主题
    console.log('2. afterAll: 恢复用例执行前的全局主题');
    if (originTheme) {
      await setTheme(system, originTheme);
    } else {
      console.log('  [theme] 未记录到原始主题，跳过恢复');
    }

    // 恢复3：回到桌面，保证任务栏处于正常显示状态
    console.log('3. afterAll: 回到桌面，恢复任务栏正常显示状态');
    await uos.showDesktop();
    await new Promise((resolve) => setTimeout(resolve, 1500));

    console.log('========== afterAll 完成，环境已恢复 ==========');
  });
});
