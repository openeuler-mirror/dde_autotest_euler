/**
 * 用例 PMSID: 1960103
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】单开应用的图标标签右键菜单功能-强制退出
 * 用例编写人: UT005571（王艺桥）
 * 生成时间: 2026-11-26
 */

describe('1960103-【任务栏】【应用区域】【应用图标拆分】单开应用的图标标签右键菜单功能-强制退出', () => {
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

  /** 应用窗口数量，用于确认“强制退出”后窗口确实关闭 */
  const countWindows = async (system, keyword) => {
    const text = await run(system, 'wmctrl -l 2>/dev/null || true');
    return text.split('\n').filter((line) => line.includes(keyword)).length;
  };

  /** 关闭应用，保证步骤之间环境干净 */
  const closeApps = async (system) => {
    await run(system, 'pkill -x dde-file-manager 2>/dev/null; pkill -f "deepin-terminal" 2>/dev/null; true');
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

  test('1960103-【任务栏】【应用区域】【应用图标拆分】单开应用的图标标签右键菜单功能-强制退出（步骤1：已驻留应用）', async ({ agent, system, uos }) => {
    console.log('步骤1: 打开已驻留的文件管理器');
    await uos.openApp('文件管理器', { waitAfterOpen: 3000 });
    await sleep(2500);
    await agent.aiAssert('任务栏应用区域显示文件管理器的应用图标和标签文字');

    await agent.aiRightClick('任务栏上文件管理器应用图标的标签文字');
    await sleep(1500);
    await agent.aiAssert('任务栏上方弹出了应用右键菜单，菜单中可以看到“强制退出”菜单项');

    await agent.aiTap('右键菜单中的“强制退出”菜单项');
    await sleep(3000);

    const count = await countWindows(system, '文件管理器');
    if (count !== 0) {
      throw new Error(`强制退出后文件管理器窗口仍存在，窗口数 ${count}`);
    }
    await agent.aiAssert('文件管理器窗口已关闭，任务栏上仍保留文件管理器的应用图标，对应的窗口标签文字已消失');

    console.log('步骤2: 打开未驻留的终端');
    await uos.openApp('终端', { waitAfterOpen: 3000 });
    await sleep(2500);
    await agent.aiAssert('任务栏应用区域显示终端的应用图标和标签文字');

    await agent.aiRightClick('任务栏上终端应用图标的标签文字');
    await sleep(1500);
    await agent.aiAssert('任务栏上方弹出了应用右键菜单，菜单中可以看到“驻留”和“强制退出”菜单项');

    await agent.aiTap('右键菜单中的“强制退出”菜单项');
    await sleep(3000);

    const count2 = await countWindows(system, '终端');
    if (count2 !== 0) {
      throw new Error(`强制退出后终端窗口仍存在，窗口数 ${count2}`);
    }
    await agent.aiAssert('终端窗口已关闭，任务栏上终端的应用图标和标签文字都已消失');
  }, { timeout: 360000, tags: ['1960103', 'level3'] });

  afterAll(async ({ system }) => {
    console.log('清理: 关闭应用窗口并恢复“合并应用图标”开关');
    await closeApps(system);
    await writeSplit(system, originalSplit);
  });
});
