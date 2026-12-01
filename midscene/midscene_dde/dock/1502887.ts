/**
 * 用例 PMSID: 1502887
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-左键点击剪贴板正常响应调出窗口
 * 生成时间: 2026-11-06
 * 用例编写人: UT001707（陈慧）
 */

describe('1502887-【任务栏】【快捷面板】快捷面板插件图标操作-左键点击剪贴板正常响应调出窗口', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：默认未展示剪贴板弹窗
    await system.exec('killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1502887-【任务栏】【快捷面板】快捷面板插件图标操作-左键点击剪贴板正常响应调出窗口', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();

    // —— 打开快捷面板（参考 1503899 已验证实现：确定性托盘图标点击 + 几何确认 + AI 回退） ——

    const getWindowGeomByName = async (name) => {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      for (const line of ((r.stdout || '').split('\n'))) {
        if (!line.includes(name)) continue;
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!m) continue;
        const abs = line.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
        return {
          width: Number(m[1]),
          height: Number(m[2]),
          x: abs ? Number(abs[1]) : Number(m[3]),
          y: abs ? Number(abs[2]) : Number(m[4]),
        };
      }
      return null;
    };

    // 快捷面板隐藏时为 10x10 占位，展开后为面板真实尺寸
    const getQuickPanelGeom = async () => {
      const g = await getWindowGeomByName('dde-shell/panelpopup');
      if (!g) return { open: false, width: 0, height: 0, x: 0, y: 0 };
      return { open: g.width >= 200 && g.height >= 250, width: g.width, height: g.height, x: g.x, y: g.y };
    };

    const getDockGeometry = async () => {
      const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
      const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
      if (!m) throw new Error(`获取任务栏几何失败: ${r.stdout} ${r.stderr || ''}`);
      return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
    };

    // 扫描任务栏右侧托盘图标列簇（像素灰度分析，返回各图标簇中心坐标）
    const scanTrayClusters = async () => {
      const dock = await getDockGeometry();
      const startX = dock.x + Math.round(dock.width * 0.6);
      const w = dock.x + dock.width - startX;
      const h = Math.min(32, dock.height);
      const y = dock.y + Math.floor((dock.height - h) / 2);
      const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -i :0 -frames:v 1 /tmp/midscene_1502887_tray.png && ` +
        `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_1502887_tray.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
        `od -An -v -tu1 | tr -s " \\n" "\\n" | awk -v w=${w} 'NF{v=$1+0; c=(n%w); if(v<200)cnt[c]++; n++} END{s=-1; for(c=0;c<w;c++){if(cnt[c]>=3){if(s<0)s=c} else {if(s>=0){printf "%d-%d ", s, c-1; s=-1}}} if(s>=0)printf "%d-%d ", s, w-1; print ""}'`;
      let merged = [];
      for (let attempt = 1; attempt <= 2; attempt++) {
        const r = await system.exec(cmd);
        const segs = [];
        for (const seg of ((r.stdout || '').trim()).split(/\s+/)) {
          const mm = seg.match(/^(\d+)-(\d+)$/);
          if (!mm) continue;
          segs.push({ x1: Number(mm[1]), x2: Number(mm[2]) });
        }
        merged = [];
        for (const sg of segs) {
          const last = merged[merged.length - 1];
          if (last && sg.x1 - last.x2 <= 3) {
            last.x2 = sg.x2;
          } else {
            merged.push({ x1: sg.x1, x2: sg.x2 });
          }
        }
        const giant = merged.length === 1 && merged[0].x2 - merged[0].x1 > w * 0.6;
        if (!giant) break;
        if (attempt === 2) throw new Error('屏幕疑似处于锁屏或整屏变暗状态，无法定位托盘图标，请先解锁远程桌面');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      const cy = dock.y + Math.round(dock.height / 2);
      return merged
        .filter(sg => sg.x2 - sg.x1 >= 6)
        .map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1, left: startX + sg.x1, right: startX + sg.x2 }));
    };

    const openPanel = async () => {
      let geom = await getQuickPanelGeom();
      if (geom.open) return geom;

      // 1) 确定性：托盘图标簇（时间文本左侧的快捷设置图标区）逐个左键点击
      try {
        const clusters = await scanTrayClusters();
        const dtIdx = clusters.reduce((acc, c, i) => (c.width >= 40 ? i : acc), -1);
        const candidates = [];
        if (dtIdx > 0) {
          for (let i = dtIdx - 1; i >= Math.max(0, dtIdx - 4); i--) candidates.push(clusters[i]);
        }
        if (!candidates.length) candidates.push(...clusters.slice(-5).reverse());
        for (const c of candidates) {
          await device.pressKey('Escape');
          await new Promise(resolve => setTimeout(resolve, 500));
          await system.exec(`DISPLAY=:0 xdotool mousemove ${c.x - 6} ${c.y} mousemove ${c.x} ${c.y} mousedown 1 sleep 0.15 mouseup 1`);
          await new Promise(resolve => setTimeout(resolve, 1600));
          geom = await getQuickPanelGeom();
          if (geom.open) {
            console.log(`快捷面板已打开：点击托盘图标 x=${c.x}`);
            return geom;
          }
        }
      } catch (e) {
        console.log(`确定性打开快捷面板失败，回退 AI 定位: ${e.message}`);
      }

      // 2) AI 回退：尝试多个候选托盘图标
      const targets = ['任务栏右下角的快捷设置图标', '任务栏右下角的声音图标', '任务栏右下角的音量图标', '任务栏右下角的网络图标'];
      for (let i = 0; i < 10; i++) {
        await device.pressKey('Escape');
        await new Promise(resolve => setTimeout(resolve, 500));
        const t = targets[i % targets.length];
        try {
          await agent.aiTap(t, { deepThink: true });
        } catch (e) {
          console.log(`点击"${t}"失败: ${e.message}`);
        }
        await new Promise(resolve => setTimeout(resolve, 1500));
        geom = await getQuickPanelGeom();
        if (geom.open) {
          console.log(`快捷面板已打开（AI 点击"${t}"）`);
          return geom;
        }
      }
      throw new Error('快捷面板未能打开');
    };

    // 关闭剪贴板窗口并回到桌面
    const closeClipboard = async () => {
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 300));
      try { await uos.closeCurrentWindow(); } catch (e) { /* 无窗口可关时忽略 */ }
      await system.exec('killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true');
      await new Promise(resolve => setTimeout(resolve, 600));
      await uos.showDesktop();
      await new Promise(resolve => setTimeout(resolve, 300));
    };

    // 左键点击剪贴板插件图标（Row3 行左边）
    const clickClipboard = async () => {
      await agent.aiAction('用鼠标左键点击屏幕上快捷面板里、Row3 行左边的剪贴板插件图标');
      await new Promise(resolve => setTimeout(resolve, 800));
    };

    // ========== 步骤1: 左键点击剪贴板插件图标 ==========
    console.log('\n====== 步骤1: 左键点击剪贴板插件图标 ======');
    await openPanel();
    await clickClipboard();
    await agent.aiAssert('屏幕右侧剪贴板窗口已打开，快捷面板窗口已关闭', { timeout: 30000 });
    console.log('步骤1 PASS');
    await closeClipboard();

    // ========== 步骤2: 多次左键点击剪贴板插件图标 ==========
    console.log('\n====== 步骤2: 多次左键点击剪贴板插件图标 ======');
    for (let i = 0; i < 2; i++) {
      await openPanel();
      await clickClipboard();
      await agent.aiAssert('剪贴板窗口已打开，快捷面板窗口已关闭', { timeout: 30000 });
      console.log(`步骤2 第${i + 1}次点击 PASS`);
      await closeClipboard();
    }
    console.log('步骤2 PASS');

    // ========== 步骤3: 先打开快捷面板，快捷键调出剪贴板，再左键点击剪贴板图标收起 ==========
    console.log('\n====== 步骤3: 快捷键调出剪贴板后，左键点击剪贴板图标收起 ======');
    await openPanel();
    await system.exec('xdotool key super+v');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiAssert('剪贴板窗口已打开，快捷面板窗口已关闭', { timeout: 30000 });
    // 再打开快捷面板，左键点击剪贴板图标，应使剪贴板窗口即时收起消失
    await openPanel();
    await clickClipboard();
    await agent.aiAssert('剪贴板窗口即时收起消失，快捷面板窗口已关闭', { timeout: 30000 });
    console.log('步骤3 PASS');

  }, { timeout: 600000, tags: ['1502887', 'level2'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec('killall dde-clipboard dde-clipboard-daemon 2>/dev/null || true');
    await device.pressKey('Escape');
    await uos.showDesktop();
  });
});