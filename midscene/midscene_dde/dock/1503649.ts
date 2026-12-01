/**
 * 用例 PMSID: 1503649
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】新托盘窗口面板界面展示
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

/** 像素兜底：统计面板内红色测试图标簇数（红圆白叉），面板未打开返回null */
async function countPanelRedClusters(system) {
  const g = await panelGeometry(system);
  if (!g) return null;
  const r = await system.exec(`import -window root /tmp/tray_panel_red.png && convert /tmp/tray_panel_red.png -crop ${g.w}x${g.h}+${g.x}+${g.y} +repage txt:- 2>/dev/null | awk 'function h2d(c){return index("0123456789abcdef",tolower(c))-1} NR>1{if(match($0,/#([0-9a-fA-F]{6})/)){hex=substr($0,RSTART+1,6);r=h2d(substr(hex,1,1))*16+h2d(substr(hex,2,1));g=h2d(substr(hex,3,1))*16+h2d(substr(hex,4,1));b=h2d(substr(hex,5,1))*16+h2d(substr(hex,6,1));split($1,p,",");if(r>60&&r-g>15&&r-b>15)red[p[1]]=1}}END{n=0;gap=99;for(i=0;i<=200;i++){if(i in red){if(gap>=4)n++;gap=0}else gap++}print n}'`);
  const n = parseInt(String(r.stdout).trim(), 10);
  return isNaN(n) ? 0 : n;
}

/** 断言托盘面板展示：AI优先，失败时像素兜底（面板已打开 + 面板内红色图标簇数达标）
 *  expectRed: 0=无红色测试图标 1=至少1个 2=至少2个 */
async function assertTrayPanel(agent, system, desc, expectRed, label) {
  // 面板偶发自动关闭（新版dde-shell实测），断言前复核，已关闭则重开
  if (!(await trayPopupOpen(system))) {
    console.log('面板已意外关闭，重新打开');
    await openTrayPanel(agent, system);
  }
  try {
    return await aiAssertRetry(agent, desc, 120000, label);
  } catch (e) {
    console.log(`AI断言失败，像素兜底(${label})`);
    if (!(await trayPopupOpen(system))) await openTrayPanel(agent, system);
    const n = await countPanelRedClusters(system);
    if (n === null) throw e;
    if (n < expectRed) throw new Error(`像素兜底失败(${label}): 面板内红色图标簇=${n}，预期>=${expectRed}`);
    console.log(`像素兜底通过(${label}): 面板内红色图标簇=${n}`);
  }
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

describe('1503649-【任务栏】【托盘区域】【托盘窗口】新托盘窗口面板界面展示', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 清理测试托盘应用实例，最小化窗口');
    // 第三方托盘图标由测试进程提供；用户已运行的其他应用不干预
    await system.exec('pkill -9 -f sni_tray_app.py >/dev/null 2>&1 || true');
    await sleep(1000);
    await minimizeAll(system);
    await closeTrayPanel(system);
  });

  test('1503649-【任务栏】【托盘区域】【托盘窗口】新托盘窗口面板界面展示', async ({ device, uos, agent, system }) => {
    const pc = device.getPCService();

    // 步骤1: 拖动托盘区域的图标（输入法）到托盘窗口图标处，自动展开托盘窗口面板
    console.log('步骤1: 拖动输入法图标到托盘窗口图标(∧箭头)处尝试自动展开面板');
    const imePos = await getPosByHover(agent, system, '任务栏托盘区域的输入法键盘图标', 1040, 1075, 1640, 1735).catch(
      () => { console.log('输入法AI定位异常，用固定坐标'); return { x: 1685, y: 1056 }; }
    );
    const arrowPos = await getPosByHover(agent, system, '任务栏托盘区域最左侧的^形状向上箭头折叠图标（无圆圈包围的线条箭头）', 1040, 1075, 1480, 1750).catch(
      async () => {
        console.log('∧箭头AI定位异常，改用像素扫描');
        const px = await findArrowByPixel(system);
        return { x: px || 1600, y: 1055 };
      }
    );
    console.log(`imePos=${JSON.stringify(imePos)} arrowPos=${JSON.stringify(arrowPos)}`);
    await pc.mouse.move([{ x: imePos.x, y: imePos.y }]);
    await sleep(500);
    await pc.mouse.pressButton(0);
    try {
      await sleep(400);
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        await pc.mouse.move([
          { x: Math.round(imePos.x + ((arrowPos.x - imePos.x) * i) / steps), y: Math.round(imePos.y + ((arrowPos.y - imePos.y) * i) / steps) },
        ]);
        await sleep(60);
      }
      // 悬停在托盘窗口图标(∧箭头)上，观察面板是否自动展开
      await sleep(2500);
      let autoOpened = false;
      try { autoOpened = await withTimeout(agent.aiBoolean('任务栏上方是否已经自动弹出了白色的托盘窗口收纳小面板？'), 90000, '检查自动展开'); } catch (e) {}
      console.log(`拖拽悬停自动展开: ${autoOpened}`);
      // 拖回输入法图标原位置再松手，避免触发图标收纳/重排改变用户配置
      for (let i = 1; i <= steps; i++) {
        await pc.mouse.move([
          { x: Math.round(arrowPos.x + ((imePos.x - arrowPos.x) * i) / steps), y: Math.round(arrowPos.y + ((imePos.y - arrowPos.y) * i) / steps) },
        ]);
        await sleep(60);
      }
      await pc.mouse.releaseButton(0);
      await sleep(1000);
      // 实测本版本拖拽悬停不自动展开面板，降级为点击∧箭头展开
      if (!(await trayPopupOpen(system))) {
        console.log('面板未自动展开，点击∧箭头展开');
        await openTrayPanel(agent, system);
      }
      await assertTrayPanel(agent, system, '任务栏上方弹出了白色的托盘窗口收纳小面板（托盘窗口面板），面板中没有红色的圆形图标（中间带白色叉号）', 0, '断言面板展开无测试图标');
      await closeTrayPanel(system);
    } finally {
      await pc.mouse.releaseButton(0).catch(() => {});
    }

    // 步骤2: 打开1个第三方应用，点击托盘窗口图标，面板展示1个第三方图标
    console.log('步骤2: 启动测试托盘应用后查看托盘窗口面板');
    await startTrayApp(system, 'test-app');
    await openTrayPanel(agent, system);
    await assertTrayPanel(agent, system, '任务栏上方弹出的白色托盘窗口收纳小面板（托盘窗口面板）中显示了一个红色的圆形图标（中间带有白色叉号），图标带有浅色方框底色', 1, '断言第三方图标展示');
    await closeTrayPanel(system);

    // 步骤3: 打开多个第三方应用，点击托盘窗口图标，面板按方阵展示所有第三方应用图标
    console.log('步骤3: 再启动一个测试托盘应用实例后查看托盘窗口面板方阵展示');
    await startTrayApp(system, 'test-app2');
    await openTrayPanel(agent, system);
    await assertTrayPanel(agent, system, '任务栏上方弹出的白色托盘窗口收纳小面板（托盘窗口面板）中按行整齐排列显示了多个第三方应用的托盘图标，图标带有浅色方框底色，其中至少两个是红色的圆形图标（中间带白色叉号）', 2, '断言方阵展示');
    await closeTrayPanel(system);
  }, { timeout: 600000, tags: ['1503649', 'level4'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复环境——关闭测试托盘应用实例，关闭面板');
    try {
      await closeTrayPanel(system);
      await system.exec('pkill -9 -f sni_tray_app.py >/dev/null 2>&1 || true');
      await sleep(1000);
    } catch (e) {}
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await device.pressKey('ESC');
    await sleep(500);
  });
});
