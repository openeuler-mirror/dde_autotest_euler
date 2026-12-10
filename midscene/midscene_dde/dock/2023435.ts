/**
 * 用例 PMSID: 2023435
 * 用例标题: 【任务栏】【托盘区域】设置活动色，网络面板活动色同步变化
 * 生成时间: 2026-10-30 15:40:00
 * 用例编写人: UT002998(熊林辉)
 */

// 活动色预置值来自 dde-control-center src/plugin-personalization/qml/ColorAndIcons.qml（浅色模式）：
//   ["#DF4187","#EA691F","#F3B517","#49B125","#00A48A","#1F6EE7","#402FDB","#7724B1","#757575","CUSTOM"]
// 点击色块后由控制中心同时写入 ActiveColors 与 QtActiveColor；
// 任务栏快捷面板/网络面板的 hover 高亮使用同一活动色（实测：绿色活动色下 hover 条目为绿色实底、白字）
//
// 断言策略（单次 AI 调用约 8~15s，尽量少用）：
//   保留：步骤 2 活动色写入的结构化校验、步骤 6 最后一次 hover 高亮视觉断言、afterAll 恢复类结构化校验
//   去掉：步骤 1/4/5 的过程性视觉断言、以及用 AI 视觉判断启动器面板是否残留（改为确定性 Esc 关闭）
//   hover 前先判面板里有没有可见的 WiFi 条目：只有一条都没有才展开「其他网络」
//   （存在已连接 WiFi 或「我的网络」菜单时，「其他网络」是折叠的，条目在「我的网络」分区里）
const DEFAULT_COLOR = '#1F6EE7'; // 系统默认活动色（蓝色，第 6 个色块）
const TARGET_COLOR = '#49B125'; // 用例设置的绿色活动色（第 4 个色块）：与默认色差异明显，视觉断言可判
const APPEARANCE = 'org.deepin.dde.Appearance1';
const APPEARANCE_PATH = '/org/deepin/dde/Appearance1';
const CONTROL_CENTER_TITLE = '控制中心';
const getActiveColorCmd = () => `busctl --user get-property ${APPEARANCE} ${APPEARANCE_PATH} ${APPEARANCE} QtActiveColor`;

// busctl get-property 输出形如: s "#49B125" 或 s "#1F6EE7;#024CCA"（浅色;深色）
const parseColor = output => {
  const matched = String(output || '').match(/"([^"]*)"/);
  return matched ? matched[1].split(';')[0] : '';
};

const readActiveColor = async ({ system }) => {
  const result = await system.exec(getActiveColorCmd());
  return parseColor(result.stdout);
};

// 用 DBus 设置活动色（前置/收尾恢复用，零 AI 调用，约 1 秒完成）
// 关键点：QtActiveColor 虽然标了 writable，但 busctl set-property 会被守护进程忽略（读回不变），
//         必须调 org.deepin.dde.Appearance1.SetActiveColors(string) 方法；
//         传浅色时守护进程会同时更新 QtActiveColor，传 "浅色;深色" 反而会把 QtActiveColor 清空，所以只传浅色。
const setActiveColorByDbus = async ({ system }, color) => {
  const cmd = `busctl --user call ${APPEARANCE} ${APPEARANCE_PATH} ${APPEARANCE} SetActiveColors s "${color}"`;
  const result = await system.exec(cmd);
  const current = await readActiveColor({ system });
  console.log(`  - DBus 设置活动色 ${color}，读回: ${current || '(空)'}${result.stderr ? ` / stderr: ${String(result.stderr).trim()}` : ''}`);
  if (current.toUpperCase() !== color.toUpperCase()) {
    throw new Error(`DBus 设置活动色失败：期望 ${color}，实际 ${current || '(空)'}`);
  }
  return current;
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// 复用网络类用例的公共方法（ESM：根 package.json 为 type=module，只能用 await import）
// 用到的：ensureOtherNetworkExpanded（「其他网络」默认收起，不展开就没有 WiFi 条目可 hover）、
//         hoverEntryByPrompt（AI hover 失败时自动 aiLocate + xdotool 兜底）
const caseDir = process.env.TESTCASE_DIR;
const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
let net = null;

// 打开控制中心的 个性化 → 颜色和图标 页面
// 启动器面板可能残留：桌面上按 Esc 即可关闭（无残留时无副作用），比 AI 视觉判断省一次调用
const openColorAndIconsPage = async ({ agent, uos, device, system }) => {
  await net.showDesktopSafely({ system });
  await device.pressKey('Escape');
  await sleep(600);
  await uos.openApp('ControlCenter', { maximizeWindow: true });
  await sleep(1500);
  await agent.aiTap('控制中心左侧导航栏的"个性化"选项', { deepThink: true });
  await sleep(1200);
  await agent.aiTap('个性化页面右侧列表中的"颜色和图标"选项', { deepThink: true });
  await sleep(1200);
};

// 通过控制中心 UI 选择活动色（与用户操作一致；直接写 DBus 属性不会持久，系统会按 ActiveColors 回退）
const pickActiveColor = async (context, tapPrompt, backupPrompt, expectedColor) => {
  const { agent, system } = context;
  await agent.aiTap(tapPrompt, { deepThink: true });
  await sleep(1500);
  let current = await readActiveColor({ system });
  if (current.toUpperCase() !== expectedColor.toUpperCase()) {
    console.log(`  - 首次点击未生效（当前 ${current || '(空)'}），按位置提示重试`);
    await agent.aiTap(backupPrompt, { deepThink: true });
    await sleep(1500);
    current = await readActiveColor({ system });
  }
  return current;
};

// 关闭控制中心窗口并回到桌面（残窗用 wmctrl 结构化收尾，启动器面板用 Esc 确定性关闭，均不依赖 AI）
const closeControlCenter = async ({ system, device, uos }) => {
  await device.pressKey('Escape');
  await device.pressKey('Escape');
  await sleep(400);
  const windows = await system.exec('wmctrl -l');
  const lines = String(windows.stdout || '').split('\n').filter(line => line.indexOf(CONTROL_CENTER_TITLE) !== -1);
  for (const line of lines) {
    const windowId = line.trim().split(/\s+/)[0];
    console.log(`  - 关闭控制中心窗口: ${windowId}`);
    await system.exec(`wmctrl -ic ${windowId}`);
  }
  await net.showDesktopSafely({ system });
  await device.pressKey('Escape');
  await sleep(600);
};

describe('2023435-【任务栏】【托盘区域】设置活动色，网络面板活动色同步变化', () => {
  beforeAll(async context => {
    console.log('========== beforeAll ==========');
    const { system, uos } = context;
    net = await import(NET_COMMON_PATH);
    await net.showDesktopSafely({ system });
    const currentColor = await readActiveColor({ system });
    console.log(`  - 检查当前活动色: ${currentColor || '(读取为空)'}`);
    if (currentColor.toUpperCase() !== DEFAULT_COLOR.toUpperCase()) {
      console.log(`  - 当前活动色不是默认色 ${DEFAULT_COLOR}，用 DBus 直接恢复（不开控制中心，省约 2 分钟）`);
      const resetColor = await setActiveColorByDbus({ system }, DEFAULT_COLOR);
      console.log(`  - 已恢复默认活动色: ${resetColor}`);
    } else {
      console.log('  - 当前已是默认活动色，无需设置');
    }
  });

  beforeEach(async ({ device }) => {
    console.log('========== beforeEach ==========');
    await device.releaseAllKeys();
  });

  test('2023435-【任务栏】【托盘区域】设置活动色，网络面板活动色同步变化', async context => {
    const { device, agent, uos, system } = context;
    console.log('========== 用例执行开始 ==========');

    // ── 步骤 1/6：打开控制中心 ──
    console.log('[步骤 1/6] 打开控制中心，进入 个性化 - 颜色和图标');
    await openColorAndIconsPage({ agent, uos, device, system });
    console.log('  - 已进入"颜色和图标"页面（页面状态由下一步的活动色写入校验兜底）');

    // ── 步骤 2/6：选择绿色活动色（关键断言：结构化校验 DBus 活动色） ──
    console.log('[步骤 2/6] 点击绿色活动色色块');
    const currentColor = await pickActiveColor(
      context,
      '"活动用色"一行中的绿色圆形色块',
      '"活动用色"一行中从左往右第 4 个圆形色块',
      TARGET_COLOR
    );
    console.log(`  - 结构化校验：设置后 QtActiveColor = ${currentColor}`);
    assertEqual(currentColor.toUpperCase(), TARGET_COLOR.toUpperCase(), `活动色未写入成功，当前为 ${currentColor}`);

    // ── 步骤 3/6：关闭控制中心，回到桌面 ──
    console.log('[步骤 3/6] 关闭控制中心并回到桌面');
    await closeControlCenter({ system, device, uos });
    const remainWindows = await system.exec('wmctrl -l');
    assertTrue(
      String(remainWindows.stdout || '').indexOf(CONTROL_CENTER_TITLE) === -1,
      '控制中心窗口未关闭'
    );
    console.log('  - 控制中心已关闭');

    // ── 步骤 4/6：打开任务栏快捷面板 ──
    console.log('[步骤 4/6] 打开任务栏快捷面板');
    await agent.aiTap('任务栏最右侧托盘区域中，时间显示左侧的开关形状图标（快捷面板开关）', { deepThink: true });
    await sleep(1500);

    // ── 步骤 5/6：进入网络面板 ──
    console.log('[步骤 5/6] 点击快捷面板中的"无线网络"卡片，进入网络面板');
    await agent.aiTap('快捷面板中左上角的"无线网络"卡片');
    await sleep(1500);

    // ── 步骤 6/6：hover WiFi 条目，断言高亮色与活动色一致（保留：本用例最后一次断言） ──
    console.log('[步骤 6/6] 鼠标 hover 网络面板中的 WiFi 名称');
    // 面板里存在「已连接的 WiFi」或「我的网络」菜单时，「其他网络」是折叠的（此时 WiFi 条目在「我的网络」/无线网络分区里）；
    // 只有一条可见 WiFi 都没有时才需要展开「其他网络」。prompt 不要写死"其他网络"，否则折叠时必然定位失败。
    const wifiEntryPrompt =
      '网络面板中的任意一个 WiFi 名称条目（"我的网络"分区里已连接的 WiFi，或"其他网络"列表中的 SSID）';
    const hasVisibleWifi = await net.isEntryVisible({ agent }, wifiEntryPrompt);
    console.log(`  - 面板中已有可见 WiFi 条目: ${hasVisibleWifi}`);
    if (!hasVisibleWifi) {
      await net.ensureOtherNetworkExpanded({ agent });
    }
    const hoverStrategy = await net.hoverEntryByPrompt({ agent, system }, wifiEntryPrompt, {
      errorMessage: '网络面板中没有任何可见的 WiFi 条目',
    });
    console.log(`  - hover 策略: ${hoverStrategy}`);
    await sleep(800);
    await agent.logScreenshot('网络面板 hover WiFi 条目后的活动色');
    await agent.aiAssert('网络面板中有一条 WiFi 条目整行显示为绿色实底背景、白色文字（鼠标正悬停在该条目上），其余 WiFi 条目为浅色背景、黑色文字');

    console.log('  - 结构化校验：hover 高亮色来自活动色，二次确认 QtActiveColor 仍为绿色');
    const hoverColor = await readActiveColor({ system });
    assertEqual(hoverColor.toUpperCase(), TARGET_COLOR.toUpperCase(), `hover 阶段活动色被篡改，当前为 ${hoverColor}`);

    console.log('  - 用例执行结束，活动色校验通过');
  }, { timeout: 600000, tags: ['2023435', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.pressKey('Escape');
    await device.releaseAllKeys();
  });

  afterAll(async context => {
    console.log('========== afterAll ==========');
    const { uos, device, system, agent } = context;

    // 1. 恢复默认活动色（用 DBus，不开控制中心：省约 2 分钟，且不会因找不到色块而失败）
    const currentColor = await readActiveColor({ system });
    console.log(`  - 当前活动色: ${currentColor || '(读取为空)'}`);
    if (currentColor.toUpperCase() !== DEFAULT_COLOR.toUpperCase()) {
      console.log(`  - 恢复默认活动色 ${DEFAULT_COLOR}（DBus SetActiveColors）`);
      const restoredColor = await setActiveColorByDbus({ system }, DEFAULT_COLOR);
      console.log(`  - 恢复后活动色: ${restoredColor}`);
    } else {
      console.log('  - 活动色已是默认值，无需恢复');
    }

    // 2. 关闭控制中心等所有打开的窗口，回到桌面（只做结构化校验，不用 AI 视觉判断）
    await closeControlCenter({ system, device, uos });
    const remainWindows = await system.exec('wmctrl -l');
    const windowList = String(remainWindows.stdout || '').trim();
    console.log(`  - 剩余窗口: ${windowList || '(无)'}`);
    assertTrue(
      String(remainWindows.stdout || '').indexOf(CONTROL_CENTER_TITLE) === -1,
      '控制中心窗口未关闭'
    );

    // 3. 复检活动色为默认值
    const finalColor = await readActiveColor({ system });
    assertEqual(finalColor.toUpperCase(), DEFAULT_COLOR.toUpperCase(), `活动色未恢复为默认值，当前为 ${finalColor}`);
    console.log(`  - 活动色已确认为默认值: ${finalColor}`);
    await device.releaseAllKeys();
    console.log('  - 环境清理完成');
  });
});
