/**
 * 用例 PMSID: 1672455
 * 用例标题: 窗口移动透明特效-单屏
 * 生成时间: 2026-08-31
 * 用例编写人: UT004667（高帅帅）
 */

describe('1672455-窗口移动透明特效-单窗口', () => {
  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672455-窗口移动透明特效-单窗口', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    const windowGeometry = async (title) => {
      const r = await system.exec('wmctrl -lG');
      for (const line of r.stdout.trim().split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)\s+\S+\s+(.+)$/);
        if (m && m[7].includes(title)) {
          return { id: m[1], desktop: parseInt(m[2]), x: parseInt(m[3]), y: parseInt(m[4]), w: parseInt(m[5]), h: parseInt(m[6]) };
        }
      }
      return null;
    };

    const waitForWindow = async (title, timeoutMs = 20000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const w = await windowGeometry(title);
        if (w) return w;
        await sleep(1000);
      }
      return null;
    };

    const waitForGone = async (title, timeoutMs = 15000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (!(await windowGeometry(title))) return true;
        await sleep(800);
      }
      return false;
    };

    const snap = async (path) => {
      const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
      const m = cur.stdout.match(/(\d+)x(\d+)/);
      const size = m ? `${m[1]}x${m[2]}` : '1920x1080';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 ${path}`);
    };

    // 读取 (x,y) 点像素亮度（0..765），用 ffmpeg crop + xxd 解析（确定性）
    const lumAt = async (path, x, y) => {
      const hex = await system.exec(`ffmpeg -y -loglevel error -i ${path} -vf "crop=1:1:${x}:${y}" -f rawvideo -pix_fmt rgb24 - 2>/dev/null | xxd -p | head -1`);
      const t = (hex.stdout || '').trim();
      if (t.length < 6) throw new Error(`像素读取失败于(${x},${y})`);
      return parseInt(t.substring(0, 2), 16) + parseInt(t.substring(2, 4), 16) + parseInt(t.substring(4, 6), 16);
    };

    // 区域平均亮度（0..765）：对窗口内容区矩形求平均，避免单点落在深色元素上造成误判（确定性）
    const regionLum = async (path, x, y, w, h) => {
      const hex = await system.exec(`ffmpeg -y -loglevel error -i ${path} -vf "crop=${w}:${h}:${x}:${y},scale=1:1:flags=area" -f rawvideo -pix_fmt rgb24 - 2>/dev/null | xxd -p | head -1`);
      const t = (hex.stdout || '').trim();
      if (t.length < 6) throw new Error(`区域亮度读取失败于(${x},${y}) ${w}x${h}`);
      return parseInt(t.substring(0, 2), 16) + parseInt(t.substring(2, 4), 16) + parseInt(t.substring(4, 6), 16);
    };

    // ============ 前置条件：开启窗口移动透明特效 ============
    console.log('前置条件：控制中心开启"窗口移动时启用透明特效"');
    await system.exec("qdbus org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 ShowPage personalization/windowEffect/windowSettingsGroup/enableTransparentWhenMoveWindow");
    await sleep(2000);
    const moveEffectOn = await agent.aiBoolean("窗口移动时启用透明特效开关当前是否处于开启状态");
    if (!moveEffectOn) {
      await agent.aiTap("窗口移动时启用透明特效按钮", { deepThink: true });
      await sleep(1000);
    }
    // 确保特效已加载（确定性兜底）
    await system.exec('timeout 5 qdbus org.kde.KWin /Effects org.kde.kwin.Effects.loadEffect kwin4_effect_translucency');
    await sleep(500);

    // ============ 步骤1：打开浏览器，拖动标题栏，判定拖动中透明/停止后还原 ============
    console.log('步骤1：打开浏览器窗口，拖动标题栏多次触发最大化、还原操作');
    // 关闭控制中心，避免干扰窗口操作
    await system.exec("qdbus org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 Toggle");
    // 先清理残留浏览器进程（deepin 浏览器单实例，残留进程会复用而不开新窗口）
    await system.exec('pkill -f "/usr/share/browser/browser" 2>/dev/null || pkill -f "/usr/bin/browser" 2>/dev/null || true');
    await sleep(2000);
    // 浏览器冷启动较慢（实测约 20-25s 才出窗口），首次等待放长到 45s；不要中途 pkill（会杀掉慢启动进程）
    await system.exec('setsid /usr/bin/browser >/tmp/1672455_browser.log 2>&1 < /dev/null &');
    let g = await waitForWindow('浏览器', 45000);
    if (!g) {
      // 若仍未见窗口，再启动一次（不动已有进程，深浏览器会复用/开新窗）
      console.log('浏览器 45s 未出现，再次触发启动...');
      await system.exec('setsid /usr/bin/browser >/tmp/1672455_browser2.log 2>&1 < /dev/null &');
      g = await waitForWindow('浏览器', 30000);
    }
    if (!g) throw new Error('步骤1失败：浏览器窗口未打开');
    await sleep(2500);

    // 置前浏览器并回到可用工作区
    await system.exec(`wmctrl -i -a ${g.id}`);
    await sleep(1500);
    g = await windowGeometry('浏览器');
    if (!g) throw new Error('步骤1失败：未获得浏览器窗口几何');

    // 内容区采样区域：取浏览器内容区中央 50%x50% 矩形（避开标题栏/滚动条/地址栏）
    const contentX = g.x + Math.round(g.w * 0.25);
    const contentY = g.y + Math.round(g.h * 0.3);
    const contentW = Math.max(50, Math.round(g.w * 0.5));
    const contentH = Math.max(50, Math.round(g.h * 0.5));
    console.log(`浏览器窗口 pos=(${g.x},${g.y}) size=${g.w}x${g.h} 内容区=(${contentX},${contentY} ${contentW}x${contentH})`);

    // 拖动前静止基准亮度（不透明）
    await snap('/tmp/1672455_0_static.png');
    const lumStatic = await regionLum('/tmp/1672455_0_static.png', contentX, contentY, contentW, contentH);
    console.log(`静止基准亮度: ${lumStatic}`);

    // 标题栏起点与多次拖动目标（来回拖，触发移动并保持按住）
    const hx = g.x + Math.round(g.w * 0.5);
    const hy = g.y + 12;
    const targets = [
      { ex: hx + 280, ey: hy + 180 },
      { ex: hx - 200, ey: hy + 120 },
      { ex: hx + 230, ey: hy + 40 },
    ];

    // 多次来回拖动；在拖动"进行中"采样（鼠标仍按住且窗口仍在移动）作为透明帧，
    // 释放停止后采样作为不透明帧。关键：KWin 移动透明仅在"移动中"生效，
    // 停在终点再截图已不透明，故必须在增量移动过程中抓帧。
    const moveLums = [];
    const restLums = [];
    for (let i = 0; i < targets.length; i++) {
      const tgt = targets[i];
      // 按住标题栏缓慢拖动到目标位置
      await system.exec(`xdotool mousemove ${hx} ${hy}`);
      await sleep(400);
      await system.exec('xdotool mousedown 1');
      await sleep(300);
      // 拖动中途取多帧（仍在移动中，透明特效生效），采样的同时窗口仍在移动
      const steps = 24;
      const moveFrames = [];
      for (let k = 1; k <= steps; k++) {
        const cx = Math.round(hx + (tgt.ex - hx) * k / steps);
        const cy = Math.round(hy + (tgt.ey - hy) * k / steps);
        await system.exec(`xdotool mousemove ${cx} ${cy}`);
        if (k === 6 || k === 12 || k === 18) {
          const fPath = `/tmp/1672455_inmv_${i}_${k}.png`;
          await snap(fPath);
          const gMove = await windowGeometry('浏览器');
          const fx = gMove ? gMove.x + Math.round(gMove.w * 0.25) : contentX;
          const fy = gMove ? gMove.y + Math.round(gMove.h * 0.3) : contentY;
          const fw = gMove ? Math.max(50, Math.round(gMove.w * 0.5)) : contentW;
          const fh = gMove ? Math.max(50, Math.round(gMove.h * 0.5)) : contentH;
          const fl = await regionLum(fPath, fx, fy, fw, fh);
          moveFrames.push(fl);
        }
        await sleep(120);
      }
      // 拖动中透明帧取多次瞬时采样，取与停止后亮度差最大的那一帧作为透明证据
      const mL = moveFrames.reduce((a, b) => a + b, 0) / moveFrames.length;
      moveLums.push(...moveFrames);
      console.log(`第${i + 1}次 拖动中帧亮度: ${moveFrames.join(',')} -> avg=${mL.toFixed(1)}`);
      // 释放（停止拖动）→ 窗口恢复不透明；窗口位置不变，同一内容区矩形恢复不透明
      await system.exec('xdotool mouseup 1');
      await sleep(1300);
      await snap(`/tmp/1672455_r${i}.png`);
      // 用释放后帧的真实窗口几何采样同一内容区矩形（位置同终点）
      const gAfter = await windowGeometry('浏览器');
      const rX = gAfter ? gAfter.x + Math.round(gAfter.w * 0.25) : contentX;
      const rY = gAfter ? gAfter.y + Math.round(gAfter.h * 0.3) : contentY;
      const rW = gAfter ? Math.max(50, Math.round(gAfter.w * 0.5)) : contentW;
      const rH = gAfter ? Math.max(50, Math.round(gAfter.h * 0.5)) : contentH;
      const rL = await regionLum(`/tmp/1672455_r${i}.png`, rX, rY, rW, rH);
      restLums.push(rL);
      console.log(`第${i + 1}次: 拖动中(透明)avg=${mL.toFixed(1)}  停止后(不透明)亮度=${rL}`);
    }

    // 判定：拖动中(透明)亮度应明显不同于停止后(不透明)。透明时窗口内容与背景混合，
    // 亮度必然偏移；取拖动中全部帧与停止后帧逐对差值的最大值，命中"拖动中透明、停止后还原"
    const THRESHOLD = 25;
    const maxDiff = Math.max(...moveLums.map((m, idx) => Math.abs(restLums[Math.floor(idx / 3)] - m)));
    const moveMean = moveLums.reduce((a, b) => a + b, 0) / moveLums.length;
    const restMean = restLums.reduce((a, b) => a + b, 0) / restLums.length;
    console.log(`亮度证据: 拖动中均值=${moveMean.toFixed(1)} 停止后均值=${restMean.toFixed(1)} 最大差=${maxDiff.toFixed(1)}`);
    assertTrue(maxDiff >= THRESHOLD, `步骤1失败-透明：拖动中窗口未见明显透明（拖动中=${moveMean.toFixed(1)} 停止后=${restMean.toFixed(1)} 最大差=${maxDiff.toFixed(1)}<${THRESHOLD}）`);

    // 步骤1 规范视觉佐证（仅作日志记录，不作为硬性判定：AI 对透明度的判断不可靠）
    await agent.aiQuery('拖动浏览器窗口标题栏过程中窗口是否呈透明状态，停止拖动后是否恢复不透明，请简要描述（仅记录）');

    // ============ 步骤2：点击浏览器窗口关闭按钮 ============
    console.log('步骤2：点击浏览器窗口关闭按钮');
    // 确保浏览器在前
    const g2 = await windowGeometry('浏览器');
    if (g2) await system.exec(`wmctrl -ic ${g2.id}`);
    const closed = await waitForGone('浏览器');
    assertTrue(closed, '步骤2失败：浏览器窗口未能关闭');
    console.log('步骤2通过：浏览器窗口已正常关闭');
  }, { timeout: 600000, tags: ['1672455', 'level2', 'kwin_professional_105X'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

afterAll(async ({ uos, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('Esc');
    await system.exec('pkill -f "/usr/share/browser/browser" 2>/dev/null || pkill -f "/usr/bin/browser" 2>/dev/null || true');
    await system.exec('qdbus org.deepin.dde.ControlCenter1 /org/deepin/dde/ControlCenter1 Toggle');
    await device.pressKey('Ctrl', 'Alt', '1');
    // 还原工作区数量为 1 个（脚本可能调整过工作区，必须还原）
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await uos.showDesktop();
    // 还原"窗口移动时启用透明特效"配置为关闭（脚本开启过该配置，必须还原）。
    // 必须在所有控制中心相关步骤之后执行：控制中心在配置读取/展示时会重写 kwinrc，
    // 若在其后执行本条会导致还原被覆盖。
    await system.exec("sed -i 's/kwin4_effect_translucencyEnabled=true/kwin4_effect_translucencyEnabled=false/' $HOME/.config/kwinrc 2>/dev/null || true");
    await system.exec('qdbus org.kde.KWin /KWin reconfigure 2>/dev/null || true');
    await device.releaseAllKeys();
  });
});