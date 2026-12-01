/**
 * 用例 PMSID: 1503781
 * 用例标题: 【任务栏】【快捷面板】快捷面板图标操作-鼠标hover效果展示
 * 生成时间: 2026-11-04
 * 用例编写人: UT001707（陈慧）
 */

describe('1503781-【任务栏】【快捷面板】快捷面板图标操作-鼠标hover效果展示', () => {
  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503781-【任务栏】【快捷面板】快捷面板图标操作-鼠标hover效果展示', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 获取当前屏幕分辨率，用于鼠标移出图标时选择空白区域（不写死坐标）
    const getScreenSize = async () => {
      const r = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
      const m = (r.stdout || '').trim().match(/(\d+)x(\d+)/);
      if (!m) {
        throw new Error(`获取屏幕分辨率失败: ${r.stdout}`);
      }
      return { width: Number(m[1]), height: Number(m[2]) };
    };

    const screen = await getScreenSize();
    const away = { x: Math.round(screen.width / 2), y: Math.round(screen.height / 3) };

    /**
     * 判断快捷面板图标是否已进入 hover 态：hover 生效时 dde-shell 的 paneltooltip
     * 窗口恢复为 64x26；鼠标移出后该窗口仍在，但尺寸坍缩为 10x10。
     */
    const isTooltipShown = async () => {
      const r = await system.exec("xwininfo -root -tree | grep 'paneltooltip'");
      const lines = (r.stdout || '').split('\n');
      for (const line of lines) {
        const m = line.match(/(\d+)x(\d+)[-+]\d+[-+]\d+/);
        if (m && Number(m[1]) >= 60 && Number(m[2]) >= 20) {
          return true;
        }
      }
      return false;
    };

    /**
     * hover 到快捷面板图标。先移动到图标附近再移入，产生真实的 mousemove 事件，
     * 避免 xdotool 纯 warp 偶发不触发 hover；随后轮询 tooltip 确认 hover 已生效，
     * 未生效则重试，最多 3 次。
     */
    const hoverIcon = async icon => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        await system.exec(`xdotool mousemove ${icon.x - 6} ${icon.y} mousemove ${icon.x} ${icon.y}`);
        for (let i = 0; i < 10; i++) {
          await new Promise(resolve => setTimeout(resolve, 300));
          if (await isTooltipShown()) {
            return;
          }
        }
        console.log(`第 ${attempt} 次 hover 未生效（tooltip 未弹出），重试`);
      }
      throw new Error('快捷面板图标 hover 未生效：paneltooltip 未恢复为显示状态');
    };

    const moveAway = async () => {
      await system.exec(`xdotool mousemove ${away.x} ${away.y}`);
      await new Promise(resolve => setTimeout(resolve, 1500));
      // 额外等待，确保图标退出 hover 态、tooltip 收起后的视觉刷新完成再截图断言
      await new Promise(resolve => setTimeout(resolve, 800));
    };

    // 动态获取任务栏（dock）几何，不写死坐标
    const getDockGeometry = async () => {
      const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
      const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
      if (!m) {
        throw new Error(`获取任务栏几何失败: ${r.stdout} ${r.stderr || ''}`);
      }
      return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
    };

    /**
     * 灰度像素扫描任务栏右侧托盘，得到图标列簇。
     * 托盘自左向右为 …网络、音量、快捷设置、时间…，"快捷设置"是"时间"文本块左侧紧邻的图标。
     */
    const scanTrayClusters = async () => {
      const dock = await getDockGeometry();
      const startX = dock.x + Math.round(dock.width * 0.6);
      const w = dock.x + dock.width - startX;
      const h = Math.min(32, dock.height);
      const y = dock.y + Math.floor((dock.height - h) / 2);
      const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -i :0 -frames:v 1 /tmp/midscene_1503781_tray.png && ` +
        `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_1503781_tray.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
        `od -An -v -tu1 | tr -s " \\n" "\\n" | awk -v w=${w} 'NF{v=$1+0; c=(n%w); if(v<200)cnt[c]++; n++} END{s=-1; for(c=0;c<w;c++){if(cnt[c]>=3){if(s<0)s=c} else {if(s>=0){printf "%d-%d ", s, c-1; s=-1}}} if(s>=0)printf "%d-%d ", s, w-1; print ""}'`;
      // 锁屏/息屏时整屏变暗，托盘会被判成一整簇暗像素；等待后重试一次，避开显示桌面动画
      for (let attempt = 1; attempt <= 2; attempt++) {
        const r = await system.exec(cmd);
        const segs = [];
        for (const seg of ((r.stdout || '').trim()).split(/\s+/)) {
          const mm = seg.match(/^(\d+)-(\d+)$/);
          if (!mm) continue;
          segs.push({ x1: Number(mm[1]), x2: Number(mm[2]) });
        }
        const merged = [];
        for (const sg of segs) {
          const last = merged[merged.length - 1];
          if (last && sg.x1 - last.x2 <= 3) {
            last.x2 = sg.x2;
          } else {
            merged.push({ x1: sg.x1, x2: sg.x2 });
          }
        }
        const giant = merged.length === 1 && merged[0].x2 - merged[0].x1 > w * 0.6;
        if (!giant) {
          const cy = dock.y + Math.round(dock.height / 2);
          return merged
            .filter(sg => sg.x2 - sg.x1 >= 6)
            .map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1, left: startX + sg.x1, right: startX + sg.x2 }));
        }
        if (attempt === 2) {
          throw new Error('屏幕疑似处于锁屏或整屏变暗状态（托盘区域被识别为一整簇暗像素），无法定位托盘图标，请先解锁远程桌面');
        }
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      return [];
    };

    // 兜底：AI hover 定位后读取光标坐标
    const locateByAi = async () => {
      await agent.aiHover('任务栏右下角时间左侧的快捷设置图标', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 800));
      const r = await system.exec('xdotool getmouselocation');
      const m = (r.stdout || '').match(/x:(-?\d+)\s+y:(-?\d+)/);
      if (!m) {
        throw new Error(`获取快捷面板入口图标位置失败: ${r.stdout} ${r.stderr || ''}`);
      }
      return { x: Number(m[1]), y: Number(m[2]) };
    };

    /**
     * 定位任务栏快捷面板入口图标（"时间"左侧紧邻的"快捷设置"小图标）。
     * 优先按任务栏几何 + 托盘像素簇确定性定位，候选图标逐个 hover 并用 paneltooltip 校验；
     * 扫描失败时回退 AI 定位，避免 AI 视觉定位偶发漂移到桌面区域（曾把图标定位到 y=974）。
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
          console.log(`快捷面板入口图标位置: x=${c.x} y=${c.y}（簇宽 ${c.width}px）`);
          return { x: c.x, y: c.y };
        } catch (e) {
          console.log(`候选图标 x=${c.x} hover 校验失败，尝试左侧相邻图标: ${e.message}`);
        }
      }
      console.log('确定性定位未命中，回退 AI 定位');
      const center = await locateByAi();
      console.log(`快捷面板入口图标位置: x=${center.x} y=${center.y}（AI 定位）`);
      return center;
    };

    const icon = await locateEntryIcon();
    await moveAway();

    // ========== 步骤1: 鼠标hover到快捷面板入口图标（区域）上 ==========
    console.log('\n====== 步骤1: 鼠标hover到快捷面板入口图标上 ======');
    await hoverIcon(icon);
    await agent.aiAssert(
      '当前任务栏右下角时间左侧的快捷面板入口图标处于悬停状态：图标区域带有hover高亮底色，并显示tooltip提示"快捷设置"（英文环境为Quick actions），展示正常',
      { timeout: 10000 }
    );
    console.log('步骤1 PASS');

    // ========== 步骤2: 再鼠标移出此图标 ==========
    console.log('\n====== 步骤2: 鼠标移出快捷面板入口图标 ======');
    await moveAway();
    await agent.aiAssert(
      '当前任务栏右下角时间左侧的快捷面板入口图标处于默认状态：图标周围没有hover高亮底色，图标及其上方、附近没有任何文字提示气泡，任务栏整体显示正常',
      { timeout: 10000 }
    );
    console.log('步骤2 PASS');

    // ========== 步骤3: 多次来回hover到此图标，再移出 ==========
    console.log('\n====== 步骤3: 多次来回hover并移出 ======');
    for (let i = 1; i <= 3; i++) {
      await hoverIcon(icon);
      await agent.aiAssert(
        `第 ${i} 次hover后，当前快捷面板入口图标处于悬停状态：图标区域带有hover高亮底色，并显示tooltip提示"快捷设置"（英文环境为Quick actions），展示正常`,
        { timeout: 10000 }
      );
      await moveAway();
      await agent.aiAssert(
        `第 ${i} 次移出后，当前快捷面板入口图标处于默认状态：图标周围没有hover高亮底色，图标及其上方、附近没有任何文字提示气泡，任务栏整体显示正常`,
        { timeout: 10000 }
      );
      console.log(`步骤3 第 ${i} 次 PASS`);
    }
    console.log('步骤3 PASS');

  }, { timeout: 600000, tags: ['1503781', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    // 鼠标移回桌面空白处，避免残留hover状态
    const r = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
    const m = (r.stdout || '').trim().match(/(\d+)x(\d+)/);
    if (m) {
      await system.exec(`xdotool mousemove ${Math.round(Number(m[1]) / 2)} ${Math.round(Number(m[2]) / 3)}`);
    }
    await device.releaseAllKeys();
    await uos.showDesktop();
  });
});
