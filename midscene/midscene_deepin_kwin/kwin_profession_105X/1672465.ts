/**
 * 用例 PMSID: 1672465
 * 用例标题: 调整窗口大小时透明特效检查-开启窗口特效
 * 生成时间: 2026-11-01 16:00:00
 * 用例编写人: UT006343（杨丹丹）
 * 前置条件:
 *   1. 控制中心-个性化-通用设置里已开启窗口特效，窗口移动时启用透明特效开关已打开
 *   2. 打开多个应用窗口
 */
describe('1672465-调整窗口大小时透明特效检查-开启窗口特效', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    // 前置条件：开启窗口特效（最佳视觉）
    await uos.setWindowEffect('最佳视觉');
  });
  //测试用例步骤
  test('1672465-调整窗口大小时透明特效检查-开启窗口特效', async ({ device, agent, uos, system }) => {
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

    // 确定性验证"调整窗口大小过程中是否透明"：Alt+F8 进入调整大小模式后移动鼠标（从右下角改尺寸），
    // 调整过程中连续抓帧测亮度；再从右下角改为向内侧缩回并抓帧。由于始终从右下角调整，
    // 窗口左上角与内容区左上采样矩形屏幕坐标保持不变，采样区域稳定可比。
    // 松开（点击左键）后窗口停止调整，恢复 100% 不透明，用同一坐标采样作对照。
    // expectTransparent=true 时调整中应与停止后有明显亮度差（透明透出背景）；false 时应基本一致（不透明）。
    const verifyResizeOpacity = async (expectTransparent) => {
      const term = await termGeometry();
      if (!term) throw new Error('未获得终端窗口几何');
      await system.exec(`wmctrl -i -a ${term.id}`);
      await sleep(1200);
      const offsets = [
        { dx: 200, dy: 140 },
        { dx: -160, dy: -110 },
      ];
      const resizing = [];
      const rested = [];
      for (let i = 0; i < offsets.length; i++) {
        const base = await termGeometry();
        if (!base) throw new Error(`第${i + 1}次调整前未获得终端窗口几何`);
        // 采样矩形：始终取窗口内容区左上 50%x50%，因从右下角改尺寸，左上角屏幕坐标固定
        const fx = base.x + Math.round(base.w * 0.25);
        const fy = base.y + Math.round(base.h * 0.3);
        const fw = Math.max(50, Math.round(base.w * 0.5));
        const fh = Math.max(50, Math.round(base.h * 0.5));
        // 键入 Alt+F8 进入调整窗口大小模式
        await device.pressKey('Alt', 'F8');
        await sleep(500);
        // Alt+F8 后鼠标位于窗口右下角，直接移动鼠标即可改变窗口大小（无需按住左键）
        const sx = base.x + base.w - 3;
        const sy = base.y + base.h - 3;
        await system.exec(`xdotool mousemove ${sx} ${sy}`);
        await sleep(300);
        const steps = 22;
        for (let k = 1; k <= steps; k++) {
          const cx = Math.round(sx + offsets[i].dx * k / steps);
          const cy = Math.round(sy + offsets[i].dy * k / steps);
          await system.exec(`xdotool mousemove ${cx} ${cy}`);
          if (k === 5 || k === 11 || k === 17) {
            const fp = `/tmp/1672465_resize_${i}_${k}.png`;
            await snap(fp);
            resizing.push(await regionLum(fp, fx, fy, fw, fh));
          }
          await sleep(100);
        }
        // 点击鼠标左键释放调整大小模式（窗口停止调整 → 恢复不透明）
        await system.exec('xdotool click 1');
        await sleep(900);
        await snap(`/tmp/1672465_rest_${i}.png`);
        rested.push(await regionLum(`/tmp/1672465_rest_${i}.png`, fx, fy, fw, fh));
      }
      const resizeMean = resizing.reduce((a, b) => a + b, 0) / resizing.length;
      const restMean = rested.reduce((a, b) => a + b, 0) / rested.length;
      const maxDiff = Math.max(...resizing.map((v, idx) => Math.abs(rested[Math.floor(idx / 3)] - v)));
      const diff = Math.abs(restMean - resizeMean);
      console.log(`调整大小亮度证据: 调整中均值=${resizeMean.toFixed(1)} 停止均值=${restMean.toFixed(1)} 平均差=${diff.toFixed(1)} 最大差=${maxDiff.toFixed(1)}`);
      if (expectTransparent) {
        assertTrue(maxDiff >= 12, `开启透明特效后调整窗口大小过程应体现透明（最大差=${maxDiff.toFixed(1)}<12）`);
      } else {
        assertTrue(diff < 12, `关闭透明特效时调整窗口大小过程不应出现透明（平均差=${diff.toFixed(1)}>=12）`);
      }
    };

    // 步骤 1: 打开控制中心，验证界面显示"系统"字样
    console.log('步骤1：打开控制中心');
    await uos.openApp("控制中心", 3000, 30000);
    //验证控制中心窗口被打开且界面显示"系统"字样
    await agent.aiAssert("系统设置（控制中心）窗口已打开，界面显示‘系统’字样");
    console.log('步骤1通过: 控制中心已打开且显示‘系统’字样');

    // 步骤 2: 点击个性化，点击"窗口效果"
    console.log('步骤2：进入个性化-窗口效果页面');
    await agent.aiTap("个性化", { deepThink: true });
    await agent.aiWaitFor("个性化设置页面已显示", { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiTap("窗口效果", { deepThink: true });
    await agent.aiWaitFor("窗口效果设置页面已显示", { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiAssert("已进入窗口效果设置界面");
    console.log('步骤2通过: 已进入窗口效果界面');

    // 步骤 3: 打开「窗口移动时启用透明特效」开关
    console.log('步骤3：打开窗口移动时启用透明特效开关');
    const moveEffectOn = await agent.aiBoolean("窗口移动时启用透明特效开关当前是否处于开启状态");
    if (!moveEffectOn) {
      await agent.aiTap("窗口移动时启用透明特效按钮", { deepThink: true });
    }
    //验证3a：按钮处于开启状态
    await agent.aiAssert("窗口移动时启用透明特效按钮已开启");
    //确定性校验：动态等待配置文件同步为开启（UI 点击后 kwinrc 异步写入）
    const enDeadline = Date.now() + 10000;
    while (Date.now() < enDeadline) {
      if (await translucencyOn()) break;
      await sleep(500);
    }
    await assertTrue(await translucencyOn(), '验证3中失败：开启后配置文件中窗口移动时启用透明特效仍为未开启');
    // 确定性兜底：显式加载透明特效
    await system.exec('timeout 5 qdbus org.kde.KWin /Effects org.kde.kwin.Effects.loadEffect kwin4_effect_translucency 2>/dev/null || true');
    await sleep(500);
    console.log('步骤3通过: 窗口移动时启用透明特效按钮已开启，且配置同步为开启');

    // 步骤 4: 打开多个应用窗口，键入 Alt+F8 调整窗口大小，验证调整过程中透明、停止后不透明
    console.log('步骤4：打开应用窗口并键入 Alt+F8 调整窗口大小，验证透明特效');
    // 前置条件2：打开多个应用窗口（终端 + 文件管理器）
    await uos.openApp("终端", 3000, 30000);
    await agent.aiAssert("终端窗口显示在桌面");
    // 关闭控制中心避免遮挡，随后确定性调整大小期间无系统设置干扰
    await system.exec("killall dde-control-center 2>/dev/null || true");
    await sleep(1000);
    // 键入 Alt+F8 调整终端窗口大小，调整过程中应体现透明（约80%透明度），停止后恢复不透明（100%）
    await verifyResizeOpacity(true);
    console.log('步骤4通过: 调整窗口大小时呈现透明特效，停止调整大小后恢复不透明');
  }, {
    timeout: 600000,
    tags: ['1672465', 'level1', 'kwin_professional_105X'],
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
    // 退出残留的调整大小状态
    await device.pressKey('Esc');
    // 恢复桌面状态
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});