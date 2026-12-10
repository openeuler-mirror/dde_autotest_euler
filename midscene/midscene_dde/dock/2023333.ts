/**
 * 用例 PMSID: 2023333
 * 用例标题: 【任务栏】【托盘区域】我的设置列表，鼠标hover至未连接的无线网络上
 * 生成时间: 2026-10-30 16:50:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json
//   前置条件：已连接无线网络
//   步骤：点击任务栏网络图标打开网络面板，鼠标 hover 到未连接的无线网络 SSID 上
//   预期：不显示任何按钮
// 需求背景：【任务栏】任务栏WiFi/蓝牙列表断开连接交互优化(#41277)
//   已连接条目 hover 时才出现操作按钮（如"断开连接"），未连接条目 hover 不应出现任何按钮
//
// 断言策略（单次 AI 调用 5~10s，只保留必要断言）：
//   1) 结构化：远程确实扫描到"未连接"的 WiFi SSID（保证 hover 目标存在）
//   2) 结构化：前置条件"已连接无线网络"用 nmcli 的 In-Use 状态判断，不满足时只告警不误判失败
//   3) AI 视觉：hover 中的未连接 WiFi 条目上不显示任何按钮（本用例最后一次断言，必须保留）
//
// 导航稳定性（实测踩坑）：
//   - 托盘"网络图标"提示词有歧义，实测会点到电池图标弹出"电源管理面板" → 必须逐步校验并兜底
//   - 不同版本点网络图标可能直达"网络"面板，也可能只弹"快捷面板" → 两条路径都要兼容
//   - "其他网络"分组可能默认收起，hover 前需先展开，否则找不到 WiFi 条目
const TRAY_NETWORK_ICON = '任务栏最右侧托盘区域中的网络图标（有线/无线网络信号图标）';
const QUICK_PANEL_TOGGLE = '任务栏最右侧托盘区域中，时间显示左侧的开关形状图标（快捷面板开关）';
const WIRELESS_CARD = '快捷面板中左上角的"无线网络"卡片';

const caseDir = process.env.TESTCASE_DIR;
// 公共方法（ESM）：显示桌面安全版（框架的 uos.showDesktop() 会把 Super+D 拆成两次按键，误开启动器）
const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
let net = null;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// 解析 nmcli 简洁输出：`*:SSID:信号:安全` 中第一列为 In-Use 标记（已连接为 *）
const splitTerseFields = line => line.split(/(?<!\\):/).map(field => field.replace(/\\:/g, ':'));

const readWifiSsidState = async ({ system }) => {
  const result = await system.exec('nmcli -t -f IN-USE,SSID device wifi list');
  const lines = String(result.stdout || '').split('\n').map(line => line.trim()).filter(Boolean);
  const inUse = [];
  const others = [];
  lines.forEach(line => {
    const fields = splitTerseFields(line);
    const ssid = (fields[1] || '').trim();
    if (!ssid) return; // 隐藏网络的 SSID 为空，跳过
    if (fields[0].trim() === '*') {
      if (inUse.indexOf(ssid) === -1) inUse.push(ssid);
    } else if (others.indexOf(ssid) === -1) {
      others.push(ssid);
    }
  });
  return { inUse, others };
};

// 判断"网络"面板（含无线网络列表）是否已打开
const isNetworkPanelOpened = ({ agent }) =>
  agent.aiBoolean('界面已显示"网络"面板（标题为"网络"，包含无线网络开关与网络列表）');

const tapSafely = async (agent, prompt) => {
  try {
    await agent.aiTap(prompt, { deepThink: true });
    return true;
  } catch (error) {
    console.log(`  - 元素未找到，跳过点击: ${prompt}`);
    return false;
  }
};

// 打开网络面板：优先点网络图标直达；只弹快捷面板则点"无线网络"卡片；都不行则用快捷面板开关兜底
const openNetworkPanel = async ({ agent, device, uos, system }) => {
  await net.showDesktopSafely({ system });
  await device.pressKey('Escape'); // 关闭可能残留的启动器面板（桌面上无副作用）
  await sleep(600);

  await tapSafely(agent, TRAY_NETWORK_ICON);
  await sleep(1500);
  if (await isNetworkPanelOpened({ agent })) return '网络图标直达';

  await tapSafely(agent, WIRELESS_CARD);
  await sleep(1500);
  if (await isNetworkPanelOpened({ agent })) return '快捷面板 → 无线网络卡片';

  console.log('  - 前两次导航未进入网络面板，改用快捷面板开关兜底');
  await device.pressKey('Escape');
  await sleep(800);
  await tapSafely(agent, QUICK_PANEL_TOGGLE);
  await sleep(1500);
  await tapSafely(agent, WIRELESS_CARD);
  await sleep(1500);
  if (await isNetworkPanelOpened({ agent })) return '快捷面板开关 → 无线网络卡片';

  throw new Error('无法打开任务栏网络面板，网络图标/快捷面板点击均未生效');
};

// "其他网络"分组可能默认收起，hover 前必须先展开
const ensureOtherNetworkExpanded = async ({ agent }) => {
  const expanded = await agent.aiBoolean('网络面板中"其他网络"列表已展开，可以看到多个 WiFi 名称条目');
  if (expanded) {
    console.log('  - "其他网络"列表已展开');
    return;
  }
  console.log('  - "其他网络"列表处于收起状态，点击分组标题展开');
  await agent.aiTap('网络面板中的"其他网络"分组标题');
  await sleep(1200);
};

describe('2023333-【任务栏】【托盘区域】我的设置列表，鼠标hover至未连接的无线网络上', () => {
  beforeAll(async context => {
    console.log('========== beforeAll ==========');
    const { system, uos } = context;
    net = await import(NET_COMMON_PATH);
    await net.showDesktopSafely({ system });
    const wifiState = await readWifiSsidState({ system });
    console.log(`  - 已连接(激活)的无线网络: ${wifiState.inUse.length ? wifiState.inUse.join(', ') : '(无)'}`);
    console.log(`  - 未连接的无线网络: ${wifiState.others.length ? wifiState.others.join(', ') : '(无)'}`);
    if (wifiState.inUse.length === 0) {
      // 前置条件"已连接无线网络"不满足时不强行失败：核心预期（未连接 SSID hover 无按钮）仍可验证，
      // 只是缺少"已连接条目有按钮"的对照。此处仅明确记录，便于回溯执行环境。
      console.log('  - [前置条件] 当前设备未连接任何无线网络（可能仅有线联网），用例前置条件未满足，继续验证核心预期');
    }
    assertTrue(wifiState.others.length > 0, '远程环境未扫描到任何未连接的无线网络，无法执行本用例');
  });

  beforeEach(async ({ device }) => {
    console.log('========== beforeEach ==========');
    await device.releaseAllKeys();
  });

  test('2023333-【任务栏】【托盘区域】我的设置列表，鼠标hover至未连接的无线网络上', async context => {
    const { device, agent, uos, system } = context;
    console.log('========== 用例执行开始 ==========');

    // ── 步骤 1/3：点击任务栏网络图标，打开网络面板 ──
    console.log('[步骤 1/3] 点击任务栏网络图标打开网络面板');
    const openPath = await openNetworkPanel({ agent, device, uos, system });
    console.log(`  - 网络面板打开方式: ${openPath}`);

    // ── 步骤 2/3：hover 到未连接的无线网络 SSID 上 ──
    console.log('[步骤 2/3] 鼠标 hover 到未连接的无线网络 SSID 上');
    const wifiState = await readWifiSsidState({ system });
    console.log(`  - 结构化校验：本次 hover 目标为"其他网络"中的未连接 SSID，未连接列表共 ${wifiState.others.length} 个`);
    assertTrue(wifiState.others.length > 0, '网络面板中不存在未连接的无线网络，hover 目标缺失');
    await ensureOtherNetworkExpanded({ agent });
    await agent.aiHover('网络面板"其他网络"列表中的第一个 WiFi 名称条目', { deepThink: true });
    await sleep(1000);
    await agent.logScreenshot('hover 未连接无线网络 SSID 后的界面');

    // ── 步骤 3/3：断言不显示任何按钮（本用例最后一次断言） ──
    console.log('[步骤 3/3] 断言 hover 中的未连接 SSID 条目不显示任何按钮');
    await agent.aiAssert('网络面板"其他网络"列表中，鼠标正悬停的那条 WiFi 条目上不显示任何按钮或操作图标（没有"连接"按钮、没有"断开连接"按钮、没有更多/省略号/设置按钮），该条目上只有 SSID 名称文字和右侧的信号强度图标');

    console.log('  - 用例执行结束，hover 未连接无线网络不显示任何按钮，符合预期');
  }, { timeout: 600000, tags: ['2023333', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.pressKey('Escape');
    await device.releaseAllKeys();
  });

  afterAll(async context => {
    console.log('========== afterAll ==========');
    const { uos, device, system } = context;

    // 关闭网络面板/快捷面板，回到干净桌面
    await device.pressKey('Escape');
    await sleep(500);
    await net.showDesktopSafely({ system });
    await device.pressKey('Escape');
    await sleep(600);
    const remainWindows = await system.exec('wmctrl -l');
    const windowList = String(remainWindows.stdout || '').trim();
    console.log(`  - 剩余窗口: ${windowList || '(无)'}`);

    // 本用例未修改任何系统配置，只需确认无线网络连接状态未被改变
    const wifiState = await readWifiSsidState({ system });
    console.log(`  - 执行后已连接(激活)的无线网络: ${wifiState.inUse.length ? wifiState.inUse.join(', ') : '(无)'}`);
    await device.releaseAllKeys();
    console.log('  - 环境清理完成');
  });
});
