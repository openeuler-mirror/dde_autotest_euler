/**
 * 用例 PMSID: 1503799
 * 用例标题: 【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单勿扰模式设置功能
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

// 确定性等待控制中心窗口（AI 会把新版页面标题读成"系统设置"，故用 wmctrl 判窗口，不靠语义）
const waitControlCenterOpen = async (system, timeoutMs = 600000) => {
  const deadline = Date.now() + timeoutMs;
  let last = '';
  while (Date.now() < deadline) {
    const wins = (await system.exec('wmctrl -l')).stdout || '';
    const line = wins.split('\n').find(l => l.includes('控制中心'));
    if (line) {
      console.log(`控制中心窗口已打开: ${line.trim()}`);
      return line.trim();
    }
    last = wins.trim();
    await new Promise(r => setTimeout(r, 800));
  }
  throw new Error(`控制中心窗口未打开，当前窗口列表: ${last}`);
};

/**
 * 功能：打开任务栏"快捷设置"面板（点托盘最右侧的"快捷设置"小图标，而不是音量图标）
 * 说明：任务栏托盘自左向右为 …网络、音量、快捷设置、时间、小U同学…，
 *   "快捷设置"是"时间"左侧紧邻的那个小图标；部分版本上点音量图标只会展开音量条，
 *   用例原文要求的也是"点击任务栏右下角快捷面板图标"，故这里按"时间簇左侧相邻图标"确定性定位，
 *   全程不硬编码坐标；点击后以 dde-shell/panelpopup 几何(宽>=200 且 高>=250)判定展开，
 *   失败时继续向左尝试相邻图标，仍失败则回退 AI 定位。
 * 生成时间: 2026-11-02
 * 编写人: UT005571(王艺桥)
 * @param agent Agent实例
 * @param device PCDevice实例
 * @param system SystemHelpers实例
 * @returns {open,width,height,x,y,iconX}
 */

async function openQuickSettings(agent, device, system) {

  /**
   * 功能：动态获取任务栏（dock）几何
   * 生成时间: 2026-11-02
   * 编写人: UT005571(王艺桥)
   * @param system SystemHelpers实例
   * @returns {x,y,width,height}
   */

  async function getDockGeometry(system) {
    const r = await system.exec('busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 geometry');
    const m = (r.stdout || '').match(/(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)/);
    if (!m) {
      throw new Error(`获取任务栏几何失败: ${r.stdout} ${r.stderr || ''}`);
    }
    return { x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) };
  }

  /**
   * 功能：判定快捷面板是否展开（隐藏态为 10x10 占位）
   * 生成时间: 2026-11-02
   * 编写人: UT005571(王艺桥)
   * @param system SystemHelpers实例
   * @returns {open,width,height,x,y}
   */

  async function getQuickPanelGeom(system) {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null');
    for (const line of ((r.stdout || '').split('\n'))) {
      if (!line.includes('dde-shell/panelpopup')) continue;
      const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
      if (!m) continue;
      const abs = line.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
      const x = abs ? Number(abs[1]) : Number(m[3]);
      const y = abs ? Number(abs[2]) : Number(m[4]);
      const width = Number(m[1]);
      const height = Number(m[2]);
      return { open: width >= 200 && height >= 250, width, height, x, y };
    }
    return { open: false, width: 0, height: 0, x: 0, y: 0 };
  }

  /**
   * 功能：扫描托盘区域的全部图标列簇（不过滤宽度，便于把"时间"文本块也识别出来做锚点）
   * 生成时间: 2026-11-02
   * 编写人: UT005571(王艺桥)
   * @param system SystemHelpers实例
   * @returns [{x,width,left,right}]
   */

  async function scanTrayClusters(system) {
    const dock = await getDockGeometry(system);
    const startX = dock.x + Math.round(dock.width * 0.6);
    const w = dock.x + dock.width - startX;
    const h = Math.min(32, dock.height);
    const y = dock.y + Math.floor((dock.height - h) / 2);
    const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size $(xdpyinfo | awk '/dimensions:/{print $2; exit}') -i :0 -frames:v 1 /tmp/midscene_qs.png && ` +
      `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_qs.png -vf "crop=${w}:${h}:${startX}:${y},format=gray" -f rawvideo - | ` +
      `od -An -v -tu1 | tr -s " \\n" "\\n" | awk -v w=${w} 'NF{v=$1+0; c=(n%w); if(v<200)cnt[c]++; n++} END{s=-1; for(c=0;c<w;c++){if(cnt[c]>=3){if(s<0)s=c} else {if(s>=0){printf "%d-%d ", s, c-1; s=-1}}} if(s>=0)printf "%d-%d ", s, w-1; print ""}'`;
    const r = await system.exec(cmd);
    const segs = [];
    for (const seg of ((r.stdout || '').trim()).split(/\s+/)) {
      const mm = seg.match(/^(\d+)-(\d+)$/);
      if (!mm) continue;
      segs.push({ x1: Number(mm[1]), x2: Number(mm[2]) });
    }
    const merged = [];
    for (const sg of segs) {
      const last = merged[merged.length - 1];
      if (last && sg.x1 - last.x2 <= 3) {
        last.x2 = sg.x2;
      } else {
        merged.push({ x1: sg.x1, x2: sg.x2 });
      }
    }
    const cy = dock.y + Math.round(dock.height / 2);
    const giant = merged.length === 1 && merged[0].x2 - merged[0].x1 > w * 0.6;
    if (giant) {
      throw new Error('屏幕疑似处于锁屏或整屏变暗状态，无法定位托盘图标，请先解锁远程桌面');
    }
    return merged
      .filter(sg => sg.x2 - sg.x1 >= 6)
      .map(sg => ({ x: startX + Math.round((sg.x1 + sg.x2) / 2), y: cy, width: sg.x2 - sg.x1 + 1, left: startX + sg.x1, right: startX + sg.x2 }));
  }

  let geom = await getQuickPanelGeom(system);
  if (geom.open) return { ...geom, iconX: null };

  const clusters = await scanTrayClusters(system);
  // "时间"文本块是最右侧的宽簇（宽>=40px），"快捷设置"是它左边紧邻的图标
  const dtIdx = clusters.reduce((acc, c, i) => (c.width >= 40 ? i : acc), -1);
  const candidates = [];
  if (dtIdx > 0) {
    for (let i = dtIdx - 1; i >= Math.max(0, dtIdx - 4); i--) {
      candidates.push(clusters[i]);
    }
  }
  // 兜底：从右往左取最后 5 个图标
  if (!candidates.length) {
    candidates.push(...clusters.slice(-5).reverse());
  }
  console.log(`托盘图标簇: ${clusters.map(c => `${c.x}(${c.width}px)`).join(' ')}；候选(右→左): ${candidates.map(c => c.x).join(',')}`);

  for (const c of candidates) {
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec(`DISPLAY=:0 xdotool mousemove ${c.x} ${c.y} && DISPLAY=:0 xdotool mousedown 1 && sleep 0.15 && DISPLAY=:0 xdotool mouseup 1`);
    await new Promise(resolve => setTimeout(resolve, 1600));
    const g = await getQuickPanelGeom(system);
    if (!g.open) {
      console.log(`点击托盘图标 x=${c.x} 后面板未展开，继续向左尝试`);
      continue;
    }
    let hasDnd = true;
    try {
      hasDnd = await agent.aiBoolean('当前弹出的面板中包含月亮形状的勿扰模式模块');
    } catch (e) {
      console.log(`勿扰模式模块存在性判定失败，按面板已展开处理: ${e.message}`);
    }
    if (hasDnd) {
      console.log(`快捷设置面板已打开：点击托盘图标 x=${c.x}，面板 ${g.width}x${g.height}+${g.x}+${g.y}`);
      return { ...g, iconX: c.x };
    }
    console.log(`点击托盘图标 x=${c.x} 展开的面板不含勿扰模式模块，继续向左尝试`);
  }
  throw new Error('未能通过"快捷设置"托盘图标打开快捷设置面板');
}

describe('1503799-【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单勿扰模式设置功能', () => {
  const QUICK_DND = 'UOS系统控制中心快捷面板内，勿扰模式模块（月亮图标）';
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;

  const caseDir = process.env.TESTCASE_DIR;
  // 快捷设置入口是托盘最右侧"快捷设置"小图标（紧邻"时间"左侧），不是音量/声音图标
  const openQuickPanel = async (agent, device, system) => {
    await openQuickSettings(agent, device, system);
    await agent.aiWaitFor('快捷设置面板内勿扰模式模块可见', { timeoutMs: 600000 });
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置条件：勿扰模式关闭，控制中心未打开
    await system.exec(SET_DND(false));
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503799-【任务栏】【快捷面板】【勿扰模式】勿扰模式插件图标操作-右键菜单勿扰模式设置功能', async ({ device, agent, uos, system }) => {
    // 步骤1：未打开控制中心界面，右键点击勿扰模式插件-勿扰模式设置
    console.log('步骤 1: 控制中心未打开时，快捷面板右键菜单点击勿扰模式设置');
    await agent.aiAssert('当前桌面没有打开控制中心窗口');
    // 前置：打开任务栏上的快捷面板界面
    await openQuickPanel(agent, device, system);
    await agent.aiRightClick(QUICK_DND, { deepThink: true });
    await agent.aiWaitFor('勿扰模式模块的右键菜单已显示', { timeoutMs: 600000 });
    await agent.aiTap('勿扰模式设置', { deepThink: true });
    await waitControlCenterOpen(system, 30000);
    await agent.aiWaitFor("'勿扰设置'文字可见", { timeoutMs: 600000 });

    // 校验1：打开控制中心定位到通知-系统通知页面，且页面显示正常
    await agent.aiAssert('设置窗口已打开并显示通知（勿扰设置）相关页面，页面内容显示正常');

    // 关闭控制中心，准备步骤 2
    await device.pressKey('alt', 'F4');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 步骤2：已打开控制中心界面，右键点击勿扰模式插件-勿扰模式设置
    console.log('步骤 2: 控制中心已打开时，快捷面板右键菜单点击勿扰模式设置');
    await uos.openApp('控制中心');
    await agent.aiWaitFor("'系统'文字可见", { timeoutMs: 600000 });
    await waitControlCenterOpen(system, 10000);
    await openQuickPanel(agent, device, system);
    await agent.aiRightClick(QUICK_DND, { deepThink: true });
    await agent.aiWaitFor('勿扰模式模块的右键菜单已显示', { timeoutMs: 600000 });
    await agent.aiTap('勿扰模式设置', { deepThink: true });
    await agent.aiWaitFor("'勿扰设置'文字可见", { timeoutMs: 600000 });

    // 校验2：调起控制中心定位到通知-系统通知页面，且页面显示正常
    await agent.aiAssert('设置窗口被调起到前台并显示通知（勿扰设置）相关页面，页面内容显示正常');

  }, { timeout: 600000, tags: ['1503799', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    // 关闭快捷面板，避免残留影响后续用例
    const { closeQuickPanel } = await import(`${caseDir}midscene_dde/common/common.ts`);
    await system.exec(SET_DND(false));
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await closeQuickPanel(agent, device, system);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
