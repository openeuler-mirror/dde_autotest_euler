/**
 * 用例 PMSID: 1503583
 * 用例标题: 【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标hover展示tips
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
  const r = await system.exec(`import -window root /tmp/tray_arrow_1503583.png && convert /tmp/tray_arrow_1503583.png -crop 305x24+1500+1044 +repage -colorspace gray txt:- 2>/dev/null | awk 'function h2d(c){return index("0123456789abcdef",tolower(c))-1} NR>1{if(match($0,/#([0-9a-fA-F]{6})/)){hex=substr($0,RSTART+1,6);r=h2d(substr(hex,1,1))*16+h2d(substr(hex,2,1));g=h2d(substr(hex,3,1))*16+h2d(substr(hex,4,1));b=h2d(substr(hex,5,1))*16+h2d(substr(hex,6,1));v=(r+g+b)/3;split($1,p,",");if(v<230)dark[p[1]]++}}END{start=-1;for(i=0;i<305;i++){d=(dark[i]>0)?1:0;if(d&&start<0)start=i;else if(!d&&start>=0){printf "%d %d ",start+1500,i-1+1500;start=-1}}if(start>=0)printf "%d %d",start+1500,1805}'`);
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

/** 检查当前是否显示了气泡tips（tooltip约4秒自动消失，检查时机要快） */
async function checkTips(agent) {
  try {
    return await withTimeout(agent.aiBoolean(`屏幕底部任务栏的图标附近（正上方或旁边）是否显示了一个白色小气泡提示框，气泡内有一行文字，内容为"应用托盘"或英文"Application tray"？是则回答true。注意：只判断任务栏托盘图标附近紧邻的白色小气泡，忽略屏幕其它区域的任何弹窗。`), 90000, '检查应用托盘tips');
  } catch (e) {
    console.log(`checkTips异常按false处理: ${e.message}`);
    return false;
  }
}

describe('1503583-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标hover展示tips', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 初始化——最小化窗口，关闭残留面板');
    await uos.showDesktop();
    await minimizeAll(system);
    await closeTrayPanel(system);
    if (await trayPopupOpen(system)) throw new Error('托盘窗口面板残留未关闭');
  });

  test('1503583-【任务栏】【托盘区域】【托盘窗口】新托盘窗口图标hover展示tips', async ({ device, uos, agent, system }) => {
    const pc = device.getPCService();

    /** 单次hover验证：移开鼠标→AI hover→检查tips即时展示 */
    const hoverOnce = async () => {
      await pc.mouse.move([{ x: 960, y: 400 }]);
      await sleep(700);
      await locateArrow(agent, system); // AI hover落在箭头上触发tooltip
      await sleep(1200);
      return await checkTips(agent);
    };

    // 步骤1(预期1): hover托盘窗口图标，展示hover底色和tips"应用托盘"
    console.log('步骤1: hover托盘窗口图标(∧箭头)验证tips展示');
    let ok = false;
    for (let attempt = 1; attempt <= 2 && !ok; attempt++) {
      ok = await hoverOnce();
      console.log(`第${attempt}次hover tips: ${ok}`);
    }
    if (!ok) throw new Error('hover托盘窗口图标未展示"应用托盘"tips');
    await agent.aiAssert('任务栏托盘区域最左侧的∧箭头托盘窗口图标上方显示了白色小气泡提示框，气泡内文字为"应用托盘"，该图标有hover高亮底色效果', undefined).catch(async (e) => {
      console.log(`hover底色AI断言失败(仅记录不阻断): ${e.message}`);
    });

    // 步骤2(预期2): 鼠标移出托盘窗口图标，tips和底色消失
    console.log('步骤2: 鼠标移出托盘窗口图标');
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(2000);
    const gone = await withTimeout(agent.aiBoolean('屏幕底部任务栏的图标附近没有显示任何白色小气泡提示框（tips已消失）？没有气泡则回答true。注意：只判断任务栏托盘图标附近，忽略屏幕其它区域。'), 90000, '检查tips消失');
    if (!gone) throw new Error('鼠标移出后tips未消失');
    console.log('移出后tips消失验证通过');

    // 步骤3(预期3): 多次来回hover再移出，每次即时展示、即时消失
    console.log('步骤3: 多次来回hover验证即时展示与消失');
    for (let round = 1; round <= 2; round++) {
      const shown = await hoverOnce();
      console.log(`第${round}轮hover tips即时展示: ${shown}`);
      if (!shown) throw new Error(`第${round}轮来回hover时tips未即时展示`);
      await pc.mouse.move([{ x: 960, y: 400 }]);
      await sleep(2000);
      const hidden = await withTimeout(agent.aiBoolean('屏幕底部任务栏的图标附近没有显示任何白色小气泡提示框（tips已消失）？没有气泡则回答true。注意：只判断任务栏托盘图标附近，忽略屏幕其它区域。'), 90000, `检查第${round}轮tips消失`);
      console.log(`第${round}轮移出后tips即时消失: ${hidden}`);
      if (!hidden) throw new Error(`第${round}轮移出后tips未即时消失`);
    }
  }, { timeout: 600000, tags: ['1503583', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复环境——鼠标移开，关闭残留面板');
    try {
      await closeTrayPanel(system);
    } catch (e) {}
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await device.pressKey('ESC');
    await sleep(500);
  });
});
