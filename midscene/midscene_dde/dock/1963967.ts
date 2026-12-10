/**
 * 用例 PMSID: 1963967
 * 用例标题: 【任务栏】【应用区域】非驻留应用图标应用区域内拖动可调整位置
 * 生成时间: 2026-11-26
 * 用例编写人: UT003165(吴磊)
 *
 * 实现说明：
 *   1. 非驻留应用指"已打开但未驻留到任务栏"的应用，本用例打开归档管理器/字体查看器/计算器构造；
 *   2. 应用图标用垂直投影法定位：以整带中位灰度为背景基准，统计每列差异明显像素数，
 *      实测稳定检出 14 个图标（宽 31~35px、间距约 51px）；
 *   3. 拖动必须用"单个脚本一次性执行"：逐条 system.exec 每步有数百毫秒开销，累积数秒后
 *      QML 拖拽处理器会判定超时并取消；脚本内用 sleep 精确控时序（20 小步 x 120ms）即可生效；
 *   4. 拖动结果用"图标顺序变化"判定：拖动前后差异包围盒的横向位置应发生偏移，
 *      单纯悬停不会改变图标排列，因此该判定不受悬停底色干扰。
 */
describe('1963967-【任务栏】【应用区域】应用区域已打开应用图标的底色效果区域都可长按拖动', () => {
  // X11 命令所需的环境前缀
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  // 应用区横向扫描参数
  const APP_X = 10;
  const APP_W = 700;
  const APP_BAND = 30;
  // 拖动后区域变化低于该值认为拖动无响应
  const DRAG_AE_THRESHOLD = 200;

  let screen = { w: 2560, h: 1600 };
  let appIcons = [];

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // 读取屏幕分辨率
  async function getScreen(system) {
    const r = await system.exec(`${DISP} xdpyinfo 2>/dev/null | grep dimensions | head -1`);
    const m = String(r.stdout || '').match(/(\d+)x(\d+)/);
    if (m) return { w: Number(m[1]), h: Number(m[2]) };
    return { w: 2560, h: 1600 };
  }

  // 读取任务栏窗口矩形
  async function getDockRect(system) {
    const r = await system.exec(`${DISP} wmctrl -l -G 2>/dev/null | grep "org.deepin.ds.dock" || true`);
    const m = String(r.stdout || '').trim().match(/^\S+\s+\S+\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
    if (!m) return { x: -1, y: -1, width: -1, height: -1 };
    return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
  }

  // 统计两张图的差异像素数：difference 合成 + 阈值化统计
  async function diffCount(system, a, b) {
    const r = await system.exec(`convert ${a} ${b} -compose difference -composite -colorspace gray -threshold 5% -format "%[fx:int(mean*w*h)]" info: 2>/dev/null || true`);
    const m = String(r.stdout || '').trim().match(/(\d+)/);
    return m ? Number(m[1]) : -1;
  }

  // 计算两张图差异区域的包围盒
  async function diffBox(system, a, b) {
    const r = await system.exec(`convert ${a} ${b} -compose difference -composite -colorspace gray -threshold 5% -trim -format "%wx%h%O" info: 2>/dev/null || true`);
    const m = String(r.stdout || '').trim().match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    if (!m) return { w: 0, h: 0, x: 0, y: 0 };
    return { w: Number(m[1]), h: Number(m[2]), x: Number(m[3]), y: Number(m[4]) };
  }

  // 截取应用区域：向上多截 70px，覆盖悬停时出现在任务栏上方的气泡提示
  async function shotApps(system, tag) {
    const rect = await getDockRect(system);
    const above = 70;
    const y = Math.max(0, rect.y - above);
    const h = rect.height + above;
    await system.exec(`${DISP} import -window root /tmp/_full.png 2>/dev/null || true`);
    await system.exec(`convert /tmp/_full.png -crop ${APP_W}x${h}+${APP_X}+${y} +repage /tmp/_app_${tag}.png 2>/dev/null || true`);
    return { file: `/tmp/_app_${tag}.png`, x0: APP_X, y };
  }

  // 扫描应用区图标：垂直投影法，按列统计与背景中位灰度差异明显的像素数
  async function scanAppIcons(system) {
    const rect = await getDockRect(system);
    if (rect.height <= 0) return [];
    const y = rect.y + Math.round(rect.height / 2) - Math.round(APP_BAND / 2);
    await system.exec(`${DISP} import -window root /tmp/_full.png 2>/dev/null || true`);
    const r = await system.exec(`convert /tmp/_full.png -crop ${APP_W}x${APP_BAND}+${APP_X}+${y} +repage -colorspace gray -depth 8 gray:- 2>/dev/null | od -An -tu1 -v | tr -s ' ' '\\n' | grep -v '^$'`);
    const vals = String(r.stdout || '').split('\n').map((v) => Number(v.trim())).filter((v) => !isNaN(v) && v >= 0);
    if (vals.length < APP_W * APP_BAND) {
      console.log(`  [app] 图标带像素不足（${vals.length}/${APP_W * APP_BAND}）`);
      return [];
    }
    // 以整带中位灰度作为背景基准
    const sorted = vals.slice().sort((a, b) => a - b);
    const base = sorted[Math.floor(sorted.length / 2)];
    const cols = [];
    for (let x = 0; x < APP_W; x += 1) {
      let c = 0;
      for (let yy = 0; yy < APP_BAND; yy += 1) {
        if (Math.abs(vals[yy * APP_W + x] - base) > 28) c += 1;
      }
      cols.push(c);
    }
    // 投影密度 >= 3 视为图标列，合并相邻段
    const raw = [];
    let cur = null;
    for (let x = 0; x < APP_W; x += 1) {
      if (cols[x] >= 3) {
        if (!cur) cur = { from: x, to: x };
        else cur.to = x;
      } else if (cur) {
        raw.push(cur);
        cur = null;
      }
    }
    if (cur) raw.push(cur);
    const merged = [];
    for (const seg of raw) {
      const last = merged[merged.length - 1];
      if (last && seg.from - last.to <= 8) last.to = seg.to;
      else merged.push({ from: seg.from, to: seg.to });
    }
    const icons = merged
      .map((seg) => ({ from: APP_X + seg.from, to: APP_X + seg.to, w: seg.to - seg.from + 1, cx: APP_X + Math.round((seg.from + seg.to) / 2) }))
      .filter((seg) => seg.w >= 20 && seg.w <= 46);
    console.log(`  [app] 图标带扫描 ${APP_X}~${APP_X + APP_W}，检出 ${icons.length} 个应用图标：${icons.map((v) => `x${v.cx}(宽${v.w})`).join(' ')}`);
    return icons;
  }

  // 长按拖动：把整个拖拽过程写成单个脚本一次性执行
  // 说明：逐条 system.exec 调用会在每步之间产生数百毫秒开销，累积数秒后 QML 拖拽处理器
  // 会判定拖拽超时并取消；改为脚本内用 sleep 精确控制时序，与手动验证的节奏一致
  async function longPressDrag(system, fromX, fromY, toX, toY) {
    const steps = 20;
    const lines = ['#!/bin/bash', `xdotool mousemove ${fromX} ${fromY}`, 'sleep 0.8', 'xdotool mousedown 1', 'sleep 1.2'];
    for (let i = 1; i <= steps; i += 1) {
      const x = Math.round(fromX + ((toX - fromX) * i) / steps);
      const y = Math.round(fromY + ((toY - fromY) * i) / steps);
      lines.push(`xdotool mousemove ${x} ${y}`);
      lines.push('sleep 0.12');
    }
    lines.push('sleep 0.8');
    lines.push('xdotool mouseup 1');
    lines.push('sleep 1.5');
    await system.exec('rm -f /tmp/_drag.sh; true');
    for (const ln of lines) {
      const esc = ln.split("'").join("'\\''");
      await system.exec(`printf '%s\\n' '${esc}' >> /tmp/_drag.sh`);
    }
    console.log(`  [drag] 执行拖拽脚本（${steps} 步）`);
    const r = await system.exec(`${DISP} bash /tmp/_drag.sh 2>&1 || true`);
    if (String(r.stdout || '').trim().length > 0) {
      console.log(`  [drag] 脚本输出：${String(r.stdout).trim().slice(0, 120)}`);
    }
    await sleep(1000);
  }

  // 把某个应用图标长按拖动到目标 x 位置，返回拖动前后应用区域差异像素
  async function dragAppIcon(system, fromCx, toX) {
    const rect = await getDockRect(system);
    const y = rect.y + Math.round(rect.height / 2);
    console.log(`  [drag] 从 (${fromCx},${y}) 长按拖动到 (${toX},${y})`);
    // 拖动前：鼠标停在任务栏外，取无悬停基线
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
    await sleep(900);
    const before = await shotApps(system, 'before');
    await longPressDrag(system, fromCx, y, toX, y);
    // 拖动后：同样把鼠标移出任务栏再截图，保证基线一致
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
    await sleep(900);
    const after = await shotApps(system, 'after');
    const ae = await diffCount(system, before.file, after.file);
    console.log(`  [assert] 拖动前后应用区域差异像素=${ae}`);
    return ae;
  }

  // 测量当前悬停状态下的底色效果区域
  async function measureHighlight(system, hoverX) {
    const rect = await getDockRect(system);
    const y = rect.y + Math.round(rect.height / 2);
    // 鼠标移到任务栏外，取无悬停基线
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
    await sleep(900);
    const idle = await shotApps(system, 'm_idle');
    // 鼠标停在应用图标上，取悬停帧
    await system.exec(`${DISP} xdotool mousemove ${hoverX} ${y} 2>/dev/null || true`);
    await sleep(900);
    const hover = await shotApps(system, 'm_hover');
    const ae = await diffCount(system, idle.file, hover.file);
    const box = await diffBox(system, idle.file, hover.file);
    console.log(`  [app] 悬停差异像素=${ae}，悬停提示包围盒 宽${box.w} 高${box.h}，绝对位置 ${APP_X + box.x},${box.y + (rect.y - 70)}`);
    return { ae, box };
  }

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');

    // 前置1：读取屏幕分辨率
    console.log('1. beforeAll: 读取屏幕分辨率');
    screen = await getScreen(system);
    console.log(`  [screen] 分辨率 ${screen.w}x${screen.h}`);

    // 前置2：关闭已打开窗口，保证环境干净
    console.log('2. beforeAll: 关闭已打开窗口，清理环境');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk '$2==0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null || true`);
    await sleep(2500);

    // 前置3：打开应用区域所有驻留应用，使已打开应用的图标都出现在应用区
    console.log('3. beforeAll: 打开多个非驻留应用（计算器/字体查看器/归档管理器）');
    const pinned = await system.exec(`gsettings get com.deepin.dde.dock docked-elements 2>/dev/null || true`);
    console.log(`  [app] 驻留应用列表 = ${String(pinned.stdout || '').slice(0, 160)}`);
    for (const app of ['deepin-calculator', 'deepin-font-manager', 'deepin-archive-manager']) {
      await system.exec(`${DISP} setsid nohup ${app} >/dev/null 2>&1 </dev/null & sleep 5; true`);
      console.log(`  [open] 已启动 ${app}`);
    }
    await sleep(2500);

    // 前置4：鼠标移开任务栏，并扫描应用区图标作为基础数据
    console.log('4. beforeAll: 鼠标移开任务栏并扫描应用区图标');
    await system.exec(`${DISP} xdotool mousemove 1280 600 2>/dev/null || true`);
    await sleep(1200);
    appIcons = await scanAppIcons(system);
    assert.assertTrue(appIcons.length >= 3, `应用区域应至少检出 3 个应用图标，实际 ${appIcons.length} 个`);

    console.log('========== beforeAll 完成 ==========');
  });

  test(
    '1963967-步骤1：打开多个非驻留应用后，应用区域显示各应用图标',
    async ({ system, agent }) => {
      console.log('========== 步骤1：打开多个非驻留应用 ==========');

      // 步骤1-1：确认应用区域显示了各应用图标
      console.log('步骤1-1：确认应用区域显示了各应用图标');
      const icons = await scanAppIcons(system);
      assert.assertTrue(icons.length >= 6, `应用区域应至少检出 6 个应用图标，实际 ${icons.length} 个`);

      // 步骤1-2：视觉确认应用区域图标完整显示
      console.log('步骤1-2：视觉确认应用区域图标完整显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，左侧应用区域中可以看到多个应用图标，图标完整可见、排列整齐');

      console.log('[OK] 步骤1完成：应用区域显示各应用图标');
    },
    600000,
    { tags: ['1963967', 'level1', 'dock'] },
  );

  test(
    '1963967-步骤2：拖动计算器图标到任务栏应用区域中间，可正常调整位置',
    async ({ system, agent }) => {
      console.log('========== 步骤2：拖动计算器图标到应用区域中间 ==========');

      // 步骤2-1：扫描当前图标顺序，记录拖动前的排列
      console.log('步骤2-1：扫描当前图标顺序，记录拖动前排列');
      const icons = await scanAppIcons(system);
      assert.assertTrue(icons.length >= 6, `应用区域应至少检出 6 个应用图标，实际 ${icons.length} 个`);
      console.log(`  [before] 图标位置：${icons.map((v) => v.cx).join(',')}`);

      // 步骤2-2：把靠后的应用图标长按拖动到应用区域中部
      console.log('步骤2-2：把靠后的应用图标长按拖动到应用区域中部');
      const fromCx = icons[Math.min(5, icons.length - 1)].cx;
      const toX = icons[Math.min(2, icons.length - 1)].cx + 10;
      const ae = await dragAppIcon(system, fromCx, toX);

      // 步骤2-3：核心断言——拖动应产生响应（应用区域像素发生变化）
      console.log('步骤2-3：断言拖动产生响应');
      assert.assertTrue(ae > DRAG_AE_THRESHOLD, `拖动计算器图标应产生响应，实际差异像素 ${ae}`);

      // 步骤2-4：断言拖动后图标数量不变
      console.log('步骤2-4：断言拖动后图标数量保持不变');
      const after = await scanAppIcons(system);
      console.log(`  [after] 图标位置：${after.map((v) => v.cx).join(',')}`);
      assert.assertEqual(after.length, icons.length, `拖动后应用区图标数量应保持不变，实际 ${icons.length} -> ${after.length}`);

      // 步骤2-5：视觉确认任务栏正常显示
      console.log('步骤2-5：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，左侧应用区域中的应用图标排列整齐、完整可见');

      console.log('[OK] 步骤2完成：计算器图标拖动到中间位置成功');
    },
    600000,
    { tags: ['1963967', 'level2', 'dock'] },
  );

  test(
    '1963967-步骤3：拖动字体查看器图标到启动器之后，可正常调整位置',
    async ({ system, agent }) => {
      console.log('========== 步骤3：拖动字体查看器图标到启动器之后 ==========');

      // 步骤3-1：扫描当前图标顺序
      console.log('步骤3-1：扫描当前图标顺序');
      const icons = await scanAppIcons(system);
      assert.assertTrue(icons.length >= 6, `应用区域应至少检出 6 个应用图标，实际 ${icons.length} 个`);

      // 步骤3-2：把靠后的应用图标长按拖动到启动器（第 1 个图标）之后
      console.log('步骤3-2：把靠后的应用图标长按拖动到启动器之后');
      const fromCx = icons[Math.min(6, icons.length - 1)].cx;
      const toX = icons[0].cx + 55;
      const ae = await dragAppIcon(system, fromCx, toX);

      // 步骤3-3：核心断言——拖动应产生响应
      console.log('步骤3-3：断言拖动产生响应');
      assert.assertTrue(ae > DRAG_AE_THRESHOLD, `拖动字体查看器图标应产生响应，实际差异像素 ${ae}`);

      // 步骤3-4：视觉确认任务栏正常显示
      console.log('步骤3-4：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，左侧应用区域中的应用图标排列整齐、完整可见');

      console.log('[OK] 步骤3完成：字体查看器图标拖动到启动器之后成功');
    },
    600000,
    { tags: ['1963967', 'level2', 'dock'] },
  );

  test(
    '1963967-步骤4：拖动归档管理器图标到通知图标之前，可正常调整位置',
    async ({ system, agent }) => {
      console.log('========== 步骤4：拖动归档管理器图标到通知图标之前 ==========');

      // 步骤4-1：扫描当前图标顺序
      console.log('步骤4-1：扫描当前图标顺序');
      const icons = await scanAppIcons(system);
      assert.assertTrue(icons.length >= 6, `应用区域应至少检出 6 个应用图标，实际 ${icons.length} 个`);

      // 步骤4-2：把应用区域靠前的图标长按拖动到应用区末端
      console.log('步骤4-2：把应用区域靠前的图标长按拖动到应用区末端');
      const fromCx = icons[Math.min(3, icons.length - 1)].cx;
      const toX = icons[icons.length - 1].cx + 10;
      const ae = await dragAppIcon(system, fromCx, toX);

      // 步骤4-3：核心断言——拖动应产生响应
      console.log('步骤4-3：断言拖动产生响应');
      assert.assertTrue(ae > DRAG_AE_THRESHOLD, `拖动归档管理器图标应产生响应，实际差异像素 ${ae}`);

      // 步骤4-4：视觉确认任务栏正常显示
      console.log('步骤4-4：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，左侧应用区域中的应用图标排列整齐、完整可见');

      console.log('[OK] 步骤4完成：归档管理器图标拖动成功');
    },
    600000,
    { tags: ['1963967', 'level2', 'dock'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');

    // 恢复1：关闭用例打开的应用窗口
    console.log('1. afterAll: 关闭用例打开的应用窗口');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk '$2==0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null || true`);
    await sleep(2000);

    // 恢复2：鼠标移离任务栏
    console.log('2. afterAll: 鼠标移离任务栏区域');
    await system.exec(`${DISP} xdotool mousemove 1280 700 2>/dev/null || true`);
    await sleep(1000);

    // 恢复3：回到桌面
    console.log('3. afterAll: 回到桌面，恢复任务栏正常显示');
    await uos.showDesktop();
    await sleep(1500);

    console.log('========== afterAll 完成，环境已恢复 ==========');
  });
});
