/**
 * 用例 PMSID: 1503269
 * 用例标题: 【任务栏】【快捷面板】【性能模式】性能模式插件显示检查
 * 生成时间: 2026-11-06
 * 用例编写人: UT001707（陈慧）
 */

describe('1503269-【任务栏】【快捷面板】【性能模式】性能模式插件显示检查', () => {
  const PLUGINS = 'busctl --user call --json=short org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 plugins';
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  // ========== 本地公共能力 ==========
  // 说明：执行环境 TESTCASE_DIR 可能指向 apps 目录，动态 import common.ts 会报 ERR_MODULE_NOT_FOUND，
  // 故将用到的能力本地实现，保证脚本自包含。

  // 按窗口名从 xwininfo -root -tree 中解析窗口几何（优先取行尾相对根窗口的绝对坐标）
  const getWindowGeomByName = async (system, name) => {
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

  // 快捷面板隐藏时为 10x10 占位，展开后为面板真实尺寸（高度>=250、宽度>=200）
  const getQuickPanelGeom = async system => {
    const g = await getWindowGeomByName(system, 'dde-shell/panelpopup');
    if (!g) return { open: false, width: 0, height: 0, x: 0, y: 0 };
    return { open: g.width >= 200 && g.height >= 250, width: g.width, height: g.height, x: g.x, y: g.y };
  };

  const getDockGeometry = async system => {
    const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
    const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
    if (!m) {
      throw new Error(`获取任务栏几何失败: ${r.stdout} ${r.stderr || ''}`);
    }
    return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
  };

  // 扫描任务栏右侧托盘的图标列簇（把"时间"文本块作为锚点）
  const scanTrayClusters = async system => {
    const dock = await getDockGeometry(system);
    const startX = dock.x + Math.round(dock.width * 0.6);
    const w = dock.x + dock.width - startX;
    const h = Math.min(32, dock.height);
    const y = dock.y + Math.floor((dock.height - h) / 2);
    const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -i :0 -frames:v 1 /tmp/midscene_1503269_tray.png && ` +
      `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_1503269_tray.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
      `od -An -v -tu1 | tr -s " \\n" "\\n" | awk -v w=${w} 'NF{v=$1+0; c=(n%w); if(v<200)cnt[c]++; n++} END{s=-1; for(c=0;c<w;c++){if(cnt[c]>=3){if(s<0)s=c} else {if(s>=0){printf "%d-%d ", s, c-1; s=-1}}} if(s>=0)printf "%d-%d ", s, w-1; print ""}'`;
    let merged = [];
    // 锁屏/息屏时整屏变暗，托盘会被判成一整簇暗像素；等待后重试一次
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
      if (attempt === 2) {
        throw new Error('屏幕疑似处于锁屏或整屏变暗状态，无法定位托盘图标，请先解锁远程桌面');
      }
      await sleep(2000);
    }
    const cy = dock.y + Math.round(dock.height / 2);
    return merged
      .filter(sg => sg.x2 - sg.x1 >= 6)
      .map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1, left: startX + sg.x1, right: startX + sg.x2 }));
  };

  // 关闭快捷面板，并用窗口几何确认已收起
  const closeQuickPanel = async (agent, device, system) => {
    for (let i = 0; i < 3; i++) {
      await device.pressKey('Escape');
      await sleep(800);
      let geom = await getQuickPanelGeom(system);
      if (!geom.open) return;
      try {
        await agent.aiTap('桌面上半部分的空白区域', { deepThink: true });
      } catch (e) {
        console.log(`点击桌面空白区域失败: ${e.message}`);
      }
      await sleep(1000);
      geom = await getQuickPanelGeom(system);
      if (!geom.open) return;
    }
    console.log('快捷面板关闭失败，继续后续步骤');
  };

  // 打开快捷面板：确定性点击"时间"左侧的快捷设置图标，失败回退 AI 定位
  const ensureQuickPanelOpen = async (agent, device, system) => {
    let geom = await getQuickPanelGeom(system);
    if (geom.open) return geom;

    try {
      const clusters = await scanTrayClusters(system);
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
      console.log(`托盘图标簇: ${clusters.map(c => `${c.left}-${c.right}(${c.width}px)`).join(' ')}；候选(右→左): ${candidates.map(c => c.x).join(',')}`);
      for (const c of candidates) {
        await device.pressKey('Escape');
        await sleep(500);
        await system.exec(`DISPLAY=:0 xdotool mousemove ${c.x - 6} ${c.y} mousemove ${c.x} ${c.y} mousedown 1 sleep 0.15 mouseup 1`);
        await sleep(1600);
        const g = await getQuickPanelGeom(system);
        if (!g.open) {
          console.log(`点击托盘图标 x=${c.x} 后面板未展开，继续向左尝试`);
          continue;
        }
        let hasDnd = true;
        try {
          hasDnd = await agent.aiBoolean('当前弹出的面板中包含月亮形状的勿扰模式模块');
        } catch (e) {
          console.log(`勿扰模式模块存在性判定失败，按面板已展开处理: ${e.message}`);
        }
        if (hasDnd) {
          console.log(`快捷面板已打开：点击托盘图标 x=${c.x}，面板 ${g.width}x${g.height}+${g.x}+${g.y}`);
          return g;
        }
        console.log(`点击托盘图标 x=${c.x} 展开的面板不含勿扰模式模块，继续向左尝试`);
      }
    } catch (e) {
      console.log(`确定性打开快捷面板失败，回退 AI 定位: ${e.message}`);
    }

    const targets = ['任务栏右下角的快捷设置图标', '任务栏右下角的音量图标', '任务栏右下角的声音图标', '任务栏右下角的网络图标'];
    for (let i = 0; i < 8; i++) {
      await device.pressKey('Escape');
      await sleep(500);
      const t = targets[i % targets.length];
      try {
        await agent.aiTap(t, { deepThink: true });
      } catch (e) {
        console.log(`点击"${t}"失败: ${e.message}`);
      }
      await sleep(1500);
      geom = await getQuickPanelGeom(system);
      if (!geom.open) continue;
      let hasDnd = true;
      try {
        hasDnd = await agent.aiBoolean('当前弹出的面板中包含月亮形状的勿扰模式模块');
      } catch (e) {
        console.log(`勿扰模式模块存在性判定失败，按面板已展开处理: ${e.message}`);
      }
      if (hasDnd) return geom;
      console.log(`点击"${t}"展开的面板不含勿扰模式模块，关闭后重试其它托盘图标`);
      await device.pressKey('Escape');
      await sleep(800);
    }
    throw new Error('快捷面板未能打开（未找到包含勿扰模式模块的面板）');
  };

  // 读取快捷面板插件列表（id、中文名、key、是否驻留到任务栏）
  const getPlugins = async system => {
    const r = await system.exec(PLUGINS);
    let parsed;
    try {
      parsed = JSON.parse((r.stdout || '').trim());
    } catch (e) {
      throw new Error(`解析快捷面板插件列表失败: ${r.stdout} ${r.stderr || ''}`);
    }
    const data = parsed.data && parsed.data[0];
    if (!Array.isArray(data)) {
      throw new Error(`快捷面板插件列表格式异常: ${r.stdout} ${r.stderr || ''}`);
    }
    return data.map(it => ({ id: it[0], name: it[1], key: it[2], visible: it[5] }));
  };

  beforeAll(async ({ device, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry >/dev/null 2>&1 || true');
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await sleep(500);
  });

  test('1503269-【任务栏】【快捷面板】【性能模式】性能模式插件显示检查', async ({ device, agent, system }) => {
    // ========== 步骤1: 点击任务栏上的快捷面板图标，检查性能模式插件是否显示 ==========
    console.log('\n====== 步骤1: 点击任务栏上的快捷面板图标，检查性能模式插件是否显示 ======');
    const geom = await ensureQuickPanelOpen(agent, device, system);
    await agent.aiAssert('快捷面板界面已正常展示，面板内展示的是快捷设置插件，界面显示正常', { timeout: 15000 });

    // 确定性校验：快捷面板插件列表中不存在性能模式插件（按 id / 中文名匹配）
    const plugins = await getPlugins(system);
    console.log(`快捷面板插件(${plugins.length}项): ${plugins.map(p => `${p.id}/${p.name}`).join(', ')}`);
    const hasPerformance = plugins.some(p => /performance/i.test(p.id) || /性能模式/.test(p.name));
    if (hasPerformance) {
      const hit = plugins.find(p => /performance/i.test(p.id) || /性能模式/.test(p.name));
      throw new Error(`快捷面板中不应显示性能模式插件，实际发现: ${hit.id}/${hit.name}`);
    }

    // 界面断言：性能模式插件不应显示在快捷面板中
    await agent.aiAssert('快捷面板界面中不显示性能模式插件', { timeout: 15000 });
    console.log(`快捷面板已展开(${geom.width}x${geom.height}+${geom.x}+${geom.y})，未显示性能模式插件`);
    console.log('步骤1 PASS');
  }, { timeout: 600000, tags: ['1503269', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await sleep(500);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await closeQuickPanel(agent, device, system);
    await sleep(1000);
    await uos.showDesktop();
  });
});
