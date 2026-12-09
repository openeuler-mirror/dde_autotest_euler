/**
 * 用例 PMSID: 1960003
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】“合并应用图标”已关闭，多开应用图标新标签展示效果
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1960003-【任务栏】【应用区域】【应用图标拆分】“合并应用图标”已关闭，多开应用图标新标签展示效果', () => {
  const CONFIG_APP = 'org.deepin.dde.shell';
  const TASK_RESOURCE = 'org.deepin.ds.dock.taskmanager';
  const DOCK_RESOURCE = 'org.deepin.ds.dock';
  const GET_SPLIT = `dde-dconfig get -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping`;
  const SET_SPLIT = `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping -v true`;
  const SET_MERGE = `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping -v false`;
  const GET_DOCKED = `dde-dconfig get -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k dockedElements`;
  const GET_POSITION = `dde-dconfig get -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position`;
  const SET_POSITION = `dde-dconfig set -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position -v bottom`;
  const GET_WINDOW_SPLIT = `busctl --user get-property org.deepin.dde.shell /org/deepin/ds/Dock/TaskManager org.deepin.ds.Dock.TaskManager windowSplit`;
  const RESTART_SHELL = `systemctl --user restart dde-shell@DDE`;
  const DOCK_ITEMS = `python3 ${process.env.TESTCASE_DIR}midscene_dde/common/dock_items.py`;
  const DOCK_INDICATOR = `python3 ${process.env.TESTCASE_DIR}midscene_dde/common/dock_indicator.py`;
  const HTML_WIN1 = '/tmp/1960003_browser_win1.html';
  const HTML_WIN2 = '/tmp/1960003_browser_win2.html';
  const FM_DIR = '/tmp/1960003_step3';
  const TITLE_WIN1 = 'MIDSCENE_BROWSER_WIN1';
  const TITLE_WIN2 = 'MIDSCENE_BROWSER_WIN2';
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
    return data;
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

  const getActiveIndicator = async (system, item) => {
    const text = await run(system, `${DOCK_INDICATOR} ${item.x} ${item.y} ${item.w} ${item.h} 2>/dev/null`);
    const lines = text.trim().split(/\r?\n/).filter(line => line.trim().startsWith('{'));
    if (!lines.length) throw new Error(`未获取到任务栏激活横线信息: ${text}`);
    const data = JSON.parse(lines[lines.length - 1]);
    if (data.error) throw new Error(`任务栏激活横线检测失败: ${data.error}`);
    return data;
  };

  const waitActiveLine = async (system, item, description, timeout = 10000) => waitFor(
    description,
    timeout,
    async () => (await getActiveIndicator(system, item)).active_line
  );

  const assertNoActiveLine = async (system, item, description) => {
    const result = await getActiveIndicator(system, item);
    if (result.active_line) {
      throw new Error(`${description}：非激活图标下方仍检测到蓝色激活横线 (${JSON.stringify(result)})`);
    }
  };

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
    await run(system, `nohup org.deepin.browser --new-window '${url}' >/tmp/1960003_browser.log 2>&1 &`);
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
    if (originalPosition !== 'bottom') {
      await run(system, SET_POSITION);
    }
    await sleep(1000);

    await run(system, `killall browser 2>/dev/null || true`);
    await run(system, `killall dde-file-manager 2>/dev/null || true`);
    await restartShell(system);
    await waitWindowSplit(system, true);
    await run(system, `killall browser 2>/dev/null || true`);
    await run(system, `killall dde-file-manager 2>/dev/null || true`);
    await sleep(1500);
    await uos.showDesktop();
    await agent.aiAssert('任务栏位于屏幕底部并正常显示，任务栏应用区域中存在驻留应用图标');
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(1000);
  });

  test('1960003-【任务栏】【应用区域】【应用图标拆分】“合并应用图标”已关闭，多开应用图标新标签展示效果', async ({ device, agent, uos, system }) => {
    await writeHtml(system, HTML_WIN1, TITLE_WIN1);
    await writeHtml(system, HTML_WIN2, TITLE_WIN2);
    await run(system, `rm -rf '${FM_DIR}' && mkdir -p '${FM_DIR}'`);

    let baseline = await getDockItems(system);
    await waitFor('文件管理器驻留图标处于未打开状态', 20000, async () => {
      baseline = await getDockItems(system);
      return baseline.length > 0 && baseline[0].w <= 40;
    });
    const baselineBrowserItems = await getBrowserItems(system);
    const baselineLastItem = baseline[baseline.length - 1];

    console.log('步骤1: 打开浏览器第一个新窗口，检查任务栏右侧新增浏览器图标');
    await openBrowserWindow(system, `file://${HTML_WIN1}`);
    await waitWindowTitle(system, TITLE_WIN1);
    await waitActiveWindowTitle(system, TITLE_WIN1);
    const active1 = await waitActiveBrowserItem(system, baselineBrowserItems.find(item => item.isActive)?.id);
    console.log(`步骤1 激活的浏览器任务栏图标: ${active1.id}`);
    await sleep(1500);

    const afterStep1 = await getDockItems(system);
    if (afterStep1.length < baseline.length + 1) {
      throw new Error(`步骤1 检查失败：任务栏应用图标数量未增加，打开前 ${baseline.length} 个，打开后 ${afterStep1.length} 个`);
    }
    const step1LastItem = afterStep1[afterStep1.length - 1];
    if (step1LastItem.w <= 40) {
      throw new Error(`步骤1 检查失败：最右侧新增图标未展示标题文字，宽度为 ${step1LastItem.w}`);
    }
    if (step1LastItem.x < baselineLastItem.x + baselineLastItem.w) {
      throw new Error(`步骤1 检查失败：新图标未展示在驻留图标右侧，打开前最右图标右边缘 ${baselineLastItem.x + baselineLastItem.w}，新图标左边缘 ${step1LastItem.x}`);
    }
    await waitActiveLine(system, step1LastItem, '步骤1 新浏览器图标下方出现蓝色激活横线');
    const step1Indicator = await getActiveIndicator(system, step1LastItem);
    console.log(`步骤1 应用窗口打开正常，图标下方蓝色激活横线颜色: ${JSON.stringify(step1Indicator.line_color)}`);
    await agent.aiAssert('任务栏应用驻留区域最右侧新增了一个浏览器窗口图标，该图标展示图标+标题文字，任务栏图标排列正常');

    console.log('步骤2: 再次打开浏览器新窗口，检查应用图标最右侧继续新增图标');
    const beforeStep2 = await getDockItems(system);
    const step1LastDetailedItem = beforeStep2[beforeStep2.length - 1];
    const active1Id = active1.id;

    await openBrowserWindow(system, `file://${HTML_WIN2}`);
    await waitWindowTitle(system, TITLE_WIN2);
    await waitActiveWindowTitle(system, TITLE_WIN2);
    const active2 = await waitActiveBrowserItem(system, active1Id);
    console.log(`步骤2 激活的浏览器任务栏图标: ${active2.id}`);
    await sleep(1500);

    const afterStep2 = await getDockItems(system);
    if (afterStep2.length !== beforeStep2.length + 1) {
      throw new Error(`步骤2 检查失败：任务栏应用图标数量异常，打开前 ${beforeStep2.length} 个，打开后 ${afterStep2.length} 个`);
    }
    const step2LastItem = afterStep2[afterStep2.length - 1];
    if (step2LastItem.w <= 40) {
      throw new Error(`步骤2 检查失败：最右侧新增图标未展示标题文字，宽度为 ${step2LastItem.w}`);
    }
    if (step2LastItem.x < step1LastDetailedItem.x + step1LastDetailedItem.w) {
      throw new Error(`步骤2 检查失败：第二个浏览器图标未展示在第一个浏览器图标右侧，前一个图标右边缘 ${step1LastDetailedItem.x + step1LastDetailedItem.w}，新图标左边缘 ${step2LastItem.x}`);
    }
    const previousBrowserStillVisible = afterStep2.some(item => item.x === step1LastDetailedItem.x && item.w === step1LastDetailedItem.w);
    if (!previousBrowserStillVisible) {
      throw new Error('步骤2 检查失败：第一个浏览器窗口图标未继续展示在任务栏中');
    }
    await waitActiveLine(system, step2LastItem, '步骤2 新浏览器图标下方出现蓝色激活横线');
    const step2Indicator = await getActiveIndicator(system, step2LastItem);
    console.log(`步骤2 应用窗口打开正常，图标下方蓝色激活横线颜色: ${JSON.stringify(step2Indicator.line_color)}`);
    await assertNoActiveLine(system, step1LastDetailedItem, '步骤2 第一个浏览器图标');
    await agent.aiAssert('任务栏应用区域最右侧又新增了一个浏览器窗口图标，两个浏览器图标均展示图标+标题文字，任务栏图标排列正常');

    console.log('步骤3: 打开驻留的文件管理器应用，检查驻留图标更新及右侧图标整体右移');
    const beforeStep3 = await getDockItems(system);
    const firstBefore = beforeStep3[0];
    if (firstBefore.w > 40) {
      throw new Error(`步骤3 前置检查失败：文件管理器驻留图标已处于展开状态，宽度为 ${firstBefore.w}`);
    }

    await run(system, `nohup dde-file-manager -n '${FM_DIR}' >/tmp/1960003_file_manager.log 2>&1 &`);
    await waitWindowTitle(system, '1960003_step3');
    await waitActiveWindowTitle(system, '文件管理器');
    await waitFor('文件管理器任务栏图标进入激活状态', 20000, async () => {
      const items = await getFileManagerItems(system);
      return items.some(item => item.isActive);
    });
    await waitFor('文件管理器驻留图标展开标题文字', 20000, async () => {
      const items = await getDockItems(system);
      return items.length > 0 && items[0].w >= firstBefore.w + 40;
    });
    await sleep(1500);

    const afterStep3 = await getDockItems(system);
    const firstAfter = afterStep3[0];
    const shift = firstAfter.w - firstBefore.w;
    if (shift < 40) {
      throw new Error(`步骤3 检查失败：驻留文件管理器图标未更新为图标+标题文字，宽度变化 ${shift}px`);
    }
    if (afterStep3.length !== beforeStep3.length) {
      throw new Error(`步骤3 检查失败：任务栏应用图标数量异常，打开前 ${beforeStep3.length} 个，打开后 ${afterStep3.length} 个`);
    }
    for (let index = 1; index < beforeStep3.length; index++) {
      if (afterStep3[index].x < beforeStep3[index].x + Math.min(shift, 20)) {
        throw new Error(`步骤3 检查失败：第 ${index + 1} 个应用图标未整体右移，移动前 x=${beforeStep3[index].x}，移动后 x=${afterStep3[index].x}`);
      }
    }
    await waitActiveLine(system, firstAfter, '步骤3 文件管理器图标下方出现蓝色激活横线');
    const step3Indicator = await getActiveIndicator(system, firstAfter);
    console.log(`步骤3 应用窗口打开正常，图标下方蓝色激活横线颜色: ${JSON.stringify(step3Indicator.line_color)}`);
    if (afterStep3.length > 1) {
      await assertNoActiveLine(system, afterStep3[1], '步骤3 右侧非激活图标');
    }
    await agent.aiAssert('任务栏左侧第一个驻留的文件管理器图标已更新为图标+标题文字展示，其右侧的应用图标整体向右移动，排列正常');

    console.log('步骤1、步骤2、步骤3 检查全部通过');
  }, { timeout: 600000, tags: ['1960003', 'level2', 'smoke', 'dock'] });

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

      console.log('还原任务栏驻留应用（恢复浏览器驻留，终端默认不驻留）');
      const restoreDocked = buildRestoreDocked(originalDocked);
      await run(system, `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k dockedElements -v '${JSON.stringify(restoreDocked)}'`);
      console.log('还原“合并应用图标”开关为开启状态');
      await run(system, SET_MERGE);
      console.log('还原任务栏位置为默认底部');
      await run(system, SET_POSITION);
      await sleep(1000);
      await restartShell(system);
      await waitWindowSplit(system, false);
      const restoredDocked = parseDconfigArray(await run(system, GET_DOCKED));
      if (restoredDocked.indexOf('desktop/org.deepin.browser') === -1) {
        throw new Error('后置还原失败：浏览器未恢复驻留');
      }
      console.log('后置还原完成：浏览器已恢复驻留，终端保持默认不驻留，“合并应用图标”已开启，任务栏位置为底部');
      await killTestApps(system);
    } catch (error) {
      console.log(`清理环境时出现异常: ${error.message}`);
    }
    await uos.showDesktop();
  });
});
