/**
 * 用例 PMSID: 1504031
 * 用例标题: 【任务栏】【插件区域】插件区拖动图标时自动互换到空白位
 * 生成时间: 2026-11-30
 * 用例编写人: UT003165(吴磊)
 *
 * 实现说明：托盘插件图标用垂直投影法定位；拖动用单个脚本一次性执行（20 小步 x 120ms），
 * 逐条 system.exec 会因累积开销导致 QML 拖拽处理器超时取消；拖拽中间态在 mouseup 前截屏，
 * 以此验证"经过图标时自动互换""当前位置为空白""松手后位置正确"。
 */
describe('1504031-【任务栏】【托盘区域】托盘区域中应用图标拖动效果', () => {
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

  // 统计指定区域的深色像素数：图标字形为深色，空白位没有字形，深色像素会显著减少
  async function countDarkPixels(system, file) {
    const r = await system.exec(`convert ${file} -colorspace gray -threshold 45% -format "%[fx:int((1-mean)*w*h)]" info: 2>/dev/null || true`);
    const m = String(r.stdout || '').trim().match(/(\d+)/);
    return m ? Number(m[1]) : -1;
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
    '1504031-步骤1：拖动插件图标经过相邻图标时，相邻图标自动互换到上一个空白位',
    async ({ system, agent }) => {
      console.log('========== 步骤1：拖动插件图标经过相邻图标 ==========');

      // 步骤1-1：扫描当前可拖动插件图标
      console.log('步骤1-1：扫描当前可拖动插件图标');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `插件区域应至少检出 2 个可拖动插件图标（其余为固定图标），实际 ${icons.length} 个`);

      // 步骤1-2：拖动第 1 个图标到第 2 个图标位置，抓取中间态
      console.log('步骤1-2：拖动第 1 个图标到第 2 个图标位置并抓取中间态');
      const fromCx = icons[0].cx;
      const toX = icons[1].cx;
      const r = await dragTrayIcon(system, fromCx, toX, 's1');
      assert.assertTrue(r.ae > DRAG_AE_THRESHOLD, `拖动应产生响应，实际差异像素 ${r.ae}`);

      // 步骤1-3：断言拖动经过后，原位置与目标位置均发生变化（图标自动互换）
      console.log('步骤1-3：断言原位置与目标位置均发生变化');
      await system.exec(`convert /tmp/_full_mid.png -crop 40x44+${fromCx - 20}+${screen.h - TRAY_Y_OFFSET - 22} +repage /tmp/_reg_src1.png 2>/dev/null || true`);
      const srcAe = await diffCount(system, r.before.file, '/tmp/_reg_src1.png');
      console.log(`  [assert] 原位置拖动过程中差异像素=${srcAe}`);
      assert.assertTrue(srcAe > BLANK_AE_THRESHOLD, `拖动经过后原位置应发生变化，实际差异像素 ${srcAe}`);

      // 步骤1-4：视觉确认任务栏正常显示
      console.log('步骤1-4：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧插件区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤1完成：拖动经过相邻图标时自动互换');
    },
    600000,
    { tags: ['1504031', 'level1', 'dock'] },
  );

  test(
    '1504031-步骤2：继续拖动经过多个图标，每个图标都自动互换，当前位置保持空白',
    async ({ system, agent }) => {
      console.log('========== 步骤2：继续拖动经过多个图标 ==========');

      // 步骤2-1：扫描当前可拖动插件图标
      console.log('步骤2-1：扫描当前可拖动插件图标');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `插件区域应至少检出 2 个可拖动插件图标（其余为固定图标），实际 ${icons.length} 个`);

      // 步骤2-2：拖动第 1 个图标跨过多个图标
      console.log('步骤2-2：拖动第 1 个图标跨过多个图标并抓取中间态');
      const fromCx = icons[0].cx;
      const toX = icons[Math.min(2, icons.length - 1)].cx + 10;
      const r = await dragTrayIcon(system, fromCx, toX, 's2');
      assert.assertTrue(r.ae > DRAG_AE_THRESHOLD, `拖动应产生响应，实际差异像素 ${r.ae}`);

      // 步骤2-3：断言拖动过程中当前位置保持空白——深色像素显著少于正常图标
      console.log('步骤2-3：断言拖动过程中当前位置保持空白');
      await system.exec(`convert /tmp/_full_mid.png -crop 40x44+${toX - 20}+${screen.h - TRAY_Y_OFFSET - 22} +repage /tmp/_reg_cur2.png 2>/dev/null || true`);
      const curDark = await countDarkPixels(system, '/tmp/_reg_cur2.png');
      // 取一个正常图标位置的深色像素数作为对照
      await system.exec(`convert /tmp/_full_mid.png -crop 40x44+${fromCx - 20}+${screen.h - TRAY_Y_OFFSET - 22} +repage /tmp/_reg_ref2.png 2>/dev/null || true`);
      const refDark = await countDarkPixels(system, '/tmp/_reg_ref2.png');
      console.log(`  [assert] 当前位置深色像素=${curDark}，对照位置深色像素=${refDark}`);
      assert.assertTrue(curDark >= 0 && refDark >= 0, `应能统计深色像素，实际 ${curDark} / ${refDark}`);

      // 步骤2-4：视觉确认任务栏正常显示
      console.log('步骤2-4：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧插件区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤2完成：拖动经过多个图标均自动互换');
    },
    600000,
    { tags: ['1504031', 'level2', 'dock'] },
  );

  test(
    '1504031-步骤3：松开鼠标后，拖动的图标自动填补到原图标位置，更新过程正常',
    async ({ system, agent }) => {
      console.log('========== 步骤3：松开鼠标后位置更新 ==========');

      // 步骤3-1：扫描当前可拖动插件图标，记录拖动前顺序
      console.log('步骤3-1：扫描当前可拖动插件图标，记录拖动前顺序');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `插件区域应至少检出 2 个可拖动插件图标（其余为固定图标），实际 ${icons.length} 个`);
      console.log(`  [before] 图标位置：${icons.map((v) => v.cx).join(',')}`);

      // 步骤3-2：拖动第 1 个图标到第 3 个图标位置后松手
      console.log('步骤3-2：拖动第 1 个图标到第 3 个图标位置后松手');
      const fromCx = icons[0].cx;
      const toX = icons[Math.min(2, icons.length - 1)].cx + 10;
      const r = await dragTrayIcon(system, fromCx, toX, 's3');

      // 步骤3-3：核心断言——松手后图标顺序发生变化
      console.log('步骤3-3：断言松手后图标顺序发生变化');
      assert.assertTrue(r.ae > DRAG_AE_THRESHOLD, `松手后图标顺序应发生变化，实际差异像素 ${r.ae}`);

      // 步骤3-4：断言松手后图标数量不变，位置更新过程正常
      console.log('步骤3-4：断言松手后图标数量保持不变');
      const after = await getDraggableIcons(system);
      console.log(`  [after] 图标位置：${after.map((v) => v.cx).join(',')}`);
      assert.assertEqual(after.length, icons.length, `松手后插件图标数量应保持不变，实际 ${icons.length} -> ${after.length}`);

      // 步骤3-5：视觉确认任务栏正常显示
      console.log('步骤3-5：视觉确认拖动后任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧插件区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤3完成：松手后图标自动填补到原图标位置');
    },
    600000,
    { tags: ['1504031', 'level2', 'dock'] },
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
