/**
 * 用例 PMSID: 1502393
 * 用例标题: 【任务栏】【快捷面板】快捷操作面板插件展示-播放音乐后，再重新打开后展示默认状态
 * 生成时间: 2026-11-06
 * 用例编写人: UT001707（陈慧）
 */

describe('1502393-【任务栏】【快捷面板】快捷操作面板插件展示-播放音乐后，再重新打开后展示默认状态', () => {
  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    await system.exec('killall deepin-music 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1502393-【任务栏】【快捷面板】快捷操作面板插件展示-播放音乐后，再重新打开后展示默认状态', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();

    // —— 打开快捷面板的确定性实现（参考 1503899 / 1502887 已验证版本）——

    const getWindowGeomByName = async (name) => {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      for (const line of ((r.stdout || '').split('\n'))) {
        if (!line.includes(name)) continue;
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!m) continue;
        const abs = line.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
        return {
          width: Number(m[1]), height: Number(m[2]),
          x: abs ? Number(abs[1]) : Number(m[3]),
          y: abs ? Number(abs[2]) : Number(m[4]),
        };
      }
      return null;
    };

    const getQuickPanelGeom = async () => {
      const g = await getWindowGeomByName('dde-shell/panelpopup');
      if (!g) return { open: false, width: 0, height: 0, x: 0, y: 0 };
      return { open: g.width >= 200 && g.height >= 250, width: g.width, height: g.height, x: g.x, y: g.y };
    };

    const getDockGeometry = async () => {
      const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
      const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
      if (!m) throw new Error(`获取任务栏几何失败: ${r.stdout}`);
      return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
    };

    const scanTrayClusters = async () => {
      const dock = await getDockGeometry();
      const startX = dock.x + Math.round(dock.width * 0.6);
      const w = dock.x + dock.width - startX;
      const h = Math.min(32, dock.height);
      const y = dock.y + Math.floor((dock.height - h) / 2);
      const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -i :0 -frames:v 1 /tmp/midscene_1502393_tray.png && ` +
        `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_1502393_tray.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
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
          if (last && sg.x1 - last.x2 <= 3) { last.x2 = sg.x2; }
          else { merged.push({ x1: sg.x1, x2: sg.x2 }); }
        }
        const giant = merged.length === 1 && merged[0].x2 - merged[0].x1 > w * 0.6;
        if (!giant) break;
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      const cy = dock.y + Math.round(dock.height / 2);
      return merged
        .filter(sg => sg.x2 - sg.x1 >= 6)
        .map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1 }));
    };

    // 确定性打开快捷面板：托盘像素扫描 + xdotool 点击 + 几何确认 + AI 多候选回退
    const openPanel = async () => {
      let geom = await getQuickPanelGeom();
      if (geom.open) return geom;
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
            console.log(`快捷面板已打开（托盘点击 x=${c.x}）`);
            return geom;
          }
        }
      } catch (e) {
        console.log(`确定性打开面板失败，回退 AI: ${e.message}`);
      }
      const targets = ['任务栏右下角的快捷设置图标', '任务栏右下角的声音图标', '任务栏右下角的音量图标', '任务栏右下角的网络图标'];
      for (let i = 0; i < 10; i++) {
        await device.pressKey('Escape');
        await new Promise(resolve => setTimeout(resolve, 500));
        const t = targets[i % targets.length];
        try { await agent.aiTap(t, { deepThink: true }); } catch (e) { /* 忽略 */ }
        await new Promise(resolve => setTimeout(resolve, 1500));
        geom = await getQuickPanelGeom();
        if (geom.open) { console.log(`快捷面板已打开（AI 点击"${t}"）`); return geom; }
      }
      throw new Error('快捷面板未能打开');
    };

    const closePanel = async () => {
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 500));
    };

    // ========== 步骤1: 添加音乐并播放音乐 → 面板展示音乐插件 ==========
    console.log('\n====== 步骤1: 添加音乐并播放音乐 ======');
    await system.exec('nohup deepin-music >/dev/null 2>&1 & disown');
    await new Promise(resolve => setTimeout(resolve, 2500));
    console.log('deepin-music 已启动');

    await agent.aiTap("音乐播放器界面上的「添加歌曲」按钮", { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 800));
    await agent.aiTap("在音乐播放器弹出的「添加歌曲」文件选择对话框中，右侧文件列表里带绿色播放图标的 bensound MP3 文件", { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiTap("当前文件选择对话框右下角的「打开」按钮", { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 打开快捷面板 → 断言能看到音乐插件
    await openPanel();
    await agent.aiAssert('快捷面板已完整展示，能看到音乐插件图标或音乐播放控件', { timeout: 15000 });
    console.log('步骤1 PASS');
    await closePanel();

    // ========== 步骤2: 退出音乐播放器 → 面板不再展示音乐插件 ==========
    console.log('\n====== 步骤2: 退出音乐播放器 ======');
    await system.exec('killall deepin-music 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 3000));

    await openPanel();
    await agent.aiAssert('快捷面板已完整展示，页面上没有音乐播放插件或音乐控件区域', { timeout: 15000 });
    console.log('步骤2 PASS');
    await closePanel();

    // ========== 步骤3: 重新打开音乐播放器 → 面板展示默认状态 ==========
    console.log('\n====== 步骤3: 重新打开音乐播放器，展示默认状态 ======');
    await system.exec('nohup deepin-music >/dev/null 2>&1 & disown');
    await new Promise(resolve => setTimeout(resolve, 2500));

    await openPanel();
    await agent.aiAssert('快捷面板中音乐插件展示默认的音乐图标和标题文案，处于暂停或未播放状态，可点击开始播放', { timeout: 15000 });
    console.log('步骤3 PASS');
    await closePanel();
  }, { timeout: 600000, tags: ['1502393', 'level3', 'laptop'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    // 关闭音乐播放器并清空 deepin-music 缓存（歌单数据存储在 ~/.cache/deepin/deepin-music 下）
    await system.exec('killall deepin-music 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('rm -rf ~/.cache/deepin/deepin-music 2>/dev/null || true');
    console.log('afterAll: 已清空 ~/.cache/deepin/deepin-music 歌单数据');
    await new Promise(resolve => setTimeout(resolve, 300));
    await device.pressKey('Escape');
    await uos.showDesktop();
  });
});
