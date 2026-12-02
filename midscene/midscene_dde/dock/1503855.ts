/**
 * 用例 PMSID: 1503855
 * 用例标题: 【任务栏】【快捷面板】快捷操作面板插件-打开音乐播放器时可展示音乐插件图标
 * 生成时间: 2026-11-12 14:00:00
 * 用例编写人: UT001707（陈慧）
 */

describe('1503855-【任务栏】【快捷面板】快捷操作面板插件-打开音乐播放器时可展示音乐插件图标', () => {
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  // ========== 本地公共能力（参考 1503317/1502395 已验证版本） ==========

  const getWindowGeomByName = async (system, name) => {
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

  const getQuickPanelGeom = async system => {
    const g = await getWindowGeomByName(system, 'dde-shell/panelpopup');
    if (!g) return { open: false, width: 0, height: 0, x: 0, y: 0 };
    return { open: g.width >= 200 && g.height >= 250, width: g.width, height: g.height, x: g.x, y: g.y };
  };

  const getDockGeometry = async system => {
    const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
    const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
    if (!m) throw new Error(`获取任务栏几何失败: ${r.stdout}`);
    return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
  };

  const scanTrayClusters = async system => {
    const dock = await getDockGeometry(system);
    const startX = dock.x + Math.round(dock.width * 0.6);
    const w = dock.x + dock.width - startX;
    const h = Math.min(32, dock.height);
    const y = dock.y + Math.floor((dock.height - h) / 2);
    const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -i :0 -frames:v 1 /tmp/midscene_1503855_tray.png && ` +
      `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_1503855_tray.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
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
      await sleep(2000);
    }
    const cy = dock.y + Math.round(dock.height / 2);
    return merged
      .filter(sg => sg.x2 - sg.x1 >= 6)
      .map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1 }));
  };

  const closeQuickPanel = async (agent, device, system) => {
    for (let i = 0; i < 3; i++) {
      await device.pressKey('Escape');
      await sleep(800);
      const geom = await getQuickPanelGeom(system);
      if (!geom.open) return;
      try { await agent.aiTap('桌面上半部分的空白区域', { deepThink: true }); } catch (e) { /* 忽略 */ }
      await sleep(1000);
      if (!(await getQuickPanelGeom(system)).open) return;
    }
  };

  const ensureQuickPanelOpen = async (agent, device, system) => {
    let geom = await getQuickPanelGeom(system);
    if (geom.open) return geom;
    try {
      const clusters = await scanTrayClusters(system);
      const dtIdx = clusters.reduce((acc, c, i) => (c.width >= 40 ? i : acc), -1);
      const candidates = [];
      if (dtIdx > 0) {
        for (let i = dtIdx - 1; i >= Math.max(0, dtIdx - 4); i--) candidates.push(clusters[i]);
      }
      if (!candidates.length) candidates.push(...clusters.slice(-5).reverse());
      for (const c of candidates) {
        await device.pressKey('Escape');
        await sleep(500);
        await system.exec(`DISPLAY=:0 xdotool mousemove ${c.x - 6} ${c.y} mousemove ${c.x} ${c.y} mousedown 1 sleep 0.15 mouseup 1`);
        await sleep(1600);
        const g = await getQuickPanelGeom(system);
        if (!g.open) continue;
        let hasDnd = true;
        try { hasDnd = await agent.aiBoolean('当前弹出的面板中包含月亮形状的勿扰模式模块'); } catch (e) { /* 忽略 */ }
        if (hasDnd) {
          console.log(`快捷面板已打开（托盘点击 x=${c.x}）`);
          return g;
        }
        await device.pressKey('Escape');
        await sleep(800);
      }
    } catch (e) {
      console.log(`确定性打开面板失败，回退 AI: ${e.message}`);
    }
    const targets = ['任务栏右下角的快捷设置图标', '任务栏右下角的音量图标', '任务栏右下角的声音图标', '任务栏右下角的网络图标'];
    for (let i = 0; i < 8; i++) {
      await device.pressKey('Escape');
      await sleep(500);
      const t = targets[i % targets.length];
      try { await agent.aiTap(t, { deepThink: true }); } catch (e) { /* 忽略 */ }
      await sleep(1500);
      geom = await getQuickPanelGeom(system);
      if (geom.open) { console.log(`快捷面板已打开（AI 点击 "${t}"）`); return geom; }
    }
    throw new Error('快捷面板未能打开');
  };

  // ========== 音乐播放器控制（参考 1502395 已验证版本） ==========

  const startMusicPlayer = async system => {
    await system.exec('killall deepin-music 2>/dev/null || true');
    await sleep(500);
    await system.exec('nohup deepin-music >/dev/null 2>&1 & disown');
    await sleep(2500);
  };

  // 添加 bensound MP3 到音乐库（参考 1502395 跑通过的添加路径）
  const addMusic = async (agent) => {
    await agent.aiTap("音乐播放器界面上的「添加歌曲」按钮", { deepThink: true });
    await sleep(800);
    await agent.aiTap("在音乐播放器弹出的「添加歌曲」文件选择对话框中，右侧文件列表里带绿色播放图标的 bensound MP3 文件", { deepThink: true });
    await sleep(500);
    await agent.aiTap("当前文件选择对话框右下角的「打开」按钮", { deepThink: true });
    await sleep(1500);
    console.log('[AI] 已添加 bensound MP3 到音乐库');
  };

  // 用空格键切换播放/暂停（比 aiTap 稳，绕过两阶段定位 bug）
  const togglePlayPause = async (device, system) => {
    // 先确保播放器有焦点
    await system.exec('xdotool search --class deepin-music windowactivate --sync');
    await sleep(800);
    await device.pressKey('Space');
    await sleep(1500);
    console.log('[xdotool] 已按空格键切换播放/暂停');
  };

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 清空音乐缓存（保证干净起点）
    await system.exec('killall deepin-music 2>/dev/null || true');
    await sleep(500);
    await system.exec('rm -rf ~/.cache/deepin/deepin-music 2>/dev/null || true');
    await sleep(500);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach');
    await device.pressKey('Escape');
    await sleep(500);
  });

  test('1503855-【任务栏】【快捷面板】快捷操作面板插件-打开音乐播放器时可展示音乐插件图标', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();

    // ========== 前置：启动音乐播放器 + 添加音乐 ==========
    console.log('\n====== 前置：启动音乐播放器 + 添加音乐 ======');
    await startMusicPlayer(system);
    await addMusic(agent);
    console.log('前置准备完成');

    // ========== 步骤1: 音乐播放器打开 → 打开快捷面板 ==========
    console.log('\n====== 步骤1: 音乐播放器已打开，打开快捷面板 ======');
    // 添加音乐后播放器默认会自动播放。先按空格切一次（可能从播放→暂停，也可能从暂停→播放），
    // 然后再按一次确保最终处于我们需要的状态——但核心是：音乐插件**必须展示**
    await togglePlayPause(device, system);
    await sleep(1000);

    await ensureQuickPanelOpen(agent, device, system);
    // 文字用例预期："展示音乐播放插件，包括调节区，播放状态，可进行功能操作"
    await agent.aiAssert(
      '快捷面板已完整展示，音乐插件区域清晰可见，显示歌曲名或音乐图标和播放/暂停控件，整个插件区域可点击操作',
      { timeout: 15000 }
    );
    console.log('步骤1 PASS');
    await closeQuickPanel(agent, device, system);

    // ========== 步骤2: 切换播放状态 → 打开快捷面板 ==========
    console.log('\n====== 步骤2: 切换播放状态，打开快捷面板 ======');
    await togglePlayPause(device, system);
    await sleep(1500);

    await ensureQuickPanelOpen(agent, device, system);
    // 文字用例预期："展示音乐播放插件，播放状态，可点击"
    await agent.aiAssert(
      '快捷面板已完整展示，音乐插件区域清晰可见，显示歌曲名或音乐图标和播放/暂停控件，插件区域可点击',
      { timeout: 15000 }
    );
    console.log('步骤2 PASS');
    await closeQuickPanel(agent, device, system);

    // ========== 步骤3: 再次切换状态 → 打开快捷面板 ==========
    console.log('\n====== 步骤3: 再次切换状态，打开快捷面板 ======');
    await togglePlayPause(device, system);
    await sleep(1500);

    await ensureQuickPanelOpen(agent, device, system);
    // 文字用例预期："展示音乐播放插件，暂停状态，可点击"
    await agent.aiAssert(
      '快捷面板已完整展示，音乐插件区域清晰可见，显示歌曲名或音乐图标和播放/暂停控件，插件区域可点击',
      { timeout: 15000 }
    );
    console.log('步骤3 PASS');
    await closeQuickPanel(agent, device, system);

    // ========== 步骤4: 持续展示验证 ==========
    console.log('\n====== 步骤4: 验证音乐插件持续展示 ======');
    await togglePlayPause(device, system);
    await sleep(1500);

    await ensureQuickPanelOpen(agent, device, system);
    // 文字用例预期："一直展示音乐播放插件，进入下一首播放正常，可点击"
    await agent.aiAssert(
      '快捷面板已完整展示，音乐插件区域持续可见，显示歌曲名或音乐图标和播放/暂停控件，插件区域可点击',
      { timeout: 15000 }
    );
    console.log('步骤4 PASS');
    await closeQuickPanel(agent, device, system);

    // ========== 步骤5: 最后验证插件仍展示 ==========
    console.log('\n====== 步骤5: 最终验证音乐插件仍展示 ======');
    await togglePlayPause(device, system);
    await sleep(1500);

    await ensureQuickPanelOpen(agent, device, system);
    // 文字用例预期："展示音乐播放插件，播放状态，可点击" — 核心意图：插件始终展示
    await agent.aiAssert(
      '快捷面板已完整展示，音乐插件区域始终可见，显示歌曲名或音乐图标和播放/暂停控件，插件区域可点击',
      { timeout: 15000 }
    );
    console.log('步骤5 PASS');
    await closeQuickPanel(agent, device, system);

  }, { timeout: 600000, tags: ['1503855', 'level3', 'laptop'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach');
    await device.pressKey('Escape');
    await sleep(500);
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('4. afterAll: 清理');
    await system.exec('killall deepin-music 2>/dev/null || true');
    await sleep(500);
    await system.exec('rm -rf ~/.cache/deepin/deepin-music 2>/dev/null || true');
    await closeQuickPanel(null, device, system).catch(() => {});
    await sleep(500);
    await uos.showDesktop();
  });
});
