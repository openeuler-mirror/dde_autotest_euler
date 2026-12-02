/**
 * 用例 PMSID: 1503783
 * 用例标题: 【任务栏】【快捷面板】快捷面板图标操作-左键点击可展开或收起面板
 * 生成时间: 2026-11-04
 * 用例编写人: UT001707（陈慧）
 * 修订: 2026-11-12 —— 修复「快捷面板未展开」失败（详见文件末尾"修订说明"）
 */

const fs = require('fs');

describe('1503783-【任务栏】【快捷面板】快捷面板图标操作-左键点击可展开或收起面板', () => {
  test('1503783-【任务栏】【快捷面板】快捷面板图标操作-左键点击可展开或收起面板', async ({ device, agent, uos, system }) => {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    /**
     * 获取快捷面板（dde-shell/panelpopup）几何与展开状态。
     * 说明：隐藏时窗口为 10x10 占位，展开后为真实尺寸（实测 330x470）；
     *      窗口树中可能有多条 panelpopup 记录，取面积最大的一条判定。
     */
    const getQuickPanelGeom = async () => {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      let best = { width: 0, height: 0, x: 0, y: 0, open: false };
      for (const line of ((r.stdout || '').split('\n'))) {
        if (!line.includes('dde-shell/panelpopup')) continue;
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!m) continue;
        // panelpopup 行尾是相对根窗口的绝对坐标，优先取行尾
        const abs = line.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
        const cand = {
          width: Number(m[1]),
          height: Number(m[2]),
          x: abs ? Number(abs[1]) : Number(m[3]),
          y: abs ? Number(abs[2]) : Number(m[4]),
          open: false,
        };
        if (cand.width * cand.height > best.width * best.height) {
          best = cand;
        }
      }
      // 占位窗口为 10x10，展开后远大于该尺寸；阈值放宽以免不同分辨率/主题下漏判
      best.open = best.width >= 120 && best.height >= 120;
      return best;
    };

    /** 当前指针位置 */
    const getMousePos = async () => {
      const r = await system.exec('xdotool getmouselocation');
      const m = (r.stdout || '').match(/x:(-?\d+)\s+y:(-?\d+)/);
      if (!m) {
        throw new Error(`获取鼠标位置失败: ${r.stdout} ${r.stderr || ''}`);
      }
      return { x: Number(m[1]), y: Number(m[2]) };
    };

    /**
     * paneltooltip 是 hover 态探针：显示时为 64x26 / 85x24 等真实尺寸，
     * 隐藏时坍缩为 10x10 占位，且保留上一次的位置。
     * 返回 { shown, x, y, width, height, center }。
     */
    const readTooltip = async () => {
      const r = await system.exec("xwininfo -root -tree 2>/dev/null | grep 'paneltooltip'");
      let best = { shown: false, x: 0, y: 0, width: 0, height: 0, center: 0 };
      for (const line of ((r.stdout || '').split('\n'))) {
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!m) continue;
        const t = { width: Number(m[1]), height: Number(m[2]), x: Number(m[3]), y: Number(m[4]) };
        if (t.width * t.height > best.width * best.height) {
          // 10x10 占位不算显示；>10 即可覆盖"电源"这类 38x24 的窄气泡
          best = { ...t, shown: t.width > 10 && t.height > 10, center: t.x + Math.round(t.width / 2) };
        }
      }
      return best;
    };

    // 屏幕分辨率
    const sizeRaw = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
    const sizeMatch = (sizeRaw.stdout || '').trim().match(/(\d+)x(\d+)/);
    if (!sizeMatch) {
      throw new Error(`获取屏幕分辨率失败: ${sizeRaw.stdout}`);
    }
    const screen = { width: Number(sizeMatch[1]), height: Number(sizeMatch[2]) };
    // 鼠标"移开"的落点：屏幕中部偏上，避开任务栏与面板
    const away = { x: Math.round(screen.width / 2), y: Math.round(screen.height / 3) };

    /** 任务栏（dock）几何，失败时回退到底部通栏 */
    const getDockGeometry = async () => {
      try {
        const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
        const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
        if (m) {
          return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
        }
      } catch (e) {
        console.log(`busctl 获取任务栏几何失败: ${e.message}`);
      }
      console.log('回退为底部通栏任务栏几何');
      return { x: 0, y: screen.height - 48, width: screen.width, height: 48 };
    };

    /**
     * 灰度像素扫描任务栏右侧托盘，得到图标列簇。
     * 关键点：阈值必须自适应背景——dde-shell 25 的任务栏为半透明中灰（实测灰度约 148），
     * 用固定阈值（如 <200）会把整条任务栏背景都当成图标，合并成一整簇而整体判失败。
     * 这里先由灰度直方图求中位数作为背景值 bg，再按 |像素-bg| >= 55 统计每列的图标像素。
     */
    const scanTrayClusters = async () => {
      const dock = await getDockGeometry();
      const startX = dock.x + Math.round(dock.width * 0.6);
      const w = dock.x + dock.width - startX;
      // 扫描整条任务栏高度，避免裁掉图标上下沿导致列簇断裂
      const h = dock.height;
      const png = '/tmp/midscene_1503783_tray.png';
      const raw = '/tmp/midscene_1503783_tray.raw';
      // 两条命令都极简，不涉及引号嵌套：抓全屏 → 裁剪任务栏条并转灰度裸数据
      const grabCmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size ${screen.width}x${screen.height} -i :0 -frames:v 1 ${png}`;
      const cropCmd = `DISPLAY=:0 ffmpeg -y -loglevel error -i ${png} -vf crop=${w}:${h}:${startX}:${dock.y},format=gray -f rawvideo ${raw}`;

      /**
       * 在 Node 侧做像素分析（不经 shell/awk，避免引号转义问题）：
       * 直方图中位数取背景 bg，|像素-bg| >= 55 记为图标像素，按列聚簇后合并笔画碎片。
       */
      const analyze = () => {
        const buf = fs.readFileSync(raw);
        if (buf.length < w * h) {
          return { bg: 0, clusters: [], invalid: `裸数据不足 ${buf.length}/${w * h}` };
        }
        const hist = new Array(256).fill(0);
        for (let i = 0; i < w * h; i++) hist[buf[i]]++;
        let acc = 0;
        let bg = 128;
        const half = (w * h) >> 1;
        for (let v = 0; v < 256; v++) {
          acc += hist[v];
          if (acc >= half) { bg = v; break; }
        }
        const cnt = new Array(w).fill(0);
        for (let i = 0; i < w * h; i++) {
          if (Math.abs(buf[i] - bg) >= 55) cnt[i % w]++;
        }
        const segs = [];
        let start = -1;
        for (let c = 0; c < w; c++) {
          if (cnt[c] >= 2) {
            if (start < 0) start = c;
          } else if (start >= 0) {
            segs.push({ x1: start, x2: c - 1 });
            start = -1;
          }
        }
        if (start >= 0) segs.push({ x1: start, x2: w - 1 });
        const merged = [];
        for (const sg of segs) {
          const last = merged[merged.length - 1];
          if (last && sg.x1 - last.x2 <= 4) {
            last.x2 = sg.x2;
          } else {
            merged.push({ x1: sg.x1, x2: sg.x2 });
          }
        }
        return { bg, clusters: merged };
      };

      for (let attempt = 1; attempt <= 2; attempt++) {
        const grab = await system.exec(grabCmd);
        const crop = await system.exec(cropCmd);
        let bg = 0;
        let clusters = [];
        let invalid = '';
        try {
          const res = analyze();
          bg = res.bg;
          clusters = res.clusters;
          invalid = res.invalid || '';
        } catch (e) {
          invalid = `读取裸数据失败 ${e.message} ${grab.stderr || ''} ${crop.stderr || ''}`;
        }
        if (invalid) {
          console.log(`第 ${attempt} 次托盘扫描无数据: ${invalid}`);
        } else {
          const giant = clusters.length === 1 && clusters[0].x2 - clusters[0].x1 > w * 0.6;
          if (bg < 40) {
            // 真正整屏变暗（锁屏/息屏）时背景本身就很暗
            console.log(`第 ${attempt} 次扫描背景过暗 bg=${bg}，疑似锁屏或息屏，等待后重试`);
          } else if (giant) {
            console.log(`第 ${attempt} 次扫描得到整条暗簇（bg=${bg}），等待后重试`);
          } else {
            const cy = dock.y + Math.round(dock.height / 2);
            const list = clusters
              .filter(sg => sg.x2 - sg.x1 >= 7)
              .map(sg => ({
                x: startX + Math.round((sg.x1 + sg.x2) / 2),
                y: cy,
                width: sg.x2 - sg.x1 + 1,
                left: startX + sg.x1,
                right: startX + sg.x2,
              }));
            if (list.length) {
              return list;
            }
            console.log(`第 ${attempt} 次扫描未得到有效图标簇（bg=${bg}）`);
          }
        }
        if (attempt === 2) {
          break;
        }
        await sleep(2000);
      }
      throw new Error('托盘图标扫描失败：无法从任务栏像素中提取图标簇');
    };

    /** 兜底：AI hover 定位后读取光标坐标，并要求坐标落在任务栏内 */
    const locateByAi = async () => {
      const dock = await getDockGeometry();
      for (let attempt = 1; attempt <= 2; attempt++) {
        await agent.aiHover('任务栏右下角时间左侧的快捷设置图标', { deepThink: true });
        await sleep(800);
        const p = await getMousePos();
        const insideDock =
          p.x >= dock.x && p.x <= dock.x + dock.width &&
          p.y >= dock.y - 4 && p.y <= dock.y + dock.height + 4;
        if (insideDock) {
          return p;
        }
        // 实测 AI 偶发把光标停在桌面中部（如 960,360），不校验会直接点到桌面空白处
        console.log(`AI 定位结果 (${p.x},${p.y}) 不在任务栏区域内（dock ${dock.x},${dock.y} ${dock.width}x${dock.height}），第 ${attempt} 次无效`);
      }
      throw new Error('AI 定位快捷面板入口图标失败：返回坐标落在任务栏之外');
    };

    /**
     * hover 到指定图标并校验：先移开再渐进移入，产生真实 mousemove 事件；
     * 用 paneltooltip 出现 + 气泡水平中心与图标对齐双重校验，未生效则重试。
     */
    const hoverIcon = async icon => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        await system.exec(`xdotool mousemove ${away.x} ${away.y}`);
        await sleep(600);
        for (let step = 1; step <= 3; step++) {
          await system.exec(`xdotool mousemove ${icon.x - 8 + step * 3} ${icon.y}`);
          await sleep(120);
        }
        for (let i = 0; i < 8; i++) {
          await sleep(300);
          const tip = await readTooltip();
          if (tip.shown && Math.abs(tip.center - icon.x) <= 14) {
            return true;
          }
        }
        console.log(`第 ${attempt} 次 hover x=${icon.x} 未生效（tooltip 未弹出或未与图标对齐），重试`);
      }
      throw new Error(`图标 x=${icon.x} hover 校验失败：paneltooltip 未弹出或未与图标对齐`);
    };

    /**
     * 定位任务栏快捷面板入口图标（"时间"左侧紧邻的"快捷设置"小图标）。
     * 优先按任务栏几何 + 托盘像素簇确定性定位，候选图标逐个 hover 并用 paneltooltip 校验；
     * 扫描失败时回退 AI 定位，AI 结果需通过任务栏范围 + hover 双重校验。
     */
    const locateEntryIcon = async () => {
      let clusters = [];
      try {
        clusters = await scanTrayClusters();
      } catch (e) {
        console.log(`托盘像素扫描失败，回退 AI 定位: ${e.message}`);
      }
      // "时间"文本块是最右侧的宽簇（宽>=40px），"快捷设置"是它左侧紧邻的图标
      const dtIdx = clusters.reduce((acc, c, i) => (c.width >= 40 ? i : acc), -1);
      const candidates = [];
      if (dtIdx > 0) {
        for (let i = dtIdx - 1; i >= Math.max(0, dtIdx - 4); i--) {
          candidates.push(clusters[i]);
        }
      }
      if (!candidates.length) {
        candidates.push(...clusters.slice(-5).reverse());
      }
      if (candidates.length) {
        console.log(`托盘图标簇: ${clusters.map(c => `${c.left}-${c.right}(${c.width}px)`).join(' ')}；候选(右→左): ${candidates.map(c => c.x).join(',')}`);
      }
      for (const c of candidates) {
        try {
          await hoverIcon(c);
          console.log(`快捷面板入口图标位置: x=${c.x} y=${c.y}（簇宽 ${c.width}px，像素定位）`);
          return { x: c.x, y: c.y };
        } catch (e) {
          console.log(`候选图标 x=${c.x} hover 校验失败，尝试左侧相邻图标: ${e.message}`);
        }
      }
      console.log('确定性定位未命中，回退 AI 定位');
      const center = await locateByAi();
      try {
        await hoverIcon(center);
      } catch (e) {
        console.log(`AI 定位坐标 hover 校验未通过（继续尝试点击）: ${e.message}`);
      }
      console.log(`快捷面板入口图标位置: x=${center.x} y=${center.y}（AI 定位）`);
      return center;
    };

    /**
     * 左键点击图标：移动与按下拆成多批命令并留出间隔，
     * 否则 dde-shell 可能尚未处理完指针进入事件，导致这次点击被吞掉（实测偶发）。
     */
    const leftClickIcon = async icon => {
      await system.exec(`xdotool mousemove ${icon.x - 6} ${icon.y}`);
      await sleep(120);
      await system.exec(`xdotool mousemove ${icon.x} ${icon.y}`);
      await sleep(180);
      await system.exec('xdotool mousedown 1 sleep 0.12 mouseup 1');
      await sleep(350);
    };

    /** 轮询等待面板到达期望状态，避免动画导致误判 */
    const waitPanelState = async (expectedOpen, timeout = 6000) => {
      const deadline = Date.now() + timeout;
      let geom = await getQuickPanelGeom();
      while (Date.now() < deadline && geom.open !== expectedOpen) {
        await sleep(300);
        geom = await getQuickPanelGeom();
      }
      return geom;
    };

    const moveAway = async () => {
      await system.exec(`xdotool mousemove ${away.x} ${away.y}`);
      await sleep(800);
    };

    /**
     * 关闭快捷面板并确认已收起。
     * 说明：实测 dde-shell 25 上 ESC 不生效，点击面板外空白可稳定收起；
     *      因此 ESC 只作一次尝试，主路径改为点击桌面空白。
     */
    const closeQuickPanel = async () => {
      for (let i = 0; i < 3; i++) {
        let geom = await getQuickPanelGeom();
        if (!geom.open) return true;
        await device.pressKey('Escape');
        await sleep(600);
        geom = await getQuickPanelGeom();
        if (!geom.open) return true;
        await system.exec(`xdotool mousemove ${away.x} ${away.y} click 1`);
        await sleep(900);
        geom = await getQuickPanelGeom();
        if (!geom.open) return true;
      }
      console.log('快捷面板关闭失败，继续后续步骤');
      return false;
    };

    /**
     * 点击入口图标直到面板达到期望状态。
     * 偶发出现"第一次点击被吞掉"（运行器逐条 exec 有间隔，指针事件与按下之间存在竞争），
     * 因此先原地补点一次；仍不达标再收起面板、重新定位图标重试。
     */
    const clickToState = async (iconRef, expectedOpen) => {
      let geom = await getQuickPanelGeom();
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (attempt === 3) {
          // 连续两次无效，怀疑坐标漂移：重新定位
          await closeQuickPanel();
          iconRef.value = await locateEntryIcon();
        }
        await leftClickIcon(iconRef.value);
        geom = await waitPanelState(expectedOpen, 5000);
        if (geom.open === expectedOpen) return geom;
        console.log(`第 ${attempt} 次点击后 open=${geom.open}（期望 ${expectedOpen}，icon=${iconRef.value.x},${iconRef.value.y}）`);
      }
      return geom;
    };

    await uos.showDesktop();
    await sleep(1500);
    // 前置条件：快捷面板处于收起状态
    await closeQuickPanel();

    let geom = await getQuickPanelGeom();
    if (geom.open) {
      throw new Error('前置条件不满足：快捷面板未收起');
    }

    const iconRef = { value: await locateEntryIcon() };

    // ========== 步骤1: 未展开快捷面板时，点击快捷面板入口图标 ==========
    console.log('\n====== 步骤1: 未展开快捷面板时，点击快捷面板入口图标 ======');
    geom = await clickToState(iconRef, true);
    if (!geom.open) {
      throw new Error('左键点击快捷面板入口图标后，快捷面板未展开');
    }
    await agent.aiAssert('当前快捷设置面板处于展开状态：任务栏上方显示快捷设置面板，面板界面显示正常', { timeout: 10000 });
    console.log(`步骤1 PASS，面板尺寸: ${geom.width}x${geom.height}`);

    // ========== 步骤2: 再次点击入口图标 ==========
    console.log('\n====== 步骤2: 再次点击快捷面板入口图标 ======');
    geom = await clickToState(iconRef, false);
    if (geom.open) {
      throw new Error('再次左键点击快捷面板入口图标后，快捷面板未收起');
    }
    await moveAway();
    await agent.aiAssert('当前快捷设置面板处于收起状态：屏幕上没有显示快捷设置面板，仅显示桌面与任务栏，桌面显示正常', { timeout: 10000 });
    console.log('步骤2 PASS');

    // ========== 步骤3: 多次点击 ==========
    console.log('\n====== 步骤3: 多次点击快捷面板入口图标 ======');
    for (let i = 1; i <= 3; i++) {
      // 第 1/3/5 次点击：展开
      geom = await clickToState(iconRef, true);
      if (!geom.open) {
        throw new Error(`第 ${i} 轮点击后，快捷面板未按预期展开`);
      }
      await agent.aiAssert('当前快捷设置面板处于展开状态：任务栏上方显示快捷设置面板，面板界面显示正常', { timeout: 10000 });
      // 第 2/4/6 次点击：收起
      geom = await clickToState(iconRef, false);
      if (geom.open) {
        throw new Error(`第 ${i} 轮再次点击后，快捷面板未按预期收起`);
      }
      await moveAway();
      await agent.aiAssert('当前快捷设置面板处于收起状态：屏幕上没有显示快捷设置面板，仅显示桌面与任务栏，桌面显示正常', { timeout: 10000 });
      console.log(`步骤3 第 ${i} 轮 PASS`);
    }
    console.log('步骤3 PASS');

  }, { timeout: 600000, tags: ['1503783', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, device }) => {
    console.log('4. afterAll: 清理测试套件');
    // 用例失败时残留的展开面板会污染后续用例，这里再兜底收起一次
    await device.releaseAllKeys();
    await uos.showDesktop();
  });
});

/**
 * 修订说明（2026-11-12，失败现象：左键点击快捷面板入口图标后，快捷面板未展开）
 *
 * 1) 托盘像素扫描阈值写死 v<200：dde-shell 25 任务栏为半透明中灰（实测灰度 148），
 *    整个扫描带被判为图标并合并成"一整条暗簇"，被误判为"锁屏/整屏变暗"而抛错，
 *    确定性定位因此永远失效、每次都回落到 AI。→ 改为灰度直方图中位数求背景 bg，
 *    按 |像素-bg| >= 55 判图标（同时兼容浅色/深色主题）。
 * 2) 回退 AI 定位时不校验坐标：本次失败日志中 AI 返回 (960,360)（正好是屏幕中部，
 *    也正是"移开鼠标"的落点），点击实际打在桌面空白处，面板自然不展开。
 *    → AI 定位结果必须落在任务栏矩形内，否则重试/报错。
 * 3) hover 探针阈值 w>=60：短气泡（如"电源"38x24）会被判为未 hover，且面板展开时
 *    本就不出 tooltip，导致 hoverIcon 恒失败。→ 改为 w>10 即视为显示，并校验气泡
 *    水平中心与图标 x 对齐（实测 1781→1782、1757→1758）。
 * 4) ESC 收起无效：实测面板展开后按 ESC 尺寸仍为 330x470，点击面板外空白才收起。
 *    → closeQuickPanel 改为 ESC 一次 + 点击空白为主路径。
 * 5) 点击后无重试：定位偶发偏移即直接失败。→ clickToState 最多 3 次，未达期望状态时
 *    先收起面板、重新定位图标再点击。
 * 6) getQuickPanelGeom 取第一条 panelpopup 且阈值 200x250：→ 取面积最大的一条，
 *    阈值放宽为 120x120（隐藏态为 10x10）。
 */
