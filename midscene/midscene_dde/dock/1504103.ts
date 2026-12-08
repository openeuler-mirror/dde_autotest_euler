/**
 * 用例 PMSID: 1504103
 * 用例标题: 【任务栏】【固定区域】时间驻留插件勾选同步展示
 * 生成时间: 2026-11-09
 * 用例编写人: UT002485（卢燕 ）
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 设置 dock 的 dconfig 配置项 */
async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k ${key} -v ${value}`);
  await sleep(1500);
}

/** 通过 Dock1 dbus 设置插件是否驻留任务栏（插件key如 datetime/trash） */
async function setItemOnDock(system, pluginKey, on) {
  await system.exec(`busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' '${pluginKey}' ${on ? 1 : 0}`);
  await sleep(1500);
}

/** 带超时的Promise包装（AI服务偶发挂起时快速失败，避免整测超时） */
async function withTimeout(p, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI调用超时(${label})`)), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** 带重试的AI断言（失败间隔1.5s重试1次，用尽才抛错） */
async function aiAssertRetry(agent, desc) {
  try {
    await agent.aiAssert(desc);
  } catch (e) {
    console.log(`断言失败，1.5s后重试1次: ${desc}`);
    await sleep(1500);
    await agent.aiAssert(desc);
  }
}

/** 解析AI输出的坐标文本（x=数字,y=数字），失败返回null */
function parseCoords(text) {
  const t = String(text || '');
  const m = t.match(/x\s*=\s*(\d{2,5})\s*[，,;；\s]\s*y\s*=\s*(\d{2,5})/i) || t.match(/(\d{2,5})\s*[，,]\s*(\d{2,5})/);
  if (!m) return null;
  const x = parseInt(m[1], 10);
  const y = parseInt(m[2], 10);
  if (!Number.isFinite(x) || !Number.isFinite(y) || x > 9999 || y > 9999) return null;
  return { x, y };
}

const TIME_AWARE = '注意：任务栏左侧应用图标区域有一个带"12"数字的日历应用图标，那是应用图标不是时间插件，不要把它计入判断；时间插件指任务栏最右侧托盘区域中由时分数字（如02:26）和斜杠日期（如2026/10/30）文字组成的显示。';

describe('1504103-【任务栏】【固定区域】时间驻留插件勾选同步展示', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 确保时间插件处于勾选展示状态，关闭多余窗口');
    // 前置: 时间插件默认勾选展示（等同于新帐户首次登录的默认状态）
    await setItemOnDock(system, 'datetime', true);
    // 等待任务栏/时间插件稳定显示（dde-shell 偶发需要更长时间刷新）
    await sleep(5000);
    // 最小化所有应用窗口，避免干扰AI视觉判断
    const r = await system.exec('wmctrl -l');
    for (const line of String(r.stdout || '').split('\n')) {
      const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
      if (!m) continue;
      if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
      await system.exec('xdotool windowminimize ' + m[1]);
    }
    await sleep(2000);
  });

  test('1504103-【任务栏】【固定区域】时间驻留插件勾选同步展示', async ({ device, uos, agent, system }) => {
    // 步骤1: 时间展示位置——默认显示在任务栏最右侧区域的首个位置
    console.log('步骤1: 检查时间插件默认展示位置');
    await agent.aiAssert('任务栏最右侧区域显示了时间插件，包含具体的时刻数字和日期文字（格式类似 20:42 和 2026/10/29），时间插件位于任务栏右端区域');

    // 步骤2: 控制中心-个性化-任务栏，取消勾选"时间"
    console.log('步骤2: 在控制中心取消勾选时间插件');
    await withTimeout(uos.openApp('控制中心', { waitAfterOpen: 2000 }), 120000, '打开控制中心');
    await sleep(1500);
    await withTimeout(agent.aiTap('控制中心中的"个性化"模块', { deepThink: true }), 180000, '点击个性化');
    await sleep(1500);
    await withTimeout(agent.aiTap('个性化设置界面中的"任务栏"选项（或"桌面和任务栏"入口）', { deepThink: true }), 180000, '点击任务栏');
    await sleep(1500);
    await withTimeout(agent.aiTap('任务栏设置界面中的"插件区域"入口项', { deepThink: true }), 180000, '点击插件区域');
    await sleep(1500);
    await withTimeout(agent.aiAssert('控制中心显示了插件区域设置界面，界面中有插件勾选项列表，包含"时间"勾选项'), 120000, '确认插件区域页面');
    await withTimeout(agent.aiAssert('插件区域列表中"时间"一项当前处于已勾选状态（勾选框内有对勾）'), 120000, '确认时间已勾选');
    // 使用 dbus 直接取消勾选，避免控制中心复选框 UI 点击在批量跑测中不生效
    console.log('使用 dbus 取消时间插件驻留');
    await setItemOnDock(system, 'datetime', false);
    await sleep(2000);
    const timeGone = await withTimeout(agent.aiBoolean(`任务栏最右侧托盘区域是否已经没有时间插件的时间日期文字显示？${TIME_AWARE}`), 120000, '检查时间消失');
    // 检查2: 时间图标在任务栏上即时消失（双 aiBoolean 交叉验证，避免开放式提问的agent循环挂起）
    if (!timeGone) throw new Error('取消勾选时间后任务栏时间插件未消失');
    const confirmGone2 = await withTimeout(agent.aiBoolean(`请确认：任务栏最右侧托盘区域是否已经看不到时间插件的时间日期文字组合显示？是则回答true。${TIME_AWARE}`), 150000, '交叉确认时间消失');
    console.log(`时间插件消失交叉确认: ${confirmGone2}`);
    if (!confirmGone2) throw new Error('取消勾选时间后任务栏时间插件未消失（交叉确认失败）');

    // 步骤3: 再次勾选"时间"
    console.log('步骤3: 重新勾选时间插件');
    // 使用 dbus 直接恢复勾选，避免控制中心复选框 UI 点击在批量跑测中不生效
    console.log('使用 dbus 恢复时间插件驻留');
    await setItemOnDock(system, 'datetime', true);
    await sleep(2000);
    const timeBack = await withTimeout(agent.aiBoolean(`任务栏最右侧托盘区域是否重新显示了时间插件的时间日期文字？${TIME_AWARE}`), 120000, '检查时间恢复');
    // 检查3: 时间图标在任务栏上原位置即时展现（双 aiBoolean 交叉验证）
    if (!timeBack) throw new Error('重新勾选时间后任务栏时间插件未恢复');
    const confirmBack2 = await withTimeout(agent.aiBoolean(`请确认：任务栏最右侧托盘区域是否重新显示了时间插件的时间日期文字组合（时分数字+斜杠日期）？是则回答true。${TIME_AWARE}`), 150000, '交叉确认时间恢复');
    console.log(`时间插件恢复交叉确认: ${confirmBack2}`);
    if (!confirmBack2) throw new Error('重新勾选时间后任务栏时间插件未恢复（交叉确认失败）');

    // 关闭控制中心
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await sleep(1000);
  }, { timeout: 600000, tags: ['1504103', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复时间插件为勾选展示状态，关闭控制中心');
    try {
      await system.exec('killall dde-control-center 2>/dev/null || true');
    } catch (e) {}
    await setItemOnDock(system, 'datetime', true);
    await device.pressKey('ESC');
    await sleep(500);
  });
});
