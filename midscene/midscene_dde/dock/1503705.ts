/**
 * 用例 PMSID: 1503705
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】系统仅有一个蓝牙模块，蓝牙开关状态检查
 * 生成时间: 2026-10-30 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

const GET_ADAPTERS = `busctl --user call org.deepin.dde.Bluetooth1 /org/deepin/dde/Bluetooth1 org.deepin.dde.Bluetooth1 GetAdapters`;
const BT_ADAPTER_PATH = '/org/bluez/hci0';
const TEST_PASSWORD = process.env.TEST_PASSWORD || '';
let btUsbSaved = null;

// 任务栏托盘蓝牙图标的屏幕坐标（1920x1080 分辨率，多次运行实测稳定命中蓝牙图标）
const BT_TRAY_ICON_POS = { x: 1633, y: 1054 };
// 记录本次运行中成功点击到蓝牙托盘图标时的屏幕坐标：同一运行内托盘布局稳定，步骤7可复用步骤4命中的坐标
let btTrayHitPos = null;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// AI 断言重试：视觉断言存在偶发误判，失败后间隔等待重试
const aiAssertRetry = async (agent, text, retries = 2) => {
  for (let i = 0; ; i++) {
    try {
      await agent.aiAssert(text);
      return;
    } catch (e) {
      if (i >= retries) throw e;
      console.log(`AI 断言失败，进行第${i + 2}次尝试: ${text}`);
      await sleep(2000);
    }
  }
};

// 读取会话总线 dde 蓝牙服务上报的模块信息（快捷面板 UI 开关状态来源）
// 注意：busctl 输出为带反斜杠转义引号的 JSON（如 {\"Address\":\"..\"}），匹配时需兼容
const getAdapterInfo = async (system) => {
  const res = await system.exec(GET_ADAPTERS);
  const count = (res.stdout.match(/Address/g) || []).length;
  const powered = /\\?["']?Powered\\?["']?\s*:\s*true/.test(res.stdout);
  return { count, powered, raw: res.stdout };
};

// 读取底层 bluez 的蓝牙模块数量（系统真实模块数，bluez 是数据源头）
const getBluezAdapterCount = async (system) => {
  const res = await system.exec('bluetoothctl list');
  return (res.stdout.match(/Controller\s+(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}/g) || []).length;
};

// 读取底层 bluez 的蓝牙开关状态
const getBluezPowered = async (system) => {
  const res = await system.exec(`busctl --system get-property org.bluez ${BT_ADAPTER_PATH} org.bluez.Adapter1 Powered`);
  return /\btrue\b/.test(res.stdout);
};

// 通过会话总线的 dde 蓝牙服务开关适配器（快捷面板 UI 读取该服务状态，可确保 UI 与底层同步）
const setDdePowered = async (system, on) => {
  await system.exec(`busctl --user call org.deepin.dde.Bluetooth1 /org/deepin/dde/Bluetooth1 org.deepin.dde.Bluetooth1 SetAdapterPowered ob ${BT_ADAPTER_PATH} ${on ? 'true' : 'false'}`);
};

// 轮询等待底层 bluez 开关状态变为预期值
const waitBluezPowered = async (system, expectOn, timeoutMs = 20000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if ((await getBluezPowered(system)) === expectOn) return true;
    await sleep(1000);
  }
  return false;
};

// 轮询等待会话 dde 服务开关状态变为预期值（UI 显示依据）
const waitDdePowered = async (system, expectOn, timeoutMs = 20000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const info = await getAdapterInfo(system);
    if (info.count >= 1 && info.powered === expectOn) return true;
    await sleep(1500);
  }
  return false;
};

// 打开快捷面板（点击任务栏右侧托盘区域的声音图标，带重试与断言确认）
const openQuickPanel = async (device, uos, agent) => {
  for (let attempt = 1; attempt <= 4; attempt++) {
    if (attempt > 1) {
      console.log(`第 ${attempt} 次尝试打开快捷面板`);
      await device.pressKey('ESC');
      await uos.showDesktop();
      await sleep(800);
    }
    await agent.aiTap('任务栏右侧托盘区域中的声音图标', { deepThink: true });
    await sleep(2000);
    try {
      await agent.aiAssert('快捷面板已打开，面板中显示无线网络、蓝牙等功能图标');
      return true;
    } catch (e) {
      console.log(`第 ${attempt} 次快捷面板断言未通过: ${e.message}`);
    }
  }
  return false;
};

// 确保任务栏托盘区域处于展开状态，避免蓝牙插件图标被折叠隐藏。
// 逻辑：检测托盘是否折叠（蓝牙图标被隐藏、只显示少量图标）；若折叠则点击折叠/展开按钮，
// 点击后再次检测确认，若仍为折叠则继续点击展开（最多3次），避免误点或按钮位置变化导致未展开。
const ensureTrayExpanded = async (agent) => {
  for (let i = 0; i < 3; i++) {
    let collapsed = false;
    try {
      collapsed = await agent.aiBoolean('任务栏右侧托盘区域处于折叠状态：托盘只显示了少量图标（如电源、网络、音量等），蓝牙图标等更多图标被折叠隐藏未显示，需要点击折叠/展开按钮展开');
    } catch (e) {
      console.log(`检测托盘折叠状态失败: ${e.message}`);
      return;
    }
    if (!collapsed) return;
    console.log(`检测到托盘折叠（蓝牙图标被折叠隐藏），第 ${i + 1} 次点击折叠/展开按钮展开托盘`);
    try {
      await agent.aiTap('任务栏托盘区域中的折叠/展开按钮（箭头图标或"折叠托盘"按钮，点击可展开被折叠隐藏的托盘图标，如蓝牙图标；可能在托盘图标组左侧或右侧）', { deepThink: true });
      await sleep(1800);
    } catch (e) {
      console.log(`点击折叠/展开按钮失败: ${e.message}`);
      return;
    }
  }
};

// 点击任务栏托盘区域中的蓝牙插件并校验蓝牙开关状态
// 说明：托盘蓝牙图标较小且与音量/电源等图标相邻，且不同运行时托盘布局会漂移（蓝牙图标位置会变），
// 故不再依赖固定坐标：优先复用本次运行中已成功命中蓝牙图标的坐标（步骤4命中后步骤7复用），
// 其次用 AI 悬停定位，再次用默认坐标；点击后校验弹出的是"蓝牙专用面板"（非快捷面板/电源面板），
// 命中正确面板后记录该坐标供后续复用。
const verifyTrayBluetooth = async (device, uos, agent, expectOn) => {
  const assertText = expectOn
    ? '点击任务栏蓝牙插件后弹出的是蓝牙专用面板（仅显示蓝牙内容，不是快捷面板，也不是电源管理面板）：面板中有蓝牙开关（切换按钮），开关为开启（蓝色/高亮）状态，或状态文案为"未连接"'
    : '点击任务栏蓝牙插件后弹出的是蓝牙专用面板（仅显示蓝牙内容，不是快捷面板，也不是电源管理面板）：面板中有蓝牙开关（切换按钮），开关为关闭（灰色）状态，或状态文案为"关闭"';
  const pcService = device.getPCService();
  // 在指定坐标点击一次
  const clickAt = async (x, y) => {
    await pcService.mouse.move([{ x, y }]);
    await sleep(300);
    await pcService.mouse.pressButton(0);
    await sleep(120);
    await pcService.mouse.releaseButton(0);
    await sleep(2500);
  };
  // 校验是否弹出蓝牙专用面板，成功返回 true
  const assertBluetoothPanel = async (label) => {
    try {
      await aiAssertRetry(agent, assertText, 1);
      console.log(`任务栏蓝牙插件校验通过（${label}，蓝牙专用面板已弹出且蓝牙开关状态符合预期）`);
      return true;
    } catch (e) {
      console.log(`${label} 后未弹出蓝牙专用面板: ${e.message}`);
      return false;
    }
  };
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) {
      console.log(`第 ${attempt} 次尝试点击任务栏蓝牙插件`);
      await device.pressKey('ESC');
      await uos.showDesktop();
      await sleep(800);
    }
    // 每次点击前都确保托盘已展开，避免蓝牙图标被折叠隐藏或误触折叠托盘按钮
    await ensureTrayExpanded(agent);
    // 组装候选点击位置：优先复用本运行命中过的蓝牙坐标，其次 AI 悬停定位及其邻域，最后默认坐标
    const candidates = [];
    const addCandidate = (x, y, from) => {
      if (x < 1450 || x > 1860 || y < 1030 || y > 1080) return;
      if (candidates.some(c => Math.abs(c.x - x) < 6 && Math.abs(c.y - y) < 6)) return;
      candidates.push({ x, y, from });
    };
    if (btTrayHitPos) {
      addCandidate(btTrayHitPos.x, btTrayHitPos.y, '本次运行已命中坐标');
    }
    let hoverPos = null;
    try {
      await agent.aiHover('任务栏托盘区域中的蓝牙图标（蓝牙符号图标，点击后会弹出蓝牙专用面板，不是音量/声音图标、电源图标、网络图标、折叠托盘按钮）', { deepThink: true });
      await sleep(700);
      hoverPos = await pcService.mouse.getPosition();
      addCandidate(hoverPos.x, hoverPos.y, '悬停定位坐标');
      console.log(`蓝牙图标悬停位置坐标: (${hoverPos.x}, ${hoverPos.y})`);
    } catch (e) {
      console.log(`第 ${attempt} 次悬停定位蓝牙图标失败: ${e.message}`);
    }
    // 悬停周边邻域（托盘图标间距约26px），提高命中蓝牙图标的概率
    if (hoverPos) {
      for (const dx of [-26, 26, -52, 52]) {
        addCandidate(hoverPos.x + dx, hoverPos.y, `悬停邻域(${dx > 0 ? '+' : ''}${dx})`);
      }
    }
    if (candidates.length === 0) {
      addCandidate(BT_TRAY_ICON_POS.x, BT_TRAY_ICON_POS.y, '默认坐标');
    }
    // 依次尝试各候选位置，命中蓝牙专用面板即成功并记录坐标
    for (const c of candidates) {
      console.log(`尝试点击蓝牙图标候选位置(${c.from}): (${c.x}, ${c.y})`);
      await clickAt(c.x, c.y);
      if (await assertBluetoothPanel(`${c.from} (${c.x}, ${c.y})`)) {
        btTrayHitPos = { x: c.x, y: c.y };
        return true;
      }
      // 弹出的是快捷面板/电源面板/桌面等错误界面，关闭后尝试下一个候选位置
      await device.pressKey('ESC');
      await sleep(600);
    }
    // 本轮所有候选位置均未弹出蓝牙专用面板，确保托盘已展开（防止误点折叠按钮导致托盘被折叠）再重试
    await ensureTrayExpanded(agent);
  }
  return false;
};

// 打开控制中心并导航进入"蓝牙和其他设备→蓝牙"页面
const openControlCenterBluetooth = async (device, uos, agent, system) => {
  try {
    await system.exec(`killall dde-control-center 2>/dev/null || true`);
  } catch (e) {}
  await sleep(500);
  await uos.openApp('控制中心', { maximizeWindow: true });
  await sleep(2000);
  let pageOk = false;
  for (let attempt = 1; attempt <= 2 && !pageOk; attempt++) {
    if (attempt > 1) {
      await device.pressKey('ESC');
      await sleep(600);
    }
    try {
      await agent.aiTap('左侧导航列表中的：蓝牙和其他设备', { deepThink: true });
      await sleep(1000);
      await agent.aiTap('点击"蓝牙和其他设备"页面中的"蓝牙"选项（进入蓝牙设置页面，注意不是"蓝牙和其他设备"本身）', { deepThink: true });
      await sleep(1500);
      await agent.aiWaitFor('控制中心已显示蓝牙页面，页面包含蓝牙开关（切换按钮）', { timeoutMs: 8000 });
      pageOk = true;
    } catch (e) {
      console.log(`第 ${attempt} 次导航进入控制中心蓝牙页面失败: ${e.message}`);
    }
  }
  if (!pageOk) {
    throw new Error('多次尝试后未能通过"控制中心→蓝牙和其他设备→蓝牙"进入蓝牙页面');
  }
};

// 关闭蓝牙 USB 模块的 USB 自动挂起：本环境蓝牙为 Realtek USB 蓝牙模块（btusb），
// USB 自动挂起后模块会进入 suspended 导致蓝牙被关闭、甚至短暂上报 0 个模块。
const disableBtUsbAutosuspend = async (system) => {
  let res = await system.exec(`ls /sys/bus/usb/drivers/btusb/ 2>/dev/null | grep ':' | head -1`);
  let iface = res.stdout.trim();
  let btUsb = iface ? iface.split(':')[0] : '';
  if (!btUsb) {
    res = await system.exec(`basename "$(dirname "$(readlink -f /sys/class/bluetooth/hci0/device 2>/dev/null)")" 2>/dev/null`);
    btUsb = res.stdout.trim();
  }
  if (!btUsb) {
    console.log('未定位到蓝牙 USB 设备，跳过自动挂起设置');
    return null;
  }
  const orig = await system.exec(`cat /sys/bus/usb/devices/${btUsb}/power/control 2>/dev/null`);
  const origControl = orig.stdout.trim() || 'auto';
  if (TEST_PASSWORD) {
    await system.exec(`echo '${TEST_PASSWORD}' | sudo -S sh -c 'echo on > /sys/bus/usb/devices/${btUsb}/power/control' 2>/dev/null`);
  }
  const now = await system.exec(`cat /sys/bus/usb/devices/${btUsb}/power/control 2>/dev/null`);
  console.log(`蓝牙 USB 模块 ${btUsb} 自动挂起已设置: ${now.stdout.trim()}（原值: ${origControl}）`);
  return { btUsb, origControl };
};

// 恢复蓝牙 USB 模块的自动挂起设置
const restoreBtUsbAutosuspend = async (system) => {
  if (!btUsbSaved || !TEST_PASSWORD) return;
  try {
    await system.exec(`echo '${TEST_PASSWORD}' | sudo -S sh -c 'echo ${btUsbSaved.origControl} > /sys/bus/usb/devices/${btUsbSaved.btUsb}/power/control' 2>/dev/null`);
    console.log(`蓝牙 USB 模块 ${btUsbSaved.btUsb} 自动挂起已恢复为 ${btUsbSaved.origControl}`);
  } catch (e) {}
};

// 确保蓝牙开启且会话 dde 服务与 bluez 状态同步（会话服务仅在状态转换时刷新，需用关闭-开启循环强制同步）
const ensureBluetoothOn = async (system) => {
  await system.exec('bluetoothctl power on');
  await sleep(1200);
  let info = await getAdapterInfo(system);
  if (!info.powered) {
    await setDdePowered(system, false);
    await sleep(1500);
  }
  await setDdePowered(system, true);
  await sleep(1500);
  if (!(await waitDdePowered(system, true, 12000))) {
    console.log('会话 dde 蓝牙状态未同步，执行关闭-开启循环强制同步');
    await setDdePowered(system, false);
    await sleep(1500);
    await setDdePowered(system, true);
    await sleep(2000);
    await waitDdePowered(system, true, 12000);
  }
  await waitBluezPowered(system, true, 5000);
  return getBluezAdapterCount(system);
};

describe('1503705-【任务栏】【快捷面板】【蓝牙】系统仅有一个蓝牙模块，蓝牙开关状态检查', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await sleep(1000);
    // 前置条件1：关闭蓝牙 USB 模块自动挂起，避免测试过程中模块被挂起
    btUsbSaved = await disableBtUsbAutosuspend(system);
    // 前置条件2：确保蓝牙开启、仅有一个蓝牙模块
    const bluezCount = await ensureBluetoothOn(system);
    const info = await getAdapterInfo(system);
    console.log(`蓝牙模块信息: bluez数量=${bluezCount}, dde数量=${info.count}, dde Powered=${info.powered}`);
    if (bluezCount !== 1) {
      throw new Error(`当前环境检测到 ${bluezCount} 个蓝牙模块，本用例仅适用于单个蓝牙模块环境`);
    }
    if (!info.powered) {
      throw new Error('前置条件失败：蓝牙未能成功开启');
    }
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(1000);
  });

  test('1503705-【任务栏】【快捷面板】【蓝牙】系统仅有一个蓝牙模块，蓝牙开关状态检查', async ({ device, agent, uos, system }) => {
    // 快捷面板中蓝牙功能卡片上的蓝牙图标即蓝牙开关，点击蓝牙图标直接切换蓝牙开关状态（不进入蓝牙列表）。
    // 如需校验蓝牙列表界面中的开关状态，再点击蓝牙卡片区域进入蓝牙列表。
    const BT_SWITCH_TAP_PROMPT = '快捷面板界面中的蓝牙开关（即蓝牙图标，蓝牙功能卡片上包含蓝牙图标、"蓝牙"名称及状态文案，点击蓝牙卡片整体区域即进入蓝牙列表界面，不要点到任务栏或其他功能卡片区域）';
    const enterBtListFromQuickPanel = async (label) => {
      if (!(await openQuickPanel(device, uos, agent))) {
        throw new Error(`${label}失败：快捷面板未打开`);
      }
      for (let attempt = 1; attempt <= 3; attempt++) {
        if (attempt > 1) {
          console.log(`第 ${attempt} 次尝试点击快捷面板蓝牙卡片进入蓝牙列表`);
        }
        await agent.aiTap(BT_SWITCH_TAP_PROMPT, { deepThink: true });
        await sleep(2500);
        try {
          await agent.aiAssert('已进入蓝牙列表界面，显示本机蓝牙名称及蓝牙开关');
          return true;
        } catch (e) {
          console.log(`${label}进入蓝牙列表断言未通过: ${e.message}`);
        }
      }
      return false;
    };
    // 在快捷面板界面点击蓝牙图标（即蓝牙开关），直接切换蓝牙开关状态（不进入蓝牙列表），仅用界面断言
    const tapBluetoothIconInPanel = async (expectOn, label) => {
      await agent.aiTap('快捷面板界面中的蓝牙图标（即蓝牙开关，蓝牙符号图标，位于快捷面板"蓝牙"功能卡片上的图标区域，点击蓝牙图标即直接切换蓝牙开关状态，注意不要点击"蓝牙"名称文字、状态文案和右侧展开箭头）', { deepThink: true });
      await sleep(3000);
      const assertText = expectOn
        ? '屏幕中蓝牙开关显示为开启状态：蓝牙图标/开关为蓝色（高亮）状态，或状态文案为"未连接"'
        : '屏幕中蓝牙开关显示为关闭状态：蓝牙图标/开关为灰色（暗色）状态，或状态文案为"关闭"';
      await aiAssertRetry(agent, assertText, 3);
    };

    // 步骤1: 快捷面板界面，点击蓝牙图标（即蓝牙开关）关闭蓝牙
    console.log('步骤1: 快捷面板界面，点击蓝牙图标（即蓝牙开关）关闭蓝牙');
    if (!(await openQuickPanel(device, uos, agent))) {
      throw new Error('步骤1失败：快捷面板未打开');
    }
    await tapBluetoothIconInPanel(false, '步骤1');
    console.log('步骤1通过：蓝牙开关已关闭（界面确认）');

    // 步骤2: 快捷面板界面，点击蓝牙图标（即蓝牙开关）开启蓝牙
    console.log('步骤2: 快捷面板界面，点击蓝牙图标（即蓝牙开关）开启蓝牙');
    // 若步骤1点击图标后弹出了蓝牙列表或面板被关闭，按 ESC 返回/重新打开快捷面板主界面
    await device.pressKey('ESC');
    await sleep(800);
    let step2PanelOk = false;
    for (let attempt = 1; attempt <= 3 && !step2PanelOk; attempt++) {
      try {
        await agent.aiAssert('快捷面板已打开，面板中显示无线网络、蓝牙等功能图标');
        step2PanelOk = true;
      } catch (e) {
        await agent.aiTap('任务栏右侧托盘区域中的声音图标', { deepThink: true });
        await sleep(2000);
      }
    }
    if (!step2PanelOk) {
      throw new Error('步骤2失败：快捷面板未打开');
    }
    await tapBluetoothIconInPanel(true, '步骤2');
    console.log('步骤2通过：蓝牙开关已开启（界面确认）');

    // 步骤3: 快捷面板界面，进入蓝牙列表界面查看蓝牙开关状态（应保持开启）
    console.log('步骤3: 进入快捷面板蓝牙列表界面，查看蓝牙开关应为开启状态');
    if (!(await enterBtListFromQuickPanel('步骤3'))) {
      throw new Error('步骤3失败：未能进入快捷面板蓝牙列表');
    }
    await aiAssertRetry(agent, '蓝牙列表界面中的蓝牙开关处于开启（蓝色）状态，界面显示本机蓝牙名称（如uos-PC），由于系统仅有一个蓝牙模块，界面不显示模块切换下拉列表', 2);
    console.log('步骤3通过：蓝牙列表界面蓝牙开关为开启状态');

    // 步骤4: 点击任务栏上的蓝牙插件
    console.log('步骤4: 点击任务栏托盘区域的蓝牙插件');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(800);
    if (!(await verifyTrayBluetooth(device, uos, agent, true))) {
      // 不使用快捷面板替代，必须真实点击任务栏蓝牙插件并弹出其专用面板
      throw new Error('步骤4失败：未能点击到任务栏蓝牙插件并弹出蓝牙专用面板');
    }
    console.log('步骤4通过：任务栏蓝牙插件面板蓝牙开关为开启状态');

    // 步骤5: 点击控制中心-蓝牙
    console.log('步骤5: 打开控制中心并进入蓝牙页面');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(800);
    await openControlCenterBluetooth(device, uos, agent, system);
    await aiAssertRetry(agent, '控制中心蓝牙页面中的蓝牙开关（切换按钮）显示为开启状态', 2);
    console.log('步骤5通过：控制中心蓝牙开关为开启状态');

    // 步骤6: 点击控制中心-蓝牙-关闭蓝牙开关
    console.log('步骤6: 点击控制中心蓝牙开关关闭蓝牙');
    let step6Ok = false;
    for (let attempt = 1; attempt <= 3 && !step6Ok; attempt++) {
      if (attempt > 1) {
        console.log(`第 ${attempt} 次尝试点击控制中心蓝牙开关`);
      }
      await agent.aiTap('控制中心蓝牙页面中的蓝牙开关（切换按钮）', { deepThink: true });
      await sleep(2500);
      try {
        await aiAssertRetry(agent, '控制中心蓝牙页面中的蓝牙开关（切换按钮）显示为关闭状态', 2);
        step6Ok = true;
      } catch (e) {
        console.log(`第 ${attempt} 次点击控制中心蓝牙开关后未关闭: ${e.message}`);
      }
    }
    if (!step6Ok) {
      throw new Error('步骤6失败：多次点击控制中心蓝牙开关后仍未关闭');
    }
    console.log('步骤6通过：控制中心蓝牙开关已关闭（界面确认）');

    // 步骤7: 点击任务栏上的蓝牙插件
    console.log('步骤7: 再次点击任务栏托盘区域的蓝牙插件');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(800);
    const step7Ok = await verifyTrayBluetooth(device, uos, agent, false);
    if (!step7Ok) {
      // 不使用快捷面板替代，必须真实点击任务栏蓝牙插件并弹出其专用面板
      throw new Error('步骤7失败：未能点击到任务栏蓝牙插件并弹出蓝牙专用面板');
    }
    console.log('步骤7通过：蓝牙开关为关闭状态');

    // 步骤8: 点击任务栏上的快捷面板插件，进入蓝牙列表检查蓝牙开关状态
    console.log('步骤8: 打开快捷面板进入蓝牙列表，检查蓝牙开关状态');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(800);
    if (!(await enterBtListFromQuickPanel('步骤8'))) {
      throw new Error('步骤8失败：未能进入快捷面板蓝牙列表');
    }
    await aiAssertRetry(agent, '蓝牙列表界面中的蓝牙开关处于关闭（灰色）状态', 2);
    console.log('步骤8通过：快捷面板蓝牙列表蓝牙开关为关闭状态');

    // 步骤9: 快捷面板界面，蓝牙列表界面蓝牙开关状态（应保持关闭）
    console.log('步骤9: 确认蓝牙列表界面蓝牙开关为关闭状态');
    await aiAssertRetry(agent, '蓝牙列表界面中的蓝牙开关处于关闭（灰色）状态，界面显示本机蓝牙名称（如uos-PC）', 2);
    console.log('步骤9通过：蓝牙列表界面蓝牙开关为关闭状态');
  }, { timeout: 1200000, tags: ['1503705', 'level3', 'laptop'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      await system.exec(`killall dde-control-center 2>/dev/null || true`);
    } catch (e) {}
    // 恢复环境：确保蓝牙开启并与 dde 状态同步
    try {
      await ensureBluetoothOn(system);
    } catch (e) {}
    // 恢复蓝牙 USB 模块的自动挂起设置
    try {
      await restoreBtUsbAutosuspend(system);
    } catch (e) {}
    await sleep(1000);
    await uos.showDesktop();
  });
});
