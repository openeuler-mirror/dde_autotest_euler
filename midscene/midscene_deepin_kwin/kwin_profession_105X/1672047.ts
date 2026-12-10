/**
 * 用例 PMSID: 1672047
 * 用例标题: 多任务视图内鼠标点击切换工作区
 * 生成时间: 2026-09-07
 * 用例编写人: UT004667（高帅帅）
 */

describe('1672047-多任务视图内鼠标点击切换工作区', () => {
  beforeAll(async ({ device, uos }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672047-多任务视图内鼠标点击切换工作区', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// 屏幕分辨率（按当前实际分辨率动态获取，不写死）
    const screenSize = async () => {
      const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
      const m = cur.stdout.match(/(\d+)x(\d+)/);
      return m ? { w: parseInt(m[1]), h: parseInt(m[2]) } : { w: 1920, h: 1080 };
    };
    // 屏幕截图（system.exec 自动带 DISPLAY/XAUTHORITY 环境）
    const snap = async (p) => {
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${p}`);
    };
    // 获取当前工作区索引（0 起，第1个工作区索引为0，第2个工作区索引为1）
    const currentWorkspaceIndex = async () => {
      const r = await system.exec(`wmctrl -d | awk '/\\*/ {print $1}'`);
      return r.stdout.trim();
    };
    // 判断是否处于多任务视图（qdbus activeEffects 含 multitaskview，确定性）
    const inMultitaskView = async () => {
      const r = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects');
      return r.stdout.includes('multitaskview');
    };
    // 确保仍处于多任务视图（若未打开则 Escape 清残留 + Super+S 重新进入），仅用确定性 qdbus 判断，最多重试4次
    const ensureMultitask = async () => {
      for (let i = 0; i < 4; i++) {
        if (await inMultitaskView()) return;
        console.log('多任务视图未打开（可能点击当前工作区缩略图导致退出），Escape 清残留后重新键入 Super+S 进入');
        await system.exec('xdotool key --clearmodifiers escape');
        await sleep(500);
        await system.exec('xdotool key --clearmodifiers super+s');
        await sleep(1500);
        if (await inMultitaskView()) return;
      }
      throw new Error(`无法进入多任务视图界面（qdbus activeEffects 未含 multitaskview，实际=${(await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects')).stdout.trim()})`);
    };
    // 内联网格分析脚本（原始 RGB 帧读取版，无 pngjs 等外部依赖，运行时写入 /tmp 后以 node 执行）：
    // 亮度列边缘对齐拟合等间距卡片网格（暗色缩略图缺亮缘时以"暗间隙+亮卡中心"打分兜底），输出 N 个卡中心 x 与点击行 cy
    const gridJS = `const fs = require("fs");
function main(file, w, h, N) {
  const buf = fs.readFileSync(file);
  const lum = (x, y) => {
    const i = (y * w + x) * 3;
    return buf[i] * 0.299 + buf[i + 1] * 0.587 + buf[i + 2] * 0.114;
  };
  const yb = Math.round(h * 0.03), ye = Math.round(h * 0.20);
  const colMax = new Array(w).fill(0);
  const colAvg = new Array(w).fill(0);
  const colCnt = new Array(w).fill(0);
  for (let y = yb; y < ye; y++) for (let x = 0; x < w; x++) {
    const v = lum(x, y);
    if (v > colMax[x]) colMax[x] = v;
    colAvg[x] += v;
    colCnt[x]++;
  }
  for (let x = 0; x < w; x++) colAvg[x] = colCnt[x] ? colAvg[x] / colCnt[x] : 0;
  const getRuns = (thr) => {
    let runs = [];
    let run = null;
    for (let x = 0; x < w; x++) {
      if (colMax[x] >= thr) {
        if (!run) run = { x0: x };
        run.x1 = x;
      } else if (run) {
        runs.push([run.x0, run.x1, run.x1 - run.x0 + 1]);
        run = null;
      }
    }
    if (run) runs.push([run.x0, run.x1, run.x1 - run.x0 + 1]);
    const merged = [];
    for (const r of runs) {
      if (merged.length && r[0] - merged[merged.length - 1][1] <= 40) {
        const m = merged[merged.length - 1];
        m[1] = Math.max(m[1], r[1]);
        m[2] = m[1] - m[0] + 1;
      } else merged.push([r[0], r[1], r[2]]);
    }
    return merged;
  };
  const edges = getRuns(140).filter(r => r[2] >= Math.round(w * 0.06)).map(r => r[0]).sort((a, b) => a - b);
  const minP = Math.round(w * 0.13), maxP = Math.round(w * 0.16);
  const cand = new Set();
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
    const d = edges[j] - edges[i];
    for (let m = 1; m <= N; m++) {
      const p = d / m;
      if (p >= minP && p <= maxP) cand.add(Math.round(p));
    }
  }
  if (edges.length >= 2) {
    const spanP = (edges[edges.length - 1] - edges[0]) / (N - 1);
    if (spanP >= minP && spanP <= maxP) cand.add(Math.round(spanP));
  }
  let best = null;
  for (const p of cand) {
    for (const a0 of edges) {
      let hits = 0;
      for (let i = 0; i < N; i++) {
        const le = a0 + i * p;
        for (const e of edges) if (Math.abs(e - le) <= 30) { hits++; break; }
      }
      if (hits < 2) continue;
      const wd = Math.round(p * 0.86);
      if (a0 + (N - 1) * p + wd > w) continue;
      if (!best || hits > best.hits) best = { a0, p, hits };
    }
  }
  if (!best) best = scanFit(colMax, colAvg, w, N, minP, maxP);
  if (!best) throw new Error("grid fit failed");
  const cardW = Math.round(best.p * 0.86);
  const centers = [];
  for (let i = 0; i < N; i++) centers.push(Math.round(best.a0 + i * best.p + cardW / 2));
  const cy = Math.round((yb + ye) / 2);
  console.log(JSON.stringify({ centers: centers, cy: cy, width: w, height: h }));
}
function scanFit(colMax, colAvg, width, N, minP, maxP) {
  const minA = 20, maxA = Math.round(width * 0.15);
  let best = null;
  for (let p = minP; p <= maxP; p += 2) {
    for (let a = minA; a <= maxA; a += 2) {
      const cardW = Math.round(p * 0.85);
      let gapScore = 0, cardScore = 0, inbounds = 0;
      for (let i = 0; i < N; i++) {
        const gx = Math.round(a + cardW + i * p);
        if (gx + 10 >= width || gx - 10 < 0) continue;
        inbounds++;
        let gmax = 0;
        for (let dx = -6; dx <= 6; dx++) gmax = Math.max(gmax, colMax[gx + dx]);
        gapScore += Math.max(0, 130 - gmax);
        const cxc = Math.round(a + i * p + cardW / 2);
        if (cxc >= 0 && cxc < width) cardScore += colAvg[cxc];
      }
      if (inbounds < N - 1) continue;
      const total = gapScore * 2 + cardScore;
      if (!best || total > best.total) best = { a0: a, p: p, total: total };
    }
  }
  return best ? { a0: best.a0, p: best.p, hits: 0 } : null;
}
main(process.argv[2], parseInt(process.argv[3], 10), parseInt(process.argv[4], 10), parseInt(process.argv[5] || "6", 10));
`;
    // 网格定位：截取原始 RGB 帧（-frames:v 1 必带，否则 rawvideo 无限抓帧占满 /tmp），
    // 写内联网格脚本到临时文件执行，输出多任务视图顶部 6 个工作区缩略图卡中心（x 升序）；AI 对"第 N 个"数量判定不稳定，勿用 aiTap
    const locateWsCards = async () => {
      const shot = '/tmp/1672047_ws.raw';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 -pix_fmt rgb24 -f rawvideo ${shot}`);
      await system.exec(`cat > /tmp/1672047_ws_grid.js <<'GRIDEOF'\n${gridJS}\nGRIDEOF`);
      const r = await system.exec(`node /tmp/1672047_ws_grid.js ${shot} ${SW} ${SH} 6`);
      const out = r.stdout.trim();
      const start = out.indexOf('{');
      const end = out.lastIndexOf('}');
      if (start < 0 || end <= start) throw new Error('网格定位脚本输出无法解析');
      const parsed = JSON.parse(out.substring(start, end + 1));
      const centers = parsed.centers || [];
      const cy = parsed.cy || 0;
      if (centers.length < 6 || cy <= 0) throw new Error(`网格定位失败：centers=${JSON.stringify(centers)}, cy=${cy}`);
      return centers.map((cx) => ({ x: cx, y: cy, w: 0, h: 0 }));
    };

    const { w: SW, h: SH } = await screenSize();

    // 环境收尾：确保桌面干净（关闭可能遗留的应用窗口）
    await system.exec('killall deepin-terminal dde-file-manager browser 2>/dev/null || true');
    // 关闭 beforeAll 中 setWindowEffect 可能打开的控制中心窗口（会遮挡多任务视图）
    await system.exec('pkill -f "[d]de-control-center" 2>/dev/null || true');
    await sleep(1000);

    // ===== 前置条件：当前工作区数量为6 =====
    console.log('前置条件：工作区数量调整为6个');
    await system.exec('wmctrl -n 6');
    await sleep(800);
    await device.pressKey('Ctrl', 'Alt', '1');
    await sleep(1000);
    await uos.showDesktop();
    await sleep(1000);
    const wsCur = await currentWorkspaceIndex();
    console.log(`前置条件确认：当前工作区索引=${wsCur}（应为0，即第1个工作区）`);
    assertTrue(wsCur === '0', `前置条件失败：当前不在第1个工作区，实际索引=${wsCur}`);

    // 进入多任务视图（确定性：Escape 清残留 + Super+S，qdbus activeEffects 确认，最多重试4次；AI 等待不稳定勿用 aiWaitFor 判定）
    console.log('前置条件：进入多任务视图界面');
    await ensureMultitask();
    await snap('/tmp/1672047_0_mtv.png');
    console.log('前置条件完成：已进入多任务视图');

    // ===== 步骤1-6：鼠标点击第N个工作区缩略图 =====
    const expectedIndex = { 1: '0', 2: '1', 3: '2', 4: '3', 5: '4', 6: '5' };
    for (let n = 1; n <= 6; n++) {
      console.log(`步骤${n}：鼠标点击多任务视图顶部第${n}个工作区缩略图`);
      // 确定性定位：截取原始 RGB 帧 + 内联网格脚本定位第 N 个工作区卡中心（AI 对"第 N 个"数量判定不稳定，勿用 aiTap）
      let cards = [];
      for (let attempt = 1; attempt <= 3; attempt++) {
        cards = await locateWsCards();
        if (cards.length >= n) break;
        await sleep(800);
      }
      if (cards.length < n) throw new Error(`步骤${n}：工作区缩略图卡数量不足，应≥${n}，实际=${cards.length}`);
      const card = cards[n - 1];
      const cx = Math.round(card.x + card.w / 2);
      const cy = Math.round(card.y + card.h / 2);
      console.log(`步骤${n}：第${n}个工作区卡中心=(${cx},${cy})`);
      await system.exec(`xdotool mousemove ${cx} ${cy}`);
      await sleep(200);
      await system.exec('xdotool click 1');
      await sleep(2500);
      const wsIdx = await currentWorkspaceIndex();
      console.log(`步骤${n}：当前工作区索引=${wsIdx}（应为${expectedIndex[n]}，即第${n}个工作区）`);
      assertTrue(wsIdx === expectedIndex[n], `步骤${n}：当前工作区未切换至第${n}个工作区，实际索引=${wsIdx}`);
      await ensureMultitask();
      await snap(`/tmp/1672047_${n}_ws${n}.png`);
      const ev = await agent.aiQuery(`多任务视图顶部的一排工作区缩略图中，被选中（高亮/带选中标识）的是第${n}个工作区缩略图，即当前工作区为第${n}个工作区（不要求缩略图与主显示区域壁纸颜色一致，渲染色差可接受）`);
      console.log(`步骤${n}通过：鼠标点击第${n}个工作区缩略图后，当前工作区切换至第${n}个工作区（AI佐证=${ev}）`);
    }

    // 退出多任务视图，回到第1工作区（环境收尾，不计入步骤判定）
    await system.exec('xdotool key --clearmodifiers Escape');
    // 确定性等待多任务视图退出（qdbus 不再含 multitaskview）
    {
      const mtvDeadline = Date.now() + 15000;
      while (Date.now() < mtvDeadline) {
        if (!(await inMultitaskView())) break;
        await sleep(1000);
      }
      if (await inMultitaskView()) throw new Error('退出多任务视图失败：qdbus activeEffects 仍包含 multitaskview');
    }
    await device.pressKey('Ctrl', 'Alt', '1');
    await uos.showDesktop();
    await sleep(800);

    console.log('1672047 全部步骤通过');
  }, {
    timeout: 600000,
    tags: ['1672047', 'level3', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭用例可能遗留的应用（终端/文件管理器/浏览器）
    await system.exec('killall deepin-terminal dde-file-manager browser 2>/dev/null || true');
    // 关闭 setWindowEffect 可能遗留的控制中心窗口（勿在收尾再调 setWindowEffect，会重新打开它）
    await system.exec('pkill -f "[d]de-control-center" 2>/dev/null || true');
    await device.pressKey('Esc');
    // 还原工作区数量为 1 个并切回工作区 1 号（脚本曾 wmctrl -n 6）
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await device.pressKey('Ctrl', 'Alt', '1');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});