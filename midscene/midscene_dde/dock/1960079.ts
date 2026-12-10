/**
 * 用例 PMSID: 1960079
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】浅色外观，打开应用标签激活状态
 * 生成时间: 2026-11-16
 * 用例编写人: UT001924(李鹤)
 *
 * 说明：
 * - 用例原文断言图标下方的标记为短横线「_」（活动色 / 黑色），非圆点；脚本按短横线断言。
 * - 观察标记颜色前将任务栏高度拉高（Dock_Size=60），使短横线及颜色更清晰。
 * - 标记颜色通过像素采样确定性判定（common/dock_indicator_color.py）：
 *   blue=活动色、dark=黑色（浅色主题非激活打开应用）、light=白色（深色主题非激活打开应用）。
 */

const CONFIG_APP = 'org.deepin.dde.shell';
const DOCK_RESOURCE = 'org.deepin.ds.dock';
const TASK_RESOURCE = 'org.deepin.ds.dock.taskmanager';
const INDICATOR_CMD = `python3 ${process.env.TESTCASE_DIR}midscene_dde/common/dock_indicator_color.py`;
const THEME = 'bloom.light';
const NON_ACTIVE_DASH = 'dark';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const commandOutput = (result) => {
  if (result === undefined || result === null) return '';
  if (typeof result === 'string') return result;
  if (result.stdout !== undefined) return String(result.stdout);
  return String(result);
};

const run = async (system, command) => commandOutput(await system.exec(command));

const getConfig = (system, resource, key) =>
  run(system, `dde-dconfig get -a ${CONFIG_APP} -r ${resource} -k ${key}`);

const setConfig = (system, resource, key, value) =>
  run(system, `dde-dconfig set -a ${CONFIG_APP} -r ${resource} -k ${key} -v ${value}`);

const cleanValue = (s) => (s || '').trim().replace(/^"|"$/g, '').trim();

const getGlobalTheme = async (system) =>
  cleanValue((await run(system, `busctl --user get-property org.deepin.dde.Appearance1 /org/deepin/dde/Appearance1 org.deepin.dde.Appearance1 GlobalTheme`)).replace(/^s\s*/, ''));

const setGlobalTheme = async (system, theme) =>
  run(system, `busctl --user call org.deepin.dde.Appearance1 /org/deepin/dde/Appearance1 org.deepin.dde.Appearance1 Set ss "GlobalTheme" "${theme}"`);

const restartShell = async (system) => {
  await run(system, 'systemctl --user restart dde-shell@DDE 2>/dev/null || true');
  await sleep(12000);
};

const getIndicatorItems = async (system) => {
  const text = (await run(system, INDICATOR_CMD)).trim();
  const lines = text.split(/\r?\n/).filter((line) => line.trim().startsWith('[') || line.trim().startsWith('{'));
  if (!lines.length) throw new Error(`未获取到任务栏图标标记信息: ${text}`);
  const data = JSON.parse(lines[lines.length - 1]);
  if (!Array.isArray(data)) throw new Error(`任务栏图标标记信息异常: ${text}`);
  return data;
};

const waitIndicator = async (system, expectedNonActive, timeoutMs = 30000) => {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    const items = await getIndicatorItems(system);
    last = items;
    const blue = items.filter((item) => item.dash === 'blue');
    const nonActive = items.filter((item) => item.dash === NON_ACTIVE_DASH);
    if (blue.length === 1 && nonActive.length === expectedNonActive) {
      return { blue, nonActive, items };
    }
    await sleep(1000);
  }
  throw new Error(
    `任务栏激活标记断言超时：期望 1 个活动色(blue)短横线 + ${expectedNonActive} 个黑色(${NON_ACTIVE_DASH})短横线，实际 ${JSON.stringify(last)}`
  );
};

describe('1960079-【任务栏】【应用区域】【应用图标拆分】浅色外观，打开应用标签激活状态', () => {
  let originalTheme = 'bloom';
  let originalDockSize = '49';
  let originalSplit = 'disabled';
  let originalGrouping = 'false';

  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件并准备前置条件');
    await uos.showDesktop();
    await run(system, 'killall dde-control-center 2>/dev/null || true');
    await run(system, 'killall dde-file-manager dde-calendar deepin-terminal 2>/dev/null || true');

    originalTheme = (await getGlobalTheme(system)) || 'bloom';
    originalDockSize = cleanValue(await getConfig(system, DOCK_RESOURCE, 'Dock_Size')) || '49';
    originalSplit = cleanValue(await getConfig(system, TASK_RESOURCE, 'Window_Split')) || 'disabled';
    originalGrouping = cleanValue(await getConfig(system, TASK_RESOURCE, 'noTaskGrouping')) || 'false';

    console.log(`前置: 设置浅色外观(${THEME})并关闭合并应用图标(应用图标拆分)`);
    await setGlobalTheme(system, THEME);
    await setConfig(system, TASK_RESOURCE, 'Window_Split', 'enabled');
    await setConfig(system, TASK_RESOURCE, 'noTaskGrouping', 'true');
    await restartShell(system);
    await uos.showDesktop();
    await sleep(1000);
    // 观察标记颜色前拉高任务栏，使短横线及颜色更清晰
    await setConfig(system, DOCK_RESOURCE, 'Dock_Size', '60');
    await sleep(2000);
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await sleep(500);
  });

  test('1960079-【任务栏】【应用区域】【应用图标拆分】浅色外观，打开应用标签激活状态', async ({ device, agent, uos, system }) => {
    // 步骤1: 依次打开多个应用，检查图标标签状态
    console.log('步骤1: 依次打开多个应用（文件管理器、日历）');
    await uos.openApp('文件管理器', { waitAfterOpen: 3000 });
    await sleep(2000);
    await uos.openApp('日历', { waitAfterOpen: 3000 });
    await sleep(2000);
    const step1 = await waitIndicator(system, 1);
    console.log(`步骤1验证完成：激活图标 1 个(blue)，非激活打开应用 1 个(${NON_ACTIVE_DASH})`);
    await agent.aiAssert('任务栏上文件管理器和日历应用图标及标签文字展示正常，打开的应用图标下方有短横线标记');

    // 步骤2: 打开文管的多个窗口，检查多开图标标签状态
    console.log('步骤2: 打开文件管理器多个窗口');
    await run(system, 'nohup dde-file-manager -n >/dev/null 2>&1 &');
    await sleep(2500);
    await run(system, 'nohup dde-file-manager -n >/dev/null 2>&1 &');
    await sleep(2500);
    const step2 = await waitIndicator(system, 3);
    console.log(`步骤2验证完成：激活图标 1 个(blue)，非激活打开应用 3 个(${NON_ACTIVE_DASH})`);
    await agent.aiAssert('文件管理器多开窗口的图标及标签文字展示正常，打开的应用图标下方有短横线标记');

    // 步骤3: 任务栏高度调整到最小，检查图标标签状态
    // 实测 UOS 25 任务栏最小高度（Dock.MIN_DOCK_SIZE）为 37：拉到该尺寸时
    // 指示器自动从时尚模式（短横线）切换为高效模式（高亮底色、无短横线），
    // 参见 /usr/share/dde-shell/org.deepin.ds.dock/main.qml 的 onDockSizeChanged。
    console.log('步骤3: 调整任务栏高度到最小');
    await uos.showDesktop();
    await setConfig(system, DOCK_RESOURCE, 'Dock_Size', '37');
    await sleep(3000);
    const step3Items = await getIndicatorItems(system);
    const step3MinHeight = step3Items.every((item) => item.h <= 38);
    if (!step3MinHeight) {
      throw new Error(`步骤3 任务栏未调整到最小高度，实际图标高度 ${JSON.stringify(step3Items.map((item) => item.h))}`);
    }
    // 图标拆分模式下打开的应用带标签（宽度明显大于驻留图标），最小高度下标签仍应展示；
    // 本用例打开 3 个文件管理器窗口 + 1 个日历，共 4 个带标签图标。
    const step3Labeled = step3Items.filter((item) => item.w > 40);
    if (step3Labeled.length < 4) {
      throw new Error(`步骤3 最小高度下打开应用的图标标签缺失，实际带标签图标 ${step3Labeled.length} 个: ${JSON.stringify(step3Items.map((item) => ({ x: item.x, w: item.w, h: item.h })))}`);
    }
    // 最小高度下指示器切到高效模式：短横线消失、改为高亮底色。短横线是否消失用像素
    // 判定（dock_indicator_color.py），高亮底色由高效模式保证（见 main.qml onDockSizeChanged）。
    const step3WithDash = step3Items.filter((item) => item.dash !== 'none');
    if (step3WithDash.length > 0) {
      throw new Error(`步骤3 任务栏高度最小时仍显示短横线标记，与用例期望"无标记短横线、改为高亮底色"不符: ${JSON.stringify(step3WithDash)}`);
    }
    console.log('步骤3验证完成：最小高度图标标签正常、无短横线标记');
  }, { timeout: 600000, tags: ['1960079', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await sleep(500);
  });

  afterAll(async ({ uos, system }) => {
    console.log('4. afterAll: 清理测试套件并恢复环境');
    await run(system, 'killall dde-file-manager 2>/dev/null || true');
    await run(system, 'killall dde-control-center 2>/dev/null || true');
    await run(system, 'killall dde-calendar 2>/dev/null || true');
    await run(system, 'killall deepin-terminal 2>/dev/null || true');
    await setGlobalTheme(system, originalTheme);
    await setConfig(system, TASK_RESOURCE, 'Window_Split', originalSplit);
    await setConfig(system, TASK_RESOURCE, 'noTaskGrouping', originalGrouping);
    await setConfig(system, DOCK_RESOURCE, 'Dock_Size', originalDockSize);
    await restartShell(system);
    await uos.showDesktop();
  });
});
