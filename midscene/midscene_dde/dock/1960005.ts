/**
 * 用例 PMSID: 1960005
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】“合并应用图标”已关闭，任务栏位置右时，单开应用图标展示效果（无标新签）
 * 生成时间: 2026-11-19
 * 用例编写人: UT001924(李鹤)
 */

describe('1960005-【任务栏】【应用区域】【应用图标拆分】“合并应用图标”已关闭，任务栏位置右时，单开应用图标展示效果（无标新签）', () => {
  const CONFIG_APP = 'org.deepin.dde.shell';
  const TASK_RESOURCE = 'org.deepin.ds.dock.taskmanager';
  const DOCK_RESOURCE = 'org.deepin.ds.dock';
  const GET_SPLIT = `dde-dconfig get -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping`;
  const SET_SPLIT = `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping -v true`;
  const SET_MERGE = `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping -v false`;
  const GET_DOCKED = `dde-dconfig get -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k dockedElements`;
  const GET_POSITION = `dde-dconfig get -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position`;
  const SET_POSITION = (pos) => `dde-dconfig set -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position -v ${pos}`;
  const GET_WINDOW_SPLIT = `busctl --user get-property org.deepin.dde.shell /org/deepin/ds/Dock/TaskManager org.deepin.ds.Dock.TaskManager windowSplit`;
  const RESTART_SHELL = `systemctl --user restart dde-shell@DDE`;
  const DOCK_ITEMS = `python3 ${process.env.TESTCASE_DIR}midscene_dde/common/dock_items.py`;

  const POSITION = 'right';
  const VERTICAL = true;
  const SYS_MON_CMD = 'deepin-system-monitor';
  const SYS_MON_TITLE = '系统监视器';
  const SYS_MON_FRAGMENT = 'deepin_2dsystem_2dmonitor';
  const FM_DIR = '/tmp/1960005_fm';

  let originalSplitOn = false;
  let originalDocked = [];
  let originalPosition = 'bottom';
  let dockedChanged = false;

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  const commandOutput = (result) => {
    if (result === undefined || result === null) return '';
    if (typeof result === 'string') return result;
    if (result.stdout !== undefined) return String(result.stdout);
    if (result.output !== undefined) return String(result.output);
    return String(result);
  };

  const run = async (system, command) => commandOutput(await system.exec(command));

  const aiAssertSafe = async (agent, desc, retries = 2) => {
    let lastError = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        await agent.aiAssert(desc);
        return;
      } catch (error) {
        lastError = error;
        console.log(`AI断言失败，${attempt + 1}/${retries + 1} 次尝试: ${desc.slice(0, 40)} (${error.message})`);
        if (attempt < retries) await sleep(2500);
      }
    }
    throw lastError;
  };

  const waitFor = async (description, timeout, check, interval = 800) => {
    const start = Date.now();
    let lastError = null;
    while (Date.now() - start < timeout) {
      try {
        const result = await check();
        if (result) return result;
      } catch (error) {
        lastError = error;
      }
      await sleep(interval);
    }
    throw new Error(`等待超时: ${description}${lastError ? ` (${lastError.message})` : ''}`);
  };

  const parseDconfigArray = (text) => {
    const matched = String(text).match(/\[[\s\S]*\]/);
    if (!matched) throw new Error(`无法解析任务栏驻留配置: ${text}`);
    return JSON.parse(matched[0]);
  };

  const getDockItems = async (system) => {
    const text = await run(system, `${DOCK_ITEMS} 2>/dev/null`);
    const lines = text.trim().split(/\r?\n/).filter(line => line.trim().startsWith('[') || line.trim().startsWith('{'));
    if (!lines.length) throw new Error(`未获取到任务栏应用区域图标信息: ${text}`);
    const data = JSON.parse(lines[lines.length - 1]);
    if (!Array.isArray(data)) throw new Error(`任务栏应用区域图标信息异常: ${JSON.stringify(data)}`);
    if (VERTICAL) {
      return data.sort((a, b) => a.y - b.y || a.x - b.x);
    }
    return data.sort((a, b) => a.x - b.x || a.y - b.y);
  };

  const getAppItemPaths = async (system) => {
    const tree = await run(system, `busctl --user tree org.deepin.dde.shell 2>/dev/null || true`);
    const paths = new Set();
    const pattern = /\/org\/deepin\/ds\/Dock\/TaskManager\/Item\/AppItem\/[A-Za-z0-9_]+/g;
    let matched = pattern.exec(tree);
    while (matched) {
      paths.add(matched[0]);
      matched = pattern.exec(tree);
    }
    return Array.from(paths).map(path => String(path));
  };

  const getItemProperty = async (system, path, property) => run(
    system,
    `busctl --user --no-pager get-property org.deepin.dde.shell '${path}' org.deepin.ds.Dock.TaskManager.Item ${property} 2>/dev/null || true`
  );

  const getAppItems = async (system, pathFragment) => {
    const paths = (await getAppItemPaths(system)).filter(path => path.includes(pathFragment));
    const items = [];
    for (const path of paths) {
      const idText = await getItemProperty(system, path, 'id');
      const idMatched = idText.match(/"([^"]*)"/);
      if (!idMatched) continue;
      const activeText = await getItemProperty(system, path, 'isActive');
      const dockedText = await getItemProperty(system, path, 'isDocked');
      items.push({
        path,
        id: idMatched[1],
        isActive: /\btrue\b/.test(activeText),
        isDocked: /\btrue\b/.test(dockedText),
      });
    }
    return items;
  };

  const getSystemMonitorItems = async (system) => getAppItems(system, SYS_MON_FRAGMENT);

  const getFileManagerItems = async (system) => getAppItems(system, 'dde_2dfile_2dmanager');

  const waitWindowTitle = async (system, title, timeout = 30000) => waitFor(
    `窗口出现: ${title}`,
    timeout,
    async () => (await run(system, `wmctrl -l 2>/dev/null || true`)).includes(title)
  );

  const waitActiveWindowTitle = async (system, title, timeout = 15000) => waitFor(
    `窗口激活: ${title}`,
    timeout,
    async () => (await run(system, `xdotool getactivewindow getwindowname 2>/dev/null || true`)).includes(title)
  );

  const waitSystemMonitorActive = async (system, timeout = 20000) => waitFor(
    '系统监视器任务栏图标进入激活状态',
    timeout,
    async () => {
      const items = await getSystemMonitorItems(system);
      return items.some(item => item.isActive);
    }
  );

  const waitFileManagerActive = async (system, timeout = 20000) => waitFor(
    '文件管理器任务栏图标进入激活状态',
    timeout,
    async () => {
      const items = await getFileManagerItems(system);
      return items.some(item => item.isActive);
    }
  );

  const killTestApps = async (system) => {
    await run(system, `pkill -9 -f '[d]eepin-system-monitor' 2>/dev/null || true`);
    await run(system, `killall dde-file-manager 2>/dev/null || true`);
    await sleep(1500);
  };

  const waitWindowSplit = async (system, expected) => waitFor(
    `任务栏拆分状态恢复为 ${expected}`,
    30000,
    async () => new RegExp(`\\b${expected}\\b`).test(await run(system, `${GET_WINDOW_SPLIT} 2>/dev/null || true`))
  );

  const restartShell = async (system) => {
    await run(system, `${RESTART_SHELL} 2>/dev/null || true`);
    await sleep(3000);
    await waitFor('任务栏服务重新启动', 40000, async () => {
      const items = await getDockItems(system).catch(() => []);
      return items.length > 0;
    });
  };

  const openSystemMonitor = async (system) => {
    await run(system, `nohup ${SYS_MON_CMD} >/tmp/1960005_sysmon.log 2>&1 &`);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件并准备前置条件');
    await uos.showDesktop();
    await sleep(1000);

    const splitText = await run(system, GET_SPLIT);
    originalSplitOn = /\btrue\b/.test(splitText);
    originalDocked = parseDconfigArray(await run(system, GET_DOCKED));
    originalPosition = (await run(system, GET_POSITION)).replace(/"/g, '').trim() || 'bottom';

    // 确保文件管理器驻留（作为步骤2的"已驻留应用"），系统监视器天然不驻留，作为步骤1的"新应用"
    const desiredDocked = [...originalDocked];
    if (!desiredDocked.some(item => /dde-file-manager/i.test(item))) {
      desiredDocked.unshift('desktop/dde-file-manager');
    }
    if (JSON.stringify(desiredDocked) !== JSON.stringify(originalDocked)) {
      await run(system, `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k dockedElements -v '${JSON.stringify(desiredDocked)}'`);
      dockedChanged = true;
    }
    if (!originalSplitOn) {
      await run(system, SET_SPLIT);
    }
    if (originalPosition !== POSITION) {
      await run(system, SET_POSITION(POSITION));
    }
    await sleep(1000);

    const posAfter = (await run(system, GET_POSITION)).replace(/"/g, '').trim();
    if (posAfter !== POSITION) {
      throw new Error(`任务栏位置设置失败，期望 ${POSITION}，实际 ${posAfter}`);
    }

    await killTestApps(system);
    await restartShell(system);
    await waitWindowSplit(system, true);
    await killTestApps(system);
    await sleep(1500);
    await uos.showDesktop();
    await aiAssertSafe(agent, `任务栏位于屏幕右侧并正常显示，任务栏应用区域存在驻留应用图标`);
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(1000);
  });

  test('1960005-【任务栏】【应用区域】【应用图标拆分】“合并应用图标”已关闭，任务栏位置右时，单开应用图标展示效果（无标新签）', async ({ device, agent, uos, system }) => {
    await run(system, `rm -rf '${FM_DIR}' && mkdir -p '${FM_DIR}'`);

    let baseline = await getDockItems(system);
    await waitFor('任务栏应用区域图标稳定', 20000, async () => {
      baseline = await getDockItems(system);
      return baseline.length > 0;
    });

    console.log('步骤1: 打开一个新应用（系统监视器，未驻留），检查任务栏驻留图标下侧展示新应用图标（无标签文字）');
    await openSystemMonitor(system);
    await waitWindowTitle(system, SYS_MON_TITLE);
    await waitActiveWindowTitle(system, SYS_MON_TITLE);
    await waitSystemMonitorActive(system);
    await sleep(1500);

    const afterStep1 = await getDockItems(system);
    if (afterStep1.length !== baseline.length + 1) {
      throw new Error(`步骤1 检查失败：任务栏应用图标数量未增加，打开前 ${baseline.length} 个，打开后 ${afterStep1.length} 个`);
    }
    const step1NewItem = afterStep1[afterStep1.length - 1];
    if (step1NewItem.h > 40) {
      throw new Error(`步骤1 检查失败：新应用图标展示了标签文字，高度为 ${step1NewItem.h}px`);
    }
    const baselineLastItem = baseline[baseline.length - 1];
    if (step1NewItem.y < baselineLastItem.y + baselineLastItem.h) {
      throw new Error(`步骤1 检查失败：新应用图标未展示在驻留图标下侧，打开前最下图标下边缘 ${baselineLastItem.y + baselineLastItem.h}，新图标上边缘 ${step1NewItem.y}`);
    }
    await aiAssertSafe(agent, '任务栏位于屏幕右侧，任务栏应用区域最下侧新增了一个应用图标，该图标仅展示图标不展示标签文字，图标排列正常');

    console.log('步骤2: 继续打开一个已驻留的应用（文件管理器），检查对应驻留图标只展示图标且下侧图标无位移');
    const beforeStep2 = await getDockItems(system);
    const fileManagerBefore = beforeStep2.find(item => item.y === baseline[0].y) || beforeStep2[0];
    if (fileManagerBefore.h > 40) {
      throw new Error(`步骤2 前置检查失败：文件管理器驻留图标已展示标签文字，高度为 ${fileManagerBefore.h}px`);
    }

    await run(system, `nohup dde-file-manager -n '${FM_DIR}' >/tmp/1960005_file_manager.log 2>&1 &`);
    await waitWindowTitle(system, '1960005_fm');
    await waitActiveWindowTitle(system, '文件管理器');
    await waitFileManagerActive(system);
    await sleep(1500);

    const afterStep2 = await getDockItems(system);
    if (afterStep2.length !== beforeStep2.length) {
      throw new Error(`步骤2 检查失败：任务栏应用图标数量异常，打开前 ${beforeStep2.length} 个，打开后 ${afterStep2.length} 个`);
    }
    const fileManagerAfter = afterStep2.find(item => item.y === fileManagerBefore.y) || afterStep2[0];
    if (fileManagerAfter.h > 40) {
      throw new Error(`步骤2 检查失败：文件管理器驻留图标展示了标签文字，高度为 ${fileManagerAfter.h}px`);
    }
    for (let index = 0; index < beforeStep2.length; index++) {
      if (afterStep2[index].y !== beforeStep2[index].y || afterStep2[index].x !== beforeStep2[index].x) {
        throw new Error(`步骤2 检查失败：第 ${index + 1} 个应用图标发生位移，前 (${beforeStep2[index].x},${beforeStep2[index].y})，后 (${afterStep2[index].x},${afterStep2[index].y})`);
      }
    }
    await aiAssertSafe(agent, '任务栏位于屏幕右侧，文件管理器驻留图标仅展示图标不展示标签文字，其余应用图标位置保持不变，图标排列正常');

    console.log('步骤1、步骤2 检查全部通过');
  }, { timeout: 600000, tags: ['1960005', 'level2', 'smoke', 'dock'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await killTestApps(system);
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件并恢复环境');
    await device.pressKey('ESC');
    try {
      await killTestApps(system);
      await run(system, `rm -rf '${FM_DIR}'`);

      if (dockedChanged) {
        console.log('还原任务栏驻留应用');
        await run(system, `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k dockedElements -v '${JSON.stringify(originalDocked)}'`);
      }
      console.log('还原“合并应用图标”开关为开启状态');
      await run(system, SET_MERGE);
      console.log('还原任务栏位置为默认底部');
      await run(system, SET_POSITION('bottom'));
      await sleep(1000);
      await restartShell(system);
      await waitWindowSplit(system, false);
      console.log('后置还原完成：“合并应用图标”已开启，任务栏位置为底部');
      await killTestApps(system);
    } catch (error) {
      console.log(`清理环境时出现异常: ${error.message}`);
    }
    await uos.showDesktop();
  });
});
