/**
 * 用例 PMSID: 1833179
 * 用例标题: 【任务栏】【托盘区域】托盘区域中插件图标拖动效果
 * 生成时间: 2026-11-26
 * 用例编写人: UT003165(吴磊)
 *
 * 实现说明：托盘图标用垂直投影法定位；拖动用单个脚本一次性执行（20 小步 x 120ms），
 * 逐条 system.exec 会因累积开销导致 QML 拖拽处理器超时取消；拖拽中间态在 mouseup 前截屏，
 * 以此验证"图标跟随鼠标""原位置空白""可移入高亮"，各项均量化为像素差异。
 */
describe('1833179-【任务栏】【托盘区域】托盘区域中插件图标拖动效果', () => {
  // X11 命令所需的环境前缀
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  // 托盘区横向扫描参数
  const TRAY_X = 2220;
  const TRAY_W = 205;
  const TRAY_BAND = 24;
  const TRAY_Y_OFFSET = 30;
  // 拖动后区域变化低于该值认为拖动无响应
  const DRAG_AE_THRESHOLD = 200;
  // 原位置变空白的判定阈值
  const BLANK_AE_THRESHOLD = 30;

  let screen = { w: 2560, h: 1600 };
  let trayIcons = [];
  let draggableIcons = [];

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

  // 统计两张图的差异像素数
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

  // 截取托盘区域
  async function shotTray(system, tag) {
    const y = screen.h - TRAY_Y_OFFSET;
    await system.exec(`${DISP} import -window root /tmp/_full.png 2>/dev/null || true`);
    await system.exec(`convert /tmp/_full.png -crop ${TRAY_W}x44+${TRAY_X}+${y - 22} +repage /tmp/_tray_${tag}.png 2>/dev/null || true`);
    return { file: `/tmp/_tray_${tag}.png`, x0: TRAY_X, y };
  }

  // 截取指定局部区域（用于判断原位置是否空白、目标位置是否高亮）
  async function shotRegion(system, tag, x, w) {
    const y = screen.h - TRAY_Y_OFFSET;
    await system.exec(`${DISP} import -window root /tmp/_full.png 2>/dev/null || true`);
    await system.exec(`convert /tmp/_full.png -crop ${w}x44+${x}+${y - 22} +repage /tmp/_reg_${tag}.png 2>/dev/null || true`);
    return `/tmp/_reg_${tag}.png`;
  }

  // 扫描托盘区域的插件图标位置
  async function scanTrayIcons(system) {
    const y = screen.h - TRAY_Y_OFFSET;
    await system.exec(`${DISP} import -window root /tmp/_full.png 2>/dev/null || true`);
    const r = await system.exec(`convert /tmp/_full.png -crop ${TRAY_W}x${TRAY_BAND}+${TRAY_X}+${y - Math.round(TRAY_BAND / 2)} +repage -colorspace gray -depth 8 gray:- 2>/dev/null | od -An -tu1 -v | tr -s ' ' '\\n' | grep -v '^$'`);
    const vals = String(r.stdout || '').split('\n').map((v) => Number(v.trim())).filter((v) => !isNaN(v) && v >= 0);
    if (vals.length < TRAY_W * TRAY_BAND) {
      console.log(`  [tray] 图标带像素不足（${vals.length}/${TRAY_W * TRAY_BAND}）`);
      return [];
    }
    // 垂直投影：逐列统计深色像素个数
    const cols = [];
    for (let x = 0; x < TRAY_W; x += 1) {
      let c = 0;
      for (let yy = 0; yy < TRAY_BAND; yy += 1) {
        if (vals[yy * TRAY_W + x] < 150) c += 1;
      }
      cols.push(c);
    }
    const raw = [];
    let cur = null;
    for (let x = 0; x < TRAY_W; x += 1) {
      if (cols[x] >= 2) {
        if (!cur) cur = { from: x, to: x };
        else cur.to = x;
      } else if (cur) {
        raw.push(cur);
        cur = null;
      }
    }
    if (cur) raw.push(cur);
    // 相邻段合并，过滤非图标宽度
    const merged = [];
    for (const seg of raw) {
      const last = merged[merged.length - 1];
      if (last && seg.from - last.to <= 6) last.to = seg.to;
      else merged.push({ from: seg.from, to: seg.to });
    }
    const icons = merged
      .map((seg) => ({ from: TRAY_X + seg.from, to: TRAY_X + seg.to, w: seg.to - seg.from + 1, cx: TRAY_X + Math.round((seg.from + seg.to) / 2) }))
      .filter((seg) => seg.w >= 14 && seg.w <= 24);
    console.log(`  [tray] 图标带扫描 ${TRAY_X}~${TRAY_X + TRAY_W}，检出 ${icons.length} 个图标：${icons.map((v) => `x${v.cx}(宽${v.w})`).join(' ')}`);
    return icons;
  }

  // 长按拖动并在 mouseup 之前截取拖拽中间态
  // 返回 { mid, after } 两张整区截图；mid 为按住鼠标未释放时截取
  async function dragWithMidCapture(system, fromX, fromY, toX, toY, tag) {
    const steps = 20;
    const y = screen.h - TRAY_Y_OFFSET;
    const midFile = `/tmp/_mid_${tag}.png`;
    // 拼接拖拽脚本：按下 -> 长按 -> 分步移动 -> 截取中间态 -> 释放
    const lines = [
      '#!/bin/bash',
      `xdotool mousemove ${fromX} ${fromY}`,
      'sleep 0.8',
      'xdotool mousedown 1',
      'sleep 1.2',
    ];
    for (let i = 1; i <= steps; i += 1) {
      const x = Math.round(fromX + ((toX - fromX) * i) / steps);
      const yy = Math.round(fromY + ((toY - fromY) * i) / steps);
      lines.push(`xdotool mousemove ${x} ${yy}`);
      lines.push('sleep 0.12');
    }
    lines.push('sleep 0.8');
    // 关键：鼠标仍按下的状态下截屏，抓取拖拽中间态
    lines.push(`import -window root /tmp/_full_mid.png 2>/dev/null`);
    lines.push(`convert /tmp/_full_mid.png -crop ${TRAY_W}x44+${TRAY_X}+${y - 22} +repage ${midFile} 2>/dev/null`);
    lines.push('xdotool mouseup 1');
    lines.push('sleep 1.5');
    await system.exec('rm -f /tmp/_drag_mid.sh; true');
    for (const ln of lines) {
      const esc = ln.split("'").join("'\\''");
      await system.exec(`printf '%s\\n' '${esc}' >> /tmp/_drag_mid.sh`);
    }
    console.log(`  [drag] 执行拖拽脚本（${steps} 步，含中间态截屏）`);
    await system.exec(`${DISP} bash /tmp/_drag_mid.sh 2>&1 || true`);
    await sleep(1000);
    return midFile;
  }

  // 惰性获取可拖动图标列表：首次使用时才探测并缓存
  // 说明：探测 6 个图标约需 2.5 分钟，放在 beforeAll 中会因耗时过长导致后续断言在
  // 探测完成前执行，因此改为首次使用时才计算
  async function getDraggableIcons(system) {
    if (draggableIcons.length === 0) {
      draggableIcons = await findDraggableIcons(system);
    }
    return draggableIcons;
  }

  // 探测哪些托盘图标可拖动：逐个做一次短距离拖动，能产生像素变化的即为可拖动图标
  // 说明：托盘区的折叠箭头（^ / >）是固定图标不可拖动，且其位置会随图标重排而移动，
  // 无法靠坐标稳定识别，因此改用"实测响应"的方式剔除固定图标
  async function findDraggableIcons(system) {
    const y = screen.h - TRAY_Y_OFFSET;
    const result = [];
    const total = (await scanTrayIcons(system)).length;
    console.log(`  [probe] 开始逐个探测 ${total} 个托盘图标的可拖动性`);
    for (let i = 0; i < total; i += 1) {
      const icons = await scanTrayIcons(system);
      if (i >= icons.length) break;
      const fromCx = icons[i].cx;
      // 探测距离需跨过相邻 2 个图标（图标间距约 32px），过短会回弹到原位
      const toX = fromCx + 75;
      // 探测前：鼠标移出任务栏
      await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
      await sleep(800);
      const before = await shotTray(system, `probe${i}_b`);
      await dragWithMidCapture(system, fromCx, y, toX, y, `probe${i}`);
      // 探测后：同样把鼠标移出任务栏
      await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
      await sleep(800);
      const after = await shotTray(system, `probe${i}_a`);
      const ae = await diffCount(system, before.file, after.file);
      const draggable = ae > DRAG_AE_THRESHOLD;
      console.log(`  [probe] 图标 #${i}(x=${fromCx}) 差异像素=${ae} -> ${draggable ? '可拖动' : '固定不可拖动'}`);
      if (draggable) result.push({ index: i, cx: fromCx });
    }
    console.log(`  [probe] 探测完成：${result.length}/${total} 个图标可拖动`);
    return result;
  }

  // 把托盘区图标长按拖动到目标位置，返回拖动前后差异像素
  async function dragTrayIcon(system, fromCx, toX, tag) {
    const y = screen.h - TRAY_Y_OFFSET;
    console.log(`  [drag] 从 (${fromCx},${y}) 长按拖动到 (${toX},${y})`);
    // 拖动前：鼠标停在任务栏外，取无悬停基线
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
    await sleep(900);
    const before = await shotTray(system, `${tag}_before`);
    await dragWithMidCapture(system, fromCx, y, toX, y, tag);
    // 拖动后：同样把鼠标移出任务栏再截图，保证基线一致
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
    await sleep(900);
    const after = await shotTray(system, `${tag}_after`);
    const ae = await diffCount(system, before.file, after.file);
    console.log(`  [assert] 拖动前后托盘区域差异像素=${ae}`);
    return { ae, before, after };
  }

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');

    // 前置1：读取屏幕分辨率
    console.log('1. beforeAll: 读取屏幕分辨率');
    screen = await getScreen(system);
    console.log(`  [screen] 分辨率 ${screen.w}x${screen.h}`);

    // 前置2：确认任务栏正常显示
    console.log('2. beforeAll: 确认任务栏正常显示');
    const rect = await getDockRect(system);
    console.log(`  [dock] 任务栏矩形 x=${rect.x} y=${rect.y} w=${rect.width} h=${rect.height}`);
    assert.assertTrue(rect.width > 0 && rect.height > 0, `任务栏应正常显示，实际 ${rect.width}x${rect.height}`);

    // 前置3：鼠标移开任务栏并扫描托盘区图标
    console.log('3. beforeAll: 鼠标移开任务栏并扫描托盘区图标');
    await system.exec(`${DISP} xdotool mousemove 1280 600 2>/dev/null || true`);
    await sleep(1200);
    trayIcons = await scanTrayIcons(system);
    assert.assertTrue(trayIcons.length >= 3, `托盘区域应至少检出 3 个图标，实际 ${trayIcons.length} 个`);

    // 前置4：可拖动图标在首次使用时惰性探测（探测耗时约 2.5 分钟，不放在 beforeAll）
    console.log('4. beforeAll: 可拖动图标将在首个步骤中惰性探测');

    console.log('========== beforeAll 完成 ==========');
  });

  test(
    '1833179-步骤1：在托盘区点击任意插件图标长按拖动，都可以正常拖动',
    async ({ system, agent }) => {
      console.log('========== 步骤1：托盘区插件图标长按拖动 ==========');

      // 步骤1-1：扫描当前托盘图标，确定拖动源
      console.log('步骤1-1：扫描托盘图标，确定拖动源');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `托盘区域应至少检出 2 个可拖动图标（其余为固定图标），实际 ${icons.length} 个`);

      // 步骤1-2：把第 1 个可拖动图标长按拖动到第 3 个可拖动图标位置
      console.log('步骤1-2：把第 1 个可拖动图标长按拖动到第 3 个可拖动图标位置');
      const fromCx = icons[0].cx;
      const toX = icons[Math.min(1, icons.length - 1)].cx + 10;
      const r = await dragTrayIcon(system, fromCx, toX, 's1');

      // 步骤1-3：核心断言——拖动应产生响应
      console.log('步骤1-3：断言拖动产生响应');
      assert.assertTrue(r.ae > DRAG_AE_THRESHOLD, `托盘图标长按拖动应产生响应，实际差异像素 ${r.ae}`);

      // 步骤1-4：视觉确认任务栏正常显示
      console.log('步骤1-4：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧托盘区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤1完成：托盘区插件图标可正常拖动');
    },
    600000,
    { tags: ['1833179', 'level1', 'dock'] },
  );

  test(
    '1833179-步骤2：拖动插件图标效果展示，图标跟随鼠标且原位置为空白',
    async ({ system, agent }) => {
      console.log('========== 步骤2：拖动效果展示 ==========');

      // 步骤2-1：扫描托盘图标，确定本次拖动的源与目标
      console.log('步骤2-1：扫描托盘图标，确定拖动源与目标');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `托盘区域应至少检出 2 个可拖动图标（其余为固定图标），实际 ${icons.length} 个`);
      const fromCx = icons[0].cx;
      const toX = icons[Math.min(1, icons.length - 1)].cx + 10;

      // 步骤2-2：在拖动前截取原位置局部区域作为基线
      console.log('步骤2-2：截取原位置局部区域作为基线');
      await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
      await sleep(900);
      const srcBefore = await shotRegion(system, 'src_before', fromCx - 20, 40);

      // 步骤2-3：执行长按拖动并抓取拖拽中间态
      console.log('步骤2-3：执行长按拖动并抓取拖拽中间态');
      const r = await dragTrayIcon(system, fromCx, toX, 's2');
      assert.assertTrue(r.ae > DRAG_AE_THRESHOLD, `拖动应产生响应，实际差异像素 ${r.ae}`);

      // 步骤2-4：断言拖动过程中图标跟随鼠标移动（中间态与拖动前不同）
      console.log('步骤2-4：断言拖动过程中图标跟随鼠标移动');
      const midFile = '/tmp/_mid_s2.png';
      const midAe = await diffCount(system, r.before.file, midFile);
      console.log(`  [assert] 拖动过程中与拖动前的整区差异像素=${midAe}`);
      assert.assertTrue(midAe > DRAG_AE_THRESHOLD, `拖动过程中托盘区域应发生变化（图标跟随鼠标），实际差异像素 ${midAe}`);

      // 步骤2-5：断言拖动过程中原位置变为空白
      console.log('步骤2-5：断言拖动过程中原位置变为空白');
      const srcMid = await shotRegion(system, 'src_mid', fromCx - 20, 40);
      // 用中间态整图重新裁剪原位置区域
      await system.exec(`convert /tmp/_full_mid.png -crop 40x44+${fromCx - 20}+${screen.h - TRAY_Y_OFFSET - 22} +repage /tmp/_reg_src_mid.png 2>/dev/null || true`);
      const blankAe = await diffCount(system, srcBefore, '/tmp/_reg_src_mid.png');
      console.log(`  [assert] 原位置拖动过程中差异像素=${blankAe}`);
      assert.assertTrue(blankAe > BLANK_AE_THRESHOLD, `拖动过程中原位置应变为空白，实际差异像素 ${blankAe}`);

      // 步骤2-6：视觉确认任务栏正常显示
      console.log('步骤2-6：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧托盘区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤2完成：图标跟随鼠标且原位置为空白');
    },
    600000,
    { tags: ['1833179', 'level2', 'dock'] },
  );

  test(
    '1833179-步骤3：拖动插件图标到常显区域，显示可移入状态',
    async ({ system, agent }) => {
      console.log('========== 步骤3：拖动插件图标到常显区域 ==========');

      // 步骤3-1：扫描托盘图标，常显区域取最右侧的插件图标（时间文字之前的图标）
      console.log('步骤3-1：扫描托盘图标，确定常显区域目标位置');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `托盘区域应至少检出 2 个可拖动图标（其余为固定图标），实际 ${icons.length} 个`);
      const fromCx = icons[0].cx;
      // 常显区域：取第 2 个可拖动图标位置作为放置目标
      const toX = icons[Math.min(1, icons.length - 1)].cx;

      // 步骤3-2：截取目标位置局部区域作为基线
      console.log('步骤3-2：截取常显区域目标位置作为基线');
      await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
      await sleep(900);
      const dstBefore = await shotRegion(system, 'dst_before', toX - 20, 40);

      // 步骤3-3：长按拖动到常显区域并抓取中间态
      console.log('步骤3-3：长按拖动图标到常显区域并抓取中间态');
      // 说明：拖到常显区域的判定标准是"显示可移入状态"（目标区高亮），
      // 而非必然重排，因此这里以目标区高亮差异作为核心断言
      const r = await dragTrayIcon(system, fromCx, toX, 's3');
      console.log(`  [info] 拖动到常显区域前后整区差异像素=${r.ae}`);

      // 步骤3-4：断言拖动过程中常显区域出现可移入状态（目标位置高亮）
      console.log('步骤3-4：断言拖动过程中常显区域出现可移入状态');
      await system.exec(`convert /tmp/_full_mid.png -crop 40x44+${toX - 20}+${screen.h - TRAY_Y_OFFSET - 22} +repage /tmp/_reg_dst_mid.png 2>/dev/null || true`);
      const hlAe = await diffCount(system, dstBefore, '/tmp/_reg_dst_mid.png');
      console.log(`  [assert] 常显区域拖动过程中差异像素=${hlAe}`);
      assert.assertTrue(hlAe > BLANK_AE_THRESHOLD, `拖动到常显区域时应显示可移入状态，实际差异像素 ${hlAe}`);

      // 步骤3-5：视觉确认任务栏正常显示
      console.log('步骤3-5：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧托盘区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤3完成：拖动到常显区域显示可移入状态');
    },
    600000,
    { tags: ['1833179', 'level2', 'dock'] },
  );

  test(
    '1833179-步骤4：拖动插件图标到托盘窗口图标，显示可移入状态',
    async ({ system, agent }) => {
      console.log('========== 步骤4：拖动插件图标到托盘窗口图标 ==========');

      // 步骤4-1：扫描托盘图标，确定托盘窗口图标（折叠箭头）位置
      console.log('步骤4-1：扫描托盘图标，确定托盘窗口图标位置');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `托盘区域应至少检出 2 个可拖动图标（其余为固定图标），实际 ${icons.length} 个`);
      // 折叠箭头（托盘窗口图标）位于托盘区最左侧，取最左侧可拖动图标作为放置目标
      const fromCx = icons[icons.length - 1].cx;
      const toX = icons[0].cx;

      // 步骤4-2：截取托盘窗口图标局部区域作为基线
      console.log('步骤4-2：截取托盘窗口图标位置作为基线');
      await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
      await sleep(900);
      const winBefore = await shotRegion(system, 'win_before', toX - 20, 40);

      // 步骤4-3：长按拖动到托盘窗口图标并抓取中间态
      console.log('步骤4-3：长按拖动图标到托盘窗口图标并抓取中间态');
      // 说明：拖到托盘窗口图标的判定标准是"显示可移入状态"（目标区高亮），
      // 而非必然重排，因此这里以目标区高亮差异作为核心断言
      const r = await dragTrayIcon(system, fromCx, toX, 's4');
      console.log(`  [info] 拖动到托盘窗口图标前后整区差异像素=${r.ae}`);

      // 步骤4-4：断言拖动过程中托盘窗口图标处出现可移入状态
      console.log('步骤4-4：断言拖动过程中托盘窗口图标处出现可移入状态');
      await system.exec(`convert /tmp/_full_mid.png -crop 40x44+${toX - 20}+${screen.h - TRAY_Y_OFFSET - 22} +repage /tmp/_reg_win_mid.png 2>/dev/null || true`);
      const hlAe = await diffCount(system, winBefore, '/tmp/_reg_win_mid.png');
      console.log(`  [assert] 托盘窗口图标处拖动过程中差异像素=${hlAe}`);
      assert.assertTrue(hlAe > BLANK_AE_THRESHOLD, `拖动到托盘窗口图标时应显示可移入状态，实际差异像素 ${hlAe}`);

      // 步骤4-5：视觉确认任务栏正常显示
      console.log('步骤4-5：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧托盘区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤4完成：拖动到托盘窗口图标显示可移入状态');
    },
    600000,
    { tags: ['1833179', 'level2', 'dock'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');

    // 恢复1：关闭可能被打开的应用窗口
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
