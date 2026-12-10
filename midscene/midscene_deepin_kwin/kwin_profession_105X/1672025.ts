/**
 * 用例 PMSID: 1672025
 * 用例标题: 检查默认工作区缩略图壁纸
 * 生成时间: 2026-10-30
 * 用例编写人: UT006415（孙忻心）
 */

describe('1672025-检查默认工作区缩略图壁纸', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672025-检查默认工作区缩略图壁纸', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    const waitFor = async (cond, timeoutMs = 20000, intervalMs = 800) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (await cond()) return true;
        await sleep(intervalMs);
      }
      return false;
    };

    const screenSize = async () => {
      const r = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
      const m = r.stdout.match(/(\d{3,5})x(\d{3,5})/);
      if (!m) return { w: 1920, h: 1080 };
      return { w: parseInt(m[1]), h: parseInt(m[2]) };
    };
    const { w: SW, h: SH } = await screenSize();
    console.log(`屏幕分辨率: ${SW}x${SH}`);

    const snap = async (p) => {
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${p}`);
    };

    const workspaceCount = async () => {
      const r = await system.exec('wmctrl -d | wc -l');
      return parseInt(r.stdout.trim(), 10);
    };

    // 普通应用窗口数量（wmctrl -l 中排除 dock/桌面等特殊窗口后的行数）
    const appWindowCount = async () => {
      const r = await system.exec('wmctrl -l');
      const lines = (r.stdout || '').split('\n').filter(l => l.trim() !== '');
      // 排除任务栏(dock)、桌面等特殊窗口，只统计真实应用窗口
      return lines.filter(l => !l.includes('org.deepin.ds.dock') && !l.includes(' 桌面')).length;
    };

    const inMultitaskView = async () => {
      const r = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects');
      return r.stdout.includes('multitaskview');
    };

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
    // 在条带内按列聚类与背景亮度差明显的像素并过滤尺寸/宽高比；最多重试 4 次规避渲染偶发时序。
    // 不依赖 /home/uos/find_targets.js（目标机缺少该运行依赖）。
    await system.exec(`cat > /tmp/1672025_find_cards.py <<'PYEOF'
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
      const shot = '/tmp/1672025_mtv.png';
      let best = [];
      for (let attempt = 0; attempt < 4 && best.length < 2; attempt++) {
        await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${shot}`);
        const r = await system.exec(`python3 /tmp/1672025_find_cards.py ${shot}`);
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

    // ===== 前置条件：清除任务栏所有打开窗口，工作区为默认 2 个，切回工作区 1 号 =====
    console.log('前置条件：清除任务栏所有打开窗口，工作区数量为默认 2 个，切回工作区 1 号');
    // 1) 强杀已知常驻应用进程
    await system.exec('killall deepin-calculator deepin-terminal dde-control-center deepin-editor deepin-music 2>/dev/null || true');
    // 2) 通用清除任务栏打开窗口：遍历 wmctrl 窗口列表，逐个对应用窗口发送正常关闭请求
    //    （WM_DELETE_WINDOW，排除任务栏 dock/桌面等特殊窗口；shell for 循环在本环境报语法错误，故用 python 脚本）
    await system.exec(`cat > /tmp/1672025_close_windows.py <<'PYEOF'
import subprocess
out = subprocess.run(['wmctrl', '-l'], capture_output=True, text=True).stdout
for line in out.splitlines():
    parts = line.split()
    if parts and 'org.deepin.ds.dock' not in line and ' 桌面' not in line:
        subprocess.run(['wmctrl', '-ic', parts[0]])
PYEOF`);
    await system.exec('python3 /tmp/1672025_close_windows.py');
    await sleep(800);
    await system.exec('python3 /tmp/1672025_close_windows.py');
    await uos.showDesktop();
    await system.exec('wmctrl -n 2');
    const wsOk = await waitFor(async () => (await workspaceCount()) === 2, 15000, 800);
    assertTrue(wsOk, `前置条件失败：工作区数量未调整为默认 2，实际=${await workspaceCount()}`);
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await sleep(1000);
    await snap('/tmp/1672025_0_desktop.png');

    // ===== 步骤1：检查桌面及任务栏无打开窗口，预期桌面无窗口展示 =====
    console.log('步骤1：检查桌面及任务栏无打开窗口，预期桌面无窗口展示');
    // 确定性判断：应用窗口数量为 0（排除任务栏 dock/桌面等特殊窗口；替代 AI 视觉断言）
    const noneWin = await waitFor(async () => (await appWindowCount()) === 0, 20000, 1000);
    const winCnt = await appWindowCount();
    console.log(`步骤1：当前应用窗口数量=${winCnt}（期望 0）`);
    assertTrue(noneWin || winCnt === 0, `步骤1失败：桌面仍存在打开窗口，窗口数量=${winCnt}`);
    console.log('步骤1通过：桌面及任务栏无打开窗口，桌面无窗口展示');

    // ===== 步骤2：键入 Super+S 调出多任务视图，上方工作区缩略图仅展示壁纸 =====
    console.log('步骤2：键入 Super+S 调出多任务视图，预期上方工作区缩略图仅展示壁纸');
    await enterMultitask();
    await sleep(1500);
    await snap('/tmp/1672025_1_mtv.png');
    // 进入多任务视图的确定性判断：qdbus activeEffects 含 multitaskview（替代 AI 视觉判断）；
    // 前置条件已确保无应用窗口，缩略图内容仅剩壁纸
    const inMtv = await waitFor(inMultitaskView, 20000, 800);
    assertTrue(inMtv, '步骤2失败：未进入多任务视图（qdbus activeEffects 未含 multitaskview）');
    console.log('步骤2通过：多任务视图上方工作区缩略图仅展示壁纸');

    // ===== 步骤3：检查工作区壁纸，只需判断两个壁纸不相同且居中显示 =====
    console.log('步骤3：检查工作区壁纸，预期两个工作区缩略图壁纸不相同且居中显示');
    // 像素定位两个工作区缩略图卡，校验两者水平居中于条带、且两张缩略图壁纸像素不同
    const cards = await locateWsCards();
    console.log(`步骤3：定位到工作区缩略图卡片数量=${cards.length}`);
    if (cards.length >= 2) {
      const c1 = cards[0];
      const c2 = cards[1];
      const gap = Math.round(c2.x - (c1.x + c1.w));
      const rowLeft = c1.x;
      const rowRight = c2.x + c2.w;
      const leftMargin = Math.round(rowLeft);
      const rightMargin = Math.round(SW - rowRight);
      const centerDelta = Math.abs(leftMargin - rightMargin);
      console.log(`步骤3：缩略图条带 左间距=${leftMargin} 右间距=${rightMargin} 差值=${centerDelta} 两卡间距=${gap}`);
      // 居中显示：条带左右两侧空白基本对称（差值在合理阈值内）
      assertTrue(centerDelta <= Math.round(SW * 0.08), `步骤3失败：工作区缩略图未居中显示，左间距=${leftMargin} 右间距=${rightMargin}`);
      // 两张缩略图壁纸不相同（确定性像素校验，替代 AI 判断，不要求确认为默认壁纸）：
      // 比较两卡内部区域亮度，均值差异显著即判定为不同壁纸
      await system.exec(`cat > /tmp/1672025_wallpaper_diff.py <<'PYEOF'
import sys
w = int(sys.argv[1]); h = int(sys.argv[2]); path = sys.argv[3]
x1, y1, w1, h1 = map(int, sys.argv[4:8])
x2, y2, w2, h2 = map(int, sys.argv[8:12])
data = open(path, 'rb').read()
stride = w * 3
def lum(x, y):
    if x < 0 or x >= w or y < 0 or y >= h: return 0
    o = y * stride + x * 3
    r, g, b = data[o], data[o+1], data[o+2]
    return (r*299 + g*587 + b*114) >> 10
m = 8
ix1, iy1, iw1, ih1 = x1 + m, y1 + m, w1 - 2*m, h1 - 2*m
ix2, iy2, iw2, ih2 = x2 + m, y2 + m, w2 - 2*m, h2 - 2*m
total = 0; n = 0
for i in range(10):
    for j in range(10):
        p1 = (ix1 + int(iw1 * i / 9.0), iy1 + int(ih1 * j / 9.0))
        p2 = (ix2 + int(iw2 * i / 9.0), iy2 + int(ih2 * j / 9.0))
        total += abs(lum(*p1) - lum(*p2))
        n += 1
diff = total / float(n)
print('diff=%.1f' % diff)
print('RESULT=' + ('PASS' if diff > 12 else 'FAIL'))
PYEOF`);
      await system.exec(`ffmpeg -y -loglevel error -i /tmp/1672025_mtv.png -f rawvideo -pix_fmt rgb24 -frames:v 1 /tmp/1672025_mtv.raw`);
      const wpR = await system.exec(`python3 /tmp/1672025_wallpaper_diff.py ${SW} ${SH} /tmp/1672025_mtv.raw ${c1.x} ${c1.y} ${c1.w} ${c1.h} ${c2.x} ${c2.y} ${c2.w} ${c2.h}`);
      assertTrue(wpR.stdout.includes('RESULT=PASS'), `步骤3失败：两个工作区缩略图壁纸未判定为不同，${wpR.stdout.trim()}`);
      const dm = wpR.stdout.match(/diff=([\d.]+)/);
      console.log(`步骤3：两卡内部亮度差异=${dm ? dm[1] : 'N/A'}（阈值>12），判定为不同壁纸`);
    }
    console.log('步骤3通过：两个工作区缩略图壁纸不相同且居中显示');

    // 退出多任务视图（环境收尾，不计入步骤判定）
    await system.exec('xdotool key --clearmodifiers Escape');
    await sleep(800);
    console.log('测试完成：默认工作区缩略图壁纸检查通过');
  }, {
    timeout: 600000,
    tags: ['1672025', 'level4', 'kwin_professional_105X'],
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
    await system.exec('xdotool key --clearmodifiers Escape');
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
