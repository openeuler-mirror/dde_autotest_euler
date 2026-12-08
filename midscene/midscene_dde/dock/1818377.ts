/**
 * 用例 PMSID: 1818377
 * 用例标题: 【任务栏】【插件区域】声音插件&快捷面板组合键，快捷面板鼠标右键事件检查
 * 生成时间: 2026-11-05 20:10:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1818377-【任务栏】【插件区域】声音插件&快捷面板组合键，快捷面板鼠标右键事件检查', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1818377-【任务栏】【插件区域】声音插件&快捷面板组合键，快捷面板鼠标右键事件检查', async ({ device, agent, uos, system }) => {
    const delay = (ms) => new Promise(r => setTimeout(r, ms));

    // 获取任务栏几何
    async function getDockGeometry() {
      const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
      const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
      if (!m) throw new Error(`获取任务栏几何失败: ${r.stdout}`);
      return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
    }

    // 获取快捷面板展开状态（隐藏态为 10x10 占位，展开后宽>=200 且 高>=250）
    async function getQuickPanelGeom() {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      for (const line of (r.stdout || '').split('\n')) {
        if (!line.includes('dde-shell/panelpopup')) continue;
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!m) continue;
        const width = Number(m[1]);
        const height = Number(m[2]);
        return { open: width >= 200 && height >= 250, width, height };
      }
      return { open: false, width: 0, height: 0 };
    }

    // 获取右键菜单展开状态（panelmenu 隐藏态为 10x10，展开后宽>30）
    async function getPanelMenuGeom() {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      for (const line of (r.stdout || '').split('\n')) {
        if (!line.includes('dde-shell/panelmenu')) continue;
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (!m) continue;
        const width = Number(m[1]);
        if (width > 30) {
          return { open: true, width, height: Number(m[2]), x: Number(m[3]), y: Number(m[4]) };
        }
      }
      return { open: false, width: 0, height: 0 };
    }

    // 扫描托盘区域图标簇
    async function scanTrayClusters() {
      const dock = await getDockGeometry();
      const startX = dock.x + Math.round(dock.width * 0.6);
      const w = dock.x + dock.width - startX;
      const h = Math.min(32, dock.height);
      const y = dock.y + Math.floor((dock.height - h) / 2);
      const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -i :0 -frames:v 1 /tmp/midscene_qs.png && ` +
        `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_qs.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
        `od -An -v -tu1 | tr -s " \\n" "\\n" | awk -v w=${w} 'NF{v=$1+0; c=(n%w); if(v<200)cnt[c]++; n++} END{s=-1; for(c=0;c<w;c++){if(cnt[c]>=3){if(s<0)s=c} else {if(s>=0){printf "%d-%d ", s, c-1; s=-1}}} if(s>=0)printf "%d-%d ", s, w-1; print ""}'`;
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
        if (last && sg.x1 - last.x2 <= 3) last.x2 = sg.x2;
        else merged.push({ x1: sg.x1, x2: sg.x2 });
      }
      const cy = dock.y + Math.round(dock.height / 2);
      return merged
        .filter(sg => sg.x2 - sg.x1 >= 6)
        .map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1, left: startX + sg.x1, right: startX + sg.x2 }));
    }

    // 点击桌面空白区域关闭已展开的面板/菜单
    async function closeAll() {
      await system.exec('DISPLAY=:0 xdotool mousemove 500 300 && sleep 0.3 && DISPLAY=:0 xdotool click 1');
      await delay(1000);
    }

    // 左键点击指定位置
    async function leftClick(c) {
      await system.exec(`DISPLAY=:0 xdotool mousemove ${c.x} ${c.y} && sleep 0.3 && DISPLAY=:0 xdotool mousedown 1 && sleep 0.15 && DISPLAY=:0 xdotool mouseup 1`);
    }

    // 右键点击指定位置
    async function rightClick(c) {
      await system.exec(`DISPLAY=:0 xdotool mousemove ${c.x} ${c.y} && sleep 0.3 && DISPLAY=:0 xdotool click 3`);
    }

    // 步骤1: 定位任务栏快捷面板（快捷设置）图标
    // 快捷面板图标位于时间文本左侧，左键点击展开快捷面板（330x470），右键点击无响应；
    // 其左侧相邻的"声音"插件图标右键会弹出"静音/声音设置"菜单，通过右键无响应特征区分两者
    console.log('步骤1: 定位任务栏快捷面板（快捷设置）图标');
    const clusters = await scanTrayClusters();
    const dtIdx = clusters.reduce((acc, c, i) => (c.width >= 40 ? i : acc), -1);
    const candidates = [];
    if (dtIdx > 0) {
      for (let i = dtIdx - 1; i >= Math.max(0, dtIdx - 4); i--) candidates.push(clusters[i]);
    }
    if (!candidates.length) candidates.push(...clusters.slice(-5).reverse());
    console.log(`托盘图标簇: ${clusters.map(c => `${c.x}(${c.width}px)`).join(' ')}；候选: ${candidates.map(c => c.x).join(',')}`);

    let targetIcon = null;
    for (const c of candidates) {
      await closeAll();
      // 左键点击：判断是否为"左键展开快捷面板"的插件图标
      await leftClick(c);
      await delay(1800);
      const g = await getQuickPanelGeom();
      await closeAll();
      if (!g.open) continue;
      // 右键点击：声音插件会弹菜单，快捷面板图标右键无响应
      await rightClick(c);
      await delay(2000);
      const menu = await getPanelMenuGeom();
      const panel = await getQuickPanelGeom();
      await closeAll();
      if (!menu.open && !panel.open) {
        targetIcon = c;
        console.log(`已确认快捷面板图标位置: x=${c.x} y=${c.y}`);
        break;
      }
      console.log(`候选 x=${c.x} 右键有响应（声音插件菜单），跳过`);
    }
    if (!targetIcon) {
      throw new Error('未能定位任务栏快捷面板（快捷设置）图标');
    }

    // 步骤2: 鼠标右键任务栏上的快捷面板图标
    console.log(`步骤2: 鼠标右键任务栏快捷面板图标（x=${targetIcon.x}, y=${targetIcon.y}）`);
    await rightClick(targetIcon);
    await delay(2500);

    // 预期1: 没有响应，快捷面板插件无鼠标右键事件
    console.log('步骤3: 检查右键快捷面板图标后是否有响应');
    const menuAfter = await getPanelMenuGeom();
    const panelAfter = await getQuickPanelGeom();
    if (menuAfter.open || panelAfter.open) {
      throw new Error(`右键快捷面板图标后有响应（弹出菜单: ${menuAfter.open}，面板展开: ${panelAfter.open}），预期无响应`);
    }
    console.log('校验通过：右键快捷面板图标后没有响应，快捷面板插件无鼠标右键事件');
    await agent.aiAssert('当前屏幕上没有弹出任何右键菜单、浮动面板或快捷操作面板，桌面任务栏状态正常', { deepThink: true });
  }, { timeout: 600000, tags: ['1818377', 'level3'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });
});
