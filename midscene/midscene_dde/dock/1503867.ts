/**
 * 用例 PMSID: 1503867
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-鼠标hover图标，显示tooltips
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503867-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-鼠标hover图标，显示tooltips', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";

  // hover 托盘勿扰模式图标：多描述 + 重试；
  // tooltip 是否出现以 dde-shell/paneltooltip 窗口几何确定性判定（隐藏态为 10x10），不依赖视觉断言
  const hoverTrayDnd = async (agent, system) => {
    const targets = [
      '任务栏托盘区域中月亮形状的勿扰模式图标',
      '任务栏右侧月亮形状的勿扰模式图标',
      '任务栏最右侧月亮形状的图标',
    ];
    let lastErr;
    for (const t of targets) {
      try {
        await agent.aiHover(t, { deepThink: true });
        const tip = await waitTooltipVisible(system, 10000);
        if (!tip.visible) {
          throw new Error(`悬浮"${t}"后未出现 tooltip（paneltooltip 未展开，隐藏态为 10x10）`);
        }
        console.log(`托盘勿扰模式提示文字已显示：${tip.width}x${tip.height}+${tip.x}+${tip.y}`);
        return tip;
      } catch (e) {
        lastErr = e;
        console.log(`hover"${t}"未出现提示文字，重试: ${e.message}`);
        await agent.aiHover('屏幕中心空白区域', { deepThink: true });
        await new Promise(resolve => setTimeout(resolve, 800));
      }
    }
    throw lastErr;
  };

  // 轮询等待 tooltip 显示（getPanelTooltipGeom/getWindowGeomByName 定义在下方）
  const waitTooltipVisible = async (system, timeoutMs = 600000) => {
    const deadline = Date.now() + timeoutMs;
    let last = { visible: false, width: 0, height: 0, x: 0, y: 0 };
    while (Date.now() < deadline) {
      last = await getPanelTooltipGeom(system);
      if (last.visible) return last;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    return last;
  };

  // 截取屏幕某矩形区域的灰度统计（min=最小灰度，dark=灰度<70 的像素数，total=总像素数）
  const grabGrayStats = async (system, x, y, w, h) => {
    const size = `$(xdpyinfo | awk '/dimensions:/{print $2; exit}')`;
    const cmd = `DISPLAY=:0 ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 /tmp/midscene_probe.png && ` +
      `DISPLAY=:0 ffmpeg -y -loglevel error -i /tmp/midscene_probe.png -vf "crop=${w}:${h}:${x}:${y},format=gray" -f rawvideo - | ` +
      `od -An -v -tu1 | tr -s " \\n" "\\n" | awk 'BEGIN{min=255;c=0;n=0}NF{v=$1+0; if(v<min)min=v; if(v<70)c++; n++}END{if(n>0)print min, c, n}'`;
    const r = await system.exec(cmd);
    const nums = (r.stdout || '').trim().split(/\s+/).map(v => Number(v)).filter(v => !Number.isNaN(v));
    if (nums.length < 3) {
      throw new Error(`灰度取样失败(${x},${y},${w}x${h})，命令输出: ${r.stdout} ${r.stderr || ''}`);
    }
    const min = nums[0];
    const dark = nums[1];
    const total = nums[2];
    if (total < w * h) {
      throw new Error(`灰度取样像素不足(${x},${y},${w}x${h})，实际像素数=${total}`);
    }
    return { min, dark, total };
  };

  // 按窗口名从 xwininfo -root -tree 解析窗口几何（不写死坐标）
  const getWindowGeomByName = async (system, name) => {
    const r = await system.exec('xwininfo -root -tree 2>/dev/null');
    for (const line of (r.stdout || '').split('\n')) {
      if (!line.includes(name)) continue;
      const m = line.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
      if (!m) continue;
      // paneltooltip 挂在中间层窗口下：行首是相对父窗口的 +0+0，行尾才是相对根窗口的绝对 +X+Y。
      // 取行尾，取不到再回退行首。
      const abs = line.match(/\s\+(-?\d+)\+(-?\d+)\s*$/);
      return {
        width: Number(m[1]), height: Number(m[2]),
        x: abs ? Number(abs[1]) : Number(m[3]),
        y: abs ? Number(abs[2]) : Number(m[4]),
      };
    }
    return null;
  };

  // 获取 tooltip 气泡（dde-shell/paneltooltip）几何，visible 判定为宽高均大于 20（隐藏态为 10x10）
  const getPanelTooltipGeom = async (system) => {
    const g = await getWindowGeomByName(system, 'dde-shell/paneltooltip');
    if (!g) return { visible: false, width: 0, height: 0, x: 0, y: 0 };
    const visible = g.width > 20 && g.height > 20;
    return { visible, width: g.width, height: g.height, x: g.x, y: g.y };
  };

  // 读取 tooltip 气泡内的文字灰度特征：文字为深色（灰度低），气泡背景为浅色，
  // 开启文案"勿扰模式开启"共 6 个汉字，关闭文案"勿扰模式关闭"共 6 个汉字，文字量相近，
  // 故以"气泡内暗像素数差异"判定文案区分度
  const getTooltipTextStats = async (system, tip) => {
    // tooltip 气泡的 padding 约 8px，文字居中，取内缩 8px 的区域避免把气泡边框/背景算入
    const x = Math.max(0, tip.x + 8);
    const y = Math.max(0, tip.y + 6);
    const w = Math.max(10, tip.width - 16);
    const h = Math.max(10, tip.height - 12);
    const stat = await grabGrayStats(system, x, y, w, h);
    console.log(`tooltip 取样(${x},${y},${w}x${h})：min=${stat.min} dark=${stat.dark} total=${stat.total}`);
    return stat;
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：任务栏托盘区域已存在勿扰模式插件图标
    await system.exec(SET_DND(false));
    await system.exec(SHOW_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor('任务栏托盘区域中月亮形状的勿扰模式图标', { timeoutMs: 600000 });
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503867-【任务栏】【托盘区域】【勿扰模式】勿扰模式插件图标操作-鼠标hover图标，显示tooltips', async ({ device, agent, uos, system }) => {
    const { assertTrayDndIconState } = await import(`${caseDir}midscene_dde/common/common.ts`);

    // 步骤1：勿扰模式为开启状态，鼠标移入，hover在托盘区域勿扰模式图标上
    console.log('步骤 1: 开启勿扰模式后hover图标');
    await system.exec(SET_DND(true));
    await new Promise(resolve => setTimeout(resolve, 3000));
    const tipOn = await hoverTrayDnd(agent, system);

    // 校验1：勿扰模式图标附近显示文案"勿扰模式开启"。
    // 判定分两层：
    //   1) paneltooltip 窗口已展开（确定性几何）；
    //   2) 气泡内文字像素特征（深色字+浅色底），记录为开启态基线，与关闭态做对比。
    // AI 语义断言仅作旁证：tooltip 文案与配置态可能不一致，
    // 但本用例 tooltip 文案就是唯一预期，若 AI 断言失败而像素/配置均正确，仍判为不满足原文。
    const geomOn = await getPanelTooltipGeom(system);
    console.log(`开启态 tooltip 几何: ${JSON.stringify(geomOn)}`);
    if (!geomOn.visible) {
      throw new Error('勿扰模式开启态 hover 未出现 tooltip（paneltooltip 未展开）');
    }
    const textOn = await getTooltipTextStats(system, tipOn);
    if (textOn.dark < 5) {
      throw new Error(`开启态 tooltip 内文字过少（dark=${textOn.dark}），可能未渲染出"勿扰模式开启"`);
    }
    await agent.aiAssert('勿扰模式图标附近显示包含"勿扰模式开启"字样的提示文字，且提示文字中不包含"勿扰模式关闭"');

    // 移开鼠标，避免tip残留影响下一步判断
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));

    // 校验1（月亮底色双保险）：开启态月亮图标本体为黑色实心
    await assertTrayDndIconState(agent, system, true);

    // 步骤2：勿扰模式为关闭状态，鼠标移入，hover在托盘区域勿扰模式图标上
    console.log('步骤 2: 关闭勿扰模式后hover图标');
    await system.exec(SET_DND(false));
    await new Promise(resolve => setTimeout(resolve, 3000));
    const tipOff = await hoverTrayDnd(agent, system);

    // 校验2：勿扰模式图标附近显示文案"勿扰模式关闭"。
    // 与校验1 使用同一判定链路，但要求关闭态文字特征与开启态存在差异——
    // 若两次 hover 的 tooltip 暗像素数与几何完全一致，则说明文案未随状态切换，判失败。
    const geomOff = await getPanelTooltipGeom(system);
    console.log(`关闭态 tooltip 几何: ${JSON.stringify(geomOff)}`);
    if (!geomOff.visible) {
      throw new Error('勿扰模式关闭态 hover 未出现 tooltip（paneltooltip 未展开）');
    }
    const textOff = await getTooltipTextStats(system, tipOff);
    if (textOff.dark < 5) {
      throw new Error(`关闭态 tooltip 内文字过少（dark=${textOff.dark}），可能未渲染出"勿扰模式关闭"`);
    }
    // 两个分支的 tooltip 必须"可区分"：开启/关闭文案最后一个字不同（"开启"vs"关闭"），
    // 深色像素量必然不同；若两次取样几乎一致，说明 tooltip 未随配置刷新，判失败。
    const darkDiff = Math.abs(textOn.dark - textOff.dark);
    const geomSame = geomOn.width === geomOff.width && geomOn.height === geomOff.height;
    console.log(`tooltip 对比：开启 dark=${textOn.dark} 关闭 dark=${textOff.dark} diff=${darkDiff} 几何相同=${geomSame}`);
    if (geomSame && darkDiff < 3) {
      throw new Error(`开启/关闭两次 hover 的 tooltip 特征完全一致（几何相同且暗像素差 ${darkDiff} < 3），文案未随状态切换`);
    }
    await agent.aiAssert('勿扰模式图标附近显示包含"勿扰模式关闭"字样的提示文字，且提示文字中不包含"勿扰模式开启"');

    // 移开鼠标清理tips
    await agent.aiHover('屏幕中心空白区域', { deepThink: true });

    // 校验2（月亮底色双保险）：关闭态月亮图标本体为灰色描边
    await assertTrayDndIconState(agent, system, false);

  }, { timeout: 600000, tags: ['1503867', 'level4'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
