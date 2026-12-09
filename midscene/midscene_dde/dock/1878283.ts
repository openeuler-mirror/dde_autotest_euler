/**
 * 用例 PMSID: 1878283
 * 用例标题: 【任务栏】【托盘区域】【声音】有输出设备，静音后，滑轮操作，检查tips显示
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1878283
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/托盘区域/声音
 */

describe('1878283-【任务栏】【托盘区域】【声音】有输出设备，静音后，滑轮操作，检查tips显示', () => {
  let pasi73Env;

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    const { snapshotPasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    pasi73Env = await snapshotPasi73Env(system);
    await uos.showDesktop();
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1878283-【任务栏】【托盘区域】【声音】有输出设备，静音后，滑轮操作，检查tips显示', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1878283: 【任务栏】【托盘区域】【声音】有输出设备，静音后，滑轮操作，检查tips显示');

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const getDockGeometry = async () => {
      const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
      const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
      if (!m) throw new Error(`获取任务栏几何失败: ${r.stdout} ${r.stderr || ''}`);
      return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
    };
    const getCurrentVolume = async () => {
      const r = await system.exec('pactl get-sink-volume @DEFAULT_SINK@');
      const m = (r.stdout || '').match(/(\d+)%/);
      if (!m) throw new Error(`获取当前音量失败: ${r.stdout}`);
      return Number(m[1]);
    };
    const getMuted = async () => {
      const r = await system.exec('pactl get-sink-mute @DEFAULT_SINK@');
      return /是|yes|1|true/i.test(r.stdout || '');
    };
    const setVolumeAndMute = async (volume, mute) => {
      await system.exec(`pactl set-sink-volume @DEFAULT_SINK@ ${volume}%`);
      await system.exec(`pactl set-sink-mute @DEFAULT_SINK@ ${mute ? 1 : 0}`);
      await sleep(500);
    };
    const waitFor = async (fn, timeoutMs = 5000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (await fn()) return true;
        await sleep(200);
      }
      return false;
    };
    const getTooltip = async () => {
      const r = await system.exec("xwininfo -root -tree 2>/dev/null | grep 'paneltooltip'");
      for (const line of (r.stdout || '').split('\n')) {
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (m) return { width: Number(m[1]), height: Number(m[2]), x: Number(m[3]), y: Number(m[4]) };
      }
      return null;
    };
    const isTooltipShown = async () => {
      const t = await getTooltip();
      return !!t && t.width >= 20 && t.height >= 18;
    };
    const getPanelMenu = async () => {
      const r = await system.exec("xwininfo -root -tree 2>/dev/null | grep 'dde-shell/panelmenu'");
      for (const line of (r.stdout || '').split('\n')) {
        const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
        if (m) {
          const width = Number(m[1]);
          const height = Number(m[2]);
          if (width >= 40 && height >= 20) return { width, height, x: Number(m[3]), y: Number(m[4]) };
        }
      }
      return null;
    };
    const parkMouse = async () => {
      await system.exec('xdotool mousemove 960 300');
      await sleep(900);
    };
    const hoverAt = async (c) => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        await system.exec(`xdotool mousemove ${c.x - 6} ${c.y} mousemove ${c.x} ${c.y}`);
        for (let i = 0; i < 10; i++) {
          await sleep(300);
          if (await isTooltipShown()) return true;
        }
      }
      return false;
    };
    const scanTrayClusters = async () => {
      const dock = await getDockGeometry();
      const startX = dock.x + Math.round(dock.width * 0.6);
      const w = dock.x + dock.width - startX;
      const h = Math.min(32, dock.height);
      const y = dock.y + Math.floor((dock.height - h) / 2);
      const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | grep 'dimensions:' | grep -oE '[0-9]+x[0-9]+' | head -1) -i :0 -frames:v 1 /tmp/midscene_pasi73_1878283.png && ` +
        `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_pasi73_1878283.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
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
      if (merged.length === 1 && merged[0].x2 - merged[0].x1 > w * 0.6) throw new Error('屏幕疑似变暗或锁屏，无法定位托盘图标');
      const cy = dock.y + Math.round(dock.height / 2);
      return { dock, clusters: merged.filter(sg => sg.x2 - sg.x1 >= 6).map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1 })) };
    };
    const locateSoundIcon = async () => {
      const { dock, clusters } = await scanTrayClusters();
      let clockIdx = -1;
      for (let i = 0; i < clusters.length; i++) {
        const c = clusters[i];
        if (c.width >= 40 && c.x > dock.x + dock.width * 0.7) {
          if (clockIdx < 0 || c.width > clusters[clockIdx].width) clockIdx = i;
        }
      }
      const candidates = [];
      if (clockIdx >= 0) {
        for (const offset of [2, 1, 3, 4]) {
          const idx = clockIdx - offset;
          if (idx >= 0 && !candidates.some(c => c.x === clusters[idx].x)) candidates.push(clusters[idx]);
        }
      }
      for (const c of clusters.slice(-6).reverse()) {
        if (!candidates.some(v => v.x === c.x)) candidates.push(c);
      }
      for (const c of candidates) {
        await parkMouse();
        if (await hoverAt(c)) {
          console.log(`定位声音图标成功：${c.x},${c.y}`);
          return { x: c.x, y: c.y };
        }
      }
      throw new Error('未能定位任务栏声音图标');
    };

    await uos.showDesktop();
    await device.pressKey('Escape');
    await parkMouse();

    console.log('步骤1: 前置条件，设置当前音量为50%并静音');
    await setVolumeAndMute(50, true);
    assert.assertTrue(await getCurrentVolume() === 50, '前置条件：输出设备当前音量应为50%');
    assert.assertTrue(await getMuted(), '前置条件：输出设备应处于静音状态');

    const soundIcon = await locateSoundIcon();
    await setVolumeAndMute(50, true);
    assert.assertTrue(await getCurrentVolume() === 50, '前置条件：输出设备当前音量应为50%');
    assert.assertTrue(await getMuted(), '前置条件：输出设备应处于静音状态');

    const assertTooltipPercent = async (percent) => {
      const expected = `当前音量 ${percent}%`;
      let lastError = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        await parkMouse();
        const hovered = await hoverAt(soundIcon);
        if (!hovered) {
          lastError = new Error(`第${attempt}次悬浮音量图标后未显示tips`);
          console.log(lastError.message);
          continue;
        }
        try {
          await agent.aiAssert(`任务栏右下角音量图标上方的悬浮提示（tips）显示的文字为“${expected}”`, { timeout: 12000 });
          return;
        } catch (e) {
          lastError = e;
          console.log(`第${attempt}次tips断言未通过：${e.message}`);
        }
      }
      throw lastError || new Error(`未确认音量tips显示“${expected}”`);
    };

    console.log('步骤2: 鼠标移至任务栏音量图标处，向下滑动滑轮一下');
    await system.exec(`xdotool mousemove ${soundIcon.x} ${soundIcon.y} click 5`);
    assert.assertTrue(await waitFor(async () => (await getCurrentVolume()) === 48, 5000), '向下滑动滑轮一下后音量应变为48%');
    assert.assertTrue(!(await getMuted()), '向下滑动滑轮一下后应解除静音');

    console.log('步骤3: 断言音量图标tips显示48%');
    await assertTooltipPercent(48);

    console.log('步骤4: 右键任务栏音量图标，选择“静音”');
    await system.exec(`xdotool mousemove ${soundIcon.x} ${soundIcon.y} click 3`);
    let menu = null;
    for (let i = 0; i < 20; i++) {
      await sleep(200);
      menu = await getPanelMenu();
      if (menu) break;
    }
    if (!menu) throw new Error('右键音量图标后未弹出右键菜单');
    const muteItemX = menu.x + Math.round(menu.width / 2);
    const muteItemY = menu.y + Math.round(menu.height / 4);
    await system.exec(`xdotool mousemove ${muteItemX} ${muteItemY} click 1`);
    assert.assertTrue(await waitFor(getMuted, 5000), '在右键菜单中选择“静音”后输出设备应处于静音状态');

    console.log('步骤5: 鼠标移至任务栏音量图标处，向上滑动滑轮一下');
    await system.exec(`xdotool mousemove ${soundIcon.x} ${soundIcon.y} click 4`);
    assert.assertTrue(await waitFor(async () => (await getCurrentVolume()) === 50, 5000), '向上滑动滑轮一下后音量应变为50%');
    assert.assertTrue(!(await getMuted()), '向上滑动滑轮一下后应解除静音');

    console.log('步骤6: 断言音量图标tips显示50%');
    await assertTooltipPercent(50);

    console.log('用例 1878283 执行完毕');
  }, { timeout: 600000, tags: ['1878283', 'level3'] });

  afterEach(async ({ device, agent, uos, system }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
  });

  afterAll(async ({ uos, device, agent, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    const caseDir = process.env.TESTCASE_DIR;
    const { restorePasi73Env } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await restorePasi73Env(system, device, agent, uos, pasi73Env);
    await uos.showDesktop();
  });
});
