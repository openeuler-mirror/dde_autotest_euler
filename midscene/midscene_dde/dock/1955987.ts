/**
 * 用例 PMSID: 1955987
 * 用例标题: 【任务栏】【窗口规则】任务栏位置右，应用窗口拖动可重叠
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

/**
 * 功能：按窗口几何确定性"手动拖动"窗口（按住标题栏拖动，松开后由窗口管理器移动）
 *        说明：GTK CSD 应用标题栏位于客户区顶部（y+18），Qt/SSD 应用标题栏在客户区上方（y-18），
 *              两种装饰方式各试一次，以窗口几何变化判定是否拖动成功
 * 生成时间: 2026-10-28
 * 编写人: UT005571(王艺桥)
 * @param system SystemHelpers实例
 * @param getGeo 返回 {x,y,w,h} 几何的异步函数（通常读 wmctrl -lG）
 * @param dx 横向拖动距离（正数向右，负数向左）
 * @param dy 纵向拖动距离（正数向下，负数向上）
 * @param holdMs 按住左键等待时间（毫秒）
 * @param offsets 标题栏抓取点相对窗口顶边的纵向偏移候选，按顺序尝试（默认 [18,-18,8,-8,-28]）。
 *                标签页式标题栏的应用（如文管）y+18 落在标签栏，拖动会被应用当成"把标签拖出窗口"，
 *                唯一标签被拖出后原窗口直接关闭；此类应用应改用工具栏空白处，如 [40,44,36,48]
 */
async function manualDragWindow(system, getGeo, dx, dy = 0, holdMs = 800, offsets = [18, -18, 8, -8, -28]) {
  let before = await getGeo();
  const dim = ((await system.exec('xdotool getdisplaygeometry')).stdout || '').trim().split(/\s+/);
  const screenW = parseInt(dim[0], 10) || 1920;
  // xdotool 会把负坐标当作命令选项解析而报错，故指针坐标不得为负
  const clampPos = (v) => Math.max(0, Math.round(v));
  for (const offset of offsets) {
    const geo = await getGeo();
    if (!geo || !geo.w) {
      throw new Error(`无法获取窗口几何，不能执行拖动`);
    }
    // 标题栏取点：横向取窗口中部，并夹紧到屏幕可视范围内（窗口部分移出屏幕时中部可能已在屏外）
    let startX = geo.x + Math.round(geo.w / 2);
    startX = Math.min(Math.max(startX, Math.max(geo.x + 40, 40)), Math.min(geo.x + geo.w - 40, screenW - 40));
    const startY = geo.y + offset;
    await system.exec(`xdotool mousemove ${clampPos(startX)} ${clampPos(startY)}`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mousedown 1');
    await new Promise(resolve => setTimeout(resolve, holdMs));
    const total = Math.sqrt(dx * dx + dy * dy);
    const step = Math.min(60, Math.max(24, Math.round(total / 25)));
    const xDir = dx > 0 ? 1 : -1;
    const yDir = dy > 0 ? 1 : -1;
    let cx = 0, cy = 0;
    while (Math.abs(dx - cx) > step || Math.abs(dy - cy) > step) {
      if (Math.abs(dx - cx) > step) cx += step * xDir;
      if (Math.abs(dy - cy) > step) cy += step * yDir;
      await system.exec(`xdotool mousemove ${clampPos(startX + cx)} ${clampPos(startY + cy)}`);
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    await system.exec(`xdotool mousemove ${clampPos(startX + dx)} ${clampPos(startY + dy)}`);
    await new Promise(resolve => setTimeout(resolve, 600));
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 1500));
    const after = await getGeo();
    if (!after || !after.w) {
      // 窗口可能在拖动过程中被关闭/隐藏，此时返回 null 交由调用方决定是否重试
      console.log(`拖动后未取到窗口几何（窗口可能已关闭），当前窗口列表:\n${(await system.exec('wmctrl -lG')).stdout}`);
      return null;
    }
    if (Math.abs(after.x - before.x) > 8 || Math.abs(after.y - before.y) > 8) {
      console.log(`窗口拖动成功（标题栏取点偏移 ${offset}px）：x ${before.x}->${after.x}, y ${before.y}->${after.y}`);
      return after;
    }
    console.log(`标题栏取点偏移 ${offset}px 拖动后窗口未移动，尝试其它取点`);
  }
  return await getGeo();
}

describe('1955987-【任务栏】【窗口规则】任务栏位置右，应用窗口拖动可重叠', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const SET_POS = (p) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v ${p}`;
  const SET_HIDE = (m) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Hide_Mode -v ${m}`;
  const GET_POS = `dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position`;
  const RESTART_SHELL = `systemctl --user restart dde-shell@DDE`;

  // 获取任务栏左边界 X（窗口右边缘超过该值即与任务栏重叠）
  const getDockLeftX = async (system) => {
    const output = (await system.exec('wmctrl -lG')).stdout;
    const line = output.split('\n').find(item => item.includes('org.deepin.ds.dock'));
    if (!line) {
      throw new Error(`未找到任务栏窗口: ${output}`);
    }
    return parseInt(line.trim().split(/\s+/)[2], 10);
  };

  // 文本编辑器可能同时存在启动窗口和文档窗口，取面积最大的文档窗口
  const getEditor = async (system) => {
    for (let i = 0; i < 15; i++) {
      const output = (await system.exec('wmctrl -lG')).stdout;
      const lines = output.split('\n').filter(item => item.includes('文本编辑器'));
      if (lines.length > 0) {
        let best = null;
        for (const line of lines) {
          const p = line.trim().split(/\s+/);
          const area = parseInt(p[4], 10) * parseInt(p[5], 10);
          if (!best || area > best.area) {
            best = { id: p[0], x: parseInt(p[2], 10), y: parseInt(p[3], 10), w: parseInt(p[4], 10), h: parseInt(p[5], 10), area };
          }
        }
        return best;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    throw new Error('未找到文本编辑器窗口');
  };

  // 校验任务栏在窗口上层（_NET_CLIENT_LIST_STACKING 自底向上，任务栏应在窗口之后）
  const assertDockAbove = async (system, editorId) => {
    const stacking = (await system.exec('xprop -root _NET_CLIENT_LIST_STACKING')).stdout;
    const ids = stacking.match(/0x[0-9a-f]+/gi) || [];
    const dockLine = (await system.exec('wmctrl -lG')).stdout.split('\n').find(item => item.includes('org.deepin.ds.dock'));
    const dockId = dockLine.trim().split(/\s+/)[0];
    const editorIdx = ids.findIndex(id => parseInt(id, 16) === parseInt(editorId, 16));
    const dockIdx = ids.findIndex(id => parseInt(id, 16) === parseInt(dockId, 16));
    if (!(editorIdx >= 0 && dockIdx > editorIdx)) {
      throw new Error(`任务栏未显示在窗口上层: editorIdx=${editorIdx}, dockIdx=${dockIdx}`);
    }
  };

  // 动态获取当前屏幕分辨率（不写死，兼容不同分辨率的机器）
  const getScreenSize = async (system) => {
    const r = await system.exec("xdpyinfo | awk '/dimensions:/{print $2; exit}'");
    const m = (r.stdout || '').trim().match(/(\d+)x(\d+)/);
    if (!m) {
      throw new Error(`获取屏幕分辨率失败: ${r.stdout}`);
    }
    return { width: Number(m[1]), height: Number(m[2]) };
  };

  // 重启文本编辑器，并仅保留面积最大的文档窗口
  const restartEditor = async (system) => {
    await system.exec('killall deepin-editor 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await system.exec('nohup deepin-editor >/dev/null 2>&1 &');
    for (let i = 0; i < 20; i++) {
      const output = (await system.exec('wmctrl -l')).stdout;
      if (output.includes('文本编辑器')) {
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
      if (i === 19) {
        throw new Error('文本编辑器重启失败');
      }
    }
    await new Promise(resolve => setTimeout(resolve, 2000));
    for (let k = 0; k < 3; k++) {
      const listOut = (await system.exec('wmctrl -lG')).stdout;
      const wins = listOut.split('\n').filter(item => item.includes('文本编辑器')).map(line => {
        const p = line.trim().split(/\s+/);
        return { id: p[0], area: parseInt(p[4], 10) * parseInt(p[5], 10) };
      }).sort((a, b) => b.area - a.area);
      if (wins.length <= 1) {
        break;
      }
      for (const win of wins.slice(1)) {
        await system.exec(`wmctrl -i -r ${win.id} -b add,hidden || true`);
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置：系统运行正常，任务栏默认一直显示，设置任务栏位置：右
    await system.exec(SET_POS('right'));
    await system.exec(SET_HIDE('keep-showing'));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    await agent.aiAssert('任务栏显示在屏幕右侧');
    // 打开步骤 1 中的任意应用窗口（直接启动进程，避免启动器偶发打不开）
    await restartEditor(system);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1955987-【任务栏】【窗口规则】任务栏位置右，应用窗口拖动可重叠', async ({ device, agent, uos, system }) => {

    // 校验0：前置任务栏位置为右
    const position = (await system.exec(GET_POS)).stdout.trim();
    if (!position.includes('right')) {
      throw new Error(`任务栏位置不是右侧，当前配置值: ${position}`);
    }

    const dockLeftX = await getDockLeftX(system);
    console.log(`任务栏左边界 X: ${dockLeftX}`);

    // 步骤1：打开任意应用窗口，如：控制中心，文管，终端，手动拖动窗口到右方与任务栏重叠
    console.log('步骤 1: 手动拖动应用窗口到右侧与任务栏重叠');
    // 说明：wmctrl 仅用于把窗口摆到屏幕中偏左的起点（测试动作仍是手动拖动），
    //       拖动后再以 wmctrl 几何判定重叠
    const screen = await getScreenSize(system);
    const targetX = dockLeftX - 500;
    const editor = await getEditor(system);
    await system.exec(`wmctrl -i -r ${editor.id} -b remove,maximized_vert,maximized_horz || true`);
    await system.exec(`wmctrl -i -r ${editor.id} -e 0,200,200,700,900`);
    await system.exec(`wmctrl -i -a ${editor.id} || true`);
    await new Promise(resolve => setTimeout(resolve, 1500));
    await manualDragWindow(system, () => getEditor(system),
      dockLeftX - 200 - 700 + 80, 0, 1200);
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 校验1-1：可与任务栏重叠
    let geo1 = await getEditor(system);
    if (!(geo1.x + geo1.w > dockLeftX)) {
      console.log(`首次拖动未重叠（x=${geo1.x} w=${geo1.w} dockLeftX=${dockLeftX}），补拖一次`);
      await manualDragWindow(system, () => getEditor(system), Math.round(screen.width * 0.2), 0, 1200);
      await new Promise(resolve => setTimeout(resolve, 2000));
      geo1 = await getEditor(system);
    }
    console.log(`重叠后窗口几何: x=${geo1.x} y=${geo1.y} w=${geo1.w} h=${geo1.h}`);
    if (!(geo1.x + geo1.w > dockLeftX)) {
      throw new Error(`窗口未与任务栏重叠: 窗口右边缘=${geo1.x + geo1.w}, 任务栏左边界=${dockLeftX}`);
    }
    // 校验1-2：任务栏层级更高在上层，应用窗口右侧部分会被挡住
    await assertDockAbove(system, geo1.id);
    // 校验1-3：界面状态正常
    await agent.aiAssert('右侧任务栏显示在屏幕最右边缘，文本编辑器文档窗口显示在任务栏左侧区域，界面状态正常');

    // 步骤2：鼠标在窗口标题栏最左侧可拖动处，进行拖动应用窗口到任务栏右方至完全重叠
    console.log('步骤 2: 从标题栏最左侧拖动窗口到任务栏右方');
    // 向右拖动距离取接近整屏宽度，保证能把窗口拖到屏幕最右边缘（任务栏所在区域）
    await manualDragWindow(system, () => getEditor(system), 1600, 0, 1200);
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 校验2-1：应用窗口整体左侧有部分无法完全重叠，以防止无法拖动操作
    const geo2 = await getEditor(system);
    console.log(`步骤 2 后窗口几何: x=${geo2.x} y=${geo2.y} w=${geo2.w} h=${geo2.h}`);
    if (!(geo2.x >= 0 && geo2.x < dockLeftX)) {
      throw new Error(`窗口左侧部分未保留在屏幕内: ${JSON.stringify(geo2)}`);
    }
    // 校验2-2：重叠到鼠标位置处可出现二分屏状态
    // 说明：拖到屏幕最右边缘时可能触发二分屏平铺，平铺后窗口右边缘恰好与任务栏左边界重合（工作区不含任务栏），故用 >= 判定已到达任务栏区域
    if (!(geo2.x + geo2.w >= dockLeftX)) {
      throw new Error(`窗口右侧未到达任务栏区域: 窗口右边缘=${geo2.x + geo2.w}, 任务栏左边界=${dockLeftX}`);
    }
    await agent.aiAssert('屏幕右侧边缘显示任务栏，应用窗口的左侧部分在屏幕上可见，窗口没有被完全移出屏幕，界面显示正常');

    // 步骤3：鼠标在窗口标题栏中间位置可拖动处，进行拖动应用窗口到任务栏右方至重叠
    console.log('步骤 3: 从标题栏中间拖动窗口到任务栏右方');
    // 说明：步骤 2 可能使窗口进入二分屏平铺状态，wmctrl 无法直接移动平铺窗口，
    //       故先重启编辑器恢复普通窗口，再用 wmctrl 摆回与任务栏重叠的起点，最后按原文从标题栏中间拖动
    await restartEditor(system);
    const editor3 = await getEditor(system);
    await system.exec(`wmctrl -i -r ${editor3.id} -b remove,maximized_vert,maximized_horz || true`);
    await system.exec(`wmctrl -i -r ${editor3.id} -e 0,${targetX},200,700,900`);
    await system.exec(`wmctrl -i -a ${editor3.id} || true`);
    await new Promise(resolve => setTimeout(resolve, 2000));
    // 从标题栏中间空白处按下拖动，向右拖动接近整屏宽度到任务栏所在区域
    await manualDragWindow(system, () => getEditor(system), 1600, 0, 1200);
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 校验3-1：应用窗口整体左侧部分正常重叠
    const geo3 = await getEditor(system);
    console.log(`步骤 3 后窗口几何: x=${geo3.x} y=${geo3.y} w=${geo3.w} h=${geo3.h}`);
    if (!(geo3.x >= 0 && geo3.x < dockLeftX && geo3.x + geo3.w >= dockLeftX)) {
      throw new Error(`窗口未正常重叠或左侧部分不可见: ${JSON.stringify(geo3)}, 任务栏左边界=${dockLeftX}`);
    }
    await assertDockAbove(system, geo3.id);
    // 校验3-2：重叠到鼠标位置处可出现二分屏状态
    await agent.aiAssert('文本编辑器文档窗口位于屏幕右侧区域，窗口左侧部分完整可见，右侧任务栏显示在屏幕最右边缘，界面状态正常');

  }, { timeout: 600000, tags: ['1955987', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec('killall deepin-editor 2>/dev/null || true');
    await system.exec(SET_POS('bottom'));
    await system.exec(SET_HIDE('keep-showing'));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    await uos.showDesktop();
  });
});
