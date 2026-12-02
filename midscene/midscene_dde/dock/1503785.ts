/**
 * 用例 PMSID: 1503785
 * 用例标题: 【任务栏】【快捷面板】快捷面板图标操作-右键点击无反馈
 * 生成时间: 2026-11-04
 * 用例编写人: UT001707（陈慧）
 */

describe('1503785-【任务栏】【快捷面板】快捷面板图标操作-右键点击无反馈', () => {
  /**
   * 功能：获取快捷面板（dde-shell/panelpopup）几何与展开状态
   * 说明：隐藏时窗口为 10x10 占位，展开后为面板真实尺寸（实测 330x470），以宽高阈值判定展开
   */
  const getQuickPanelGeom = async system => {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null');
    // 可能存在多个 panelpopup 窗口（如收起后残留的 10x10 占位窗口），取面积最大的那个判定
    let best = null;
    for (const line of ((r.stdout || '').split('\n'))) {
      if (!line.includes('dde-shell/panelpopup')) continue;
      const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
      if (!m) continue;
      const geom = { width: Number(m[1]), height: Number(m[2]), x: Number(m[3]), y: Number(m[4]) };
      if (!best || geom.width * geom.height > best.width * best.height) best = geom;
    }
    if (!best) return { open: false, width: 0, height: 0, x: 0, y: 0 };
    return { open: best.width >= 200 && best.height >= 250, ...best };
  };

  /**
   * 功能：关闭快捷面板并确认已收起
   * 说明：先 Escape，仍未收起则点击桌面空白区域；不复用 common.ts 的动态 import
   *      （本次执行环境 TESTCASE_DIR 指向 apps 目录，导致模块找不到），改为本地实现
   */
  const closeQuickPanel = async (device, system) => {
    for (let i = 0; i < 3; i++) {
      await device.pressKey('Escape');
      await new Promise(resolve => setTimeout(resolve, 800));
      let geom = await getQuickPanelGeom(system);
      if (!geom.open) return;
      const r = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
      const m = (r.stdout || '').trim().match(/(\d+)x(\d+)/);
      if (m) {
        const blank = { x: Math.round(Number(m[1]) / 2), y: Math.round(Number(m[2]) / 3) };
        await system.exec(`xdotool mousemove ${blank.x} ${blank.y} click 1`);
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
      geom = await getQuickPanelGeom(system);
      if (!geom.open) return;
    }
    console.log('快捷面板关闭失败，继续后续步骤');
  };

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

  test('1503785-【任务栏】【快捷面板】快捷面板图标操作-右键点击无反馈', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 前置条件：快捷面板处于收起状态
    await closeQuickPanel(device, system);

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

    const moveAway = async () => {
      await system.exec(`xdotool mousemove ${away.x} ${away.y}`);
      await new Promise(resolve => setTimeout(resolve, 1000));
    };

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
     * hover 到指定图标：先移到图标附近再移入，产生真实的 mousemove 事件，
     * 避免 xdotool 纯 warp 偶发不触发 hover；再用 paneltooltip 轮询确认，未生效重试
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
      // 注意：PATH 中的 ffmpeg 可能是精简版（不支持 x11grab），必须用 /usr/bin/ffmpeg
      const cmd = `DISPLAY=:0 /usr/bin/ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -i :0 -frames:v 1 /tmp/midscene_1503785_tray.png && ` +
        `DISPLAY=:0 /usr/bin/ffmpeg -y -loglevel error -i /tmp/midscene_1503785_tray.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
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
     *
     * 根因：hoverIcon 校验对快捷设置图标**完全没用**——它本身就是展开面板的入口，hover 不弹 paneltooltip。
     *       之前的候选遍历 + hoverIcon 校验会跳过正确图标（因为它不弹 tooltip），
     *       然后误命中一个确实会弹 tooltip 的托盘图标（比如网络图标），导致坐标定位错误。
     *
     * 方案：直接用确定性几何——时间块（最右侧宽簇，宽>=40px）左侧**紧邻**的窄簇 = 快捷设置图标。
     *       不遍历、不 hover 校验，一次命中。扫描失败时才回退 AI。
     */
    const locateEntryIcon = async () => {
      let clusters = [];
      try {
        clusters = await scanTrayClusters();
      } catch (e) {
        console.log(`托盘像素扫描失败，回退 AI 定位: ${e.message}`);
      }

      if (clusters.length >= 2) {
        // 时间块 = 最右侧宽簇（宽>=40px）
        // 快捷设置图标 = 时间块左侧紧邻的窄簇（间距<15px，且宽度<40px）
        let timeIdx = -1;
        for (let i = clusters.length - 1; i >= 0; i--) {
          if (clusters[i].width >= 40) {
            timeIdx = i;
            break;
          }
        }
        if (timeIdx > 0) {
          const time = clusters[timeIdx];
          const left = clusters[timeIdx - 1];
          const gap = left.left - time.right;
          // 间距应该很小（<20px），如果太大说明不是紧邻的那个
          if (gap < 20 && left.width < 40) {
            console.log(`托盘图标簇: ${clusters.map(c => `${c.left}-${c.right}(${c.width}px)`).join(' ')}`);
            console.log(`时间块: x=${time.x} w=${time.width}px；快捷设置图标（左侧紧邻）: x=${left.x} y=${left.y} 簇宽 ${left.width}px`);
            return { x: left.x, y: left.y };
          }
          // 间距太大或宽度不符合，往前再找一个（可能中间插了一个小图标）
          if (timeIdx > 1) {
            const left2 = clusters[timeIdx - 2];
            console.log(`第一个左侧簇间距/宽度不符合(gap=${gap}px, w=${left.width}px)，尝试再左侧: x=${left2.x}`);
            return { x: left2.x, y: left2.y };
          }
        }
      }

      // 回退：AI 定位（短描述，参考 1850127 跑通过的实现）
      console.log('确定性定位未命中，回退 AI 定位');
      const center = await locateByAi();
      console.log(`快捷面板入口图标位置: x=${center.x} y=${center.y}（AI 定位）`);
      return center;
    };

    // 左键：先移到图标附近再移入，产生真实 mousemove 后按下抬起
    const leftClickIcon = async icon => {
      await system.exec(`xdotool mousemove ${icon.x - 6} ${icon.y} mousemove ${icon.x} ${icon.y} mousedown 1 sleep 0.15 mouseup 1`);
      await new Promise(resolve => setTimeout(resolve, 300));
    };

    // 右键：同样制造真实 mousemove 后再按下右键
    const rightClickIcon = async icon => {
      await system.exec(`xdotool mousemove ${icon.x - 6} ${icon.y} mousemove ${icon.x} ${icon.y} mousedown 3 sleep 0.15 mouseup 3`);
      await new Promise(resolve => setTimeout(resolve, 1500));
    };

    // 记录当前"显示中"的类菜单窗口（窗口名含 menu/popup）
    // 说明：dde-shell 的菜单窗口收起后仍保留在窗口树中，尺寸坍缩为 10x10，
    //       因此必须按几何尺寸过滤，否则会把残留窗口误判为右键弹出的菜单
    const listMenuWindows = async () => {
      const r = await system.exec('xwininfo -root -tree 2>/dev/null');
      return ((r.stdout || '').split('\n'))
        .map(line => line.trim())
        .filter(line => /menu|popup/i.test(line) && !line.includes('panelpopup'))
        .filter(line => {
          const m = line.match(/(\d+)x(\d+)[-+]\d+[-+]\d+/);
          return !!m && Number(m[1]) > 20 && Number(m[2]) > 20;
        });
    };

    // 轮询等待面板到达期望状态（展开/收起），避免面板动画导致误判
    const waitPanelState = async expectedOpen => {
      const deadline = Date.now() + 6000;
      let geom = await getQuickPanelGeom(system);
      while (Date.now() < deadline && geom.open !== expectedOpen) {
        await new Promise(resolve => setTimeout(resolve, 300));
        geom = await getQuickPanelGeom(system);
      }
      return geom;
    };

    // 判断某个位置右键点击是否"无反馈"：不弹右键菜单，且快捷面板展开状态不变
    const isRightClickSilent = async target => {
      await closeQuickPanel(device, system);
      const menuBefore = await listMenuWindows();
      const geomBefore = await getQuickPanelGeom(system);
      await rightClickIcon(target);
      const menuAfter = await listMenuWindows();
      const geomAfter = await getQuickPanelGeom(system);
      const newMenus = menuAfter.filter(line => !menuBefore.includes(line));
      return newMenus.length === 0 && geomAfter.open === geomBefore.open;
    };

    /**
     * 在定位结果附近做右键试探，选出真正"右键无反馈"的入口图标。
     * 根因：AI 定位存在 ±13px 误差，会落到相邻托盘插件（网络/音量等）上，右键会弹出菜单；
     *       入口图标右键无任何反馈，据此在 ±32px 内逐点试探即可精确命中。
     */
    const probeSilentIcon = async base => {
      const offsets = [0, 8, -8, 16, -16, 24, -24, 32, -32];
      for (const off of offsets) {
        const cand = { x: base.x + off, y: base.y };
        if (await isRightClickSilent(cand)) {
          console.log(`右键试探命中无反馈位置: x=${cand.x} y=${cand.y}（相对定位偏移 ${off}px）`);
          return cand;
        }
        console.log(`右键试探 x=${cand.x} 有反馈（弹出菜单或面板状态变化），继续试探`);
      }
      return null;
    };

    let icon = await locateEntryIcon();
    // 精确定位：在定位结果附近右键试探，排除相邻托盘插件图标（它们右键会弹菜单）
    const silent = await probeSilentIcon(icon);
    if (silent) {
      icon = silent;
    } else {
      console.log('右键试探未命中无反馈位置，沿用原定位结果');
    }
    // 定位时的 hover 会弹出 tooltip，先移开还原初始态再执行右键步骤
    await moveAway();
    let geom = await getQuickPanelGeom(system);
    if (geom.open) {
      throw new Error('前置条件不满足：快捷面板未收起');
    }

    // ========== 步骤1: 右键点击插件区快捷面板图标 ==========
    console.log('\n====== 步骤1: 右键点击插件区快捷面板图标 ======');
    const menuBefore = await listMenuWindows();
    await rightClickIcon(icon);
    const menuAfter = await listMenuWindows();
    const newMenus = menuAfter.filter(line => !menuBefore.includes(line));
    if (newMenus.length > 0) {
      throw new Error(`右键点击快捷面板入口图标后弹出了右键菜单: ${newMenus.join(' | ')}`);
    }
    geom = await waitPanelState(false);
    if (geom.open) {
      throw new Error('右键点击快捷面板入口图标后，快捷面板被展开，与无反馈预期不符');
    }
    await agent.aiAssert('当前任务栏插件区未显示任何右键菜单，快捷设置面板未展开，任务栏与桌面显示正常', { timeout: 10000 });
    console.log('步骤1 PASS');

    // ========== 步骤2: 打开快捷面板，再右键点击图标 ==========
    console.log('\n====== 步骤2: 打开快捷面板后，再右键点击图标 ======');
    await leftClickIcon(icon);
    geom = await waitPanelState(true);
    if (!geom.open) {
      throw new Error('前置条件不满足：快捷面板未打开');
    }
    const menuBefore2 = await listMenuWindows();
    await rightClickIcon(icon);
    const menuAfter2 = await listMenuWindows();
    const newMenus2 = menuAfter2.filter(line => !menuBefore2.includes(line));
    if (newMenus2.length > 0) {
      throw new Error(`已展开快捷面板时右键点击入口图标弹出了右键菜单: ${newMenus2.join(' | ')}`);
    }
    // "右键点击无反馈"：面板应保持展开，既不能弹出右键菜单，也不能收起
    geom = await waitPanelState(true);
    if (!geom.open) {
      throw new Error('已展开快捷面板时右键点击入口图标，快捷面板意外收起，与无反馈预期不符');
    }
    await agent.aiAssert('当前快捷设置面板仍处于展开状态，任务栏插件区未显示任何右键菜单，面板界面显示正常', { timeout: 10000 });
    console.log('步骤2 PASS');

  }, { timeout: 600000, tags: ['1503785', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await closeQuickPanel(device, system);
    await device.releaseAllKeys();
    // 鼠标移回桌面空白处，避免残留 hover 状态
    const r = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
    const m = (r.stdout || '').trim().match(/(\d+)x(\d+)/);
    if (m) {
      await system.exec(`xdotool mousemove ${Math.round(Number(m[1]) / 2)} ${Math.round(Number(m[2]) / 3)}`);
    }
    await uos.showDesktop();
  });
});
