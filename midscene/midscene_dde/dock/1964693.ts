/**
 * 用例 PMSID: 1964693
 * 用例标题: 【任务栏】【托盘区域】新托盘区域各图标hover的底色效果区域都可长按拖动
 * 生成时间: 2026-11-26
 * 用例编写人: UT003165(吴磊)
 *
 * 实现说明：
 *   1. 实测托盘区域 hover 时是按整块区域高亮的（区域内各处均出现底色），因此无法按单个图标
 *      切分定位，用例改为在"底色效果区域"内取左/右多个位置分别长按拖动，符合用例本意；
 *   2. 底色区域范围用"悬停前后区域像素差分"确认：鼠标停在任务栏外与停在托盘图标上各截一张，
 *      用 compare -compose src 统计差异像素，差异明显即说明底色效果区域存在；
 *   3. "响应拖动"用拖动前后的托盘区域像素差分判定：拖动导致图标顺序变化，像素必然改变；
 *      拖动无响应时区域像素保持不变（AE 接近 0）；
 *   4. 任务栏为半透明毛玻璃，因此基线与目标帧都在"鼠标位于托盘区"的状态下截取，抵消全局变化。
 */
describe('1964693-【任务栏】【托盘区域】新托盘区域各图标hover的底色效果区域都可长按拖动', () => {
  // X11 命令所需的环境前缀
  const DISP = 'export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority;';
  // 托盘图标垂直中心相对屏幕底部的偏移
  const TRAY_Y_OFFSET = 30;
  // 托盘区横向取样范围（屏幕宽度比例）
  const TRAY_SCAN_START = 0.88;
  const TRAY_SCAN_END = 0.96;
  // 拖动后区域变化低于该值认为拖动无响应
  const DRAG_AE_THRESHOLD = 200;

  let screen = { w: 2560, h: 1600 };
  let highlight = { from: 0, to: 0 };
  let plugIcons = [];

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // 读取屏幕分辨率
  async function getScreen(system) {
    const r = await system.exec(`${DISP} xdpyinfo 2>/dev/null | grep dimensions | head -1`);
    const m = String(r.stdout || '').match(/(\d+)x(\d+)/);
    if (m) return { w: Number(m[1]), h: Number(m[2]) };
    return { w: 2560, h: 1600 };
  }

  // 统计两张图的差异像素数：用 difference 合成 + 阈值化统计，比 compare -metric AE 稳定
  async function diffCount(system, a, b) {
    const cmd = `convert ${a} ${b} -compose difference -composite -colorspace gray -threshold 5% -format "%[fx:int(mean*w*h)]" info: 2>/dev/null || true`;
    const r = await system.exec(cmd);
    const m = String(r.stdout || '').trim().match(/(\d+)/);
    return m ? Number(m[1]) : -1;
  }

  // 计算两张图差异区域的包围盒，返回 {w, h, x, y}
  async function diffBox(system, a, b) {
    const cmd = `convert ${a} ${b} -compose difference -composite -colorspace gray -threshold 5% -trim -format "%wx%h%O" info: 2>/dev/null || true`;
    const r = await system.exec(cmd);
    const m = String(r.stdout || '').trim().match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
    if (!m) return { w: 0, h: 0, x: 0, y: 0 };
    return { w: Number(m[1]), h: Number(m[2]), x: Number(m[3]), y: Number(m[4]) };
  }

  // 截取托盘区域
  async function shotTray(system, tag) {
    const y = screen.h - TRAY_Y_OFFSET;
    const x0 = Math.round(screen.w * TRAY_SCAN_START) - 20;
    const w = Math.round(screen.w * (TRAY_SCAN_END - TRAY_SCAN_START)) + 60;
    const file = `/tmp/_tray_${tag}.png`;
    // 先整屏截图再用 convert 裁剪：import 的 -crop 参数在部分版本上不生效
    await system.exec(`${DISP} import -window root /tmp/_full.png 2>/dev/null || true`);
    await system.exec(`convert /tmp/_full.png -crop ${w}x44+${x0}+${y - 22} +repage ${file} 2>/dev/null || true`);
    return { file, x0, y, w };
  }

  // 长按拖动：在底色区域内按下-长按-分步移动-抬起
  async function longPressDrag(system, fromX, fromY, toX, toY) {
    await system.exec(`${DISP} xdotool mousemove ${fromX} ${fromY} 2>/dev/null || true`);
    await sleep(800);
    await system.exec(`${DISP} xdotool mousedown 1 2>/dev/null || true`);
    // 长按：按住保持，触发长按拖动状态
    await sleep(900);
    for (let i = 1; i <= 6; i += 1) {
      const x = Math.round(fromX + ((toX - fromX) * i) / 6);
      const y = Math.round(fromY + ((toY - fromY) * i) / 6);
      await system.exec(`${DISP} xdotool mousemove ${x} ${y} 2>/dev/null || true`);
      await sleep(150);
    }
    await sleep(400);
    await system.exec(`${DISP} xdotool mouseup 1 2>/dev/null || true`);
    await sleep(1500);
  }

  // 在底色区域的相对位置（0~1）长按拖动，返回拖动前后的差异像素数
  async function dragAtRatio(system, ratio, offsetX) {
    const y = screen.h - TRAY_Y_OFFSET;
    const span = highlight.to - highlight.from;
    const fromX = Math.round(highlight.from + span * ratio);
    // 目标点允许超出底色区域，需跨过相邻插件才能触发真正的重排
    const toX = fromX + offsetX;
    console.log(`  [drag] 底色区域 ${highlight.from}~${highlight.to}，从 (${fromX},${y}) 拖到 (${toX},${y})`);

    // 拖动前：鼠标先停在托盘区固定位置，保证基线同为悬停态
    await system.exec(`${DISP} xdotool mousemove ${highlight.from + 3} ${y} 2>/dev/null || true`);
    await sleep(800);
    const before = await shotTray(system, 'before');
    await longPressDrag(system, fromX, y, toX, y);
    // 拖动后：鼠标回到同一基线位置再截图
    await system.exec(`${DISP} xdotool mousemove ${highlight.from + 3} ${y} 2>/dev/null || true`);
    await sleep(800);
    const after = await shotTray(system, 'after');
    const ae = await diffCount(system, before.file, after.file);
    console.log(`  [assert] 拖动前后托盘区域差异像素=${ae}`);
    return ae;
  }

  // 读取任务栏窗口矩形：wmctrl 输出列为 窗口ID 桌面 x y 宽 高 主机 标题
  async function getDockRect(system) {
    const r = await system.exec(`${DISP} wmctrl -l -G 2>/dev/null | grep "org.deepin.ds.dock" || true`);
    const m = String(r.stdout || '').trim().match(/^\S+\s+\S+\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
    if (!m) return { x: -1, y: -1, width: -1, height: -1 };
    return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
  }

  // 扫描托盘区域的插件图标位置：用垂直投影法统计图标带内每一列的深色像素数
  // 图标为深色字形（宽约 18px），时间文字每段仅 9~10px，据此可区分；
  // 折叠箭头（^ 或 >）虽然也在此区域，但它固定不可拖动，仅作为位置参考一并返回
  async function scanPluginIcons(system) {
    const rect = await getDockRect(system);
    if (rect.height <= 0) return [];
    const bandH = 24;
    const y = rect.y + Math.round(rect.height / 2) - Math.round(bandH / 2);
    // 扫描区间截止到时间文字之前，避免把时间/日期文字误判为图标
    const x0 = Math.round(screen.w * 0.867);
    const w = 205;
    await system.exec(`${DISP} import -window root /tmp/_full.png 2>/dev/null || true`);
    const r = await system.exec(`convert /tmp/_full.png -crop ${w}x${bandH}+${x0}+${y} +repage -colorspace gray -depth 8 gray:- 2>/dev/null | od -An -tu1 -v | tr -s ' ' '\\n' | grep -v '^$'`);
    const vals = String(r.stdout || '').split('\n').map((v) => Number(v.trim())).filter((v) => !isNaN(v) && v >= 0);
    if (vals.length < w * bandH) {
      console.log(`  [tray] 图标带像素不足（${vals.length}/${w * bandH}）`);
      return [];
    }
    // 垂直投影：逐列统计深色像素个数
    const cols = [];
    for (let x = 0; x < w; x += 1) {
      let c = 0;
      for (let yy = 0; yy < bandH; yy += 1) {
        if (vals[yy * w + x] < 150) c += 1;
      }
      cols.push(c);
    }
    // 投影密度达到 2 视为图标列，合并相邻段
    const raw = [];
    let cur = null;
    for (let x = 0; x < w; x += 1) {
      if (cols[x] >= 2) {
        if (!cur) cur = { from: x, to: x };
        else cur.to = x;
      } else if (cur) {
        raw.push(cur);
        cur = null;
      }
    }
    if (cur) raw.push(cur);
    // 相邻间距 <= 6px 的段合并（同一图标的笔画可能被切开），并过滤掉非图标宽度的段
    const merged = [];
    for (const seg of raw) {
      const last = merged[merged.length - 1];
      if (last && seg.from - last.to <= 6) last.to = seg.to;
      else merged.push({ from: seg.from, to: seg.to });
    }
    const icons = merged
      .map((seg) => ({ from: x0 + seg.from, to: x0 + seg.to, w: seg.to - seg.from + 1, cx: x0 + Math.round((seg.from + seg.to) / 2) }))
      .filter((seg) => seg.w >= 14 && seg.w <= 24);
    console.log(`  [tray] 图标带扫描 ${x0}~${x0 + w}，检出 ${icons.length} 个图标：${icons.map((v) => `x${v.cx}(宽${v.w})`).join(' ')}`);
    return icons;
  }

  // 把托盘区的某个插件图标长按拖动到目标 x 位置，返回拖动前后托盘区域差异像素
  async function dragIconTo(system, fromCx, toX) {
    const y = screen.h - TRAY_Y_OFFSET;
    const x0 = Math.round(screen.w * 0.867);
    const w = 205;
    console.log(`  [drag] 从 (${fromCx},${y}) 长按拖动到 (${toX},${y})`);
    // 拖动前：鼠标停在任务栏外，取无悬停基线
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
    await sleep(900);
    await system.exec(`${DISP} import -window root /tmp/_full.png 2>/dev/null || true`);
    await system.exec(`convert /tmp/_full.png -crop ${w}x44+${x0}+${y - 22} +repage /tmp/_dr0.png 2>/dev/null || true`);
    // 长按拖动
    await longPressDrag(system, fromCx, y, toX, y);
    // 拖动后：同样把鼠标移出任务栏再截图，保证基线一致
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
    await sleep(900);
    await system.exec(`${DISP} import -window root /tmp/_full.png 2>/dev/null || true`);
    await system.exec(`convert /tmp/_full.png -crop ${w}x44+${x0}+${y - 22} +repage /tmp/_dr1.png 2>/dev/null || true`);
    const ae = await diffCount(system, '/tmp/_dr0.png', '/tmp/_dr1.png');
    console.log(`  [assert] 拖动前后托盘区域差异像素=${ae}`);
    return ae;
  }

  // 测量当前悬停状态下的底色效果区域包围盒
  async function measureHighlight(system) {
    const y = screen.h - TRAY_Y_OFFSET;
    // 鼠标移到任务栏外，取无悬停基线
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
    await sleep(900);
    const idle = await shotTray(system, 'm_idle');
    // 鼠标停在托盘图标上，取悬停帧
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w * 0.92)} ${y} 2>/dev/null || true`);
    await sleep(900);
    const hover = await shotTray(system, 'm_hover');
    const ae = await diffCount(system, idle.file, hover.file);
    const box = await diffBox(system, idle.file, hover.file);
    console.log(`  [tray] 悬停差异像素=${ae}，底色区域包围盒 宽${box.w} 高${box.h}，横向 ${idle.x0 + box.x}~${idle.x0 + box.x + box.w}`);
    return { ae, box, absFrom: idle.x0 + box.x, absTo: idle.x0 + box.x + box.w };
  }

  beforeAll(async ({ system }) => {
    console.log('========== beforeAll: 构造前置条件 ==========');

    // 前置1：读取屏幕分辨率
    console.log('1. beforeAll: 读取屏幕分辨率');
    screen = await getScreen(system);
    console.log(`  [screen] 分辨率 ${screen.w}x${screen.h}`);

    // 前置2：关闭已打开窗口，避免窗口遮挡任务栏
    console.log('2. beforeAll: 关闭已打开窗口，清理环境');
    await system.exec(`${DISP} wmctrl -l 2>/dev/null | awk '$2==0 {print $1}' | xargs -r wmctrl -i -c 2>/dev/null || true`);
    await sleep(2500);

    // 前置3：确认托盘 hover 底色效果区域存在
    console.log('3. beforeAll: 悬停差分确认托盘底色效果区域存在');
    const y = screen.h - TRAY_Y_OFFSET;
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w / 2)} 600 2>/dev/null || true`);
    await sleep(900);
    const idle = await shotTray(system, 'idle');
    await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w * 0.92)} ${y} 2>/dev/null || true`);
    await sleep(900);
    const hover = await shotTray(system, 'hover');
    const ae = await diffCount(system, idle.file, hover.file);
    console.log(`  [tray] 悬停前后差异像素=${ae}`);
    assert.assertTrue(ae > 100, `托盘区域悬停后应出现底色效果区域，实际差异像素 ${ae}`);
    // 用差异包围盒精确定位底色效果区域的横向范围
    const box = await diffBox(system, idle.file, hover.file);
    const absFrom = idle.x0 + box.x;
    const absTo = idle.x0 + box.x + box.w;
    console.log(`  [tray] 底色效果区域包围盒 宽${box.w} 高${box.h}，横向 ${absFrom}~${absTo}`);
    assert.assertTrue(box.w > 10, `应能测出底色效果区域的宽度，实际宽 ${box.w}`);
    highlight = { from: absFrom, to: absTo };
    // 扫描托盘区的插件图标位置，用于后续拖动测试
    plugIcons = await scanPluginIcons(system);
    assert.assertTrue(plugIcons.length >= 3, `托盘区域应至少检出 3 个插件图标，实际 ${plugIcons.length} 个`);

    console.log('========== beforeAll 完成 ==========');
  });

  test(
    '1964693-步骤1：鼠标hover到托盘区域图标上，出现底色效果区域',
    async ({ system, agent }) => {
      console.log('========== 步骤1：验证托盘图标 hover 底色效果 ==========');

      // 步骤1-1：鼠标悬停到托盘区域的图标上
      console.log('步骤1-1：鼠标悬停到托盘区域图标上');
      const y = screen.h - TRAY_Y_OFFSET;
      await system.exec(`${DISP} xdotool mousemove ${Math.round(screen.w * 0.92)} ${y} 2>/dev/null || true`);
      await sleep(1000);

      // 步骤1-2：数值测量悬停底色效果区域尺寸，确认底色效果真实出现
      // 说明：底色高亮仅约 62x32px，在 2560x1600 全屏截图中过小，AI 目测不可靠，
      // 因此以"悬停前后差异包围盒"作为判定依据，比 AI 目测更严格
      console.log('步骤1-2：数值测量悬停底色效果区域尺寸，确认底色效果真实出现');
      const hl = await measureHighlight(system);
      assert.assertTrue(hl.ae > 100, `悬停后应出现底色效果区域，实际差异像素 ${hl.ae}`);
      assert.assertTrue(hl.box.w >= 20 && hl.box.h >= 20, `底色效果区域应达到可见尺寸，实际 ${hl.box.w}x${hl.box.h}`);

      // 步骤1-3：视觉确认任务栏与托盘区域整体显示正常
      console.log('步骤1-3：视觉确认任务栏与托盘区域整体显示正常');
      await agent.aiAssert('任务栏在屏幕底部正常显示，任务栏右侧可以看到系统托盘图标和时间显示');

      console.log('[OK] 步骤1完成：托盘图标 hover 底色效果区域正常显示');
    },
    600000,
    { tags: ['1964693', 'level1', 'dock'] },
  );

  test(
    '1964693-步骤2：在底色效果区域内的左侧位置长按拖动，可正常响应拖动',
    async ({ system, agent }) => {
      console.log('========== 步骤2：底色效果区域左侧长按拖动 ==========');

      // 步骤2-1：在底色区域左侧位置长按并向右拖动
      console.log('步骤2-1：在底色效果区域左侧长按并向左拖动，跨过相邻插件');
      // 取第 1 个插件图标，拖动到第 3 个图标右侧，跨过相邻图标触发重排
      const icons = await scanPluginIcons(system);
      assert.assertTrue(icons.length >= 3, `托盘区域应至少检出 3 个插件图标，实际 ${icons.length} 个`);
      const fromCx = icons[0].cx;
      const toX = icons[Math.min(2, icons.length - 1)].cx + 12;
      const ae = await dragIconTo(system, fromCx, toX);

      // 步骤2-2：核心断言——拖动应产生响应（托盘区域像素发生变化）
      console.log('步骤2-2：断言底色区域左侧长按拖动有响应');
      assert.assertTrue(ae > DRAG_AE_THRESHOLD, `底色效果区域左侧长按拖动应产生响应，实际差异像素 ${ae}`);

      // 步骤2-3：视觉确认拖动后托盘图标仍正常显示
      console.log('步骤2-3：视觉确认拖动后托盘图标仍正常排列显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧托盘区域的系统托盘图标可见');

      console.log('[OK] 步骤2完成：底色效果区域左侧长按拖动有响应');
    },
    600000,
    { tags: ['1964693', 'level2', 'dock'] },
  );

  test(
    '1964693-步骤3：在底色效果区域内的右侧位置长按拖动，可正常响应拖动',
    async ({ system, agent }) => {
      console.log('========== 步骤3：底色效果区域右侧长按拖动 ==========');

      // 步骤3-1：在底色区域右侧位置长按并向左拖动
      console.log('步骤3-1：在底色效果区域右侧长按并向右拖动，跨过相邻插件');
      // 取第 2 个插件图标，拖动到第 1 个图标左侧，反向验证拖动同样生效
      const icons = await scanPluginIcons(system);
      assert.assertTrue(icons.length >= 2, `托盘区域应至少检出 2 个插件图标，实际 ${icons.length} 个`);
      const fromCx = icons[Math.min(1, icons.length - 1)].cx;
      const toX = icons[0].cx - 12;
      const ae = await dragIconTo(system, fromCx, toX);

      // 步骤3-2：核心断言——拖动应产生响应
      console.log('步骤3-2：断言底色效果区域右侧长按拖动有响应');
      assert.assertTrue(ae > DRAG_AE_THRESHOLD, `底色效果区域右侧长按拖动应产生响应，实际差异像素 ${ae}`);

      // 步骤3-3：视觉确认托盘区域仍正常
      console.log('步骤3-3：视觉确认托盘区域图标仍正常显示');
      await agent.aiAssert('任务栏在屏幕底部正常显示，右侧托盘区域的系统托盘图标可见');

      console.log('[OK] 步骤3完成：底色效果区域右侧长按拖动有响应');
    },
    600000,
    { tags: ['1964693', 'level2', 'dock'] },
  );

  afterAll(async ({ system, uos }) => {
    console.log('========== afterAll: 恢复环境 ==========');

    // 恢复1：鼠标移离任务栏
    console.log('1. afterAll: 鼠标移离任务栏区域');
    await system.exec(`${DISP} xdotool mousemove 1280 700 2>/dev/null || true`);
    await sleep(1000);

    // 恢复2：回到桌面，恢复任务栏正常显示
    console.log('2. afterAll: 回到桌面，恢复任务栏正常显示');
    await uos.showDesktop();
    await sleep(1500);

    console.log('========== afterAll 完成，环境已恢复 ==========');
  });
});
