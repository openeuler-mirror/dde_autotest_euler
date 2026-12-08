/**
 * 用例 PMSID: 1818371
 * 用例标题: 【任务栏】【插件区域】有输出设备，声音&快捷面板组合键，hover效果&tips显示
 * 生成时间: 2026-11-18
 * 用例编写人: UT003072（陈佳梅）
 * 追溯来源: intranet-fetch / K8 kb enrich case id=1818371
 * PMS 模块: /V25_2500（测试部专用）/A类核心模块/DDE/任务栏/托盘区域/声音
 */

describe('1818371-【任务栏】【插件区域】有输出设备，声音&快捷面板组合键，hover效果&tips显示', () => {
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

  test('1818371-【任务栏】【插件区域】有输出设备，声音&快捷面板组合键，hover效果&tips显示', async ({ device, agent, uos, system }) => {
    console.log('开始执行用例 1818371: 【任务栏】【插件区域】有输出设备，声音&快捷面板组合键，hover效果&tips显示');

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const getDockGeometry = async () => {
      const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
      const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
      if (!m) throw new Error(`获取任务栏几何失败: ${r.stdout} ${r.stderr || ''}`);
      return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
    };
    const isTooltipShown = async () => {
      const r = await system.exec("xwininfo -root -tree 2>/dev/null | grep 'paneltooltip'");
      for (const line of (r.stdout || '').split('\n')) {
        const m = line.match(/(\d+)x(\d+)[-+]\d+[-+]\d+/);
        if (m && Number(m[1]) >= 60 && Number(m[2]) >= 20) return true;
      }
      return false;
    };
    const parkMouse = async () => {
      const size = await system.exec('xdotool getdisplaygeometry');
      const m = (size.stdout || '').trim().match(/(\d+)\s+(\d+)/);
      if (!m) throw new Error('获取屏幕尺寸失败');
      await system.exec(`xdotool mousemove ${Math.round(Number(m[1]) / 2)} ${Math.round(Number(m[2]) / 3)}`);
      await sleep(900);
    };
    const hoverAt = async (c) => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        await system.exec(`xdotool mousemove ${c.x - 6} ${c.y} mousemove ${c.x} ${c.y}`);
        for (let i = 0; i < 12; i++) {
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
      const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | grep 'dimensions:' | grep -oE '[0-9]+x[0-9]+' | head -1) -i :0 -frames:v 1 /tmp/midscene_pasi73_1818371.png && ` +
        `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_pasi73_1818371.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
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
      return merged.filter(sg => sg.x2 - sg.x1 >= 6).map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1 }));
    };
    const locateIcon = async (prompt) => {
      const located = await agent.aiLocate(prompt, { deepThink: true });
      if (!located || !located.center) throw new Error(`无法定位：${prompt}`);
      return { x: located.center[0], y: located.center[1] };
    };
    const getComboBg = async (x, y) => {
      const out = await system.exec(`DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size 1920x1080 -i :0 -frames:v 1 /tmp/midscene_pasi73_1818371_hover.png && DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_pasi73_1818371_hover.png -vf "crop=40:22:${x - 20}:${y - 11}" -f md5 - 2>/dev/null`);
      return (out.stdout || '').trim();
    };
    await parkMouse();
    const soundIcon = await locateIcon('任务栏托盘区域的声音插件图标');
    const quickIcon = { x: soundIcon.x + 22, y: soundIcon.y };
    const bgX = Math.round((soundIcon.x + quickIcon.x) / 2);
    const bgY = Math.round((soundIcon.y + quickIcon.y) / 2);
    const baseBg = await getComboBg(bgX, bgY);
    // 步骤 1: 鼠标移至任务栏的声音插件图标上
    await hoverAt(soundIcon);
    assert.assertTrue((await getComboBg(bgX, bgY)) !== baseBg, '声音插件与快捷面板组合键整体应显示hover底色效果');
    assert.assertTrue(await isTooltipShown(), 'hover声音插件时应显示tips');
    await agent.aiAssert('当前任务栏tooltip显示当前音量百分比', { timeout: 10000 });
    await parkMouse();
    // 步骤 2: 鼠标移至任务栏的快捷面板图标上
    await hoverAt(quickIcon);
    assert.assertTrue((await getComboBg(bgX, bgY)) !== baseBg, '声音插件与快捷面板组合键整体应显示hover底色效果');
    assert.assertTrue(await isTooltipShown(), 'hover快捷面板时应显示tips');
    await agent.aiAssert('当前任务栏tooltip显示“快捷设置”', { timeout: 10000 });
    await parkMouse();
    // 步骤 3: 鼠标移至声音插件&快捷面板图标任意位置上
    await hoverAt(soundIcon);
    assert.assertTrue((await getComboBg(bgX, bgY)) !== baseBg, '声音插件与快捷面板组合键整体应显示hover底色效果');

    console.log('用例 1818371 执行完毕');
  }, { timeout: 600000, tags: ['1818371', 'level3'] });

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
