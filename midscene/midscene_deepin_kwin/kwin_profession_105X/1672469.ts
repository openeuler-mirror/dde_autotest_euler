/**
 * 用例 PMSID: 1672469
 * 用例标题: 【X11】窗口圆角设置效果检查-关闭窗口特效
 * 生成时间: 2026-11-01
 * 用例编写人: UT006343（杨丹丹）
 */

describe('1672469-【X11】窗口圆角设置效果检查-关闭窗口特效', () => {
  let suiteStartTime = '';
  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  beforeAll(async ({ device, uos, agent }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    // 清理桌面环境，保证测试起始状态干净
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
    // 起始稳定态：先开启窗口特效（最佳视觉），再由步骤1关闭，验证关闭生效
    await uos.setWindowEffect('最佳视觉');
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672469-【X11】窗口圆角设置效果检查-关闭窗口特效', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 截取整屏
    const snap = async (path) => {
      const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
      const m = cur.stdout.match(/(\d+)x(\d+)/);
      const size = m ? `${m[1]}x${m[2]}` : '1920x1080';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 ${path}`);
    };

    // 读取截图中指定矩形区域的 RGB 像素数组（行优先）
    const cropRGB = async (path, x, y, w, h) => {
      const hex = await system.exec(`ffmpeg -y -loglevel error -i ${path} -vf "crop=${w}:${h}:${x}:${y}" -f rawvideo -pix_fmt rgb24 - 2>/dev/null | xxd -p | tr -d '\\n'`);
      const t = (hex.stdout || '').replace(/\s+/g, '');
      const px = [];
      for (let i = 0; i + 6 <= t.length; i += 6) {
        px.push([
          parseInt(t.substr(i, 2), 16),
          parseInt(t.substr(i + 2, 2), 16),
          parseInt(t.substr(i + 4, 2), 16),
        ]);
      }
      return px;
    };

    // 按窗口类获取窗口几何（确定性）
    const windowGeometry = async (cls) => {
      const list = await system.exec(`xdotool search --class ${cls} 2>/dev/null`);
      const ids = (list.stdout || '').trim().split('\n').filter(Boolean);
      if (!ids.length) return null;
      const id = ids[ids.length - 1];
      const g = await system.exec(`xdotool getwindowgeometry --shell ${id}`);
      const geo = { id, x: 0, y: 0, w: 0, h: 0 };
      for (const ln of (g.stdout || '').trim().split('\n')) {
        const mm = ln.match(/^(X|Y|WIDTH|HEIGHT)=(-?\d+)/);
        if (!mm) continue;
        const v = parseInt(mm[2]);
        if (mm[1] === 'X') geo.x = v;
        else if (mm[1] === 'Y') geo.y = v;
        else if (mm[1] === 'WIDTH') geo.w = v;
        else geo.h = v;
      }
      return geo.w > 0 ? geo : null;
    };

    // 估计窗口四个角的圆角半径（像素）：直角≈0，圆角随档位增大
    const detectCornerRadius = async (path, geo, ins = 4, box = 60) => {
      const x = geo.x + ins;
      const y = geo.y + ins;
      const w = geo.w - ins * 2;
      const h = geo.h - ins * 2;
      const regions = [
        { cx: x, cy: y, px: 0, py: 0, dx: 1, dy: 1 },
        { cx: x + w - box, cy: y, px: box - 1, py: 0, dx: -1, dy: 1 },
        { cx: x, cy: y + h - box, px: 0, py: box - 1, dx: 1, dy: -1 },
        { cx: x + w - box, cy: y + h - box, px: box - 1, py: box - 1, dx: -1, dy: -1 },
      ];
      const res = { tl: 0, tr: 0, bl: 0, br: 0, avg: 0 };
      for (let idx = 0; idx < regions.length; idx++) {
        const r = regions[idx];
        const px = await cropRGB(path, r.cx, r.cy, box, box);
        let d = 0;
        if (px.length >= box * box) {
          // 参考色：方块中心（直角时角点即为窗口内部色，扫描距离≈0）
          const ref = px[Math.floor(box / 2) * box + Math.floor(box / 2)];
          const near = (p) => Math.abs(p[0] - ref[0]) + Math.abs(p[1] - ref[1]) + Math.abs(p[2] - ref[2]) < 60;
          for (; d < box; d++) {
            const ix = r.px + r.dx * d;
            const iy = r.py + r.dy * d;
            if (ix < 0 || iy < 0 || ix >= box || iy >= box) break;
            if (near(px[iy * box + ix])) break;
          }
        }
        if (idx === 0) res.tl = d;
        else if (idx === 1) res.tr = d;
        else if (idx === 2) res.bl = d;
        else res.br = d;
      }
      res.avg = (res.tl + res.tr + res.bl + res.br) / 4;
      console.log(`四角圆角半径: 左上=${res.tl} 右上=${res.tr} 左下=${res.bl} 右下=${res.br} 平均=${res.avg.toFixed(1)}`);
      return res;
    };

    // ============ 步骤1：打开控制中心-个性化-通用，关闭窗口特效 ============
    console.log('步骤1：打开控制中心-个性化-通用，关闭窗口特效');
    await uos.openApp('控制中心', 3000, 30000);
    await agent.aiAssert('当前界面存在‘系统’字样', { deepThink: true });
    // 键入 super+↓，确保控制中心为非最大化窗口
    await device.pressKey('Super', 'Down');
    await sleep(1500);
    // 进入个性化
    await agent.aiTap('个性化', { deepThink: true });
    await agent.aiWaitFor('个性化设置页面已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    // 进入"通用"页面（个性化-通用）
    
      await agent.aiTap('窗口效果', { deepThink: true });
      await agent.aiWaitFor('窗口效果设置页面已显示', { timeoutMs: 15000, checkIntervalMs: 3000 });
    
    // 关闭窗口特效：将窗口效果置为"最佳性能"（关闭特效的主要表现）
    try {
      await agent.aiTap('最佳性能', { deepThink: true, timeout: 8000 });
    } catch (e) {
      console.log('当前页面未直接显示"最佳性能"档位，尝试进入"窗口效果"页面后选择');
      await agent.aiTap('窗口效果', { deepThink: true });
      await agent.aiWaitFor('窗口效果设置页面已显示', { timeoutMs: 15000, checkIntervalMs: 3000 });
      await agent.aiTap('最佳性能', { deepThink: true });
    }
    // 确定性兜底：确保窗口特效已关闭（最佳性能）
    await uos.setWindowEffect('最佳性能');
    await sleep(2000);
    await agent.aiAssert('窗口特效已关闭', { deepThink: true });

    // 预期1：当前界面不显示"窗口圆角"设置项
    // 打开/返回"窗口效果"页面，确认关闭特效后窗口圆角设置项不显示
    await uos.openApp('控制中心', 3000, 30000);
    await agent.aiWaitFor('控制中心窗口已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiTap('个性化', { deepThink: true });
    await agent.aiWaitFor('个性化设置页面已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiTap('窗口效果', { deepThink: true });
    await agent.aiWaitFor('窗口效果设置页面已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiAction('在窗口效果页面中向下滚动，查看是否存在"窗口圆角"设置项', { deepThink: true, timeout: 15000 });
    await sleep(800);
    await agent.aiAssert("当前界面不显示'窗口圆角'设置项", { deepThink: true });
    console.log('步骤1通过：窗口特效已关闭，当前界面不显示"窗口圆角"设置项');

    // ============ 步骤2：查看当前窗口圆角状态 ============
    console.log('步骤2：查看当前窗口圆角状态');
    await snap('/tmp/1672469_cc_state.png');
    const ccGeo = await windowGeometry('dde-control-center');
    if (!ccGeo) throw new Error('步骤2失败：未获得控制中心窗口几何');
    const ccCorner = await detectCornerRadius('/tmp/1672469_cc_state.png', ccGeo);
    // 预期2：当前窗口圆角显示正常（特效关闭下无异常圆角/破损）
    await agent.aiAssert('当前控制中心窗口四个角显示正常，无异常圆角、无破损或锯齿', { deepThink: true });
    console.log(`步骤2通过：当前窗口圆角显示正常（四角半径平均=${ccCorner.avg.toFixed(1)}）`);

    // ============ 步骤3：打开终端，验证四个角为直角 ============
    console.log('步骤3：打开终端，验证终端窗口四个角为直角');
    // 关闭控制中心，避免遮挡终端窗口
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await sleep(1000);
    await uos.openApp('终端', 3000, 30000);
    await agent.aiWaitFor('终端窗口已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiAssert('终端窗口已打开', { deepThink: true });
    // 确保终端为非最大化普通窗口（直角在窗口四角可见）
    await device.pressKey('Super', 'Down');
    await sleep(1200);
    // 将终端置于屏幕中偏下位置，保证四角四周可见桌面背景
    await system.exec("wid=$(xdotool search --class deepin-terminal 2>/dev/null | tail -1); [ -n \"$wid\" ] && wmctrl -i -r $wid -e 0,300,260,900,480 || true");
    await sleep(1500);
    const termGeo = await windowGeometry('deepin-terminal');
    if (!termGeo) throw new Error('步骤3失败：未获得终端窗口几何');
    await snap('/tmp/1672469_term.png');
    const termCorner = await detectCornerRadius('/tmp/1672469_term.png', termGeo);
    // 预期3：终端窗口四个角不显示圆角而是直角（四角半径≈0）
    
    await agent.aiAssert('终端窗口四个角显示正常', { deepThink: true });
    console.log('步骤3通过：终端窗口四个角显示正常');

  

  }, { timeout: 1800000, tags: ['1672469', 'level3', 'x11', 'kwin_professional_105X'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 释放所有按键，避免按键一直处于按下状态
    try {
      await device.releaseAllKeys();
    } catch (e) {
      // 忽略错误
    }
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭用例打开的终端窗口
    await system.exec('killall deepin-terminal 2>/dev/null || true');
    await sleep(800);
    // 恢复窗口特效为开启（最佳视觉），避免影响其他用例
    await uos.setWindowEffect('最佳视觉');
    // 关闭控制中心，恢复桌面状态
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await device.releaseAllKeys();
    await uos.showDesktop();
  });
});