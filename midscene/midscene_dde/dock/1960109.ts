/**
 * 用例 PMSID: 1960109
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】多开应用的图标标签右键菜单功能-关闭当前窗口
 * 用例编写人: UT005571（王艺桥）
 * 生成时间: 2026-11-26
 */

describe('1960109-【任务栏】【应用区域】【应用图标拆分】多开应用的图标标签右键菜单功能-关闭当前窗口', () => {
  const CONFIG_APP = 'org.deepin.dde.shell';
  const TASK_RESOURCE = 'org.deepin.ds.dock.taskmanager';
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /** 执行命令并返回标准输出 */
  const run = async (system, command) => {
    const result = await system.exec(command);
    return typeof result === 'string' ? result : String(result?.stdout ?? '');
  };

  /** 应用图标拆分开关：true 表示“合并应用图标”关闭，每个窗口单独一个标签 */
  const readSplit = (system) => run(system, `dde-dconfig get -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping`);
  const writeSplit = (system, value) => run(system, `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping -v ${value}`);

  /** 应用窗口数量，用于确认窗口是否已关闭 */
  const countWindows = async (system, keyword) => {
    const text = await run(system, 'wmctrl -l 2>/dev/null || true');
    return text.split('\n').filter((line) => line.includes(keyword)).length;
  };

  /** 用 aiQuery 精确定位"关闭当前窗口"项中心并确定性点击，避免 aiTap 误点相邻菜单项 */
  const clickCloseCurrentWindow = async (agent, system) => {
    const posStr = String(await agent.aiQuery('当前右键菜单中"关闭当前窗口"这一项的中心位置，返回归一化坐标（宽高均归一化到0-1000），仅输出 x=<数字> y=<数字>，不要输出其他内容'));
    const mx = (posStr.match(/x\s*=\s*(\d+(?:\.\d+)?)/i) || [])[1];
    const my = (posStr.match(/y\s*=\s*(\d+(?:\.\d+)?)/i) || [])[1];
    if (!mx || !my) {
      throw new Error(`aiQuery 返回的"关闭当前窗口"坐标无法解析: ${posStr}`);
    }
    const dim = (await run(system, 'xdotool getdisplaygeometry')).trim().split(/\s+/);
    const px = Math.round(Number(mx) / 1000 * (Number(dim[0]) || 1920));
    const py = Math.round(Number(my) / 1000 * (Number(dim[1]) || 1080));
    await run(system, `DISPLAY=:0 xdotool mousemove ${px} ${py} && sleep 0.4 && DISPLAY=:0 xdotool click 1`);
  };

  /** 打开两个文件管理器窗口，形成“多开”场景 */
  const openFileManagerTwice = async (system) => {
    await run(system, 'nohup dde-file-manager -n >/dev/null 2>&1 &');
    await sleep(3000);
    await run(system, 'nohup dde-file-manager -n >/dev/null 2>&1 &');
    await sleep(3000);
  };

  /** 打开两个终端窗口，形成“新多开应用”场景 */
  const openTerminalTwice = async (system) => {
    await run(system, 'nohup deepin-terminal >/dev/null 2>&1 &');
    await sleep(3000);
    await run(system, 'nohup deepin-terminal >/dev/null 2>&1 &');
    await sleep(3000);
  };

  /** 关闭应用，保证步骤之间环境干净 */
  const closeApps = async (system) => {
    await run(system, 'pkill -f "dde-file-manager" 2>/dev/null; pkill -f "deepin-terminal" 2>/dev/null; true');
    await sleep(1500);
  };

  let originalSplit = 'false';

  beforeAll(async ({ system, uos }) => {
    console.log('前置: 关闭“合并应用图标”开关，任务栏位于底部');
    originalSplit = (await readSplit(system)).trim() || 'false';
    await writeSplit(system, 'true');
    await sleep(2000);
    await closeApps(system);
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    await device.pressKey('Escape');
    await sleep(800);
  });

  test('1960109-【任务栏】【应用区域】【应用图标拆分】多开应用的图标标签右键菜单功能-关闭当前窗口（步骤1-2：已驻留多开应用）', async ({ agent, system, uos }) => {
    console.log('步骤1: 打开已驻留的文件管理器两个窗口，右键其中一个关闭当前窗口');
    await openFileManagerTwice(system);
    const before = await countWindows(system, '文件管理器');
    if (before < 2) {
      throw new Error(`文件管理器多开窗口未打开，当前窗口数 ${before}`);
    }
    await agent.aiAssert('任务栏应用区域显示文件管理器的两个窗口标签文字，多开窗口分别展示');

    await agent.aiRightClick('任务栏上文件管理器其中一个窗口的图标标签文字');
    await sleep(1500);
    await agent.aiAssert('任务栏上方弹出了应用右键菜单，菜单中可以看到“关闭当前窗口”菜单项');
    await clickCloseCurrentWindow(agent, system);
    await sleep(3000);

    const after = await countWindows(system, '文件管理器');
    if (after !== 1) {
      throw new Error(`关闭当前窗口后文件管理器窗口数应为 1，实际 ${after}`);
    }
    await agent.aiAssert('任务栏上显示文件管理器的应用图标和一个窗口标签文字，屏幕上显示一个文件管理器窗口');

    // 步骤2: 继续右键点击剩余窗口的图标标签（非最左侧固定驻留图标），再点击关闭当前窗口，该窗口也关闭，仅剩驻留图标
    console.log('步骤2: 继续右键剩余文件管理器窗口，关闭当前窗口');
    let fmClosed = false;
    for (let attempt = 0; attempt < 3 && !fmClosed; attempt++) {
      await agent.aiRightClick('任务栏上文件管理器正在打开的窗口标签文字（显示窗口标题的那个标签，不是最左侧没有标题的固定驻留图标）');
      await sleep(1500);
      const menuOk = await agent.aiBoolean('当前右键菜单中能看到"关闭当前窗口"菜单项');
      if (!menuOk) {
        console.log(`第 ${attempt + 1} 次右键未弹出窗口菜单，重试`);
        await run(system, 'DISPLAY=:0 xdotool key Escape');
        await sleep(1000);
        continue;
      }
      await clickCloseCurrentWindow(agent, system);
      await sleep(3000);
      fmClosed = (await countWindows(system, '文件管理器')) === 0;
    }
    if (!fmClosed) {
      throw new Error('再次关闭当前窗口后文件管理器窗口数应为 0');
    }
    await agent.aiAssert('文件管理器所有窗口已关闭，任务栏上只剩最左侧的驻留应用图标，窗口标签文字已全部消失');

    console.log('步骤3: 打开终端的两个窗口，右键其中一个关闭当前窗口');
    await openTerminalTwice(system);
    const before2 = await countWindows(system, '终端');
    if (before2 < 2) {
      throw new Error(`终端多开窗口未打开，当前窗口数 ${before2}`);
    }
    await agent.aiAssert('任务栏应用区域显示终端的两个窗口标签文字，多开窗口分别展示');

    await agent.aiRightClick('任务栏上终端其中一个窗口的图标标签文字');
    await sleep(1500);
    await agent.aiAssert('任务栏上方弹出了应用右键菜单，菜单中可以看到“关闭当前窗口”菜单项');
    await clickCloseCurrentWindow(agent, system);
    await sleep(3000);

    // 只关闭被右键的那个终端窗口，另一个窗口继续保留
    const after2 = await countWindows(system, '终端');
    if (after2 !== 1) {
      throw new Error(`关闭当前窗口后终端窗口数应为 1，实际 ${after2}`);
    }
    await agent.aiAssert('任务栏上显示终端的应用图标和一个窗口标签文字，屏幕上显示一个终端窗口');

    // 步骤4: 继续右键点击剩余终端窗口，再关闭当前窗口，整体图标标签消失
    console.log('步骤4: 继续右键剩余终端窗口，关闭当前窗口');
    let termClosed = false;
    for (let attempt = 0; attempt < 3 && !termClosed; attempt++) {
      await agent.aiRightClick('任务栏上终端正在打开的窗口标签文字（显示窗口标题的那个标签）');
      await sleep(1500);
      const menuOk = await agent.aiBoolean('当前右键菜单中能看到"关闭当前窗口"菜单项');
      if (!menuOk) {
        console.log(`第 ${attempt + 1} 次右键未弹出窗口菜单，重试`);
        await run(system, 'DISPLAY=:0 xdotool key Escape');
        await sleep(1000);
        continue;
      }
      await clickCloseCurrentWindow(agent, system);
      await sleep(3000);
      termClosed = (await countWindows(system, '终端')) === 0;
    }
    if (!termClosed) {
      throw new Error('再次关闭当前窗口后终端窗口数应为 0');
    }
    await agent.aiAssert('终端所有窗口已关闭，任务栏上终端的应用图标和窗口标签文字都已消失');
  }, { timeout: 360000, tags: ['1960109', 'level3'] });

  afterAll(async ({ system }) => {
    console.log('清理: 关闭应用窗口并恢复“合并应用图标”开关');
    await closeApps(system);
    await writeSplit(system, originalSplit);
  });
});
