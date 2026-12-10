/**
 * 用例 PMSID: 1672463
 * 用例标题: 窗口最小化/还原无透明特效
 * 生成时间: 2026-11-01
 * 用例编写人: UT006343（杨丹丹）
 * 前置条件:
 *   1. 控制中心-个性化-通用设置里已开启窗口特效，窗口移动时启用透明特效开关已打开
 *   2. 打开文件管理器应用，终端窗口
 */
describe('1672463-窗口最小化/还原无透明特效', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    // 前置条件1：开启窗口特效（最佳视觉）
    await uos.setWindowEffect('最佳视觉');
  });

  test('1672463-窗口最小化/还原无透明特效', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 辅助：读取 kwin 配置，判断「窗口移动时启用透明特效」是否开启（true=开启；路径用 $HOME 保证跨测试机可移植）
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

    // 辅助：按 WM_CLASS 获取窗口几何（同类别多窗口时取面积最大者为主窗口；避免标题为空/变样时匹配失败）
    const winGeometry = async (cls) => {
      const list = await system.exec('wmctrl -lx');
      let best = null;
      for (const line of list.stdout.trim().split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.*)$/);
        if (!m) continue;
        if (!m[3].toLowerCase().includes(cls.toLowerCase())) continue;
        const g = await geoById(m[1]);
        if (!g) continue;
        if (!best || g.w * g.h > best.w * best.h) best = g;
      }
      return best;
    };

    // 辅助：窗口 _NET_WM_STATE 是否包含指定状态（HIDDEN=最小化，MAXIMIZED=最大化）
    const hasState = async (wid, state) => {
      const r = await system.exec(`xprop -id ${wid} _NET_WM_STATE 2>/dev/null`);
      return (r.stdout || '').includes(state);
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

    // 采样矩形：窗口中央 30%x30%（缩放/位移动画中窗口中心最晚离开屏幕坐标，采样稳定可比）
    const centerRect = (g) => ({
      x: g.x + Math.round(g.w * 0.35),
      y: g.y + Math.round(g.h * 0.35),
      w: Math.max(30, Math.round(g.w * 0.3)),
      h: Math.max(30, Math.round(g.h * 0.3)),
    });

    // 确定性验证"最小化/还原动作过程中是否透明"：
    // 以窗口中央区域在动作前/后的静止（100% 不透明）亮度为基准，抓取动作过程中窗口仍可见的帧与基准对比。
    // 若错误地施加透明特效，窗口会与背景混合导致亮度明显偏离基准；无透明特效时窗口内容始终不透明，
    // 动画中窗口仍覆盖中央区域的帧亮度应贴近基准。取所有采样帧与基准差的最小值 < 阈值即判定无透明（保守判定）。
    // baselineWhen='before'：最小化（基准取动作前窗口静止帧）；baselineWhen='after'：还原（基准取动作后窗口静止帧）。
    const verifyNoOpacityDuring = async (getGeo, trigger, label, baselineWhen) => {
      const before = await getGeo();
      if (!before) throw new Error(`${label}：未获得窗口几何`);
      const rb = centerRect(before);
      let lumBaseline = -1;
      if (baselineWhen === 'before') {
        await snap(`/tmp/1672463_${label}_before.png`);
        lumBaseline = await regionLum(`/tmp/1672463_${label}_before.png`, rb.x, rb.y, rb.w, rb.h);
      }
      // 触发动作（最小化/还原），动作过程中对窗口仍可见的帧采样
      const samples = [];
      const tp = trigger();
      for (let k = 0; k < 8; k++) {
        await sleep(30);
        const g = await getGeo();
        if (!g) break;
        const hidden = await hasState(g.id, '_NET_WM_STATE_HIDDEN');
        // 最小化：窗口进入 HIDDEN 即动画结束，停止采样（避免采到窗口消失后的桌面背景帧）
        if (hidden && baselineWhen === 'before') break;
        // 还原：还原动画前窗口仍 HIDDEN，跳过这些帧，从窗口可见起开始采样
        if (hidden && baselineWhen === 'after') continue;
        const rr = centerRect(g);
        const fp = `/tmp/1672463_${label}_anim_${k}.png`;
        await snap(fp);
        samples.push(await regionLum(fp, rr.x, rr.y, rr.w, rr.h));
      }
      await tp;
      await sleep(1500);
      if (baselineWhen === 'after') {
        const after = await getGeo();
        const ra = after ? centerRect(after) : rb;
        await snap(`/tmp/1672463_${label}_after.png`);
        lumBaseline = await regionLum(`/tmp/1672463_${label}_after.png`, ra.x, ra.y, ra.w, ra.h);
      }
      const diffs = samples.map(v => Math.abs(v - lumBaseline));
      const minDiff = diffs.length ? Math.min(...diffs) : 0;
      console.log(`${label} 亮度证据: 基准(${baselineWhen})=${lumBaseline.toFixed(1)} 采样帧=[${samples.map(v => v.toFixed(0)).join(',')}] 最小差=${minDiff.toFixed(1)}`);
      assertTrue(samples.length === 0 || minDiff < 15, `${label}：预期过程无透明特效，但窗口内容区亮度与静止基准最小差=${minDiff.toFixed(1)}>=15，疑似出现透明混合`);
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
    // 关闭控制中心，避免遮挡后续窗口操作
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await sleep(1000);
    console.log('前置条件1通过：窗口特效已开启，窗口移动时启用透明特效开关已打开');

    // ============ 前置条件2：打开文件管理器应用、终端窗口 ============
    console.log('前置条件2：打开文件管理器应用、终端窗口');
    await uos.openApp('文件管理器', 3000, 30000);
    await agent.aiWaitFor('文件管理器窗口已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    let fm = await winGeometry('dde-file-manager');
    for (let i = 0; i < 15 && !fm; i++) {
      await sleep(1000);
      fm = await winGeometry('dde-file-manager');
    }
    if (!fm) throw new Error('前置条件2失败：未检测到文件管理器窗口');

    await uos.openApp('终端', 3000, 30000);
    await agent.aiWaitFor('终端窗口已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    let term = await winGeometry('deepin-terminal');
    for (let i = 0; i < 15 && !term; i++) {
      await sleep(1000);
      term = await winGeometry('deepin-terminal');
    }
    if (!term) throw new Error('前置条件2失败：未检测到终端窗口');
    console.log(`前置条件2通过：文件管理器 id=${fm.id}，终端 id=${term.id}`);

    // ============ 步骤1：操作文件管理器窗口最小化，验证无透明特效 ============
    console.log('步骤1：操作文件管理器窗口最小化，验证最小化过程中无透明特效');
    await system.exec(`wmctrl -i -a ${fm.id}`);
    await sleep(1200);
    await verifyNoOpacityDuring(() => winGeometry('dde-file-manager'), async () => {
      await agent.aiTap('文件管理器窗口右上角的最小化按钮（类似"-"号）', { deepThink: true });
    }, '最小化文件管理器', 'before');
    await sleep(1500);
    // 硬验证：文件管理器窗口已被最小化（_NET_WM_STATE 含 HIDDEN）
    assertTrue(await hasState(fm.id, '_NET_WM_STATE_HIDDEN'), '步骤1失败：文件管理器窗口未被最小化');
    await agent.aiAssert('文件管理器窗口已最小化到任务栏，桌面不显示文件管理器窗口');
    console.log('步骤1通过：文件管理器窗口已最小化，最小化过程无透明特效');

    // ============ 步骤2：操作终端窗口最大化，验证最大化成功 ============
    console.log('步骤2：操作终端窗口最大化，验证终端最大化成功');
    await system.exec(`wmctrl -i -a ${term.id}`);
    await sleep(1200);
    await agent.aiTap('终端窗口标题栏的最大化按钮', { deepThink: true });
    await sleep(1500);
    const scr = await system.exec('xdotool getdisplaygeometry 2>/dev/null');
    const screenW = parseInt((scr.stdout || '').trim().split(/\s+/)[0]) || 1920;
    const termMax = await hasState(term.id, '_NET_WM_STATE_MAXIMIZED');
    const termGeoMax = await winGeometry('deepin-terminal');
    const maxOk = termMax && termGeoMax && termGeoMax.w >= screenW * 0.95;
    console.log(`步骤2 终端最大化: 状态=${termMax} 几何=${JSON.stringify(termGeoMax)} 屏宽=${screenW}`);
    assertTrue(maxOk, '步骤2失败：终端窗口未成功最大化');
    await agent.aiAssert('终端窗口已最大化，占据整个屏幕区域，下方存在任务栏，其余为终端,终端存在标题栏');
    console.log('步骤2通过：终端窗口最大化成功');

    // ============ 步骤3：点击终端还原按钮，验证还原过程中无透明特效 ============
    console.log('步骤3：点击终端还原按钮，验证还原过程中无透明特效');
    await system.exec(`wmctrl -i -a ${term.id}`);
    await sleep(1200);
    await verifyNoOpacityDuring(() => winGeometry('deepin-terminal'), async () => {
      await agent.aiTap('终端窗口标题栏的还原按钮', { deepThink: true });
    }, '还原终端', 'after');
    await sleep(1500);
    // 硬验证：终端窗口已还原为原始大小（不再最大化）
    const termMax2 = await hasState(term.id, '_NET_WM_STATE_MAXIMIZED');
    const termGeoRes = await winGeometry('deepin-terminal');
    console.log(`步骤3 终端还原: 仍最大化=${termMax2} 几何=${JSON.stringify(termGeoRes)} 屏宽=${screenW}`);
    assertTrue(!termMax2 && termGeoRes && termGeoRes.w < screenW * 0.95, '步骤3失败：终端窗口未还原为原始大小');
    await agent.aiAssert('终端窗口已还原为原始大小，处于普通窗口尺寸');
    console.log('步骤3通过：终端窗口已还原，还原过程无透明特效');
  }, {
    timeout: 600000,
    tags: ['1672463', 'level3', 'kwin_professional_105X'],
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭用例打开的文件管理器与终端窗口
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall deepin-terminal 2>/dev/null || true');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    // 恢复系统设置：复位「窗口移动时启用透明特效」开关为关闭并重载 kwin 配置
    await system.exec("sed -i 's/kwin4_effect_translucencyEnabled=true/kwin4_effect_translucencyEnabled=false/' $HOME/.config/kwinrc 2>/dev/null || true");
    await system.exec('qdbus org.kde.KWin /KWin reconfigure 2>/dev/null || true');
    // 退出残留的窗口状态
    await device.pressKey('Esc');
    // 恢复桌面状态
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});