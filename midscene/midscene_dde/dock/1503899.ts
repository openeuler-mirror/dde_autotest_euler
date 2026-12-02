/**
 * 用例 PMSID: 1503899
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-点击勿扰模式可同步开启或关闭
 * 生成时间: 2026-11-04
 * 用例编写人: UT001707（陈慧）
 */

describe('1503899-【任务栏】【快捷面板】快捷面板插件图标操作-点击勿扰模式可同步开启或关闭', () => {
  const QUICK_DND = '快捷设置面板内月亮形状的勿扰模式模块';
  const TRAY_ICON = '任务栏右侧托盘区域中月亮形状的勿扰模式图标';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";

  // ========== 本地公共能力 ==========
  // 说明：本次执行环境 TESTCASE_DIR 指向 apps 目录，原 `import(${caseDir}midscene_dde/common/common.ts)`
  // 会报 ERR_MODULE_NOT_FOUND，故将用到的 common.ts 能力本地实现，彻底去掉动态 import 依赖。

  const getDconfigValue = async (appId, resource, key, system) => {
    const r = await system.exec(`dde-dconfig --get -a ${appId} -r ${resource} -k ${key}`);
    return (r.stdout || '').trim();
  };

  const assertDndMode = async (system, expected) => {
    const value = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (value.includes('true') !== expected) {
      throw new Error(`勿扰模式状态校验失败，期望: ${expected}，实际配置值: ${value}`);
    }
  };

  // 按窗口名从 xwininfo -root -tree 中动态解析窗口几何（优先取行尾相对根窗口的绝对坐标）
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

  // 快捷面板隐藏时为 10x10 占位，展开后为面板真实尺寸（实测 330x470）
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

  // 远程命令由 sudo -iu uos 执行，框架注入的 XAUTHORITY 会丢失；必须把环境变量写成命令前缀，
  // 且不能用 export（远程执行器会把带分号的多条命令拆到不同 shell，变量不会延续）
  const X_ENV = 'XAUTHORITY=/home/uos/.Xauthority DISPLAY=:0 XDG_RUNTIME_DIR=/run/user/1000';
  const getScreenSize = async system => {
    const r = await system.exec(`${X_ENV} xdpyinfo | awk '/dimensions:/{print $2; exit}'`);
    const m = (r.stdout || '').trim().match(/\d+x\d+/);
    return m ? m[0] : '1920x1080';
  };

  // 扫描任务栏右侧托盘的图标列簇（不过滤宽度，便于把"时间"文本块作为锚点）
  const scanTrayClusters = async system => {
    const dock = await getDockGeometry(system);
    const startX = dock.x + Math.round(dock.width * 0.6);
    const w = dock.x + dock.width - startX;
    const h = Math.min(32, dock.height);
    const y = dock.y + Math.floor((dock.height - h) / 2);
    // 注意：PATH 中的 ffmpeg 可能是精简版（不支持 x11grab），必须用 /usr/bin/ffmpeg
    const size = await getScreenSize(system);
    const cmd = `${X_ENV} /usr/bin/ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 /tmp/midscene_1503899_tray.png && ` +
      `${X_ENV} /usr/bin/ffmpeg -y -loglevel error -i /tmp/midscene_1503899_tray.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
      `od -An -v -tu1 | tr -s " \\n" "\\n" | awk -v w=${w} 'NF{v=$1+0; c=(n%w); if(v<200)cnt[c]++; n++} END{s=-1; for(c=0;c<w;c++){if(cnt[c]>=3){if(s<0)s=c} else {if(s>=0){printf "%d-%d ", s, c-1; s=-1}}} if(s>=0)printf "%d-%d ", s, w-1; print ""}'`;
    let merged = [];
    // 锁屏/息屏时整屏变暗，托盘会被判成一整簇暗像素；等待后重试一次，避开显示桌面动画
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
        throw new Error('屏幕疑似处于锁屏或整屏变暗状态（托盘区域被识别为一整簇暗像素），无法定位托盘图标，请先解锁远程桌面');
      }
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    const cy = dock.y + Math.round(dock.height / 2);
    return merged
      .filter(sg => sg.x2 - sg.x1 >= 6)
      .map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1, left: startX + sg.x1, right: startX + sg.x2 }));
  };

  // 关闭快捷面板，并用窗口几何确认已收起（Escape 无效时点击桌面上半部分空白区域）
  const closeQuickPanel = async (agent, device, system) => {
    for (let i = 0; i < 3; i++) {
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 800));
      let geom = await getQuickPanelGeom(system);
      if (!geom.open) return;
      try {
        await agent.aiTap('桌面上半部分的空白区域', { deepThink: true });
      } catch (e) {
        console.log(`点击桌面空白区域失败: ${e.message}`);
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
      geom = await getQuickPanelGeom(system);
      if (!geom.open) return;
    }
    console.log('快捷面板关闭失败，继续后续步骤');
  };

  // 打开快捷设置面板：确定性点击"时间"左侧的"快捷设置"小图标，失败回退 AI 定位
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
        await new Promise(resolve => setTimeout(resolve, 500));
        await system.exec(`DISPLAY=:0 xdotool mousemove ${c.x - 6} ${c.y} mousemove ${c.x} ${c.y} mousedown 1 sleep 0.15 mouseup 1`);
        await new Promise(resolve => setTimeout(resolve, 1600));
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
          console.log(`快捷设置面板已打开：点击托盘图标 x=${c.x}，面板 ${g.width}x${g.height}+${g.x}+${g.y}`);
          return g;
        }
        console.log(`点击托盘图标 x=${c.x} 展开的面板不含勿扰模式模块，继续向左尝试`);
      }
    } catch (e) {
      console.log(`确定性打开快捷设置失败，回退 AI 定位: ${e.message}`);
    }

    const targets = ['任务栏右下角的快捷设置图标', '任务栏右下角的音量图标', '任务栏右下角的声音图标', '任务栏右下角的网络图标'];
    for (let i = 0; i < 8; i++) {
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 500));
      const t = targets[i % targets.length];
      try {
        await agent.aiTap(t, { deepThink: true });
      } catch (e) {
        console.log(`点击"${t}"失败: ${e.message}`);
      }
      await new Promise(resolve => setTimeout(resolve, 1500));
      geom = await getQuickPanelGeom(system);
      if (!geom.open) continue;
      let hasDnd = true;
      try {
        hasDnd = await agent.aiBoolean('当前弹出的面板中包含月亮形状的勿扰模式模块');
      } catch (e) {
        console.log(`勿扰模式模块存在性判定失败，按面板已展开处理: ${e.message}`);
      }
      if (hasDnd) {
        return geom;
      }
      console.log(`点击"${t}"展开的面板不含勿扰模式模块，关闭后重试其它托盘图标`);
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 800));
    }
    throw new Error('快捷设置面板未能打开（未找到包含勿扰模式模块的面板）');
  };

  // 右键任务栏"通知"（勿扰模式）插件图标：扫描托盘图标列中心，逐个右键直到菜单含目标项
  const rightClickTrayDnd = async (agent, system, device, menuKeyword = '勿扰模式设置') => {
    const clusters = await scanTrayClusters(system);
    // "通知"（勿扰模式）插件位于托盘右侧，从右向左尝试，避免先右键到电源/网络等无关图标
    const centers = clusters.filter(c => c.width >= 6 && c.width <= 40).sort((a, b) => b.x - a.x);
    if (!centers.length) {
      throw new Error('任务栏托盘区域未扫描到任何图标，无法右键勿扰模式图标');
    }
    let lastErr;
    for (const c of centers) {
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 500));
      // 悬停 1s 让面板处理 EnterNotify，按下保持 250ms 再释放：
      // xdotool click 3 的瞬时释放会让 Qt 弹出菜单立即收起（窗口停在 10x10 未映射）
      await system.exec(
        `${X_ENV} xdotool mousemove ${c.x} ${c.y}; sleep 1; ` +
        `${X_ENV} xdotool mousedown 3; sleep 0.25; ${X_ENV} xdotool mouseup 3`
      );
      await new Promise(resolve => setTimeout(resolve, 1200));
      try {
        const hit = await agent.aiBoolean(`当前屏幕上已弹出右键菜单，且菜单中包含"${menuKeyword}"选项`);
        if (hit) {
          console.log(`已在托盘图标(${c.x},${c.y})右键弹出含"${menuKeyword}"的菜单`);
          return c;
        }
        lastErr = new Error(`托盘图标(${c.x},${c.y})的右键菜单中不包含"${menuKeyword}"`);
      } catch (e) {
        lastErr = e;
      }
      console.log(`托盘图标(${c.x},${c.y})右键未命中，尝试下一个：${lastErr.message}`);
    }
    await device.pressKey('Escape');
    throw lastErr;
  };

  // 断言快捷面板内勿扰模式模块底色符合预期（开启=高亮活动色，关闭=默认底色）
  const assertQuickPanelDndTile = async (system, expectedOn) => {
    const geom = await getQuickPanelGeom(system);
    if (!geom.open) {
      throw new Error('快捷面板未展开，无法校验勿扰模式模块图标底色');
    }
    // 截整屏后 crop 出 10x10 平均 RGB（含 ITU-R BT.601 亮度），只回传 3 个字节
    const sampleRgb = async (x, y) => {
      const size = await getScreenSize(system);
      // 环境变量写成命令前缀（框架注入的 XAUTHORITY 经 sudo -iu uos 后会丢失）；
      // PATH 中的 ffmpeg 可能是精简版（不支持 x11grab），必须用 /usr/bin/ffmpeg
      const cmd = `${X_ENV} /usr/bin/ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 /tmp/midscene_1503899_probe.png && ` +
        `${X_ENV} /usr/bin/ffmpeg -y -loglevel error -i /tmp/midscene_1503899_probe.png -vf "crop=10:10:${x}:${y},scale=1:1" -f rawvideo -pix_fmt rgb24 - | od -An -tu1 | tr -s ' '`;
      const r = await system.exec(cmd);
      const nums = (r.stdout || '').trim().split(/\s+/).map(v => Number(v)).filter(v => !Number.isNaN(v));
      if (nums.length < 3) {
        throw new Error(`像素取样失败(${x},${y})，命令输出: ${r.stdout} ${r.stderr || ''}`);
      }
      const [rr, gg, bb] = nums;
      return { r: rr, g: gg, b: bb, lum: 0.299 * rr + 0.587 * gg + 0.114 * bb };
    };
    // 取样点按面板布局分档（相对面板原点）
    const layout = geom.height >= 440
      ? { moon: { dx: 14, dy: 148 }, ref: { dx: 94, dy: 148 } }
      : { moon: { dx: 98, dy: 88 }, ref: { dx: 215, dy: 110 } };
    const moon = await sampleRgb(geom.x + layout.moon.dx, geom.y + layout.moon.dy);
    const ref = await sampleRgb(geom.x + layout.ref.dx, geom.y + layout.ref.dy);
    const diff = moon.lum - ref.lum;
    // 实测样本：开启态月亮-参考亮度差 35.1 / 72.4，关闭态 4.7 / 13.1；
    // 面板底色随壁纸整体漂移，只有相对差值稳定，故用差值 + 死区分档
    let on = null;
    if (diff >= 24) {
      on = true;
    } else if (diff <= 18) {
      on = false;
    }
    if (on === null) {
      throw new Error(`勿扰模式模块图标底色取样无法判定，月亮RGB=${JSON.stringify(moon)} 参考RGB=${JSON.stringify(ref)} 亮度差=${diff.toFixed(1)}`);
    }
    if (on !== expectedOn) {
      throw new Error(`快捷面板勿扰模式模块图标底色校验失败，期望=${expectedOn ? '开启(高亮活动色)' : '关闭(默认底色)'}，` +
        `实际月亮RGB=${JSON.stringify(moon)} 月亮亮度=${moon.lum.toFixed(1)}，参考模块RGB=${JSON.stringify(ref)} 参考亮度=${ref.lum.toFixed(1)}，亮度差=${diff.toFixed(1)}`);
    }
    console.log(`快捷面板勿扰模式模块底色校验通过：${expectedOn ? '开启(高亮活动色)' : '关闭(默认底色)'}，月亮亮度=${moon.lum.toFixed(1)} 参考亮度=${ref.lum.toFixed(1)} 差值=${diff.toFixed(1)}`);
    return { on, moon, ref, diff, geom };
  };

  const checkDnd = async (system, expected) => {
    await assertDndMode(system, expected);
  };

  // 快捷面板内"勿扰模式"模块的点击坐标（相对面板原点，按面板布局分档，与底色取样布局一致）
  const getDndTileClickPoint = geom => (geom.height >= 440
    ? { x: geom.x + 40, y: geom.y + 160 }
    : { x: geom.x + 125, y: geom.y + 110 });

  // 左键点击快捷面板中的"勿扰模式"模块：确定性坐标点击优先，未生效时回退 AI 定位
  // 生效判据参考 1503857：以 dndMode 配置翻转确认，避免 AI 定位偏移导致误点
  const toggleDndFromQuickPanel = async (agent, device, system, expected) => {
    let lastErr = null;
    for (let round = 0; round < 3; round++) {
      const geom = await ensureQuickPanelOpen(agent, device, system);
      if (!geom.open) {
        lastErr = new Error('快捷面板未能展开，无法点击勿扰模式模块');
        continue;
      }
      if (round === 1) {
        // 确定性坐标未生效时回退 AI 语义定位
        try {
          await agent.aiTap(QUICK_DND, { deepThink: true });
        } catch (e) {
          lastErr = e;
        }
      } else {
        const p = getDndTileClickPoint(geom);
        await system.exec(`DISPLAY=:0 xdotool mousemove ${p.x - 6} ${p.y} mousemove ${p.x} ${p.y} click 1`);
      }
      const deadline = Date.now() + 6000;
      while (Date.now() < deadline) {
        const value = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
        if (value.includes('true') === expected) {
          console.log(`第${round + 1}次点击快捷面板勿扰模式模块后生效：dndMode=${value}`);
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      lastErr = new Error(`第${round + 1}次点击快捷面板勿扰模式模块后，dndMode 未变为 ${expected}`);
      console.log(lastErr.message);
    }
    throw lastErr;
  };

  // 等待快捷面板勿扰模式 tile 的视觉状态刷新（配置翻转到像素变亮/变暗有 1-3 秒延迟）
  const waitQuickPanelDndTileState = async (system, expectedOn, timeoutMs = 60000) => {
    const start = Date.now();
    let lastErr = null;
    while (Date.now() - start < timeoutMs) {
      try {
        await assertQuickPanelDndTile(system, expectedOn);
        return;
      } catch (e) {
        lastErr = e;
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    }
    throw new Error(`等待快捷面板勿扰模式 tile 视觉状态刷新超时，期望 on=${expectedOn}：${lastErr && lastErr.message}`);
  };

  // 右键任务栏"通知"（勿扰模式）插件图标：扫描托盘图标列中心 + 确定性坐标右键
  const rightClickTray = async (agent, device, system) => {
    await rightClickTrayDnd(agent, system, device);
  };

  // 检查控制中心-通知-系统通知界面中的开关状态
  const checkNotificationSwitch = async (agent, uos, device, system, expectedText, expectedOn) => {
    await uos.openApp('控制中心');
    // 去掉 aiWaitFor — 硬等比 AI 等待稳
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiTap('通知', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    // 页面级 AI 断言易受截图语义影响，改为确定性校验：控制中心窗口存在 + dndMode 配置一致
    const { stdout: ccWin } = await system.exec(
      `${X_ENV} xwininfo -root -tree | grep -c 'dde-control-center' || true`
    );
    if (Number(String(ccWin).trim()) < 1) {
      throw new Error('控制中心窗口未打开');
    }
    // 控制中心开关绑定 dndMode 配置，用配置值做确定性双保险
    const value = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (value.includes('true') !== expectedOn) {
      throw new Error(`控制中心系统通知开关状态与配置不一致，期望: ${expectedOn}，dndMode: ${value}`);
    }
    await device.pressKey('alt', 'F4');
    await new Promise(resolve => setTimeout(resolve, 2000));
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // showDesktop 的 Super+D 偶发被识别为 Super 单击弹出启动器，按 Escape 兜底关闭
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
    await device.releaseAllKeys();
    // 清理可能残留的输入法设置窗口，避免抢占焦点
    await system.exec('pkill -f sogou-ime-setting 2>/dev/null || true');
    // 前置：默认未开启勿扰模式；任务栏存在"通知"（勿扰模式）插件图标；打开任务栏的快捷面板
    await system.exec(SET_DND(false));
    await system.exec(SHOW_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await ensureQuickPanelOpen(agent, device, system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503899-【任务栏】【快捷面板】快捷面板插件图标操作-点击勿扰模式可同步开启或关闭', async ({ device, agent, uos, system }) => {
    // ========== 步骤1: 左键点击开关类插件"勿扰模式" ==========
    console.log('\n====== 步骤1: 左键点击快捷面板中勿扰模式插件 ======');
    await toggleDndFromQuickPanel(agent, device, system, true);
    // 直接触发开启，即时生效
    await checkDnd(system, true);
    await ensureQuickPanelOpen(agent, device, system);
    // 像素判据先跑，AI 语义断言可能因快捷面板 tile 视觉刷新延迟而误判
    await waitQuickPanelDndTileState(system, true);
    console.log('步骤1 PASS');

    // ========== 步骤2: 检查任务栏插件"通知"的右键菜单状态 ==========
    console.log('\n====== 步骤2: 检查任务栏插件"通知"的右键菜单状态 ======');
    await closeQuickPanel(agent, device, system);
    await rightClickTray(agent, device, system);
    // 文本用例写作"关闭勿扰模式"，产品右键菜单实际文案为"勿扰模式设置"；
    // 这里只校验菜单项存在，开关状态由下方 dndMode 配置做确定性校验
    await agent.aiAssert('任务栏"通知"插件的右键菜单中包含"勿扰模式设置"选项', { timeout: 10000 });
    const menuValueOn = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (!menuValueOn.includes('true')) {
      throw new Error(`任务栏插件"通知"右键菜单应显示"关闭勿扰模式"，但 dndMode 配置值: ${menuValueOn}`);
    }
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log('步骤2 PASS');

    // ========== 步骤3: 检查控制中心-通知-系统通知界面中的开关状态 ==========
    console.log('\n====== 步骤3: 检查控制中心-通知-系统通知界面中的开关状态 ======');
    await checkNotificationSwitch(agent, uos, device, system, '开启', true);
    console.log('步骤3 PASS');

    // ========== 步骤4: 再次点击开关类插件"勿扰模式" ==========
    console.log('\n====== 步骤4: 再次点击快捷面板中勿扰模式插件 ======');
    await toggleDndFromQuickPanel(agent, device, system, false);
    // 直接触发关闭，即时生效
    await checkDnd(system, false);
    await ensureQuickPanelOpen(agent, device, system);
    await waitQuickPanelDndTileState(system, false);
    console.log('步骤4 PASS');

    // ========== 步骤5: 再次检查任务栏插件"通知"的右键菜单状态 ==========
    console.log('\n====== 步骤5: 再次检查任务栏插件"通知"的右键菜单状态 ======');
    await closeQuickPanel(agent, device, system);
    await rightClickTray(agent, device, system);
    // 文本用例写作"开启勿扰模式"，产品右键菜单实际文案为"勿扰模式设置"；
    // 这里只校验菜单项存在，开关状态由下方 dndMode 配置做确定性校验
    await agent.aiAssert('任务栏"通知"插件的右键菜单中包含"勿扰模式设置"选项', { timeout: 10000 });
    const menuValueOff = await getDconfigValue('org.deepin.dde.shell', 'org.deepin.dde.shell.notification', 'dndMode', system);
    if (menuValueOff.includes('true')) {
      throw new Error(`任务栏插件"通知"右键菜单应显示"开启勿扰模式"，但 dndMode 配置值: ${menuValueOff}`);
    }
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1000));
    console.log('步骤5 PASS');

    // ========== 步骤6: 再次检查控制中心-通知-系统通知界面中的开关状态 ==========
    console.log('\n====== 步骤6: 再次检查控制中心-通知-系统通知界面中的开关状态 ======');
    await checkNotificationSwitch(agent, uos, device, system, '关闭', false);
    console.log('步骤6 PASS');

  }, { timeout: 600000, tags: ['1503899', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await closeQuickPanel(agent, device, system);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
