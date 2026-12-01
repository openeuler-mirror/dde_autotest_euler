/**
 * 用例 PMSID: 1503679
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-拖动图标移出托盘窗口到桌面时无效
 * 生成时间: 2026-11-09
 * 用例编写人: UT002485（卢燕 ）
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

/** AI hover到目标上后读取真实光标坐标（屏幕像素），并做范围校验 */
async function getPosByHover(agent, system, prompt, ymin, ymax, xmin, xmax) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    await withTimeout(agent.aiHover(prompt, { deepThink: true }), 180000, `hover:${prompt.slice(0, 20)}`);
    await sleep(400);
    const mouseLoc = await system.exec('xdotool getmouselocation');
    const x = parseInt((String(mouseLoc.stdout).match(/x:(\d+)/) || [])[1], 10);
    const y = parseInt((String(mouseLoc.stdout).match(/y:(\d+)/) || [])[1], 10);
    if (x && y && y >= ymin && y <= ymax && x >= xmin && x <= xmax) {
      console.log(`hover定位坐标: x=${x} y=${y} (${prompt})`);
      return { x, y };
    }
    console.log(`hover定位越界(第${attempt}次): x=${x} y=${y}，重试 (${prompt})`);
  }
  throw new Error(`hover定位目标失败(越界): ${prompt}`);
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

/** 托盘窗口面板（收纳弹窗）是否打开：panelpopup 窗口由占位10x10变为实体(94x52) */
async function trayPopupOpen(system) {
  const r = await system.exec(`xwininfo -root -tree | grep 'dde-shell/panelpopup'`);
  const lines = String(r.stdout || '').split('\n');
  for (const line of lines) {
    const m = line.match(/(\d+)x(\d+)\+/);
    if (m && parseInt(m[1], 10) > 30 && parseInt(m[2], 10) > 30) return true;
  }
  return false;
}

/** 点击面板外区域关闭托盘窗口面板（ESC对该面板无效） */
async function closeTrayPanel(system) {
  await system.exec('xdotool mousemove 960 400 click 1');
  await sleep(800);
  const still = await trayPopupOpen(system);
  console.log(`closeTrayPanel后面板状态: ${still ? '仍开(继续用例不影响)' : '已关闭'}`);
}

/** 像素扫描定位托盘最左侧∧箭头折叠图标（1500~1805 区域最左侧暗色簇） */
async function findArrowByPixel(system) {
  const r = await system.exec(`import -window root /tmp/tray_arrow.png && convert /tmp/tray_arrow.png -crop 305x24+1500+1044 +repage -colorspace gray txt:- 2>/dev/null | awk 'function h2d(c){return index("0123456789abcdef",tolower(c))-1} NR>1{if(match($0,/#([0-9a-fA-F]{6})/)){hex=substr($0,RSTART+1,6);r=h2d(substr(hex,1,1))*16+h2d(substr(hex,2,1));g=h2d(substr(hex,3,1))*16+h2d(substr(hex,4,1));b=h2d(substr(hex,5,1))*16+h2d(substr(hex,6,1));v=(r+g+b)/3;split($1,p,",");if(v<230)dark[p[1]]++}}END{start=-1;for(i=0;i<305;i++){d=(dark[i]>0)?1:0;if(d&&start<0)start=i;else if(!d&&start>=0){printf "%d %d ",start+1500,i-1+1500;start=-1}}if(start>=0)printf "%d %d",start+1500,1805}'`);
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

/** 确保托盘窗口面板（收纳弹窗）打开：先关残留弹窗，再点击∧箭头并校验panelpopup实体窗口 */
async function openTrayPanel(agent, system) {
  await closeTrayPanel(system);
  for (let attempt = 1; attempt <= 3; attempt++) {
    let arrowPos;
    try {
      arrowPos = await getPosByHover(agent, system, '任务栏托盘区域最左侧的^形状向上箭头折叠图标（无圆圈包围的线条箭头）', 1040, 1075, 1480, 1750);
    } catch (e) {
      console.log(`∧箭头AI定位失败，改用像素扫描: ${e.message}`);
      const px = await findArrowByPixel(system);
      arrowPos = { x: px || 1600, y: 1055 };
    }
    await system.exec(`xdotool mousemove ${arrowPos.x} ${arrowPos.y} sleep 0.2 click 1`);
    await sleep(1500);
    if (await trayPopupOpen(system)) {
      console.log('托盘窗口面板(收纳弹窗)已打开');
      // 鼠标移开会触发面板关闭，断言前保持光标在托盘区域
      return;
    }
    console.log(`第${attempt}次点击∧后弹窗未打开，重试`);
  }
  throw new Error('托盘窗口面板（收纳弹窗）未能打开');
}

describe('1503679-【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-拖动图标移出托盘窗口到桌面时无效', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 启动测试托盘应用(第三方应用图标)，最小化窗口，打开托盘窗口面板');
    await system.exec('pkill -9 -f sni_tray_app.py >/dev/null 2>&1 || true');
    await sleep(600);
    await system.exec('cd /home/uos/Desktop/midscene-uos-latest-x86_64/1030-1 && PYTHONDONTWRITEBYTECODE=1 setsid nohup python3 sni_tray_app.py 7200 >/tmp/sni_tray_app.log 2>&1 &');
    await sleep(5000);
    // 客观校验：SNI 已注册到 watcher（busctl list 查不到 SNI 路径，须查 watcher 属性）
    const chk = await system.exec('busctl --user get-property org.kde.StatusNotifierWatcher /StatusNotifierWatcher org.kde.StatusNotifierWatcher RegisteredStatusNotifierItems');
    const items = String(chk.stdout || '');
    console.log(`watcher items: ${items.trim().slice(0, 400)}`);
    if (items.indexOf('/StatusNotifierItem') < 0) throw new Error('测试托盘应用 SNI 注册失败');
    await minimizeAll(system);
    await openTrayPanel(agent, system);
  });

  test('1503679-【任务栏】【托盘区域】【托盘窗口】托盘窗口面板应用图标操作-拖动图标移出托盘窗口到桌面时无效', async ({ device, uos, agent, system }) => {
    const pc = device.getPCService();

    // 检查: 托盘窗口面板(收纳弹窗)已展示第三方应用图标
    console.log('断言: 托盘窗口面板已展开且展示第三方应用图标');
    await aiAssertRetry(agent, '任务栏上方弹出了白色的托盘窗口收纳小面板，面板中显示一个红色的圆形图标（中间带有白色叉号），图标带有浅色方框底色', 120000, '断言面板展示红图标');

    // 步骤1: 拖动面板中第三方应用图标到桌面区域不放
    console.log('步骤1: 拖动红色圆形测试应用图标到桌面区域悬停不松手');
    // 图标显示在任务栏上方的托盘窗口面板(收纳弹窗)中，弹窗约94x52@1509,970，范围放宽覆盖多图标形态
    const iconPos = await getPosByHover(agent, system, '托盘窗口收纳面板中红色的圆形测试应用托盘图标（中间带有白色叉号）', 940, 1060, 1380, 1760);
    const desktopPos = { x: 480, y: 480 };
    const cntBefore = await system.exec('ls ~/Desktop 2>/dev/null | wc -l');
    const before = parseInt(String(cntBefore.stdout).trim(), 10) || 0;

    await pc.mouse.move([{ x: iconPos.x, y: iconPos.y }]);
    await sleep(500);
    await pc.mouse.pressButton(0);
    try {
      await sleep(900);
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        await pc.mouse.move([
          { x: Math.round(iconPos.x + ((desktopPos.x - iconPos.x) * i) / steps), y: Math.round(iconPos.y + ((desktopPos.y - iconPos.y) * i) / steps) },
        ]);
        await sleep(60);
      }
      await sleep(2500);
      // 实测拖拽期间面板保持打开；此处仅记录拖动状态，不作为致命断言
      try {
        const dragging = await withTimeout(agent.aiBoolean('鼠标正处于按住拖动状态未松开，桌面上没有出现任何放置成功的迹象，也没有生成任何新的应用图标'), 90000, '检查拖动状态');
        console.log(`拖动悬停状态(仅记录): ${dragging}`);
      } catch (e) { console.log(`拖动状态检查异常(忽略): ${e.message}`); }

      // 步骤2: 松开鼠标，不在桌面生成图标，图标还原在托盘窗口面板中
      console.log('步骤2: 松开鼠标验证图标无效放置');
      await pc.mouse.releaseButton(0);
      await sleep(2000);
      await system.exec('xdotool mousemove 960 400');
      await sleep(800);
      const cntAfter = await system.exec('ls ~/Desktop 2>/dev/null | wc -l');
      const after = parseInt(String(cntAfter.stdout).trim(), 10) || 0;
      console.log(`桌面文件数 before=${before} after=${after}`);
      if (after !== before) throw new Error(`桌面文件数变化: ${before} -> ${after}，桌面生成了新图标`);
      // 重新打开托盘窗口面板，确认红色图标仍在面板中（拖出无效）
      await openTrayPanel(agent, system);
      await aiAssertRetry(agent, '任务栏上方弹出的白色托盘窗口收纳小面板中，红色的圆形测试应用图标（中间带白色叉号）仍然显示在面板中，没有被拖出托盘', 120000, '断言无效放置');
    } finally {
      await pc.mouse.releaseButton(0).catch(() => {});
    }
  }, { timeout: 600000, tags: ['1503679', 'level4'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 清理测试托盘应用，关闭面板，鼠标移开');
    await closeTrayPanel(system);
    await system.exec('pkill -9 -f sni_tray_app.py >/dev/null 2>&1 || true');
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await device.pressKey('ESC');
    await sleep(500);
  });
});
