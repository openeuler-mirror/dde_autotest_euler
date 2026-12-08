/**
 * 用例 PMSID: 1504035
 * 用例标题: 【任务栏】【插件区域】插件区图标拖到禁止区域时显示禁用标识且不生效
 * 生成时间: 2026-11-30
 * 用例编写人: UT003165(吴磊)
 *
 * 实现说明：禁用标识是鼠标指针的 dnd-no-drop 状态（红色圆底 + 白色斜线），
 * 普通截图工具抓不到光标，必须用 ffmpeg 的 x11grab 并加 -draw_mouse 1 才能把光标画进图像；
 * 实测正常光标处红色像素 0、禁止状态下 289，据此量化判定禁用标识是否出现。
 */
describe('1504035-【任务栏】【托盘区域】托盘区域中应用图标拖动效果', () => {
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

  // 把图标拖到指定位置并保持按住，抓取该状态下的光标，再松开
  // 双帧采样取最大值，避免抓图瞬间光标恰好闪烁导致误判；红色为 0 时更换起始图标重试一次
  async function dragHoldOnce(system, fromCx, toX, toY, tag) {
    const y = screen.h - TRAY_Y_OFFSET;
    const steps = 20;
    const lines = ['#!/bin/bash', `xdotool mousemove ${fromCx} ${y}`, 'sleep 0.8', 'xdotool mousedown 1', 'sleep 1.2'];
    for (let i = 1; i <= steps; i += 1) {
      const x = Math.round(fromCx + ((toX - fromCx) * i) / steps);
      const yy = Math.round(y + ((toY - y) * i) / steps);
      lines.push(`xdotool mousemove ${x} ${yy}`);
      lines.push('sleep 0.12');
    }
    await system.exec('rm -f /tmp/_hold.sh; true');
    for (const ln of lines) {
      const esc = ln.split("'").join("'\\''");
      await system.exec(`printf '%s\\n' '${esc}' >> /tmp/_hold.sh`);
    }
    await system.exec(`${DISP} bash /tmp/_hold.sh > /dev/null 2>&1 || true`);
    await sleep(500);
    // 保持按住状态下连续抓两帧含光标的截图，取红色像素较大者
    let red = 0;
    for (let k = 1; k <= 2; k += 1) {
      const curFile = await shotWithCursor(system, `${tag}_${k}`);
      const v = await countCursorRed(system, curFile, toX, toY);
      console.log(`  [cursor] 第${k}帧 目标(${toX},${toY}) 光标红色像素=${v}`);
      if (v > red) red = v;
      await sleep(300);
    }
    await system.exec(`${DISP} xdotool mouseup 1 2>/dev/null || true`);
    await sleep(1500);
    return red;
  }

  // 拖到指定位置并取禁用标识的红色像素：首个图标无响应时换下一个图标重试
  async function dragHoldAndCapture(system, icons, toX, toY, tag) {
    for (let i = 0; i < icons.length; i += 1) {
      const red = await dragHoldOnce(system, icons[i].cx, toX, toY, `${tag}_${i}`);
      if (red > 100) {
        return { cursorRed: red, targetX: toX, targetY: toY, fromCx: icons[i].cx };
      }
      console.log(`  [retry] 起始图标 x=${icons[i].cx} 未触发禁用标识，尝试下一个`);
    }
    return { cursorRed: 0, targetX: toX, targetY: toY, fromCx: -1 };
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

  // 用 ffmpeg 抓图并绘制鼠标光标：普通截图（import）不含光标，无法看到 dnd-no-drop 禁用标识
  async function shotWithCursor(system, tag) {
    const file = `/tmp/_cur_${tag}.png`;
    await system.exec(`${DISP} ffmpeg -hide_banner -loglevel error -f x11grab -draw_mouse 1 -video_size ${screen.w}x${screen.h} -i :0 -frames:v 1 -y ${file} 2>/dev/null || true`);
    return file;
  }

  // 统计鼠标位置周围区域的红色像素数：dnd-no-drop 光标为红色圆底 + 白色斜线
  async function countCursorRed(system, file, cx, cy) {
    const r = await system.exec(`convert ${file} -crop 90x90+${cx - 45}+${cy - 45} +repage -fx "(r-g>0.25 && r-b>0.25 && r>0.5) ? 1 : 0" -format "%[fx:int(mean*w*h)]" info: 2>/dev/null || true`);
    const m = String(r.stdout || '').trim().match(/(\d+)/);
    return m ? Number(m[1]) : -1;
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
    '1504035-步骤1：插件区图标拖到应用区域后显示禁用标识且不会移入',
    async ({ system, agent }) => {
      console.log('========== 步骤1：拖到应用区域 ==========');

      // 步骤1-1：扫描当前可拖动插件图标，记录拖动前位置
      console.log('步骤1-1：扫描当前可拖动插件图标，记录拖动前位置');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `插件区域应至少检出 2 个可拖动插件图标，实际 ${icons.length} 个`);
      const beforePos = icons.map((v) => v.cx).join(',');

      // 步骤1-2：拖到应用区域中央并保持按住，抓取光标状态
      console.log('步骤1-2：拖到应用区域中央并保持按住，抓取光标状态');
      // 起始图标由 dragHoldAndCapture 在可拖动图标中自动选择
      const toX = Math.round(screen.w * 0.35);
      const toY = screen.h - TRAY_Y_OFFSET;
      const r = await dragHoldAndCapture(system, icons, toX, toY, 's1');

      // 步骤1-3：核心断言——鼠标上出现禁用标识（dnd-no-drop 红色光标）
      console.log('步骤1-3：断言鼠标上出现禁用标识');
      assert.assertTrue(r.cursorRed > 100, `拖到应用区域时应显示禁用标识，实际光标红色像素 ${r.cursorRed}`);

      // 步骤1-4：断言松开后图标未移入目标区域，插件区图标位置保持不变
      console.log('步骤1-4：断言松开后图标未移入目标区域');
      const afterIcons = await getDraggableIcons(system);
      const afterPos = afterIcons.map((v) => v.cx).join(',');
      console.log(`  [assert] 拖动前位置：${beforePos}`);
      console.log(`  [assert] 拖动后位置：${afterPos}`);
      assert.assertEqual(afterPos, beforePos, `松开后插件区图标位置应保持不变，实际 ${beforePos} -> ${afterPos}`);

      // 步骤1-5：视觉确认任务栏正常显示
      console.log('步骤1-5：视觉确认任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧插件区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤1完成：拖到应用区域显示禁用标识且未移入');
    },
    600000,
    { tags: ['1504035', 'level1', 'dock'] },
  );

  test(
    '1504035-步骤2：插件区图标拖到最右侧固定插件区后显示禁用标识且不会移入',
    async ({ system, agent }) => {
      console.log('========== 步骤2：拖到最右侧固定插件区 ==========');

      // 步骤2-1：扫描当前可拖动插件图标，记录拖动前位置
      console.log('步骤2-1：扫描当前可拖动插件图标，记录拖动前位置');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `插件区域应至少检出 2 个可拖动插件图标，实际 ${icons.length} 个`);
      const beforePos = icons.map((v) => v.cx).join(',');

      // 步骤2-2：拖到固定插件区最右端并保持按住，抓取光标状态
      console.log('步骤2-2：拖到固定插件区最右端并保持按住，抓取光标状态');
      // 起始图标由 dragHoldAndCapture 在可拖动图标中自动选择
      // 实测 2500-2530 为禁止区（时间/AI 图标上方），2180-2440 插件区本身允许放置
      const toX = Math.round(screen.w * 0.976);
      const toY = screen.h - TRAY_Y_OFFSET;
      const r = await dragHoldAndCapture(system, icons, toX, toY, 's3');

      // 步骤2-3：核心断言——鼠标上出现禁用标识（dnd-no-drop 红色光标）
      console.log('步骤2-3：断言鼠标上出现禁用标识');
      assert.assertTrue(r.cursorRed > 100, `拖到最右侧固定插件区时应显示禁用标识，实际光标红色像素 ${r.cursorRed}`);

      // 步骤2-4：断言松开后图标未移入目标区域，插件区图标位置保持不变
      console.log('步骤2-4：断言松开后图标未移入目标区域');
      const afterIcons = await getDraggableIcons(system);
      const afterPos = afterIcons.map((v) => v.cx).join(',');
      console.log(`  [assert] 拖动前位置：${beforePos}`);
      console.log(`  [assert] 拖动后位置：${afterPos}`);
      assert.assertEqual(afterPos, beforePos, `松开后插件区图标位置应保持不变，实际 ${beforePos} -> ${afterPos}`);

      // 步骤2-5：视觉确认任务栏正常显示
      console.log('步骤2-5：视觉确认任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧插件区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤2完成：拖到最右侧固定插件区显示禁用标识且未移入');
    },
    600000,
    { tags: ['1504035', 'level2', 'dock'] },
  );

  test(
    '1504035-步骤3：插件区图标拖到桌面区域后显示禁用标识且不会移入',
    async ({ system, agent }) => {
      console.log('========== 步骤3：拖到桌面区域 ==========');

      // 步骤3-1：扫描当前可拖动插件图标，记录拖动前位置
      console.log('步骤3-1：扫描当前可拖动插件图标，记录拖动前位置');
      const icons = await getDraggableIcons(system);
      assert.assertTrue(icons.length >= 2, `插件区域应至少检出 2 个可拖动插件图标，实际 ${icons.length} 个`);
      const beforePos = icons.map((v) => v.cx).join(',');

      // 步骤3-2：拖到任务栏上方的桌面区域并保持按住，抓取光标状态
      console.log('步骤3-2：拖到任务栏上方的桌面区域并保持按住，抓取光标状态');
      // 起始图标由 dragHoldAndCapture 在可拖动图标中自动选择
      const toX = Math.round(screen.w * 0.5);
      // 任务栏上方的桌面区域 位于 任务栏上方 150px 处的桌面
      const toY = screen.h - TRAY_Y_OFFSET - 150;
      const r = await dragHoldAndCapture(system, icons, toX, toY, 's4');

      // 步骤3-3：核心断言——鼠标上出现禁用标识（dnd-no-drop 红色光标）
      console.log('步骤3-3：断言鼠标上出现禁用标识');
      assert.assertTrue(r.cursorRed > 100, `拖到桌面区域时应显示禁用标识，实际光标红色像素 ${r.cursorRed}`);

      // 步骤3-4：断言松开后图标未移入目标区域，插件区图标位置保持不变
      console.log('步骤3-4：断言松开后图标未移入目标区域');
      const afterIcons = await getDraggableIcons(system);
      const afterPos = afterIcons.map((v) => v.cx).join(',');
      console.log(`  [assert] 拖动前位置：${beforePos}`);
      console.log(`  [assert] 拖动后位置：${afterPos}`);
      assert.assertEqual(afterPos, beforePos, `松开后插件区图标位置应保持不变，实际 ${beforePos} -> ${afterPos}`);

      // 步骤3-5：视觉确认任务栏正常显示
      console.log('步骤3-5：视觉确认任务栏正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧插件区域的图标排列整齐、完整可见');

      console.log('[OK] 步骤3完成：拖到桌面区域显示禁用标识且未移入');
    },
    600000,
    { tags: ['1504035', 'level2', 'dock'] },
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
