/**
 * 用例 PMSID: 1960011
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】“合并应用图标”已关闭，任务栏位置右时，多开应用图标展示效果（无标新签）
 * 生成时间: 2026-11-19
 * 用例编写人: UT001924(李鹤)
 */

describe('1960011-【任务栏】【应用区域】【应用图标拆分】“合并应用图标”已关闭，任务栏位置右时，多开应用图标展示效果（无标新签）', () => {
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
  const HTML_WIN1 = '/tmp/1960011_browser_win1.html';
  const HTML_WIN2 = '/tmp/1960011_browser_win2.html';
  const TITLE_WIN1 = 'MIDSCENE_BROWSER_1960011_1';
  const TITLE_WIN2 = 'MIDSCENE_BROWSER_1960011_2';
  const FM_DIR = '/tmp/1960011_fm';
  const DEFAULT_PINNED_ORDER = [
    'desktop/dde-file-manager',
    'desktop/deepin-app-store',
    'desktop/org.deepin.browser',
    'desktop/deepin-mail',
    'desktop/dde-calendar',
    'desktop/deepin-music',
    'desktop/deepin-editor',
    'desktop/deepin-calculator',
    'desktop/org.deepin.dde.control-center',
  ];

  let originalSplitOn = false;
  let originalDocked = [];
  let originalPosition = 'bottom';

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

  const buildRestoreDocked = (currentDocked) => {
    const restored = [...currentDocked];
    const browserItem = 'desktop/org.deepin.browser';
    if (restored.indexOf(browserItem) === -1) {
      const defaultIndex = DEFAULT_PINNED_ORDER.indexOf(browserItem);
      let insertIndex = restored.length;
      for (let index = 0; index < restored.length; index++) {
        const existingIndex = DEFAULT_PINNED_ORDER.indexOf(restored[index]);
        if (existingIndex > defaultIndex) {
          insertIndex = index;
          break;
        }
      }
      restored.splice(insertIndex, 0, browserItem);
    }
    return restored;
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

  const getBrowserItems = async (system) => getAppItems(system, 'org_2edeepin_2ebrowser');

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

  const waitActiveBrowserItem = async (system, previousActiveId, timeout = 20000) => waitFor(
    '浏览器任务栏图标进入激活状态',
    timeout,
    async () => {
      const items = await getBrowserItems(system);
      const activeItems = items.filter(item => item.isActive);
      if (activeItems.length !== 1) return null;
      if (previousActiveId && activeItems[0].id === previousActiveId) return null;
      return activeItems[0];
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
    await run(system, `killall browser 2>/dev/null || true`);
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

  const writeHtml = async (system, path, title) => {
    const content = `<html><head><title>${title}</title></head><body><h1>${title}</h1></body></html>`;
    await run(system, `printf '%s' '${content}' > '${path}'`);
  };

  const openBrowserWindow = async (system, url) => {
    await run(system, `nohup org.deepin.browser --new-window '${url}' >/tmp/1960011_browser.log 2>&1 &`);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件并准备前置条件');
    await uos.showDesktop();
    await sleep(1000);

    const splitText = await run(system, GET_SPLIT);
    originalSplitOn = /\btrue\b/.test(splitText);
    originalDocked = parseDconfigArray(await run(system, GET_DOCKED));
    originalPosition = (await run(system, GET_POSITION)).replace(/"/g, '').trim() || 'bottom';

    const desiredDocked = originalDocked.filter(item => !/browser|terminal/i.test(item));
    if (!desiredDocked.some(item => /dde-file-manager/i.test(item))) {
      desiredDocked.unshift('desktop/dde-file-manager');
    }
    if (JSON.stringify(desiredDocked) !== JSON.stringify(originalDocked)) {
      await run(system, `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k dockedElements -v '${JSON.stringify(desiredDocked)}'`);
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

  test('1960011-【任务栏】【应用区域】【应用图标拆分】“合并应用图标”已关闭，任务栏位置右时，多开应用图标展示效果（无标新签）', async ({ device, agent, uos, system }) => {
    await writeHtml(system, HTML_WIN1, TITLE_WIN1);
    await writeHtml(system, HTML_WIN2, TITLE_WIN2);
    await run(system, `rm -rf '${FM_DIR}' && mkdir -p '${FM_DIR}'`);

    let baseline = await getDockItems(system);
    await waitFor('任务栏应用区域图标稳定', 20000, async () => {
      baseline = await getDockItems(system);
      return baseline.length > 0;
    });
    const baselineBrowserItems = await getBrowserItems(system);

    console.log('步骤1: 新打开一个多开应用（浏览器），检查驻留图标下侧展示新应用图标（无标签文字）');
    await openBrowserWindow(system, `file://${HTML_WIN1}`);
    await waitWindowTitle(system, TITLE_WIN1);
    await waitActiveWindowTitle(system, TITLE_WIN1);
    const active1 = await waitActiveBrowserItem(system, baselineBrowserItems.find(item => item.isActive)?.id);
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

    console.log('步骤2: 继续打开浏览器的一个新窗口，检查应用区域最下侧展示新开窗口图标（无标签文字）');
    const beforeStep2 = await getDockItems(system);
    const active1Id = active1.id;

    await openBrowserWindow(system, `file://${HTML_WIN2}`);
    await waitWindowTitle(system, TITLE_WIN2);
    await waitActiveWindowTitle(system, TITLE_WIN2);
    await waitActiveBrowserItem(system, active1Id);
    await sleep(1500);

    const afterStep2 = await getDockItems(system);
    if (afterStep2.length !== beforeStep2.length + 1) {
      throw new Error(`步骤2 检查失败：任务栏应用图标数量异常，打开前 ${beforeStep2.length} 个，打开后 ${afterStep2.length} 个`);
    }
    const step2NewItem = afterStep2[afterStep2.length - 1];
    if (step2NewItem.h > 40) {
      throw new Error(`步骤2 检查失败：新开窗口图标展示了标签文字，高度为 ${step2NewItem.h}px`);
    }
    const step1LastItem = beforeStep2[beforeStep2.length - 1];
    if (step2NewItem.y < step1LastItem.y + step1LastItem.h) {
      throw new Error(`步骤2 检查失败：新开窗口图标未展示在应用区域最下侧，前一个最下图标下边缘 ${step1LastItem.y + step1LastItem.h}，新图标上边缘 ${step2NewItem.y}`);
    }
    await aiAssertSafe(agent, '任务栏位于屏幕右侧，任务栏应用区域最下侧又新增了一个应用窗口图标，两个应用图标均仅展示图标不展示标签文字，图标排列正常');

    console.log('步骤3: 再打开一个已驻留的多开应用（文件管理器），检查驻留图标只展示图标且下侧图标无位移');
    const beforeStep3 = await getDockItems(system);
    const fileManagerBefore = beforeStep3.find(item => item.y === baseline[0].y) || beforeStep3[0];
    if (fileManagerBefore.h > 40) {
      throw new Error(`步骤3 前置检查失败：文件管理器驻留图标已展示标签文字，高度为 ${fileManagerBefore.h}px`);
    }

    await run(system, `nohup dde-file-manager -n '${FM_DIR}' >/tmp/1960011_file_manager.log 2>&1 &`);
    await waitWindowTitle(system, '1960011_fm');
    await waitActiveWindowTitle(system, '文件管理器');
    await waitFileManagerActive(system);
    await sleep(1500);

    const afterStep3 = await getDockItems(system);
    if (afterStep3.length !== beforeStep3.length) {
      throw new Error(`步骤3 检查失败：任务栏应用图标数量异常，打开前 ${beforeStep3.length} 个，打开后 ${afterStep3.length} 个`);
    }
    const fileManagerAfter = afterStep3.find(item => item.y === fileManagerBefore.y) || afterStep3[0];
    if (fileManagerAfter.h > 40) {
      throw new Error(`步骤3 检查失败：文件管理器驻留图标展示了标签文字，高度为 ${fileManagerAfter.h}px`);
    }
    for (let index = 0; index < beforeStep3.length; index++) {
      if (afterStep3[index].y !== beforeStep3[index].y || afterStep3[index].x !== beforeStep3[index].x) {
        throw new Error(`步骤3 检查失败：第 ${index + 1} 个应用图标发生位移，前 (${beforeStep3[index].x},${beforeStep3[index].y})，后 (${afterStep3[index].x},${afterStep3[index].y})`);
      }
    }
    await aiAssertSafe(agent, '任务栏位于屏幕右侧，文件管理器驻留图标仅展示图标不展示标签文字，其余应用图标位置保持不变，图标排列正常');

    console.log('步骤1、步骤2、步骤3 检查全部通过');
  }, { timeout: 600000, tags: ['1960011', 'level2', 'smoke', 'dock'] });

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
      await run(system, `rm -f '${HTML_WIN1}' '${HTML_WIN2}' && rm -rf '${FM_DIR}'`);

      console.log('还原任务栏驻留应用（恢复浏览器驻留）');
      const restoreDocked = buildRestoreDocked(originalDocked);
      await run(system, `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k dockedElements -v '${JSON.stringify(restoreDocked)}'`);
      console.log('还原“合并应用图标”开关为开启状态');
      await run(system, SET_MERGE);
      console.log('还原任务栏位置为默认底部');
      await run(system, SET_POSITION('bottom'));
      await sleep(1000);
      await restartShell(system);
      await waitWindowSplit(system, false);
      const restoredDocked = parseDconfigArray(await run(system, GET_DOCKED));
      if (restoredDocked.indexOf('desktop/org.deepin.browser') === -1) {
        throw new Error('后置还原失败：浏览器未恢复驻留');
      }
      console.log('后置还原完成：浏览器已恢复驻留，“合并应用图标”已开启，任务栏位置为底部');
      await killTestApps(system);
    } catch (error) {
      console.log(`清理环境时出现异常: ${error.message}`);
    }
    await uos.showDesktop();
  });
});
