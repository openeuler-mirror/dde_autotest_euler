/**
 * 用例 PMSID: 1503637
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-hover任意图标展示tooltips
 * 生成时间: 2026-11-10
 * 用例编写人: UT002485（卢燕）
 */

process.on('unhandledRejection', (e) => console.log('unhandledRejection兜底: ' + ((e && e.message) || e)));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 带超时的Promise包装（AI服务偶发挂起时快速失败，避免整测超时） */
async function withTimeout(p, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI调用超时(${label})`)), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** AI断言失败间隔1.5s重试1次（视觉断言偶发flaky兜底） */
async function aiAssertRetry(agent, desc, ms, label) {
  try {
    return await withTimeout(agent.aiAssert(desc), ms, label);
  } catch (e) {
    console.log(`断言首次失败准备重试(${label}): ${e.message}`);
    await sleep(1500);
    return await withTimeout(agent.aiAssert(desc), ms, label + '-retry');
  }
}

/** 托盘窗口面板（收纳弹窗）是否打开：panelpopup 窗口由占位10x10变为实体 */
async function trayPopupOpen(system) {
  const r = await system.exec(`xwininfo -root -tree | grep 'dde-shell/panelpopup'`);
  const lines = String(r.stdout || '').split('\n');
  for (const line of lines) {
    const m = line.match(/(\d+)x(\d+)\+/);
    if (m && parseInt(m[1], 10) > 30 && parseInt(m[2], 10) > 30) return true;
  }
  return false;
}

/** 读取托盘窗口面板（panelpopup实体）几何，未打开返回null */
async function panelGeometry(system) {
  const r = await system.exec(`xwininfo -root -tree | grep 'dde-shell/panelpopup'`);
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/(\d+)x(\d+)\+(\d+)\+(\d+)/);
    if (m && parseInt(m[1], 10) > 30 && parseInt(m[2], 10) > 30) {
      return { w: +m[1], h: +m[2], x: +m[3], y: +m[4] };
    }
  }
  return null;
}

/** 点击面板外区域关闭托盘窗口面板（ESC对该面板无效） */
async function closeTrayPanel(system) {
  await system.exec('xdotool mousemove 960 400 click 1');
  await sleep(800);
}

/** 最小化除桌面/任务栏外的所有窗口 */
async function minimizeAll(system) {
  const r = await system.exec('wmctrl -l');
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
    if (!m) continue;
    if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
    await system.exec('xdotool windowminimize ' + m[1]);
  }
  await sleep(1000);
}

/** 像素扫描定位托盘最左侧∧箭头折叠图标（1500~1805 区域最左侧暗色簇） */
async function findArrowByPixel(system) {
  const r = await system.exec(`import -window root /tmp/tray_arrow_1503637.png && convert /tmp/tray_arrow_1503637.png -crop 305x24+1500+1044 +repage -colorspace gray txt:- 2>/dev/null | awk 'function h2d(c){return index("0123456789abcdef",tolower(c))-1} NR>1{if(match($0,/#([0-9a-fA-F]{6})/)){hex=substr($0,RSTART+1,6);r=h2d(substr(hex,1,1))*16+h2d(substr(hex,2,1));g=h2d(substr(hex,3,1))*16+h2d(substr(hex,4,1));b=h2d(substr(hex,5,1))*16+h2d(substr(hex,6,1));v=(r+g+b)/3;split($1,p,",");if(v<230)dark[p[1]]++}}END{start=-1;for(i=0;i<305;i++){d=(dark[i]>0)?1:0;if(d&&start<0)start=i;else if(!d&&start>=0){printf "%d %d ",start+1500,i-1+1500;start=-1}}if(start>=0)printf "%d %d",start+1500,1805}'`);
  const pairs = String(r.stdout || '').trim().split(/\s+/).filter(Boolean);
  const clusters = [];
  for (let i = 0; i < pairs.length; i += 2) {
    const x0 = +pairs[i];
    const x1 = +pairs[i + 1];
    if (!isNaN(x0) && !isNaN(x1)) clusters.push({ cx: Math.round((x0 + x1) / 2) });
  }
  if (clusters.length === 0) return null;
  const arrowCx = clusters.reduce((a, b) => (a.cx < b.cx ? a : b)).cx;
  console.log(`像素扫描∧箭头坐标: x=${arrowCx}`);
  return arrowCx;
}

/** AI hover定位∧箭头（托盘窗口图标）并返回真实坐标，失败时像素扫描兜底 */
async function locateArrow(agent, system) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await withTimeout(agent.aiHover('任务栏托盘区域最左侧的^形状向上箭头折叠图标（无圆圈包围的线条箭头）', { deepThink: true }), 180000, `hover:∧箭头`);
      await sleep(400);
      const mouseLoc = await system.exec('xdotool getmouselocation');
      const x = parseInt((String(mouseLoc.stdout).match(/x:(\d+)/) || [])[1], 10);
      const y = parseInt((String(mouseLoc.stdout).match(/y:(\d+)/) || [])[1], 10);
      if (x && y && y >= 1040 && y <= 1075 && x >= 1480 && x <= 1750) {
        console.log(`AI hover定位∧箭头: x=${x} y=${y}`);
        return { x, y };
      }
      console.log(`hover定位越界(第${attempt}次): x=${x} y=${y}`);
    } catch (e) {
      console.log(`AI hover异常(第${attempt}次): ${e.message}`);
    }
  }
  const px = await findArrowByPixel(system);
  if (px) return { x: px, y: 1055 };
  throw new Error('∧箭头（托盘窗口图标）定位失败');
}

/** 确保托盘窗口面板打开：先关残留弹窗，再左键点击∧箭头并校验panelpopup实体窗口 */
async function openTrayPanel(agent, system) {
  await closeTrayPanel(system);
  for (let attempt = 1; attempt <= 3; attempt++) {
    const pos = await locateArrow(agent, system);
    await system.exec(`xdotool mousemove ${pos.x} ${pos.y} sleep 0.2 click 1`);
    await sleep(1500);
    if (await trayPopupOpen(system)) {
      console.log('托盘窗口面板(收纳弹窗)已打开');
      return;
    }
    console.log(`第${attempt}次点击∧后弹窗未打开，重试`);
  }
  throw new Error('托盘窗口面板（收纳弹窗）未能打开');
}

/** 像素扫描面板内红色测试图标簇（红圆白叉 dialog-error 图标），返回屏幕坐标中心数组（行优先排序） */
async function findRedIconsInPanel(system) {
  const g = await panelGeometry(system);
  if (!g) return [];
  const r = await system.exec(`import -window root /tmp/panel_red_1503637.png && convert /tmp/panel_red_1503637.png -crop ${g.w}x${g.h}+${g.x}+${g.y} +repage txt:- 2>/dev/null | awk 'function h2d(c){return index("0123456789abcdef",tolower(c))-1} NR>1{if(match($0,/#([0-9a-fA-F]{6})/)){hex=substr($0,RSTART+1,6);r=h2d(substr(hex,1,1))*16+h2d(substr(hex,2,1));g=h2d(substr(hex,3,1))*16+h2d(substr(hex,4,1));b=h2d(substr(hex,5,1))*16+h2d(substr(hex,6,1));split($1,p,",");if(r>150&&r-g>40&&r-b>40)print p[1],p[2]}}'`);
  const pts = [];
  const pairs = String(r.stdout || '').trim().split(/\s+/).filter(Boolean);
  for (let i = 0; i + 1 < pairs.length; i += 2) {
    // 注意：ImageMagick txt字段形如"65,23:"，第二个值带尾部冒号，必须去非数字字符后再转数值
    const x = parseInt(String(pairs[i]).replace(/[^0-9]/g, ''), 10);
    const y = parseInt(String(pairs[i + 1]).replace(/[^0-9]/g, ''), 10);
    if (!isNaN(x) && !isNaN(y)) pts.push({ x, y });
  }
  if (pts.length === 0) return [];
  // 8邻域桶聚类（桶尺寸10px）
  const B = 10;
  const buckets = new Map();
  for (const p of pts) {
    const k = `${Math.floor(p.x / B)},${Math.floor(p.y / B)}`;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(p);
  }
  const seen = new Set();
  const clusters = [];
  // 用Array.from规避ES5 target下直接迭代Map迭代器的TS2802门禁报错
  const bucketKeys = Array.from(buckets.keys());
  for (const key of bucketKeys) {
    if (seen.has(key)) continue;
    const queue = [key];
    seen.add(key);
    const members = [];
    while (queue.length) {
      const cur = queue.pop();
      const [bx, by] = cur.split(',').map(Number);
      for (const p of buckets.get(cur) || []) members.push(p);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const nk = `${bx + dx},${by + dy}`;
          if (buckets.has(nk) && !seen.has(nk)) {
            seen.add(nk);
            queue.push(nk);
          }
        }
      }
    }
    if (members.length < 8) continue; // 过滤噪声小簇（面板小图标红色像素约12个/图标）
    const cx = Math.round(members.reduce((s, p) => s + p.x, 0) / members.length);
    const cy = Math.round(members.reduce((s, p) => s + p.y, 0) / members.length);
    clusters.push({ x: g.x + cx, y: g.y + cy, size: members.length });
  }
  // 行优先排序（y差<20视为同一行，行内按x升序）
  clusters.sort((a, b) => (Math.abs(a.y - b.y) < 20 ? a.x - b.x : a.y - b.y));
  console.log(`面板内红色图标簇: ${JSON.stringify(clusters)}`);
  return clusters;
}

/** 检查当前是否显示了气泡tips（tooltip约4秒自动消失，检查时机要快） */
async function checkTips(agent, textDesc) {
  try {
    return await withTimeout(agent.aiBoolean(`屏幕底部任务栏上方是否显示了一个白色小气泡提示框（气泡在托盘窗口面板的上方附近），气泡内有一行文字，文字内容为"${textDesc}"？是则回答true。注意：只判断托盘窗口面板附近紧邻的白色小气泡，忽略屏幕其它区域的任何弹窗。`), 90000, `检查tips:${textDesc}`);
  } catch (e) {
    console.log(`checkTips异常按false处理: ${e.message}`);
    return false;
  }
}

/** hover面板中指定坐标图标并验证tooltips即时展示（先移开再移入触发enter事件） */
async function hoverIconAndCheckTips(agent, system, iconPos, appName) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    await system.exec('xdotool mousemove 480 400');
    await sleep(700);
    await system.exec(`xdotool mousemove ${iconPos.x} ${iconPos.y}`);
    await sleep(1300);
    let ok = await checkTips(agent, appName);
    console.log(`[${appName}] 第${attempt}次hover(${iconPos.x},${iconPos.y}) tooltips: ${ok}`);
    if (ok) return true;
    await sleep(1200);
    ok = await checkTips(agent, appName);
    if (ok) return true;
  }
  return false;
}

/** 启动指定Id的测试托盘应用实例 */
async function startTrayApp(system, id) {
  const dir = '/home/uos/Desktop/midscene-uos-latest-x86_64/1030-1';
  const logFile = id === 'test-app' ? '/tmp/sni_tray_app.log' : `/tmp/sni_tray_app_${id}.log`;
  await system.exec(`cd ${dir} && PYTHONDONTWRITEBYTECODE=1 setsid nohup python3 sni_tray_app.py 7200 ${id} >${logFile} 2>&1 &`);
  await sleep(5000);
  const chk = await system.exec('busctl --user get-property org.kde.StatusNotifierWatcher /StatusNotifierWatcher org.kde.StatusNotifierWatcher RegisteredStatusNotifierItems');
  const items = String(chk.stdout || '');
  console.log(`启动测试托盘应用[${id}]后 watcher items: ${items.trim().slice(0, 400)}`);
  if (items.indexOf('/StatusNotifierItem') < 0) throw new Error(`测试托盘应用[${id}] SNI 注册失败`);
}

describe('1503637-【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-hover任意图标展示tooltips', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 启动两个测试托盘应用(第三方图标进入托盘窗口面板)，最小化窗口并打开面板');
    await uos.showDesktop();
    await system.exec('pkill -9 -f sni_tray_app.py >/dev/null 2>&1 || true');
    await sleep(1000);
    await startTrayApp(system, 'test-app');
    await startTrayApp(system, 'test-app2');
    await minimizeAll(system);
    await openTrayPanel(agent, system);
    // 客观校验：面板内至少2个红色测试图标（像素扫描），AI断言仅记录
    const reds = await findRedIconsInPanel(system);
    if (reds.length < 2) throw new Error(`面板内红色测试图标簇不足2个(实际${reds.length})，测试托盘应用图标未展示`);
    console.log(`面板内红色测试图标簇=${reds.length}，前置条件满足`);
  });

  test('1503637-【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-hover任意图标展示tooltips', async ({ device, uos, agent, system }) => {

    // 步骤1(预期1): hover面板中第一个应用图标，面板保持展示，图标上方即时展示tooltips（应用名称文案）
    console.log('步骤1: hover面板中第一个红色测试应用图标');
    const reds1 = await findRedIconsInPanel(system);
    if (reds1.length < 2) throw new Error(`面板内红色测试图标簇不足2个(实际${reds1.length})`);
    const icon1 = reds1[0];
    const icon2 = reds1[1];
    const ok1 = await hoverIconAndCheckTips(agent, system, icon1, '测试托盘应用test-app');
    if (!ok1) throw new Error('hover第一个应用图标未展示tooltips');
    if (!(await trayPopupOpen(system))) throw new Error('hover期间托盘窗口面板未保持展示');
    console.log('第一个图标tooltips展示通过，面板保持展示');

    // 步骤2(预期2): 紧接着hover其它应用图标，上一个tips即时消失，当前图标即时展示tooltips
    console.log('步骤2: 紧接着hover第二个红色测试应用图标');
    const ok2 = await hoverIconAndCheckTips(agent, system, icon2, '测试托盘应用test-app2');
    if (!ok2) throw new Error('hover第二个应用图标未展示tooltips');
    if (!(await trayPopupOpen(system))) throw new Error('切换hover期间托盘窗口面板未保持展示');
    console.log('切换hover后tooltips即时切换验证通过（当前气泡为第二个应用名称）');

    // 步骤3(预期3): 多次移动hover不同图标，每次都即时展示对应tooltips
    console.log('步骤3: 再hover回第一个图标验证tooltips再次即时展示');
    const ok3 = await hoverIconAndCheckTips(agent, system, icon1, '测试托盘应用test-app');
    if (!ok3) throw new Error('再次hover第一个应用图标未即时展示tooltips');
    if (!(await trayPopupOpen(system))) throw new Error('多次hover期间托盘窗口面板未保持展示');
    console.log('多次hover tooltips即时展示验证通过');

    // 收尾整体断言：面板保持展示且显示正常（满足用例"面板保持展示"预期）
    await aiAssertRetry(agent, '任务栏上方白色的托盘窗口收纳小面板保持展示，面板内图标显示正常', 120000, '断言面板保持展示');
  }, { timeout: 600000, tags: ['1503637', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复环境——关闭面板，清理测试托盘应用');
    try {
      await closeTrayPanel(system);
    } catch (e) {}
    await system.exec('pkill -9 -f sni_tray_app.py >/dev/null 2>&1 || true');
    await sleep(1000);
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await device.pressKey('ESC');
    await sleep(500);
  });
});
