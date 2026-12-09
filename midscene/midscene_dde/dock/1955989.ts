/**
 * 用例 PMSID: 1955989
 * 用例标题: 【任务栏】【窗口规则】任务栏位置修改为上，有重叠的应用窗口和桌面图标自动整体下移
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1955989-【任务栏】【窗口规则】任务栏位置修改为上，有重叠的应用窗口和桌面图标自动整体下移', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const SET_POS = (p) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v ${p}`;
  const SET_HIDE = (m) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Hide_Mode -v ${m}`;
  const GET_POS = `dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position`;
  const RESTART_SHELL = `systemctl --user restart dde-shell@DDE`;

  // _NET_WORKAREA 反映任务栏占用的工作区，任务栏移到顶部后顶部偏移量会由 0 变为任务栏高度
  const getWorkareaTop = async (system) => {
    const output = (await system.exec('xprop -root _NET_WORKAREA')).stdout;
    const matched = output.match(/=\s*-?\d+,\s*(-?\d+),/);
    if (!matched) {
      throw new Error(`无法获取 _NET_WORKAREA: ${output}`);
    }
    return parseInt(matched[1], 10);
  };

  const getWindowGeometry = async (system) => {
    const output = (await system.exec('wmctrl -lG')).stdout;
    const line = output.split('\n').find(item => item.includes('文本编辑器'));
    return line ? line.trim() : '';
  };

  let workareaTopBefore = 0;
  let windowGeometryBefore = '';

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置：系统运行正常，任务栏默认一直显示，默认任务栏位置：下
    await system.exec(SET_POS('bottom'));
    await system.exec(SET_HIDE('keep-showing'));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    // 打开两个应用窗口，覆盖"任意多个应用窗口"
    // 先清理残留窗口，确保后续手动拖动作用在全新窗口上（避免上一次运行遗留的最大化/平铺状态）
    await system.exec('killall deepin-editor 2>/dev/null || true');
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await uos.openApp('文本编辑器', { waitAfterOpen: 3000 });
    await system.exec('nohup dde-file-manager >/dev/null 2>&1 &');
    for (let i = 0; i < 20; i++) {
      if ((await system.exec('wmctrl -l')).stdout.includes('文件管理器')) {
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
      if (i === 19) {
        throw new Error('文件管理器启动失败');
      }
    }
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1955989-【任务栏】【窗口规则】任务栏位置修改为上，有重叠的应用窗口和桌面图标自动整体下移', async ({ device, agent, uos, system }) => {
    const windowY = (geometry) => parseInt(geometry.split(/\s+/)[3], 10);
    const WINDOWS = ['文本编辑器', '文件管理器'];
    const getGeomByTitle = async (system, title) => {
      const line = (await system.exec('wmctrl -lG')).stdout.split('\n').find(item => item.includes(title));
      return line ? line.trim() : '';
    };
    // 数值几何（供确定性拖动使用）
    const getGeoNum = async (title) => {
      const line = (await system.exec('wmctrl -lG')).stdout.split('\n').find(item => item.includes(title));
      if (!line) return null;
      const p = line.trim().split(/\s+/);
      return { x: parseInt(p[2], 10), y: parseInt(p[3], 10), w: parseInt(p[4], 10), h: parseInt(p[5], 10) };
    };

    // 步骤1：打开任意多个应用窗口，如：控制中心，文管，终端，手动拖动窗口到屏幕最上方
    console.log('步骤 1: 分别拖动两个应用窗口到屏幕最上方');
    // 先摆位（测试动作仍是后续手动拖动）：取消最大化并错开放置，避免一个窗口被另一个满屏窗口遮挡而无法按到标题栏
    const getWinId = async (title) => {
      const line = (await system.exec('wmctrl -l')).stdout.split('\n').find(item => item.includes(title));
      return line ? line.trim().split(/\s+/)[0] : '';
    };
    const winIds = {};
    for (const title of WINDOWS) {
      winIds[title] = await getWinId(title);
      if (!winIds[title]) {
        throw new Error(`未找到${title}窗口`);
      }
      await system.exec(`wmctrl -i -r ${winIds[title]} -b remove,maximized_vert,maximized_horz`);
    }
    // 上边框（标题栏）高度：客户区之上由窗口管理器绘制的装饰高度
    const getExtentsTop = async (id) => {
      const output = (await system.exec(`xprop -id ${id} _NET_FRAME_EXTENTS`)).stdout;
      const matched = output.match(/=\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)/);
      return matched ? parseInt(matched[3], 10) : 0;
    };
    // 摆位后按标题栏抓取点手动拖动到屏幕顶部（落点留 40px，避免贴边触发自动最大化遮挡另一个窗口）
    // 说明：标题栏由窗口管理器绘制在客户区上方（_NET_FRAME_EXTENTS 的上边框高度），
    //       故按上边框高度推导抓取点，并准备多个候选点逐个尝试，以拖动后几何变化为唯一判定依据
    const dragToTop = async (title, placeX, placeW) => {
      const id = winIds[title];
      let lastGeo = null;
      let extTopLogged = -1;
      for (let round = 0; round < 4; round++) {
        await system.exec(`wmctrl -i -r ${id} -b remove,maximized_vert,maximized_horz || true`);
        await system.exec(`wmctrl -i -r ${id} -e 0,${placeX},260,${placeW},700`);
        await system.exec(`wmctrl -i -a ${id} || true`);
        await new Promise(resolve => setTimeout(resolve, 1500));
        const g0 = await getGeoNum(title);
        if (!g0) {
          throw new Error(`未找到${title}窗口，无法执行拖动`);
        }
        lastGeo = g0;
        const extTop = await getExtentsTop(id);
        if (extTop !== extTopLogged) {
          console.log(`${title} 上边框（标题栏）高度: ${extTop}px，客户区 y=${g0.y}`);
          extTopLogged = extTop;
        }
        // 候选按下点（相对客户区顶部的偏移）：优先取上边框内侧靠近客户区的安全带
        const offsets = extTop >= 10
          ? [-Math.round(extTop / 2), -8, -(extTop - 8), -Math.round(extTop * 0.75)]
          : [-8, -18, -28, -40];
        const offY = offsets[round % offsets.length];
        const startX = g0.x + Math.round(g0.w / 2);
        const startY = g0.y + offY;
        const dy = 40 - g0.y;
        const step = 24;
        const dir = dy > 0 ? 1 : -1;
        await system.exec(`xdotool mousemove ${startX} ${startY}`);
        await new Promise(resolve => setTimeout(resolve, 400));
        await system.exec('xdotool mousedown 1');
        await new Promise(resolve => setTimeout(resolve, 900));
        let cy = 0;
        while (Math.abs(dy - cy) > step) {
          cy += step * dir;
          await system.exec(`xdotool mousemove ${startX} ${startY + cy}`);
          await new Promise(resolve => setTimeout(resolve, 12));
        }
        await system.exec(`xdotool mousemove ${startX} ${startY + dy}`);
        await new Promise(resolve => setTimeout(resolve, 600));
        await system.exec('xdotool mouseup 1');
        await new Promise(resolve => setTimeout(resolve, 1500));
        const after = await getGeoNum(title);
        if (after && Math.abs(after.y - g0.y) > 8) {
          console.log(`${title} 手动拖动到顶部成功: y ${g0.y} -> ${after.y}（抓取点=(${startX},${startY})）`);
          return;
        }
        console.log(`第 ${round + 1} 轮拖动${title}未生效（取点偏移 ${offY}px，窗口 y 仍为 ${g0.y}），重新摆位后重试`);
      }
      throw new Error(`${title}手动拖动后仍未移动到屏幕顶部，最后几何: y=${lastGeo && lastGeo.y}`);
    };
    await dragToTop('文本编辑器', 120, 900);
    await dragToTop('文件管理器', 960, 800);

    const geomTop = {};
    for (const title of WINDOWS) {
      const geom = await getGeomByTitle(system, title);
      if (!geom) {
        throw new Error(`未找到${title}窗口，无法校验窗口是否移动到屏幕顶部`);
      }
      const y = windowY(geom);
      // 校验1-1：都可移到屏幕顶部；校验1-2：不可移出到屏幕外
      if (!(y <= 50)) {
        throw new Error(`${title}未移动到屏幕顶部: ${geom}`);
      }
      if (!(y >= 0)) {
        throw new Error(`${title}被移出到屏幕外: ${geom}`);
      }
      geomTop[title] = geom;
      console.log(`${title} 置顶后几何: ${geom}`);
    }
    await agent.aiAssert('两个应用窗口的标题栏都位于屏幕顶部区域，窗口显示正常');

    workareaTopBefore = await getWorkareaTop(system);
    windowGeometryBefore = geomTop['文本编辑器'];
    console.log(`修改位置前工作区顶部偏移: ${workareaTopBefore}, 窗口位置: ${JSON.stringify(geomTop)}`);

    // 步骤2：设置任务栏位置为：上
    console.log('步骤 2: 设置任务栏位置为上');
    await system.exec(SET_POS('top'));
    await system.exec(SET_HIDE('keep-showing'));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));

    // 校验2-1：任务栏位置更新为上
    const position = (await system.exec(GET_POS)).stdout.trim();
    if (!position.includes('top')) {
      throw new Error(`任务栏位置设置失败，当前配置值: ${position}`);
    }
    await agent.aiAssert('任务栏已显示在屏幕顶部，且任务栏显示正常');

    // 校验2-2：和任务栏区域有重叠的应用窗口自动整体下移（任务栏占据屏幕顶部，工作区随之下移）
    const workareaTopAfter = await getWorkareaTop(system);
    if (!(workareaTopAfter > workareaTopBefore)) {
      throw new Error(`任务栏置顶后工作区未下移: 修改前[${workareaTopBefore}] 修改后[${workareaTopAfter}]`);
    }
    console.log(`工作区顶部偏移: ${workareaTopBefore} -> ${workareaTopAfter}`);
    // 校验2-2（多窗口）：两个窗口都随任务栏整体下移
    for (const title of WINDOWS) {
      const geomAfter = await getGeomByTitle(system, title);
      if (!geomAfter) {
        throw new Error(`任务栏置顶后未找到${title}窗口`);
      }
      const yBefore = windowY(geomTop[title]);
      const yAfter = windowY(geomAfter);
      if (!(yAfter > yBefore)) {
        throw new Error(`${title}未随任务栏下移: 修改前[${geomTop[title]}] 修改后[${geomAfter}]`);
      }
      console.log(`${title} 窗口 Y: ${yBefore} -> ${yAfter}`);
    }

    // 校验2-3：不会有重叠现象，应用窗口标题栏位于顶部任务栏下方
    await agent.aiAssert('文本编辑器窗口标题栏位于顶部任务栏下方，没有被顶部任务栏遮挡，窗口显示正常');

    // 校验2-4：和任务栏区域有重叠的桌面图标自动整体下移，不被任务栏遮挡
    // 应用窗口位于屏幕顶部会遮住桌面图标，先显示桌面再校验图标是否随任务栏下移
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('桌面左侧的桌面图标完整显示，所有图标都位于顶部任务栏下方，没有被顶部任务栏遮挡');

  }, { timeout: 600000, tags: ['1955989', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec('killall deepin-editor 2>/dev/null || true');
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec(SET_POS('bottom'));
    await system.exec(SET_HIDE('keep-showing'));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    await uos.showDesktop();
  });
});
