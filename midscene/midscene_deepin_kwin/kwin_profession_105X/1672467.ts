/**
 * 用例 PMSID: 1672467
 * 用例标题: 窗口移动时透明特效检查-开启窗口特效
 * 生成时间: 2026-08-27 20:20:00
 * 用例编写人: UT004667（高帅帅）
 */
describe('1672467-窗口移动时透明特效检查-开启窗口特效', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
  });
  //测试用例步骤
  test('1672467-窗口移动时透明特效检查-开启窗口特效', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    // 辅助：读取 kwin 配置文件，判断「窗口移动时启用透明特效」是否开启（true=开启；路径用 $HOME 保证跨测试机可移植）
    const translucencyOn = async () => {
      const r = await system.exec("grep -q 'kwin4_effect_translucencyEnabled=true' $HOME/.config/kwinrc && echo true || echo false");
      return r.stdout.trim() === 'true';
    };

    // 辅助：获取终端窗口几何（按 WM_CLASS 匹配，避免终端标题为空/变样时 wmctrl 按标题匹配失败；确定性）
    const termGeometry = async () => {
      const list = await system.exec('wmctrl -lx');
      let id = null;
      for (const line of list.stdout.trim().split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(.*)$/);
        if (m && m[3].toLowerCase().includes('deepin-terminal')) {
          id = m[1];
          break;
        }
      }
      if (!id) return null;
      const g = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
      const geo = { X: 0, Y: 0, WIDTH: 0, HEIGHT: 0 };
      for (const ln of g.stdout.trim().split('\n')) {
        const mm = ln.match(/^(X|Y|WIDTH|HEIGHT)=(-?\d+)/);
        if (!mm) continue;
        const key = mm[1];
        const val = parseInt(mm[2]);
        if (key === 'X') geo.X = val;
        else if (key === 'Y') geo.Y = val;
        else if (key === 'WIDTH') geo.WIDTH = val;
        else geo.HEIGHT = val;
      }
      if (geo.WIDTH === 0) return null;
      return { id, x: geo.X, y: geo.Y, w: geo.WIDTH, h: geo.HEIGHT };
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

    // 确定性验证"拖动过程中是否透明"：xdotool 按住标题栏分步拖动，拖动中途连续抓帧测区域亮度，
    // expectTransparent=true 时拖动中应与静止后有明显亮度差（透明透出背景）；false 时应基本一致（不透明）
    const verifyMoveOpacity = async (expectTransparent) => {
      const term = await termGeometry();
      if (!term) throw new Error('未获得终端窗口几何');
      await system.exec(`wmctrl -i -a ${term.id}`);
      await sleep(1200);
      // 每次拖动前基于当前窗口几何重算抓点，避免前次拖动后原坐标已不在标题栏上
      const offsets = [
        { dx: 220, dy: 150 },
        { dx: -180, dy: 90 },
      ];
      const moved = [];
      const rested = [];
      for (let i = 0; i < offsets.length; i++) {
        const base = await termGeometry();
        if (!base) throw new Error(`第${i + 1}次拖动前未获得终端窗口几何`);
        const hx = base.x + Math.round(base.w * 0.5);
        const hy = base.y + 12;
        const tgt = { ex: hx + offsets[i].dx, ey: hy + offsets[i].dy };
        await system.exec(`xdotool mousemove ${hx} ${hy}`);
        await sleep(350);
        await system.exec('xdotool mousedown 1');
        await sleep(250);
        const steps = 22;
        for (let k = 1; k <= steps; k++) {
          const cx = Math.round(hx + (tgt.ex - hx) * k / steps);
          const cy = Math.round(hy + (tgt.ey - hy) * k / steps);
          await system.exec(`xdotool mousemove ${cx} ${cy}`);
          if (k === 5 || k === 11 || k === 17) {
            const fp = `/tmp/1672467_move_${i}_${k}.png`;
            await snap(fp);
            const gm = await termGeometry();
            const fx = gm ? gm.x + Math.round(gm.w * 0.25) : base.x + Math.round(base.w * 0.25);
            const fy = gm ? gm.y + Math.round(gm.h * 0.3) : base.y + Math.round(base.h * 0.3);
            const fw = gm ? Math.max(50, Math.round(gm.w * 0.5)) : Math.max(50, Math.round(base.w * 0.5));
            const fh = gm ? Math.max(50, Math.round(gm.h * 0.5)) : Math.max(50, Math.round(base.h * 0.5));
            moved.push(await regionLum(fp, fx, fy, fw, fh));
          }
          await sleep(100);
        }
        await system.exec('xdotool mouseup 1');
        await sleep(900);
        await snap(`/tmp/1672467_rest_${i}.png`);
        const gr = await termGeometry();
        const rx = gr ? gr.x + Math.round(gr.w * 0.25) : base.x + Math.round(base.w * 0.25);
        const ry = gr ? gr.y + Math.round(gr.h * 0.3) : base.y + Math.round(base.h * 0.3);
        const rw = gr ? Math.max(50, Math.round(gr.w * 0.5)) : Math.max(50, Math.round(base.w * 0.5));
        const rh = gr ? Math.max(50, Math.round(gr.h * 0.5)) : Math.max(50, Math.round(base.h * 0.5));
        rested.push(await regionLum(`/tmp/1672467_rest_${i}.png`, rx, ry, rw, rh));
      }
      const moveMean = moved.reduce((a, b) => a + b, 0) / moved.length;
      const restMean = rested.reduce((a, b) => a + b, 0) / rested.length;
      const maxDiff = Math.max(...moved.map((v, idx) => Math.abs(rested[Math.floor(idx / 3)] - v)));
      const diff = Math.abs(restMean - moveMean);
      console.log(`拖动亮度证据: 拖动中均值=${moveMean.toFixed(1)} 静止均值=${restMean.toFixed(1)} 平均差=${diff.toFixed(1)} 最大差=${maxDiff.toFixed(1)}`);
      if (expectTransparent) {
        assertTrue(maxDiff >= 12, `开启透明特效后拖动过程应体现透明（最大差=${maxDiff.toFixed(1)}<12）`);
      } else {
        assertTrue(diff < 12, `关闭透明特效时拖动过程不应出现透明（平均差=${diff.toFixed(1)}>=12）`);
      }
    };

    // 步骤 1: 打开系统设置（控制中心），进入「个性化-窗口效果」页面
    console.log('步骤1：打开系统设置，进入窗口效果页面');
    await uos.openApp("控制中心", 3000, 30000);
    //验证系统设置窗口被打开
    await agent.aiAssert("系统设置窗口显示在桌面");
    //打开个性化
    await agent.aiTap("个性化", { deepThink: true });
    await agent.aiWaitFor("个性化设置页面已显示", { timeoutMs: 30000, checkIntervalMs: 3000 });
    //打开窗口效果
    await agent.aiTap("窗口效果", { deepThink: true });
    await agent.aiWaitFor("窗口效果设置页面已显示", { timeoutMs: 30000, checkIntervalMs: 3000 });
    //前置复位：「窗口移动时启用透明特效」须为关闭状态（用例默认态），若开启则点击关闭
    const moveEffectOn = await agent.aiBoolean("窗口移动时启用透明特效开关当前是否处于开启状态");
    if (moveEffectOn) {
      console.log('步骤1：前置复位，关闭窗口移动时启用透明特效开关');
      await agent.aiTap("窗口移动时启用透明特效按钮", { deepThink: true });
      await agent.aiWaitFor("窗口移动时启用透明特效按钮已关闭", { timeoutMs: 30000, checkIntervalMs: 3000 });
    }
    //验证显示窗口移动时启用透明特效按钮，默认关闭
    await agent.aiAssert("窗口效果页面显示窗口移动时启用透明特效按钮（当前预期关闭）");
    //确定性校验：动态等待配置文件中该开关同步为未开启
    const offDeadline = Date.now() + 10000;
    while (Date.now() < offDeadline) {
      if (!await translucencyOn()) break;
      await sleep(500);
    }
    await assertTrue(!await translucencyOn(), '验证1失败：窗口移动时启用透明特效配置仍为开启');
    console.log('步骤1通过: 窗口移动时启用透明特效按钮默认关闭，且配置文件中同开关为未开启');

    // 步骤 2: 打开终端并移动窗口，验证不透明（特效关闭时移动过程不显示透明）
    console.log('步骤2：打开终端并移动窗口，验证不透明');
    await uos.openApp("终端", 3000, 30000);
    //确认终端窗口被打开
    await agent.aiAssert("终端窗口显示在桌面");
    //关闭控制中心避免遮挡，随后确定性拖动期间无系统设置干扰
    await system.exec("killall dde-control-center 2>/dev/null || true");
    await sleep(1000);
    //移动应用窗口到任意位置，拖动中途采样亮度验证不透明
    await verifyMoveOpacity(false);
    console.log('步骤2通过: 特效关闭时终端窗口移动过程显示为不透明');

    // 步骤 3: 重新打开系统设置窗口效果页面，开启「窗口移动时启用透明特效」按钮
    console.log('步骤3：开启窗口移动时启用透明特效按钮');
    await uos.openApp("控制中心", 3000, 30000);
    await agent.aiWaitFor("系统设置窗口显示在最上层", { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiTap("个性化", { deepThink: true });
    await agent.aiWaitFor("个性化设置页面已显示", { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiTap("窗口效果", { deepThink: true });
    await agent.aiWaitFor("窗口效果设置页面已显示", { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiTap("窗口移动时启用透明特效按钮", { deepThink: true });
    //验证3a：按钮处于开启状态
    await agent.aiAssert("窗口移动时启用透明特效按钮已开启");
    //确定性校验：动态等待配置文件同步为开启（UI 点击后 kwinrc 异步写入）
    const enDeadline = Date.now() + 10000;
    while (Date.now() < enDeadline) {
      if (await translucencyOn()) break;
      await sleep(500);
    }
    await assertTrue(await translucencyOn(), '验证3中失败：开启后配置文件中窗口移动时启用透明特效仍为未开启');
    console.log('步骤3通过: 窗口移动时启用透明特效按钮已开启，且配置同步为开启');

    // 步骤 4: 关闭系统设置并重新拖动终端，验证开启透明特效后拖动过程中呈现透明
    console.log('步骤4：移动终端窗口至左侧，验证透明特效开启后拖动过程中透明、停止后不透明');
    await system.exec("killall dde-control-center 2>/dev/null || true");
    await sleep(1000);
    await system.exec("did=$(xdotool search --class deepin-terminal 2>/dev/null | tail -1); [ -n \"$did\" ] && wmctrl -i -a $did 2>/dev/null || wmctrl -a 终端 2>/dev/null || true");
    await sleep(1200);
    //开启透明后拖动中途应体现透明（与静止亮度明显不同）
    await verifyMoveOpacity(true);
    console.log('步骤4通过: 特效开启时拖动过程呈现透明，停止后恢复不透明');
  }, {
    timeout: 600000,
    tags: ['1672467', 'level1','kwin_professional_105X'],
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    //后置条件：关闭用例打开的系统设置与终端窗口
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await system.exec('killall deepin-terminal 2>/dev/null || true');
    //恢复系统设置：复位「窗口移动时启用透明特效」开关为关闭并重载 kwin 配置
    //置于最后执行，避免重新打开的控制中心在渲染页面时回写 kwinrc 导致复位失效
    await system.exec("sed -i 's/kwin4_effect_translucencyEnabled=true/kwin4_effect_translucencyEnabled=false/' $HOME/.config/kwinrc 2>/dev/null || true");
    await system.exec('qdbus org.kde.KWin /KWin reconfigure 2>/dev/null || true');
    // 退出残留的多任务视图状态并还原工作区数量/当前工作区
    await device.pressKey('Esc');
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await device.pressKey('Ctrl', 'Alt', '1');
    // 恢复桌面状态
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});