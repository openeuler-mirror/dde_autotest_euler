/**
 * 用例 PMSID: 1503613
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标左键点击-托盘窗口面板展开和收起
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
  const r = await system.exec(`import -window root /tmp/tray_arrow_1503613.png && convert /tmp/tray_arrow_1503613.png -crop 305x24+1500+1044 +repage -colorspace gray txt:- 2>/dev/null | awk 'function h2d(c){return index("0123456789abcdef",tolower(c))-1} NR>1{if(match($0,/#([0-9a-fA-F]{6})/)){hex=substr($0,RSTART+1,6);r=h2d(substr(hex,1,1))*16+h2d(substr(hex,2,1));g=h2d(substr(hex,3,1))*16+h2d(substr(hex,4,1));b=h2d(substr(hex,5,1))*16+h2d(substr(hex,6,1));v=(r+g+b)/3;split($1,p,",");if(v<230)dark[p[1]]++}}END{start=-1;for(i=0;i<305;i++){d=(dark[i]>0)?1:0;if(d&&start<0)start=i;else if(!d&&start>=0){printf "%d %d ",start+1500,i-1+1500;start=-1}}if(start>=0)printf "%d %d",start+1500,1805}'`);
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

/** 左键点击托盘窗口图标（∧箭头） */
async function clickArrow(agent, system) {
  const pos = await locateArrow(agent, system);
  await system.exec(`xdotool mousemove ${pos.x} ${pos.y} sleep 0.2 click 1`);
  await sleep(1500);
}

describe('1503613-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标左键点击-托盘窗口面板展开和收起', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 初始化——最小化窗口，关闭残留面板');
    await uos.showDesktop();
    await minimizeAll(system);
    await closeTrayPanel(system);
    if (await trayPopupOpen(system)) throw new Error('托盘窗口面板残留未关闭');
  });

  test('1503613-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标左键点击-托盘窗口面板展开和收起', async ({ device, uos, agent, system }) => {

    // 步骤1: 未展开托盘窗口时，点击托盘窗口图标 → 即时展开
    console.log('步骤1: 左键点击托盘窗口图标展开面板');
    await clickArrow(agent, system);
    if (!(await trayPopupOpen(system))) {
      console.log('第1次点击未展开，重试');
      await clickArrow(agent, system);
    }
    if (!(await trayPopupOpen(system))) throw new Error('左键点击托盘窗口图标后面板未展开');
    await aiAssertRetry(agent, '任务栏上方弹出了白色的托盘窗口收纳小面板（托盘窗口面板），面板显示正常', 120000, '断言面板展开');
    console.log('面板展开验证通过');

    // 步骤2: 再点击托盘窗口图标 → 即时收起
    console.log('步骤2: 再次左键点击托盘窗口图标收起面板');
    await clickArrow(agent, system);
    if (await trayPopupOpen(system)) {
      console.log('第1次点击未收起，重试');
      await clickArrow(agent, system);
      await sleep(1000);
    }
    if (await trayPopupOpen(system)) throw new Error('再次点击托盘窗口图标后面板未收起');
    // 断言前把鼠标移离箭头，避免hover底色/tips残留干扰AI视觉断言（曾致AI幻觉"白色收纳小面板"）
    await system.exec('xdotool mousemove 960 400');
    await sleep(1500);
    await aiAssertRetry(agent, '任务栏上方没有白色的托盘窗口收纳小面板，托盘窗口面板已收起，屏幕显示正常', 120000, '断言面板收起');
    console.log('面板收起验证通过');

    // 步骤3: 多次点击，循环展开/收起均正常
    console.log('步骤3: 多次点击循环验证展开/收起');
    for (let round = 1; round <= 2; round++) {
      await clickArrow(agent, system);
      if (!(await trayPopupOpen(system))) {
        console.log(`第${round}轮展开点击未生效，重试`);
        await clickArrow(agent, system);
      }
      if (!(await trayPopupOpen(system))) throw new Error(`第${round}轮点击后面板未展开`);
      await aiAssertRetry(agent, '任务栏上方弹出了白色的托盘窗口收纳小面板（托盘窗口面板），面板显示正常', 120000, `断言第${round}轮展开`);
      console.log(`第${round}轮展开正常`);

      await clickArrow(agent, system);
      if (await trayPopupOpen(system)) {
        console.log(`第${round}轮收起点击未生效，重试`);
        await clickArrow(agent, system);
        await sleep(1000);
      }
      if (await trayPopupOpen(system)) throw new Error(`第${round}轮点击后面板未收起`);
      console.log(`第${round}轮收起正常`);
    }
    await closeTrayPanel(system);
  }, { timeout: 600000, tags: ['1503613', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复环境——关闭面板，鼠标移开');
    try {
      await closeTrayPanel(system);
    } catch (e) {}
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await device.pressKey('ESC');
    await sleep(500);
  });
});
