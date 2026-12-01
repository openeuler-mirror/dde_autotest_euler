// @ts-nocheck

/**
 * 用例 PMSID: 1810457
 * 用例标题: 视图-列表视图-表头自适应列宽
 * 生成时间: 2026-10-22
 * 用例编写人: UT005045(许琪)
 */

const caseDir = process.env.TESTCASE_DIR;
const userName = process.env.TEST_USERNAME;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// 提速：窗口就绪改 shell 客观有界轮询（零模型调用），未命中回落一次原视觉等待
const sh = async (system, cmd, timeout = 10000) => `${((await system.exec(cmd, timeout)) || {}).stdout || ''}`.trim();
const hasTitle = async (system, kw) => parseInt((await sh(system, `wmctrl -l | grep -ic '${kw}' || true`)) || '0', 10) > 0;
const waitUntil = async (fn, timeoutMs = 12000, intervalMs = 500) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
        try { if (await fn()) return true; } catch (e) { }
        await sleep(intervalMs);
    }
    return false;
};

const TEST_DIR = `/home/${userName}/Desktop/1810457`;
const LONG_FILE = '1810457_这是一个用于验证列表视图表头自适应列宽功能比较长的文件名.txt';
const SHORT_FILE = '1810457_短名.txt';

describe('1810457-视图-列表视图-表头自适应列宽', () => {

    // xdotool 必须带 DISPLAY/XAUTHORITY，否则命令静默失败、鼠标实际未移动
    const XENV = 'export DISPLAY=:0; DM_USER=$(stat -c %U /run/user/1000 2>/dev/null | tr -cd "a-zA-Z0-9_-"); export XAUTHORITY=/home/${DM_USER:-test}/.Xauthority;';

    // 表头分界线的定位不能再依赖「浅灰竖线像素」：远程机切到深色主题后，表头带是纯 (32,32,32)，
    // 整条竖线像素完全不存在（实测扫描结果为空），原算法因此 seps=[] 直接中断。
    // 改为与主题无关的文字锚点：表头「修改时间」标签左侧有排序箭头 "^"，实测（浅色/深色、默认/自适应
    // 四种状态）箭头右边缘 + 9px 恰好是名称列右分界线（1494 / 717 两态均吻合），
    // 标签左边缘 - 6px 作为无箭头时的兜底。名称列文字右边缘取内容行区域的最右像素（区分深/浅主题）。
    // 远端无 PIL，用 ffmpeg 抓屏输出 rawvideo、纯 python3 解析（单条命令约 2s）。
    // 2026-10-30 第二次失败实证：双击自适应后名称列由 1494 缩到 717（列宽生效），但全窗口扫描把 y=220 的
    // 内容行当成表头，得到 textRight=179，gap 判据被误判。改为首轮探测成功后把表头行 y 固定下来，
    // 后续探测只在 y±12 内找表头，找不到才回落整窗扫描。
    let pinnedHeaderY = 0;
    const PROBE_CMD = `true; ${XENV} WIN=$(xdotool search --class dde-file-manager 2>/dev/null | tail -1); if [ -z "$WIN" ]; then echo 'PROBE {"seps":[],"reason":"no window"}'; exit 0; fi; eval $(xdotool getwindowgeometry --shell $WIN | sed 's/^/G_/'); export W=$G_WIDTH H=$G_HEIGHT OX=$G_X OY=$G_Y; ffmpeg -loglevel error -f x11grab -video_size \${W}x\${H} -i :0.0+\${G_X},\${G_Y} -frames:v 1 -f rawvideo -pix_fmt rgb24 -y /tmp/hdr.raw; python3 - <<'PY'
import json, os
W = int(os.environ['W'])
H = int(os.environ['H'])
d = open('/tmp/hdr.raw', 'rb').read()
if len(d) != W * H * 3:
    print('PROBE ' + json.dumps({'seps': [], 'reason': 'raw size mismatch'}))
    raise SystemExit

def px(x, y):
    i = (y * W + x) * 3
    return d[i], d[i + 1], d[i + 2]

def lum(x, y):
    r, g, b = px(x, y)
    return (r + g + b) / 3.0

def med(v):
    v = sorted(v)
    return v[len(v) // 2]

# 2026-10-30 失败实证：原先按整屏固定 1920x340 裁剪并取「第一个含宽文字簇的文字行」，
# 窗口未最大化/位置下移时会把地址栏路径文字（x≈120）误判成「修改时间」，得到 seps=[114]、textRight=0。
# 改为：按窗口真实几何裁剪（窗口可能不在 (0,0)、也可能未被最大化），
# 且候选表头行必须同时满足「左侧有名称列标签 + 右侧(>=0.35W)有 >=30px 宽的时间列标签」，
# 并逐个候选行验证下方内容行确有文件名文字，命中即返回。
# 2026-10-30 第二次失败：自适应后名称列缩到 717，整窗扫描把内容行当表头（textRight=179）。
# 首轮探测成功后由调用方回传 HDR_Y，后续只在表头行 ±12px 内找；找不到才回落整窗扫描。
x_lo = int(W * 0.06)
x_hi = int(W * 0.99)
hdr_y = int(os.environ.get('HDR_Y') or '0')

def labels_of(y0, y1, bg):
    cls = []
    for x in range(x_lo, x_hi):
        on = 0
        for y in range(y0, y1 + 1):
            r, g, b = px(x, y)
            # 对比度 >= 40 可排除浅色主题下 RGB229 的表头分隔线（对比度仅 26）
            if abs(r - g) <= 14 and abs(g - b) <= 14 and abs((r + g + b) / 3.0 - bg) >= 40:
                on += 1
        if on >= 2:
            if cls and x - cls[-1][1] <= 9:
                cls[-1][1] = x
            else:
                cls.append([x, x])
    return [c for c in cls if c[1] - c[0] >= 5]

# 2026-10-30 第八次失败实证（opt28 表头条带原图还原）：
# 拖窄后排序箭头与「修改时间」标签被悬停高亮墨迹连成一片，标签左边界由 350 误读成 327，
# sep1 由真实 345 低估成 321（差 24px），双击落点因此没落在分界线热区，自适应完全没触发。
# 分界线本身在「表头文字行上下的留白行」里是一条 1px 浅色竖线，用留白行中位数定位最稳：
# 列中位数偏离表头底色 >=10，且左右 3~5px 处为底色（排除文字笔画、侧边栏边框）。
def vlines(y0, y1, bg):
    rows = list(range(max(2, y0 - 4), y0)) + list(range(y1 + 1, min(H, y1 + 5)))
    if len(rows) < 6:
        return []
    pm = [med([lum(x, y) for y in rows]) for x in range(x_lo, x_hi + 1)]

    def v(x):
        if x_lo <= x <= x_hi:
            return pm[x - x_lo]
        return med([lum(x, y) for y in rows]) if 0 <= x < W else bg

    out = []
    for i, m in enumerate(pm):
        x = x_lo + i
        if abs(m - bg) < 10:
            continue
        ok = True
        for d in (3, 4, 5):
            if abs(v(x - d) - bg) > 12 or abs(v(x + d) - bg) > 12:
                ok = False
                break
        if ok:
            out.append(x)
    grp = []
    for x in out:
        if grp and x - grp[-1][-1] <= 2:
            grp[-1].append(x)
        else:
            grp.append([x])
    return [(g[0] + g[-1]) // 2 for g in grp]

def scan(y_lo, y_hi):
    y0r = max(4, y_lo)
    y1r = min(H - 1, y_hi)
    xs = list(range(x_lo, x_hi, 2))
    mat = []
    for y in range(y0r, y1r + 1):
        bg = med([px(x, y)[0] for x in range(int(W * 0.68), int(W * 0.85), 4)])
        mat.append((y, bg, [1 if abs(lum(x, y) - bg) >= 25 else 0 for x in xs]))
    n = len(mat)
    # 2026-10-30 第五次失败实证：拖窄后整段扫描只剩工具栏带，回看截图确认表头仍在，
    # 是「侧边栏边框 / 窗口边框 / 滚动条 / 表头分界线」这类竖线在每一行都有墨迹，
    # 抬高了本帧最大墨迹行 mx，进而把自适应阈值顶到文字行之上。
    # 改为先统计「整段高度内几乎每行都有墨迹的列」（常亮竖线）并从逐行计数中剔除，
    # 再做行分组，阈值只需一个很小的固定下限即可，深浅主题通用。
    colsum = [sum(m[2][i] for m in mat) for i in range(len(xs))]
    sticky = set(i for i, c in enumerate(colsum) if n and c >= n * 0.6)
    rows = []
    for y, bg, line in mat:
        cnt = sum(v for i, v in enumerate(line) if i not in sticky)
        rows.append((y, bg, cnt))
    mx = max([c for _, _, c in rows] or [0])
    th = max(6, int(mx * 0.15))
    groups = []
    for y, bg, cnt in rows:
        if cnt >= th:
            if groups and y - groups[-1][-1][0] == 1:
                groups[-1].append((y, bg, cnt))
            else:
                groups.append([(y, bg, cnt)])
    diag = [['meta', y0r, y1r, mx, th, len(sticky)]]
    fallback = None
    for g in groups:
        y0, y1 = g[0][0], g[-1][0]
        # 2026-10-30 第三次失败实证：窗口刚打开时各内容行文字连成一片（band 81~361），
        # 合并带被误当成表头（y=221），随后双击落到内容区、列宽不变。
        # 表头是单行文字带（实测高度 24~34px），合并带排除；工具栏（y<0.05H）也排除。
        if y1 - y0 > 40 or y0 < int(H * 0.05):
            diag.append([y0, y1, 'skip band', y1 - y0])
            continue
        bg = med([v[1] for v in g])
        cls = labels_of(y0, y1, bg)
        # 2026-10-30 第七次失败实证（opt25 失败截图还原）：名称列被拖窄后「修改时间」由 x=1494 移到 x≈360，
        # 原判据要求日期标签必须落在窗口右半区（x>=0.35W=672），表头带因此被判为非表头整条丢弃，
        # 表现为 pinned/整窗扫描都只剩工具栏带。改为只要求「存在名称类标签 + 其右侧有 >=25px 宽的日期标签」。
        wide = [c for c in cls if c[1] - c[0] >= 25]
        left = [c for c in cls if c[1] - c[0] >= 8 and c[0] <= int(W * 0.30)]
        date = None
        for c in wide:
            if any(l[1] < c[0] - 10 for l in left):
                date = c
                break
        if not date:
            diag.append([y0, y1, 'no date label', len(cls)])
            continue
        # 排序箭头 "^" 位于"修改时间"标签左侧 16px 左右，宽约 10px
        arrow = None
        for c in cls:
            if 5 <= c[1] - c[0] <= 20 and date[0] - 40 <= c[1] <= date[0] - 2:
                arrow = c
        # 优先用留白行里的真实分界线；仅在找不到时回落到「箭头右边缘 +9 / 标签左边缘 -6」
        guess = (arrow[1] + 9) if arrow else (date[0] - 6)
        # 2026-10-30 第九次失败实证（opt29）：拖窄后「修改时间」标签左移到 x=327（< 0.30W），
        # 用 left 簇集合算名称列右边界会得到 404，把真实分界线 345 过滤掉，vl 只剩 490/630。
        # 而真实分界线 345 恰恰落在「排序箭头(327~336)」与「标签(350~404)」之间，属于 date 簇内部，
        # 任何基于簇边界的过滤都会误伤，故不再按 name_right 过滤；靠 near 窗口(guess±60) 选线。
        vl = vlines(y0, y1, bg)
        near = [v for v in vl if abs(v - guess) <= 60]
        if near:
            first = min(near, key=lambda v: abs(v - guess))
            seps = [first] + [v for v in vl if v > first + 20]
        else:
            seps = [guess]
            for c in cls:
                if c[0] > date[1] + 10 and c[1] - c[0] >= 10:
                    seps.append(c[0] - 6)
        sep1 = seps[0]
        crows = list(range(min(H - 1, y1 + 4), min(H, y1 + 96)))
        if not crows or sep1 - x_lo < 40:
            diag.append([y0, y1, seps, 'no content area', len(cls)])
            continue
        cbg = med([px(x, y)[0] for y in crows for x in range(sep1 + 40, min(W - 20, sep1 + 300), 7)] or [bg])
        tr = 0
        for y in crows:
            row_r = 0
            for x in range(x_lo, sep1):
                if abs(lum(x, y) - cbg) >= 25:
                    row_r = x
            if row_r > tr:
                tr = row_r
        if tr > 0 and len(seps) >= 2:
            cand = {'seps': seps, 'y': (y0 + y1) // 2, 'textRight': tr, 'band': [y0, y1], 'arrow': arrow,
                    'origin': [int(os.environ['OX']), int(os.environ['OY'])],
                    'vl': vl[:8], 'bg': bg, 'guess': guess,
                    'groups': [y0, y1, len(cls), len(wide), len(left)]}
            # 表头行必有排序箭头，内容行没有：整窗扫描时优先返回带箭头的候选，
            # 避免浅色主题下内容行（左侧文件名 + 右侧时间）被误判成表头（历史失败 opt21 即此因）
            if arrow:
                return cand, diag
            if fallback is None:
                fallback = cand
        diag.append([y0, y1, seps, tr, len(cls)])
    return fallback, diag

result = None
diag = []
if hdr_y > 0:
    result, d1 = scan(hdr_y - 12, hdr_y + 12)
    diag.append(['pinned', hdr_y] + d1[:8])
if not result:
    result, d2 = scan(int(H * 0.03), int(H * 0.35))
    diag.append(['full', 0] + d2[:8])
if result:
    print('PROBE ' + json.dumps(result))
else:
    print('PROBE ' + json.dumps({'seps': [], 'reason': 'no header band', 'diag': diag[:8],
                                 'geom': [W, H, int(os.environ['OX']), int(os.environ['OY'])]}))
PY`;

    // 诊断用：探测失败时抓一张 480px 宽的窗口截图，以 base64 打到日志，便于本地还原失败现场
    const DUMP_CMD = `true; ${XENV} WIN=$(xdotool search --class dde-file-manager 2>/dev/null | tail -1); if [ -z "$WIN" ]; then echo IMG64 ; exit 0; fi; eval $(xdotool getwindowgeometry --shell $WIN | sed 's/^/G_/'); ffmpeg -loglevel error -f x11grab -video_size \${G_WIDTH}x\${G_HEIGHT} -i :0.0+\${G_X},\${G_Y} -frames:v 1 -vf scale=480:-2 -y /tmp/fail.png; echo IMG64 $(base64 -w0 /tmp/fail.png)`;

    async function probeHeader(system, tag) {
        let lastErr = '';
        for (let attempt = 1; attempt <= 3; attempt++) {
            // HDR_Y 需在调用时注入（PROBE_CMD 是定义时求值的模板串），首轮探测成功后固定表头行
            const cmd = PROBE_CMD.replace('export W=$G_WIDTH', `export HDR_Y=${pinnedHeaderY} W=$G_WIDTH`);
            const res = await system.exec(cmd, 25000);
            const out = (res && res.stdout) || '';
            const line = out.split('\n').find((l) => l.indexOf('PROBE ') >= 0);
            if (line) {
                const data = JSON.parse(line.slice(line.indexOf('PROBE ') + 6));
                if (data.seps && data.seps.length >= 2 && data.textRight > 0) {
                    // 表头行 y 会随窗口布局（滚动/提示条/最大化状态）漂移，整窗扫描命中后同步修正
                    if (!pinnedHeaderY || Math.abs(data.y - pinnedHeaderY) > 6) {
                        if (pinnedHeaderY) {
                            console.log(`【${tag}】表头行由 y=${pinnedHeaderY} 调整为 y=${data.y}`);
                        }
                        pinnedHeaderY = data.y;
                    }
                    console.log(`【${tag}】表头分界线 seps=${JSON.stringify(data.seps)} y=${data.y} 名称列文字右边缘=${data.textRight} 箭头=${JSON.stringify(data.arrow)}` +
                        (data.groups ? ` 分组=[${data.groups.join(',')}]` : '') +
                        (data.vl ? ` 竖线=${JSON.stringify(data.vl)} 底色=${data.bg} 估算=${data.guess}` : ''));
                    return data;
                }
                lastErr = `seps=${JSON.stringify(data.seps)} textRight=${data.textRight} reason=${data.reason || ''} diag=${JSON.stringify(data.diag || [])} geom=${JSON.stringify(data.geom || [])}`;
            } else {
                lastErr = `无 PROBE 输出: ${out.slice(0, 200)}`;
            }
            console.log(`【${tag}】第${attempt}次表头探测未成功（${lastErr}），重新最大化窗口后重试`);
            // 2026-10-30 失败实证：拖表头分界线后表头整段消失、整窗扫描只剩顶部工具栏，
            // 疑似按下点触发了窗口拖拽导致窗口位移/取消最大化；重试前先强制重新最大化并等 WM 稳定。
            await system.exec(`true; ${XENV} WIN=$(xdotool search --class dde-file-manager 2>/dev/null | tail -1); [ -n "$WIN" ] && wmctrl -i -r $WIN -b add,maximized_vert,maximized_horz; sleep 0.6; wmctrl -l | tr '\\n' '|' | head -c 400`, 15000);
            await sleep(600);
        }
        try {
            const dump = await system.exec(DUMP_CMD, 30000);
            const ds = (dump && dump.stdout) || '';
            const di = ds.indexOf('IMG64 ');
            if (di >= 0) {
                console.log(`【${tag}】失败现场截图 base64(480px PNG): IMG64 ${ds.slice(di + 6).trim()}`);
            }
        } catch (e) { }
        throw new Error(`【${tag}】未探测到列表视图表头分界线：${lastErr}`);
    }

    // 整段拖拽放在同一条远程命令里：12px/步 + 0.12s 间隔可稳定生效
    // 2026-10-30 失败实证：拖窄后表头行整段消失（连探 3 次、整窗扫描也只剩工具栏），
    // 怀疑按下点落在可拖拽区域把窗口拖离原位，故拖拽后重新最大化并回传窗口几何用于诊断。
    function dragCmd(sx, sy, offsetX) {
        const step = offsetX > 0 ? 12 : -12;
        const steps = Math.max(1, Math.round(Math.abs(offsetX) / 12));
        const moves = Array.from({ length: steps }, (_, i) => `xdotool mousemove --sync $(( ${sx} + ${step * (i + 1)} )) ${sy}; sleep 0.12;`).join(' ');
        return `true; ${XENV} WIN=$(xdotool search --class dde-file-manager 2>/dev/null | tail -1); [ -n "$WIN" ] && xdotool windowactivate --sync $WIN; sleep 0.4; echo GEOM_BEFORE $(xdotool getwindowgeometry --shell $WIN 2>/dev/null | tr '\\n' ' '); xdotool mousemove --sync ${sx} ${sy}; sleep 0.4; xdotool mousedown 1; sleep 0.4; ${moves} xdotool mouseup 1; sleep 0.8; [ -n "$WIN" ] && wmctrl -i -r $WIN -b add,maximized_vert,maximized_horz; sleep 0.5; echo GEOM $(xdotool getwindowgeometry --shell $WIN 2>/dev/null | tr '\\n' ' '); echo WINS $(wmctrl -l | tr '\\n' '|' | head -c 400); echo DONE`;
    }

    function doubleClickCmd(sx, sy) {
        return `true; ${XENV} WIN=$(xdotool search --class dde-file-manager 2>/dev/null | tail -1); [ -n "$WIN" ] && xdotool windowactivate --sync $WIN; sleep 0.3; xdotool mousemove --sync ${sx} ${sy}; sleep 0.4; xdotool click --repeat 2 --delay 130 1; sleep 0.8; echo DONE`;
    }

    // 分界线热区仅 1~2px，以探测到的分界线 x 为中心依次尝试（0/-1/+1），
    // 判据为「分界线位移与拖拽量一致（±14px）」，全程无 AI 视觉判定
    async function dragDivider(system, offsetX, tag) {
        const before = await probeHeader(system, `${tag}-拖拽前`);
        let last = before;
        for (const dx of [0, -1, 1]) {
            // 探测返回的是窗口内相对坐标，拖拽/双击需换算成屏幕绝对坐标
            const sx = before.seps[0] + (before.origin ? before.origin[0] : 0) + dx;
            const sy = before.y + (before.origin ? before.origin[1] : 0);
            const dragOut = await system.exec(dragCmd(sx, sy, offsetX), 20000);
            console.log(`【${tag}】拖拽命令输出: ${(((dragOut && dragOut.stdout) || '').trim() || '空').replace(/\n/g, ' | ')}`);
            await sleep(600);
            const after = await probeHeader(system, `${tag}-拖拽(${sx},${before.y},${offsetX})后`);
            const delta = after.seps[0] - before.seps[0];
            // 2026-10-30 失败实证（opt26）：拖拽生效，但实际位移 -396px 与期望 -377px 差 19px
            // （分界线落点相对鼠标落点有约 5% 的滞后），固定 ±14 判据误判为拖拽失败。
            // 拖拽是否真正生效最终由「双击后收敛到同一自适应宽度」保证，这里只按比例校验同向、同量级。
            if (Math.abs(delta - offsetX) <= Math.max(14, Math.round(Math.abs(offsetX) * 0.08))) {
                return after;
            }
            console.log(`【${tag}】候选 x=${sx} 位移 ${delta}px，与期望 ${offsetX}px 不符，换相邻像素重试`);
            last = after;
        }
        throw new Error(`【${tag}】拖动表头分界线失败：期望位移 ${offsetX}px，实际分界线 ${last.seps[0]}（拖拽前 ${before.seps[0]}）`);
    }

    // 双击分界线触发「自适应列宽」，同样以 0/-1/+1 像素重试
    async function doubleClickDivider(system, tag) {
        const before = await probeHeader(system, `${tag}-双击前`);
        for (const dx of [0, -1, 1]) {
            const sx = before.seps[0] + (before.origin ? before.origin[0] : 0) + dx;
            const sy = before.y + (before.origin ? before.origin[1] : 0);
            await system.exec(doubleClickCmd(sx, sy), 20000);
            await sleep(1200);
            const after = await probeHeader(system, `${tag}-双击(${sx},${before.y})后`);
            if (after.seps[0] !== before.seps[0] || dx === 1) {
                return after;
            }
            console.log(`【${tag}】候选 x=${sx} 双击后分界线未变，换相邻像素重试`);
        }
        return before;
    }

    // 客观判据：自适应后名称列宽度应刚好容纳最长文件名，
    // 即名称列内文字右边缘贴近分界线（实测自适应时 gap=9px，列被拖宽时 gap 会远大于 40px）
    function assertColumnFitsName(probe, sceneName) {
        const gap = probe.seps[0] - probe.textRight;
        if (probe.textRight <= 0) {
            throw new Error(`断言失败：场景【${sceneName}】名称列内未渲染出文件名文字`);
        }
        if (gap < 0 || gap > 40) {
            throw new Error(`断言失败：场景【${sceneName}】名称列未按最长文件名自适应（分界线 ${probe.seps[0]}，文件名右边缘 ${probe.textRight}，间距 ${gap}px）`);
        }
        console.log(`场景【${sceneName}】名称列已自适应：分界线 ${probe.seps[0]}，文件名右边缘 ${probe.textRight}，间距 ${gap}px`);
    }

    beforeAll(async ({ device, uos, system }) => {
        console.log('1. beforeAll: 初始化测试套件');
        await uos.showDesktop();
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await closeFileManager(system);
        await clearEnvironment(system);
        await device.pressKey('Esc');
    });

    beforeEach(async ({ device, system }) => {
        console.log('2. beforeEach: 每个测试前的准备');
        await system.exec(`rm -rf "${TEST_DIR}"`, 10000);
        await system.exec(`mkdir -p "${TEST_DIR}"`, 10000);
        // 远程 exec 偶发返回空 stdout（失败实证：建文件后计数读到 0，前置条件直接失败），补建 + 重读最多 5 次
        let count = 0;
        for (let i = 0; i < 5; i++) {
            await system.exec(`touch "${TEST_DIR}/${LONG_FILE}" "${TEST_DIR}/${SHORT_FILE}"`, 10000);
            const check = await system.exec(`ls -1 "${TEST_DIR}" | wc -l`, 10000);
            count = parseInt((check.stdout || '0').trim(), 10) || 0;
            if (count === 2) {
                break;
            }
            console.log(`前置条件文件数=${count}，1s 后重试`);
            await sleep(1000);
        }
        if (count !== 2) {
            throw new Error(`前置条件准备失败：测试目录文件数量为 ${count}，期望 2`);
        }
        await device.pressKey('Esc');
    });

    test('1810457-视图-列表视图-表头自适应列宽', async ({ device, agent, uos, system }) => {
        console.log('===== 步骤0：打开测试目录并切换为列表视图 =====');
        await system.exec(`dde-file-manager "${TEST_DIR}" >/dev/null 2>&1 &`, 10000);
        // 客观判据：窗口标题含测试目录名即已打开；未命中回落一次原视觉等待
        if (!(await waitUntil(() => hasTitle(system, '1810457'), 20000))) {
            await agent.aiWaitFor('文件管理器窗口已打开并显示1810457目录内容', { timeoutMs: 20000, checkIntervalMs: 2000 });
        }
        await device.pressKey('win', 'up');
        await sleep(1000);
        // 远程 VNC 下 win+up 可能不生效，窗口未最大化时列宽可扩展空间不足，用 wmctrl 兜底并记录分辨率
        const geo = await system.exec(`true; ${XENV} WIN_ID=$(xdotool search --class dde-file-manager 2>/dev/null | head -1); if [ -n "$WIN_ID" ]; then wmctrl -i -r $WIN_ID -b add,maximized_vert,maximized_horz; fi; xdotool getdisplaygeometry`, 20000);
        console.log(`屏幕分辨率: ${(geo.stdout || '').trim()}`);
        await sleep(1500);
        // 2026-10-30 失败实证：窗口未取得焦点时 ctrl+2 发给其它窗口，视图始终没切过去，表头探测连续 9 次失败。
        // 每次尝试前显式激活窗口，并记录窗口几何（探测已改为按窗口真实几何裁剪）。
        const winInfo = await system.exec(`true; ${XENV} wmctrl -lG | grep -i 'dde-file-manager' || true`, 10000);
        console.log(`文件管理器窗口几何: ${(((winInfo.stdout || '').trim()) || '无').replace(/\n/g, ' | ')}`);
        const activateWin = async () => {
            await system.exec(`true; ${XENV} WIN=$(xdotool search --class dde-file-manager 2>/dev/null | tail -1); [ -n "$WIN" ] && xdotool windowactivate --sync $WIN; sleep 0.3; echo OK`, 15000);
        };
        // 切换列表视图：aiTap 视图按钮会随机点中下拉箭头导致视图保持不变（失败实证：切换后仍是网格图标视图），
        // 改为「快捷键 ctrl+2 → 视图按钮 → 视图下拉菜单」逐级尝试，每级用表头出现做客观校验
        let listShown = false;
        let initialProbe = null;
        for (let attempt = 1; attempt <= 3 && !listShown; attempt++) {
            await activateWin();
            if (attempt === 1) {
                await device.pressKey('ctrl', '2');
            } else if (attempt === 2) {
                await agent.aiTap('地址栏右侧的列表视图按钮');
            } else {
                await agent.aiTap('地址栏右侧视图切换按钮右侧的下拉箭头');
                await sleep(800);
                await agent.aiTap('视图下拉菜单中的列表视图选项');
            }
            // 客观判据：能探测到列表视图表头分界线即已切换成功（替代原视觉等待），同时复用探测结果
            try {
                initialProbe = await probeHeader(system, `步骤0-第${attempt}次切换列表视图`);
                listShown = true;
            } catch (err) {
                console.log(`第${attempt}次切换列表视图未生效，重试`);
            }
        }
        if (!listShown) {
            throw new Error('断言失败：无法将文件管理器切换为列表视图');
        }
        // 客观校验：列表视图表头存在（能探测到分界线）且名称列渲染出了文件名文字
        const initial = initialProbe;
        if (initial.textRight <= 0) {
            throw new Error('断言失败：列表视图中未渲染出文件名文字');
        }

        console.log('===== 步骤1：双击表头分界线，名称列自适应文件名长度 =====');
        const fitDefault = await doubleClickDivider(system, '步骤1');
        assertColumnFitsName(fitDefault, '默认宽度下双击分界线');
        const fittedX = fitDefault.seps[0];

        console.log('===== 步骤2：将名称列表头宽度调整为最小后双击分界线 =====');
        // midscene 原生 aiAction 拖拽在远程环境直接失败，改用 xdotool 拖拽并校验分界线位移
        // 名称列存在最小宽度（实测从 717px 向左拖到 299px 即被钳制，位移只有 -418 而非 -460），
        // 拖窄目标取 max(340, fittedX-460)，避免把「已到最小宽度」误判为拖拽失败
        const narrowTarget = Math.max(340, fittedX - 460);
        const narrowed = await dragDivider(system, narrowTarget - fittedX, '步骤2-拖窄');
        if (narrowed.seps[0] > fittedX - 150) {
            throw new Error(`断言失败：向左拖动后名称列未变窄（分界线 ${narrowed.seps[0]}，拖拽前 ${fittedX}）`);
        }
        const fitMin = await doubleClickDivider(system, '步骤2');
        // 客观判据：自适应宽度只取决于最长文件名，最小宽度下双击后应回到与默认宽度一致的位置
        if (Math.abs(fitMin.seps[0] - fittedX) > 14) {
            throw new Error(`断言失败：最小宽度下双击分界线后列宽未收敛到自适应宽度（分界线 ${fitMin.seps[0]}，期望约 ${fittedX}）`);
        }
        assertColumnFitsName(fitMin, '最小宽度下双击分界线');

        console.log('===== 步骤3：将名称列表头宽度调整为较宽后双击分界线 =====');
        const widened = await dragDivider(system, 300, '步骤3-拖宽');
        if (widened.seps[0] < fittedX + 250) {
            throw new Error(`断言失败：向右拖动后名称列未变宽（分界线 ${widened.seps[0]}，拖拽前 ${fittedX}）`);
        }
        const fitWide = await doubleClickDivider(system, '步骤3');
        if (Math.abs(fitWide.seps[0] - fittedX) > 14) {
            throw new Error(`断言失败：较宽宽度下双击分界线后列宽未收缩到自适应宽度（分界线 ${fitWide.seps[0]}，期望约 ${fittedX}）`);
        }
        assertColumnFitsName(fitWide, '较宽宽度下双击分界线');

        const pidRes = await system.exec('pidof dde-file-manager | wc -w', 10000);
        const pidCount = parseInt((pidRes.stdout || '0').trim(), 10);
        if (pidCount < 1) {
            throw new Error('断言失败：列宽调整过程中文件管理器进程已退出');
        }
        console.log(`✅ 三种初始宽度下双击表头分界线均自适应到 ${fittedX}px，且名称列刚好容纳最长文件名`);
    }, { timeout: 900000, tags: ['1810457', 'level3', 'remote', 'top_area', 'view', 'xuqi'] });

    afterEach(async ({ device, system }) => {
        console.log('4. afterEach: 每个测试后的清理');
        await system.exec('killall -15 dde-file-manager 2>/dev/null', 5000);
        await system.exec(`rm -rf "${TEST_DIR}"`, 10000);
        await device.pressKey('Esc');
    });

    afterAll(async ({ device, uos, system }) => {
        console.log('5. afterAll: 清理测试套件');
        const { closeFileManager, clearEnvironment } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
        await system.exec(`rm -rf "${TEST_DIR}"`, 10000);
        await closeFileManager(system);
        await clearEnvironment(system);
        await device.pressKey('Esc');
        await uos.showDesktop();
    });
});
