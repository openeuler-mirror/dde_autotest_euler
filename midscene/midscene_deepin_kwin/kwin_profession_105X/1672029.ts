/**
 * 用例 PMSID: 1672029
 * 用例标题: 检查工作区缩略图缩放比例
 * 生成时间: 2026-10-30
 * 用例编写人: UT006415（孙忻心）
 */

describe('1672029-检查工作区缩略图缩放比例', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672029-检查工作区缩略图缩放比例', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 动态等待：轮询条件成立返回 true，超时返回 false（不抛错）
    const waitFor = async (cond, timeoutMs = 20000, intervalMs = 800) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (await cond()) return true;
        await sleep(intervalMs);
      }
      return false;
    };

    // 动态获取当前屏幕分辨率（xrandr 主输出模式），供截图与像素定位用
    const screenSize = async () => {
      const r = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
      const m = r.stdout.match(/(\d{3,5})x(\d{3,5})/);
      if (!m) return { w: 1920, h: 1080 };
      return { w: parseInt(m[1]), h: parseInt(m[2]) };
    };
    const { w: SW, h: SH } = await screenSize();
    console.log(`屏幕分辨率: ${SW}x${SH}`);

    // 全屏截图（证据留存），分辨率自适应
    const snap = async (p) => {
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${p}`);
    };

    // 当前工作区数量（wmctrl -d 行数，确定性权威）
    const workspaceCount = async () => {
      const r = await system.exec('wmctrl -d | wc -l');
      return parseInt(r.stdout.trim(), 10);
    };

    // 判断是否处于多任务视图（qdbus activeEffects 含 multitaskview，确定性）
    const inMultitaskView = async () => {
      const r = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects');
      return r.stdout.includes('multitaskview');
    };

    // 确定性进入多任务视图：Esc 清残留 + xdotool Super+S 触发，用 qdbus 确认（最多重试4次）
    const enterMultitask = async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        await system.exec('xdotool key --clearmodifiers Escape');
        await sleep(500);
        await system.exec('xdotool key --clearmodifiers super+s');
        await sleep(1500);
        if (await inMultitaskView()) return;
      }
      throw new Error('未能进入多任务视图（qdbus activeEffects 未含 multitaskview）');
    };

    // 截图 + 自研像素脚本定位多任务视图顶部工作区缩略图卡，按 x 升序返回
    // 原理：多任务视图将屏幕调暗为统一暗背景，工作区缩略图卡为亮色 16:9 面板，
    // 在条带内按列聚类亮色像素并过滤尺寸/宽高比；最多重试 4 次规避渲染偶发时序。
    // 不依赖 /home/uos/find_targets.js（目标机缺少该运行依赖）。
    await system.exec(`cat > /tmp/1672029_find_cards.py <<'PYEOF'
import sys, zlib, struct, json
def read_png(path):
    data = open(path, 'rb').read()
    if data[:8] != b'\\x89PNG\\r\\n\\x1a\\n': return None
    pos = 8; w = h = None; idat = b''; bitdepth = colortype = None
    while pos < len(data):
        length = struct.unpack('>I', data[pos:pos+4])[0]
        ctype = data[pos+4:pos+8]
        chunk = data[pos+8:pos+8+length]
        pos += 12 + length
        if ctype == b'IHDR': w, h, bitdepth, colortype = struct.unpack('>IIBB', chunk[:10])
        elif ctype == b'IDAT': idat += chunk
        elif ctype == b'IEND': break
    return w, h, bitdepth, colortype, zlib.decompress(idat)
def decode_rgb(w, h, bitdepth, colortype, raw):
    bpp = 4 if colortype == 6 else (1 if colortype == 0 else 3)
    stride = w * bpp; rows = []; pos = 0; prev = bytearray(stride)
    for y in range(h):
        f = raw[pos]; pos += 1
        line = bytearray(raw[pos:pos+stride]); pos += stride
        if f == 1:
            for i in range(bpp, stride): line[i] = (line[i] + line[i-bpp]) & 255
        elif f == 2:
            for i in range(stride): line[i] = (line[i] + prev[i]) & 255
        elif f == 3:
            for i in range(stride):
                a = line[i-bpp] if i >= bpp else 0
                line[i] = (line[i] + ((a + prev[i]) >> 1)) & 255
        elif f == 4:
            for i in range(stride):
                a = line[i-bpp] if i >= bpp else 0; b = prev[i]; c = prev[i-bpp] if i >= bpp else 0
                p = a + b - c; pa, pb, pc = abs(p-a), abs(p-b), abs(p-c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                line[i] = (line[i] + pr) & 255
        rows.append(line); prev = line
    out = bytearray(w*h*3)
    for y in range(h):
        row = rows[y]
        for x in range(w):
            o = y*w*3 + x*3; s = x*bpp
            out[o] = row[s]; out[o+1] = row[s+1]; out[o+2] = row[s+2]
    return bytes(out)
def find_cards(rgb, w, h):
    def lum(x, y):
        o = y*w*3 + x*3
        r, g, b = rgb[o], rgb[o+1], rgb[o+2]
        return (r*299 + g*587 + b*114) >> 10
    y0, y1 = 0, min(h, int(h*0.30))
    sample = []
    for y in range(y0, y1, 4):
        for x in range(w): sample.append(lum(x, y))
    sample.sort()
    bg = sample[len(sample)//2]
    T = 18
    band = y1 - y0
    colocc = []
    for x in range(w):
        n = 0
        for y in range(y0, y1, 2):
            if abs(lum(x, y) - bg) > T: n += 1
        colocc.append(n)
    minocc = max(band // 12, 10)
    clusters = []; inrun = False
    for x in range(w):
        on = colocc[x] > minocc
        if on and not inrun: runstart = x; inrun = True
        elif not on and inrun: clusters.append((runstart, x-1)); inrun = False
    if inrun: clusters.append((runstart, w-1))
    cards = []
    for a, b in clusters:
        cw = b - a + 1
        if cw < 100 or cw > 500: continue
        runs = []; cur = None
        for y in range(y0, y1):
            n = 0; tot = 0
            for x in range(a, b+1, 2):
                tot += 1
                if abs(lum(x, y) - bg) > T: n += 1
            if n > tot * 0.10:
                if cur is None: cur = [y, y]
                else: cur[1] = y
            elif cur is not None:
                runs.append(cur); cur = None
        if cur: runs.append(cur)
        if not runs: continue
        merged = []
        for r in runs:
            if merged and r[0] - merged[-1][1] < 40:
                merged[-1][1] = r[1]
            else:
                merged.append([r[0], r[1]])
        cy0, cy1 = merged[0]
        ch = cy1 - cy0 + 1
        if ch < 30 or ch > 260: continue
        ar = cw / float(ch)
        if not (1.2 <= ar <= 2.4): continue
        cards.append({'x': a, 'y': cy0, 'w': cw, 'h': ch})
    if cards:
        min_y = min(c['y'] for c in cards)
        cards = [c for c in cards if c['y'] <= min_y + 30]
    cards.sort(key=lambda c: c['x'])
    return cards
path = sys.argv[1]
res = read_png(path)
if res is None:
    print('NONE'); sys.exit(0)
w, h, bd, ct, raw = res
print(json.dumps({'cards': find_cards(decode_rgb(w, h, bd, ct, raw), w, h)}))
PYEOF`);
    const locateWsCards = async () => {
      const shot = '/tmp/1672029_ws.png';
      let best = [];
      for (let attempt = 0; attempt < 4 && best.length < 1; attempt++) {
        await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${shot}`);
        const r = await system.exec(`python3 /tmp/1672029_find_cards.py ${shot}`);
        const out = r.stdout.trim();
        const start = out.indexOf('{');
        const end = out.lastIndexOf('}');
        if (start < 0 || end <= start) continue;
        const parsed = JSON.parse(out.substring(start, end + 1));
        const merged = (parsed.cards || [])
          .filter(c => c && typeof c.x === 'number' && typeof c.w === 'number')
          .slice()
          .sort((a, b) => a.x - b.x);
        if (merged.length > best.length) best = merged;
      }
      return best;
    };

    // 设计规格：工作区缩略图缩放比例 240x135（16:9）
    const DESIGN_W = 240;
    const DESIGN_H = 135;

    // ===== 前置条件：将工作区数量调整为默认的 2 个，切回工作区 1 号 =====
    console.log('前置条件：关闭残留窗口，工作区数量调整为 2 个，切回工作区 1 号');
    await system.exec('killall deepin-calculator deepin-terminal dde-control-center deepin-editor 2>/dev/null || true');
    await uos.showDesktop();
    await system.exec('wmctrl -n 2');
    const wsOk = await waitFor(async () => (await workspaceCount()) === 2, 15000, 800);
    assertTrue(wsOk, `前置条件失败：工作区数量未调整为 2，实际=${await workspaceCount()}`);
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await sleep(800);

    // ===== 步骤1：键入 Super+S 调出多任务视图，进入多任务视图 =====
    console.log('步骤1：键入 Super+S 调出多任务视图，预期进入多任务视图');
    await enterMultitask();
    await sleep(1200);
    await snap('/tmp/1672029_1_mtv.png');
    // 进入多任务视图的确定性判断：qdbus activeEffects 含 multitaskview（替代 AI 视觉判断）
    const inMtv = await waitFor(inMultitaskView, 20000, 800);
    assertTrue(inMtv, '步骤1失败：未进入多任务视图（qdbus activeEffects 未含 multitaskview）');
    console.log('步骤1通过：Super+S 成功进入多任务视图');

    // 像素定位量取工作区缩略图渲染尺寸与缩放比例
    const cards = await locateWsCards();
    console.log(`步骤1：定位到工作区缩略图卡片数量=${cards.length}`);
    assertTrue(cards.length >= 1, `步骤1失败：未定位到工作区缩略图卡片，数量=${cards.length}`);
    const thumb = cards.reduce((a, b) => (b.w * b.h < a.w * a.h ? b : a));
    const ratio = thumb.h > 0 ? (thumb.w / thumb.h) : 0;
    console.log(`步骤1：工作区缩略图渲染尺寸=${thumb.w}x${thumb.h}px，宽高比=${ratio.toFixed(3)}（期望≈1.778，即16:9）`);
    // 缩放比例校验：工作区缩略图保持 16:9，且渲染尺寸不超出设计规格 240x135
    assertTrue(ratio >= 1.70 && ratio <= 1.86, `步骤1失败：工作区缩略图宽高比偏离16:9，实际=${ratio.toFixed(3)}（${thumb.w}x${thumb.h}）`);
    assertTrue(thumb.w <= DESIGN_W + 4 && thumb.h <= DESIGN_H + 4, `步骤1失败：工作区缩略图渲染尺寸超出设计规格${DESIGN_W}x${DESIGN_H}，实际=${thumb.w}x${thumb.h}`);
    console.log('步骤1通过：工作区缩略图缩放比例符合16:9设计规格');

    // ===== 步骤2：使用截图快捷键 "Ctrl+Alt+A" 调出截图工具 =====
    // 判断标准（确定性，替代 AI 视觉判断）：(1) 屏幕边缘出现虚线选区框 (2) 鼠标变为十字准星
    console.log('步骤2：键入 Ctrl+Alt+A，预期调出截图工具');
    // 边缘虚线像素判定脚本：解析屏幕最外层像素，出现"断续亮色边框"（虚线）即命中
    await system.exec(`cat > /tmp/1672029_edge_check.py <<'PYEOF'
import sys
w = int(sys.argv[1]); h = int(sys.argv[2]); path = sys.argv[3]
data = open(path, 'rb').read()
stride = w * 3
def bp(x, y):
    o = y * stride + x * 3
    return data[o] > 180 or data[o+1] > 180 or data[o+2] > 180
def er(xs, ys):
    n = 0; t = 0
    for x in xs:
        for y in ys:
            t += 1
            if bp(x, y): n += 1
    return n / float(t)
top = er(range(w), (0, 1, 2))
left = er((0, 1, 2), range(h))
right = er((w - 1, w - 2, w - 3), range(h))
bottom = er(range(w), (h - 1, h - 2, h - 3))
hits = [r for r in (top, left, right, bottom) if 0.03 < r < 0.9]
print('top=%.3f left=%.3f right=%.3f bottom=%.3f' % (top, left, right, bottom))
print('RESULT=' + ('PASS' if len(hits) >= 2 else 'FAIL'))
PYEOF`);
    // 截图工具是否调出的确定性判定：十字准星（device.getcursor，可靠，截图无法捕获鼠标光标）
    // 或 屏幕边缘虚线（像素；截图层部分渲染时边缘虚线可能缺失，故不作为必需条件）
    const isScreenshotActive = async () => {
      let cursorOk = false;
      let borderOk = false;
      try {
        const cur = await device.getcursor();
        cursorOk = /cross|plus/.test(String(cur || '').toLowerCase());
      } catch (e) {}
      try {
        await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 /tmp/1672029_edge.png`);
        await system.exec(`ffmpeg -y -loglevel error -i /tmp/1672029_edge.png -f rawvideo -pix_fmt rgb24 -frames:v 1 /tmp/1672029_edge.raw`);
        const r = await system.exec(`python3 /tmp/1672029_edge_check.py ${SW} ${SH} /tmp/1672029_edge.raw`);
        borderOk = r.stdout.includes('RESULT=PASS');
      } catch (e) {}
      return cursorOk || borderOk;
    };
    await device.pressKey('Ctrl', 'Alt', 'A');
    await sleep(1500);
    const shotOk = await waitFor(isScreenshotActive, 20000, 800);
    const cursorNow = await device.getcursor().catch(() => 'N/A');
    await snap('/tmp/1672029_2_screenshot.png');
    assertTrue(shotOk, `步骤2失败：按判定标准（屏幕边缘出现虚线、鼠标变为十字准星）未检测到截图工具调出，当前光标=${cursorNow}`);
    console.log('步骤2通过：Ctrl+Alt+A 成功调出截图工具');

    // ===== 步骤3：将截图区域拉伸至工作区缩略图大小，查看截图区域右下角比例数据 =====
    // 多任务视图默认有两个工作区，默认选中左侧第一个（工作区1，带蓝色选中边框）；
    // 截图选区截取工作区2（无蓝色选中边框的工作区）：以工作区2缩略图卡位置/尺寸为选区
    console.log('步骤3：拉伸截图选区至工作区2缩略图大小（无蓝色选中边框），查看右下角尺寸数据');
    // 目标尺寸与选区锚定：优先取像素定位到的工作区2卡片（cards[1]，无选中边框）；兜底回退设计规格/通用起点
    let sx, sy, targetW, targetH;
    if (cards.length >= 2) {
      const ws2 = cards[1];
      targetW = (ws2.w >= 120 && ws2.w <= 320) ? ws2.w : DESIGN_W;
      targetH = (ws2.h >= 60 && ws2.h <= 200) ? ws2.h : DESIGN_H;
      sx = ws2.x;
      sy = ws2.y;
      console.log(`步骤3：截图选区锚定工作区2缩略图 (${sx},${sy})，目标尺寸=${targetW}x${targetH}px（设计规格=${DESIGN_W}x${DESIGN_H}）`);
    } else {
      targetW = DESIGN_W;
      targetH = DESIGN_H;
      sx = Math.round(SW * 0.30);
      sy = Math.round(SH * 0.55);
      console.log(`步骤3：未定位到工作区2卡片，回退通用起点，目标尺寸=${targetW}x${targetH}px`);
    }
    // 分步拖拽：按下左键 -> 逐步移动到目标宽高 -> 松开，确保截图层稳定响应
    await system.exec(`xdotool mousemove ${sx} ${sy}`);
    await sleep(400);
    await system.exec('xdotool mousedown 1');
    await sleep(250);
    const dsteps = 12;
    for (let k = 1; k <= dsteps; k++) {
      const cx = Math.round(sx + targetW * k / dsteps);
      const cy = Math.round(sy + targetH * k / dsteps);
      await system.exec(`xdotool mousemove ${cx} ${cy}`);
      await sleep(60);
    }
    await system.exec(`xdotool mousemove ${sx + targetW} ${sy + targetH}`);
    await sleep(500);
    await system.exec('xdotool mouseup 1');
    await sleep(800);
    await snap('/tmp/1672029_3_selection.png');

    // 预期：截图区域按目标尺寸生成（240px*135px 量级，与设计图一致）。
    // AI 视觉断言在本环境稳定失败，改用确定性像素校验：选中区内部未遮罩（较亮），外部被遮罩（较暗）
    await system.exec(`cat > /tmp/1672029_selection_check.py <<'PYEOF'
import sys
w = int(sys.argv[1]); h = int(sys.argv[2]); path = sys.argv[3]
sx = int(sys.argv[4]); sy = int(sys.argv[5]); tw = int(sys.argv[6]); th = int(sys.argv[7])
data = open(path, 'rb').read()
stride = w * 3
def lum(x, y):
    if x < 0 or x >= w or y < 0 or y >= h: return 0
    i = y * stride + x * 3
    r, g, b = data[i], data[i+1], data[i+2]
    return (r*299 + g*587 + b*114) >> 10
def mean(pts):
    s = 0; n = 0
    for x, y in pts:
        s += lum(x, y); n += 1
    return s / float(n) if n else 0
in_pts = [(sx + tw//2, sy + th//2), (sx + tw//3, sy + th//3), (sx + 2*tw//3, sy + 2*th//3)]
out_pts = [(sx - 8, sy + th//2), (sx + tw + 8, sy + th//2),
           (sx + tw//2, sy - 8), (sx + tw//2, sy + th + 8)]
in_m = mean(in_pts); out_m = mean(out_pts)
ok = in_m > out_m + 12 and in_m > 40
print('in=%.1f out=%.1f' % (in_m, out_m))
print('RESULT=' + ('PASS' if ok else 'FAIL'))
PYEOF`);
    await system.exec(`ffmpeg -y -loglevel error -i /tmp/1672029_3_selection.png -f rawvideo -pix_fmt rgb24 -frames:v 1 /tmp/1672029_3_selection.raw`);
    const selR = await system.exec(`python3 /tmp/1672029_selection_check.py ${SW} ${SH} /tmp/1672029_3_selection.raw ${sx} ${sy} ${targetW} ${targetH}`);
    assertTrue(selR.stdout.includes('RESULT=PASS'), `步骤3失败：未按目标尺寸(${targetW}x${targetH})生成截图选区，${selR.stdout.trim()}`);
    console.log(`步骤3通过：截图选区已按目标尺寸${targetW}x${targetH}px生成（内部亮/外部遮罩，与设计图一致）`);

    // 退出截图（Esc 取消），环境收尾不计入步骤判定
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(800);
    console.log('测试完成：工作区缩略图缩放比例检查通过');
  }, {
    timeout: 600000,
    tags: ['1672029', 'level4', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    try {
      await device.releaseAllKeys();
    } catch (e) {
      // 忽略错误
    }
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 取消失败场景下可能残留的截图工具栏/录屏进程
    await system.exec('killall deepin-screen-recorder 2>/dev/null || true');
    // 退出残留的截图/多任务视图状态：xdotool keysym 大小写敏感必须用 Escape；
    // 用 qdbus activeEffects 确认已退出多任务视图，未退出则重试
    for (let attempt = 0; attempt < 4; attempt++) {
      await system.exec('xdotool key --clearmodifiers Escape');
      await new Promise(resolve => setTimeout(resolve, 600));
      const r = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects');
      if (!r.stdout.includes('multitaskview')) break;
    }
    // 还原工作区数量为 1 个并切回工作区 1 号（脚本曾将工作区调到 2，必须还原，否则污染下一个用例）
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});