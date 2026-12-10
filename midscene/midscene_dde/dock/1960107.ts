/**
 * 用例 PMSID: 1960107
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】单开应用的图标标签右键菜单功能-关闭当前窗口
 * 用例编写人: UT005571（王艺桥）
 * 生成时间: 2026-11-26
 */

describe('1960107-【任务栏】【应用区域】【应用图标拆分】单开应用的图标标签右键菜单功能-关闭当前窗口', () => {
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

  /** 用 aiQuery 精确定位"关闭当前窗口"项中心并确定性点击，避免 aiTap 误点相邻菜单项（如"驻留"） */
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

  test('1960107-【任务栏】【应用区域】【应用图标拆分】单开应用的图标标签右键菜单功能-关闭当前窗口（步骤1：已驻留应用）', async ({ agent, system, uos }) => {
    console.log('步骤1: 打开已驻留的文件管理器');
    await uos.openApp('文件管理器', { waitAfterOpen: 3000 });
    await sleep(2500);
    await agent.aiAssert('任务栏应用区域显示文件管理器的应用图标和标签文字');

    await agent.aiRightClick('任务栏上文件管理器应用图标的标签文字');
    await sleep(1500);
    await agent.aiAssert('任务栏上方弹出了应用右键菜单，菜单中可以看到“关闭当前窗口”菜单项');

    await agent.aiTap('右键菜单中的“关闭当前窗口”菜单项');
    await sleep(3000);

    const after = await countWindows(system, '文件管理器');
    if (after !== 0) {
      throw new Error(`关闭后文件管理器窗口仍存在，窗口数 ${after}`);
    }
    await agent.aiAssert('文件管理器窗口已正常退出，任务栏上仍保留文件管理器的应用图标，对应的窗口标签文字已消失');

    console.log('步骤2: 打开未驻留的终端');
    // 直接拉起终端保证恰好 1 个窗口：经启动器 uos.openApp('终端') 会拉起多个终端条目，
    // "关闭当前窗口"只关一个，导致残留窗口、断言"窗口数 0"失败
    await run(system, 'nohup deepin-terminal >/dev/null 2>&1 &');
    await sleep(4000);
    await agent.aiAssert('任务栏应用区域显示终端的应用图标和标签文字');

    // 用 aiQuery 定位"关闭当前窗口"后确定性点击，并校验窗口数；未生效则重新右键再点（最多 3 次）
    let after2 = -1;
    for (let attempt = 0; attempt < 3 && after2 !== 0; attempt++) {
      await agent.aiRightClick('任务栏上终端应用图标的标签文字');
      await sleep(1500);
      await agent.aiAssert('任务栏上方弹出了应用右键菜单，菜单中可以看到“关闭当前窗口”菜单项');
      await clickCloseCurrentWindow(agent, system);
      await sleep(3000);
      after2 = await countWindows(system, '终端');
      if (after2 !== 0) {
        console.log(`第 ${attempt + 1} 次点击"关闭当前窗口"后终端窗口数 ${after2}，重新右键重试`);
        await run(system, 'DISPLAY=:0 xdotool key Escape');
        await sleep(1000);
      }
    }
    if (after2 !== 0) {
      throw new Error(`关闭后终端窗口仍存在，窗口数 ${after2}`);
    }
    await agent.aiAssert('终端窗口已正常退出，任务栏上终端的应用图标和标签文字都已消失');
  }, { timeout: 360000, tags: ['1960107', 'level3'] });

  afterAll(async ({ system }) => {
    console.log('清理: 关闭应用窗口并恢复“合并应用图标”开关');
    await closeApps(system);
    await writeSplit(system, originalSplit);
  });
});
