/**
 * 用例 PMSID: 1672459
 * 用例标题: 弹窗移动时有透明特效
 * 生成时间: 2026-11-01
 * 用例编写人: UT006343（杨丹丹）
 * 前置条件:
 *   1. 控制中心-个性化-通用设置里已开启窗口特效，窗口移动时启用透明特效开关已打开
 *   2. 打开文管应用窗口
 */
describe('1672459-弹窗移动时有透明特效', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    // 前置条件1：开启窗口特效（最佳视觉）
    await uos.setWindowEffect('最佳视觉');
  });

  test('1672459-弹窗移动时有透明特效', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 辅助：读取 kwin 配置，判断「窗口移动时启用透明特效」是否开启
    const translucencyOn = async () => {
      const r = await system.exec("grep -q 'kwin4_effect_translucencyEnabled=true' $HOME/.config/kwinrc && echo true || echo false");
      return r.stdout.trim() === 'true';
    };

    // 辅助：解析 xdotool getwindowgeometry --shell 输出为几何对象
    const parseGeo = (id, out) => {
      const geo = { id, x: 0, y: 0, w: 0, h: 0 };
      for (const ln of (out || '').trim().split('\n')) {
        const mm = ln.match(/^(X|Y|WIDTH|HEIGHT)=(-?\d+)/);
        if (!mm) continue;
        const v = parseInt(mm[2]);
        if (mm[1] === 'X') geo.x = v;
        else if (mm[1] === 'Y') geo.y = v;
        else if (mm[1] === 'WIDTH') geo.w = v;
        else geo.h = v;
      }
      return geo.w > 0 && geo.h > 0 ? geo : null;
    };

    // 辅助：按窗口 id 获取几何
    const geoById = async (id) => {
      const g = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
      return parseGeo(id, g.stdout);
    };

    // 辅助：获取文管主窗口几何（WM_CLASS 匹配 dde-file-manager，取面积最大者为非弹窗主窗口）
    const fmMainGeometry = async () => {
      const list = await system.exec('wmctrl -lx');
      let best = null;
      for (const line of list.stdout.trim().split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+(\S+)\s+\S+\s+(.*)$/);
        if (!m) continue;
        if (!m[2].toLowerCase().includes('dde-file-manager')) continue;
        const g = await geoById(m[1]);
        if (!g) continue;
        if (!best || g.w * g.h > best.w * best.h) best = g;
      }
      return best;
    };

    // 辅助：获取关于弹窗几何（优先按窗口标题含"关于/About"匹配；否则取文管类窗口中面积最小者）
    const aboutGeometry = async () => {
      const list = await system.exec('wmctrl -lG');
      for (const line of list.stdout.trim().split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+\S+\s+\S+\s+(.*)$/);
        if (m && /关于|About/i.test(m[8])) {
          return { id: m[1], x: parseInt(m[3]), y: parseInt(m[4]), w: parseInt(m[5]), h: parseInt(m[6]) };
        }
      }
      // 兜底：文管类窗口≥2 时，取面积最小者为弹窗
      const wins = [];
      const lx = await system.exec('wmctrl -lx');
      for (const line of lx.stdout.trim().split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+(\S+)\s+\S+\s+.*$/);
        if (!m) continue;
        if (!m[2].toLowerCase().includes('dde-file-manager')) continue;
        const g = await geoById(m[1]);
        if (g) wins.push(g);
      }
      if (wins.length >= 2) {
        wins.sort((a, b) => a.w * a.h - b.w * b.h);
        return wins[0];
      }
      return null;
    };

    // 截屏
    const snap = async (path) => {
      const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
      const m = cur.stdout.match(/(\d+)x(\d+)/);
      const size = m ? `${m[1]}x${m[2]}` : '1920x1080';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 ${path}`);
    };

    // 区域平均亮度（0..765）
    const regionLum = async (path, x, y, w, h) => {
      const hex = await system.exec(`ffmpeg -y -loglevel error -i ${path} -vf "crop=${w}:${h}:${x}:${y},scale=1:1:flags=area" -f rawvideo -pix_fmt rgb24 - 2>/dev/null | xxd -p | head -1`);
      const t = (hex.stdout || '').trim();
      if (t.length < 6) throw new Error(`区域亮度读取失败于(${x},${y}) ${w}x${h}`);
      return parseInt(t.substring(0, 2), 16) + parseInt(t.substring(2, 4), 16) + parseInt(t.substring(4, 6), 16);
    };

    // 确定性验证"窗口移动过程中是否透明"：激活目标窗口→键入 Alt+F7 进入移动模式→分步移动鼠标，
    // 移动过程中连续抓帧测内容区亮度；移动中与停止后亮度差明显，即证明移动过程呈现透明特效。
    const verifyMoveOpacity = async (getGeo, label) => {
      const cur = await getGeo();
      if (!cur) throw new Error(`${label}：未获得窗口几何`);
      await system.exec(`wmctrl -i -a ${cur.id}`);
      await system.exec(`xdotool windowactivate ${cur.id} 2>/dev/null || true`);
      await sleep(1200);
      const offsets = [ { dx: 200, dy: 140 }, { dx: -180, dy: 90 } ];
      const moved = [];
      const rested = [];
      for (let i = 0; i < offsets.length; i++) {
        const base = await getGeo();
        if (!base) throw new Error(`${label}：第${i + 1}次移动前未获得窗口几何`);
        // 进入 Alt+F7 移动模式（无需按住左键，鼠标移动即带动窗口）
        await device.pressKey('Alt', 'F7');
        await sleep(500);
        const sx = base.x + Math.round(base.w * 0.5);
        const sy = base.y + 12;
        await system.exec(`xdotool mousemove ${sx} ${sy}`);
        await sleep(300);
        const steps = 22;
        for (let k = 1; k <= steps; k++) {
          const cx = Math.round(sx + offsets[i].dx * k / steps);
          const cy = Math.round(sy + offsets[i].dy * k / steps);
          await system.exec(`xdotool mousemove ${cx} ${cy}`);
          if (k === 5 || k === 11 || k === 17) {
            const fp = `/tmp/1672459_${label}_move_${i}_${k}.png`;
            await snap(fp);
            const gm = await getGeo();
            const mx = gm ? gm.x + Math.round(gm.w * 0.25) : base.x + Math.round(base.w * 0.25);
            const my = gm ? gm.y + Math.round(gm.h * 0.3) : base.y + Math.round(base.h * 0.3);
            const mw = gm ? Math.max(40, Math.round(gm.w * 0.5)) : Math.max(40, Math.round(base.w * 0.5));
            const mh = gm ? Math.max(40, Math.round(gm.h * 0.5)) : Math.max(40, Math.round(base.h * 0.5));
            moved.push(await regionLum(fp, mx, my, mw, mh));
          }
          await sleep(100);
        }
        // 点击左键结束移动模式（窗口停在新位置，恢复不透明）
        await system.exec('xdotool click 1');
        await sleep(900);
        await snap(`/tmp/1672459_${label}_rest_${i}.png`);
        const gr = await getGeo();
        const rx = gr ? gr.x + Math.round(gr.w * 0.25) : base.x + Math.round(base.w * 0.25);
        const ry = gr ? gr.y + Math.round(gr.h * 0.3) : base.y + Math.round(base.h * 0.3);
        const rw = gr ? Math.max(40, Math.round(gr.w * 0.5)) : Math.max(40, Math.round(base.w * 0.5));
        const rh = gr ? Math.max(40, Math.round(gr.h * 0.5)) : Math.max(40, Math.round(base.h * 0.5));
        rested.push(await regionLum(`/tmp/1672459_${label}_rest_${i}.png`, rx, ry, rw, rh));
      }
      const moveMean = moved.reduce((a, b) => a + b, 0) / moved.length;
      const restMean = rested.reduce((a, b) => a + b, 0) / rested.length;
      const maxDiff = Math.max(...moved.map((v, idx) => Math.abs(rested[Math.floor(idx / 3)] - v)));
      console.log(`${label} 亮度证据: 移动中均值=${moveMean.toFixed(1)} 停止后均值=${restMean.toFixed(1)} 最大差=${maxDiff.toFixed(1)}`);
      assertTrue(maxDiff >= 12, `${label}：开启透明特效后移动过程应体现透明（最大差=${maxDiff.toFixed(1)}<12）`);
    };

    // ============ 前置条件1：确保"窗口移动时启用透明特效"开关已开启 ============
    console.log('前置条件1：确保窗口特效与"窗口移动时启用透明特效"开关均已开启');
    await uos.openApp('控制中心', 3000, 30000);
    await agent.aiAssert("系统设置（控制中心）窗口已打开，界面显示‘系统’字样");
    await agent.aiTap('个性化', { deepThink: true });
    await agent.aiWaitFor('个性化设置页面已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiTap('窗口效果', { deepThink: true });
    await agent.aiWaitFor('窗口效果设置页面已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    const moveEffectOn = await agent.aiBoolean('窗口移动时启用透明特效开关当前是否处于开启状态');
    if (!moveEffectOn) {
      await agent.aiTap('窗口移动时启用透明特效按钮', { deepThink: true });
    }
    await agent.aiAssert('窗口移动时启用透明特效按钮已开启');
    // 确定性校验：动态等待配置文件同步为开启（UI 点击后 kwinrc 异步写入）
    const enDeadline = Date.now() + 10000;
    while (Date.now() < enDeadline) {
      if (await translucencyOn()) break;
      await sleep(500);
    }
    await assertTrue(await translucencyOn(), '前置条件1失败：窗口移动时启用透明特效配置未开启');
    // 确定性兜底：显式加载透明特效
    await system.exec('timeout 5 qdbus org.kde.KWin /Effects org.kde.kwin.Effects.loadEffect kwin4_effect_translucency 2>/dev/null || true');
    await sleep(500);
    // 关闭控制中心，避免遮挡文管窗口
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await sleep(1000);
    console.log('前置条件1通过：窗口特效已开启，窗口移动时启用透明特效开关已打开');

    // ============ 前置条件2：打开文管应用窗口 ============
    console.log('前置条件2：打开文管应用窗口');
    await uos.openApp('文件管理器', 3000, 30000);
    await agent.aiWaitFor('文件管理器窗口已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiAssert('文件管理器窗口已打开');
    console.log('前置条件2通过：文管应用窗口已打开');

    // ============ 步骤1：点击文管窗口菜单按钮-关于选项，打开关于弹窗 ============
    console.log('步骤1：点击文管窗口菜单按钮-关于选项，打开关于弹窗');
    await agent.aiTap('文件管理器窗口标题栏右侧的菜单按钮（三条横线图标）', { deepThink: true });
    await agent.aiWaitFor('文件管理器窗口菜单已弹出', { timeoutMs: 15000, checkIntervalMs: 2000 });
    await agent.aiTap('菜单中的"关于"选项', { deepThink: true });
    await agent.aiWaitFor('文件管理器关于弹窗已打开', { timeoutMs: 20000, checkIntervalMs: 2000 });
    const aboutInit = await aboutGeometry();
    if (!aboutInit) throw new Error('步骤1失败：未检测到关于弹窗窗口');
    console.log(`步骤1通过：关于弹窗已打开，几何=(${aboutInit.x},${aboutInit.y}) ${aboutInit.w}x${aboutInit.h}`);

    // ============ 步骤2：移动弹窗到任意位置，弹窗移动时有透明特效 ============
    console.log('步骤2：移动关于弹窗到任意位置，验证移动过程中有透明特效');
    await verifyMoveOpacity(aboutGeometry, '关于弹窗');
    console.log('步骤2通过：关于弹窗移动过程中呈现透明特效，停止移动后恢复不透明');

    // ============ 步骤3：不关闭弹窗，移动文管应用主窗口到任意位置 ============
    console.log('步骤3：不关闭弹窗，移动文管应用主窗口到任意位置，验证移动时有透明特效、停止后无透明特效');
    const dlg = await aboutGeometry();
    if (!dlg) throw new Error('步骤3失败：关于弹窗已不存在（不应关闭弹窗）');
    await verifyMoveOpacity(fmMainGeometry, '文管主窗口');
    console.log('步骤3通过：文管主窗口移动过程中呈现透明特效，停止移动后主窗口无透明特效');
    // 规范视觉佐证（仅记录，不作硬性判定）
    await agent.aiQuery('移动文管主窗口过程中窗口是否呈透明状态，停止移动后是否恢复不透明，请简要描述（仅记录）');
  }, {
    timeout: 600000,
    tags: ['1672459', 'level3', 'kwin_professional_105X'],
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭用例打开的关于弹窗与文管窗口
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    // 恢复系统设置：复位「窗口移动时启用透明特效」开关为关闭并重载 kwin 配置
    await system.exec("sed -i 's/kwin4_effect_translucencyEnabled=true/kwin4_effect_translucencyEnabled=false/' $HOME/.config/kwinrc 2>/dev/null || true");
    await system.exec('qdbus org.kde.KWin /KWin reconfigure 2>/dev/null || true');
    // 退出残留的移动状态
    await device.pressKey('Esc');
    // 恢复桌面状态
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});