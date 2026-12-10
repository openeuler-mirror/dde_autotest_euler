/**
 * 用例 PMSID: 1672471
 * 用例标题: 窗口圆角设置效果检查-开启窗口特效
 * 生成时间: 2026-11-01
 * 用例编写人: UT006343（杨丹丹）
 */

describe('1672471-窗口圆角设置效果检查-开启窗口特效', () => {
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
    // 前置条件：当前为最佳视觉（开启窗口特效）
    await uos.setWindowEffect('最佳视觉');
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672471-窗口圆角设置效果检查-开启窗口特效', async ({ device, agent, uos, system }) => {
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

    const screenSize = async () => {
      const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
      const m = cur.stdout.match(/(\d+)x(\d+)/);
      return { w: m ? parseInt(m[1]) : 1920, h: m ? parseInt(m[2]) : 1080 };
    };

    // 估计窗口四个角的圆角半径（像素）：
    // 直角时角点即为窗口内容，沿对角线扫描首个"窗口内部色"的距离≈0；
    // 圆角时角落被桌面背景占据，需向内扫描一段距离才进入窗口内部，该距离随圆角增大而增大。
    const detectCornerRadius = async (path, geo, ins = 4, box = 60) => {
      const x = geo.x + ins;
      const y = geo.y + ins;
      const w = geo.w - ins * 2;
      const h = geo.h - ins * 2;
      const regions = [
        { name: '左上', cx: x, cy: y, px: 0, py: 0, dx: 1, dy: 1 },
        { name: '右上', cx: x + w - box, cy: y, px: box - 1, py: 0, dx: -1, dy: 1 },
        { name: '左下', cx: x, cy: y + h - box, px: 0, py: box - 1, dx: 1, dy: -1 },
        { name: '右下', cx: x + w - box, cy: y + h - box, px: box - 1, py: box - 1, dx: -1, dy: -1 },
      ];
      const res = { tl: 0, tr: 0, bl: 0, br: 0, avg: 0 };
      for (let idx = 0; idx < regions.length; idx++) {
        const r = regions[idx];
        const px = await cropRGB(path, r.cx, r.cy, box, box);
        let d = 0;
        if (px.length >= box * box) {
          // 参考色：方块中心（圆角半径远小于 box/2，必定落在窗口内部）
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

    // 将目标窗口置于指定位置/尺寸（确定性）
    const placeWindow = async (cls, x, y, w, h) => {
      await system.exec(`wid=$(xdotool search --class ${cls} 2>/dev/null | tail -1); [ -n "$wid" ] && wmctrl -i -r $wid -e 0,${x},${y},${w},${h} || true`);
      await sleep(1000);
    };

    // 进入「个性化-窗口效果」页面
    const enterWindowEffectPage = async () => {
      await uos.openApp('控制中心', 3000, 30000);
      await agent.aiAssert('当前界面存在‘系统’界面', { deepThink: true });
      await agent.aiTap('个性化', { deepThink: true });
      await agent.aiWaitFor('个性化设置页面已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
      await agent.aiTap('窗口效果', { deepThink: true });
      await agent.aiWaitFor('窗口效果设置页面已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
      await agent.aiAction('在窗口效果页面中滚动直到"窗口圆角"设置项可见', { deepThink: true, timeout: 15000 });
      await sleep(500);
    };

    // 设置「窗口圆角」档位（小/中/大/无），并等待实时刷新
    const setCornerLevel = async (level) => {
      try {
        await agent.aiTap(`窗口圆角设置中的"${level}"选项`, { deepThink: true, timeout: 8000 });
      } catch (e) {
        console.log(`未直接定位到窗口圆角"${level}"选项，滚动后重试`);
        await agent.aiAction('在窗口效果页面中滚动直到"窗口圆角"设置项可见', { deepThink: true, timeout: 15000 });
        await sleep(500);
        await agent.aiTap(`窗口圆角设置中的"${level}"选项`, { deepThink: true });
      }
      await sleep(1500);
    };

    // 测量控制中心窗口四角的圆角（截屏+几何+检测）
    const measureControlCenterCorners = async (label) => {
      await sleep(800);
      await snap(`/tmp/1672471_${label}.png`);
      const geo = await windowGeometry('dde-control-center');
      if (!geo) throw new Error(`未获得控制中心窗口几何(${label})`);
      return await detectCornerRadius(`/tmp/1672471_${label}.png`, geo);
    };

    // ============ 步骤1：打开控制中心，键入 super+↓，进入个性化-窗口效果，显示"窗口圆角" ============
    console.log("步骤1：打开控制中心，键入 super+↓，进入个性化-窗口效果，显示'窗口圆角'");
    await uos.openApp('控制中心', 3000, 30000);
    
    // 键入 super+↓，确保控制中心为非最大化窗口（窗口圆角仅在普通窗口上生效）
    await device.pressKey('Super', 'Down');
    await sleep(1500);
    await agent.aiAssert('控制中心窗口处于非最大化状态，窗口四周可见桌面区域', { deepThink: true });
    // 进入个性化-窗口效果
    await agent.aiTap('个性化', { deepThink: true });
    await agent.aiWaitFor('个性化设置页面已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiTap('窗口效果', { deepThink: true });
    await agent.aiWaitFor('窗口效果设置页面已显示', { timeoutMs: 30000, checkIntervalMs: 3000 });
    await agent.aiAction('在窗口效果页面中滚动直到"窗口圆角"设置项可见', { deepThink: true, timeout: 15000 });
    await sleep(500);
    // 预期1：当前界面显示"窗口圆角"
    await agent.aiAssert("当前界面显示'窗口圆角'设置项", { deepThink: true });
    console.log('步骤1通过：窗口效果页面显示"窗口圆角"设置项');

    // ============ 步骤2：点击窗口圆角【小】，查看控制中心窗口四个角 ============
    console.log('步骤2：点击窗口圆角【小】，查看当前窗口四个角的显示');
    await setCornerLevel('小');
    const rSmall = await measureControlCenterCorners('small');
    await agent.aiAssert('当前窗口四个角显示为小圆角', { deepThink: true });
    console.log('步骤2通过：窗口圆角为【小】，当前窗口四角显示小圆角');

    // ============ 步骤3：点击窗口圆角为【中】 ============
    console.log('步骤3：点击窗口圆角为【中】，查看当前窗口四个角的显示');
    await setCornerLevel('中');
    const rMid = await measureControlCenterCorners('medium');
    await agent.aiAssert('当前窗口四个角显示为中圆角', { deepThink: true });
    console.log('步骤3通过：窗口圆角为【中】，当前窗口四角显示中圆角');

    // ============ 步骤4：点击窗口圆角为【大】 ============
    console.log('步骤4：点击窗口圆角为【大】，查看当前窗口四个角的显示');
    await setCornerLevel('大');
    const rLarge = await measureControlCenterCorners('large');
    await agent.aiAssert('当前窗口四个角显示为大圆角', { deepThink: true });
    console.log('步骤4通过：窗口圆角为【大】，当前窗口四角显示大圆角');

    // ============ 步骤5：点击窗口圆角为【无】 ============
    console.log('步骤5：点击窗口圆角为【无】，查看当前窗口四个角的显示');
    await setCornerLevel('无');
    const rNone = await measureControlCenterCorners('none');
    await agent.aiAssert('当前窗口四个角显示正常', { deepThink: true });
    

  

    

    
    

  }, { timeout: 1800000, tags: ['1672471', 'level1', 'kwin_professional_105X'] });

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
    // 还原窗口圆角为默认档位（"中"），避免影响其他用例
    try {
      await uos.openApp('控制中心', 3000, 30000);
      await agent.aiWaitFor('系统设置窗口已显示', { timeoutMs: 15000, checkIntervalMs: 3000 });
      await agent.aiTap('个性化', { deepThink: true });
      await agent.aiWaitFor('个性化设置页面已显示', { timeoutMs: 10000, checkIntervalMs: 3000 });
      await agent.aiTap('窗口效果', { deepThink: true });
      await agent.aiWaitFor('窗口效果设置页面已显示', { timeoutMs: 10000, checkIntervalMs: 3000 });
      await agent.aiAction('在窗口效果页面中滚动直到"窗口圆角"设置项可见', { deepThink: true, timeout: 15000 });
      await agent.aiTap('窗口圆角设置中的"中"选项', { deepThink: true });
      await sleep(1000);
    } catch (e) {
      console.log('还原窗口圆角为默认设置失败，忽略：', e);
    }
    // 关闭控制中心，恢复桌面状态
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await device.releaseAllKeys();
    await uos.showDesktop();
    await uos.setWindowEffect('最佳视觉');
  });
});