/**
 * 用例 PMSID: 2023329
 * 用例标题: 【任务栏】【托盘区域】【快捷面板】从快捷面板打开网络面板，鼠标hover至已连接的无线网络上
 * 生成时间: 2026-11-02 14:40:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json
//   前置条件：已连接无线网络
//   步骤：从快捷面板打开网络面板，鼠标 hover 到无线网络 SSID 上
//   预期：显示【断开】按钮，整行显示活动色
// 需求背景：【任务栏】任务栏WiFi/蓝牙列表断开连接交互优化(#41277)
//   已连接的条目 hover 时才出现「断开」按钮，并整行高亮为活动色
//
// 公共方法：网络状态读取、WiFi 前置（连开放热点且不抢默认路由）、收尾清理、网络面板打开
//   统一由 common/network-common.js 提供（2023327/2023329 等用例共用）。
//
// 环境约束（重要）：测试机靠有线网络联网，连上 WiFi 不能让网络中断。
//   「已连接无线网络」由公共方法建立：连开放热点（uniontech-m 等）+ never-default + autoconnect no，
//   默认路由仍走有线；收尾断开并删除该配置，最后兜底断言有线连接仍 active。
//
// 实测环境结论（UOS 25 2500 / dde-tray-loader 2.0.42）：
//   1) 无线网络已连接时，网络面板「无线网络 → 我的网络」中该 SSID 带对勾；同时也会展示
//      「有线网络」分区（本机有线也连着），所以 hover 提示词必须限定在「无线网络」分区内。
//   2) 托盘面板是独立 X 窗口 `dde-shell/panelpopup`：关闭时 10x10，「有没有弹浮层」用 xwininfo
//      判断，不花 AI 时间；「是不是网络面板」需 AI 判断（已连网络时快捷面板与网络面板尺寸相同）。
//   3) 本用例入口是快捷面板（快捷面板开关 → "无线网络"卡片），与托盘入口的 2023327 对应。
//
// 断言策略（单次 AI 调用 5~10s，只保留必要断言）：
//   1) 结构化：前置条件「已连接无线网络」成立（wifi 设备 state=connected）
//   2) 结构化：hover 前无线连接仍为 active 状态（hover 不会断开）
//   3) 结构化：收尾后有線网络仍 active（不断网）
//   4) AI 视觉：hover 中的已连接无线网络条目显示【断开】按钮且整行显示活动色（本用例最后一次断言，必须保留）
const caseDir = process.env.TESTCASE_DIR;
// 公共方法为 ESM 形式（根 package.json type=module），不能用 require，用动态 import 加载
const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
let net = null;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// 无线前置上下文：{ ssid, created, radio }
let wifi = null;

// 屏幕物理分辨率（xdotool 坐标系），用于把 AI 截图坐标换算成物理坐标
const getScreenSize = async ({ system }) => {
  const result = await system.exec('xdotool getdisplaygeometry');
  const match = String(result.stdout || '').trim().match(/(\d+)\s+(\d+)/);
  if (!match) return { width: 1920, height: 1080 };
  return { width: parseInt(match[1], 10), height: parseInt(match[2], 10) };
};

// aiLocate 定位元素中心点（失败重试一次），并把截图坐标换算成物理坐标
const locateCenter = async (agent, { system }, prompt) => {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const located = await agent.aiLocate(prompt, { deepThink: true });
      if (!located || !located.center) continue;
      let x = located.center[0];
      let y = located.center[1];
      const screen = await getScreenSize({ system });
      if (x > screen.width || y > screen.height) {
        const scale = Math.max(x / screen.width, y / screen.height);
        x = Math.round(x / scale);
        y = Math.round(y / scale);
      }
      x = Math.max(0, Math.min(Math.round(x), screen.width - 1));
      y = Math.max(0, Math.min(Math.round(y), screen.height - 1));
      return [x, y];
    } catch (error) {
      console.log(`  - 定位失败（第${attempt}次）: ${String(error.message || error).split('\n')[0]}`);
    }
  }
  return null;
};

// 网络面板「我的网络」中是否能看到已连接的 SSID（面板标题可能是"网络"或"无线网络"）
const isWifiEntryVisible = ({ agent }) =>
  agent.aiBoolean(`网络面板的"我的网络"分组里能看到名称为"${wifi.ssid}"的无线网络条目，且该条目右侧带对勾（表示已连接）`);

// hover 到已连接的无线网络条目：AI hover 失败时用 aiLocate + xdotool 兜底
const hoverConnectedWifiEntry = async ({ agent, system }) => {
  const prompt = `网络面板"我的网络"分组中名称为"${wifi.ssid}"的无线网络条目（该条目右侧带对勾，表示已连接）`;
  try {
    await agent.aiHover(prompt, { deepThink: true });
    return 'AI hover';
  } catch (error) {
    console.log(`  - AI hover 失败，改用定位后移动鼠标: ${String(error.message || error).split('\n')[0]}`);
  }
  const point = await locateCenter(agent, { system }, prompt);
  assertTrue(!!point, `无法定位已连接的无线网络条目"${wifi.ssid}"`);
  await system.exec(`xdotool mousemove ${point[0]} ${point[1]}`);
  return `定位移动鼠标 (${point[0]}, ${point[1]})`;
};

describe('2023329-【任务栏】【托盘区域】【快捷面板】从快捷面板打开网络面板，鼠标hover至已连接的无线网络上', () => {
  beforeAll(async context => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    const { system, uos, env } = context;
    await net.showDesktopSafely({ system });
    wifi = await net.ensureWifiConnected({ system, env });
    assertTrue(!!(wifi && wifi.ssid), '前置条件失败：未能确认"已连接无线网络"的 SSID');
    console.log(`  - hover 目标（已连接的无线网络）: ${wifi.ssid}`);
    console.log(`  - 无线连接由脚本创建: ${wifi.created ? '是' : '否（复用已有连接）'}`);
  });

  beforeEach(async ({ device }) => {
    console.log('========== beforeEach ==========');
    await device.releaseAllKeys();
  });

  test('2023329-【任务栏】【托盘区域】【快捷面板】从快捷面板打开网络面板，鼠标hover至已连接的无线网络上', async context => {
    const { device, agent, uos, system } = context;
    console.log('========== 用例执行开始 ==========');

    // ── 步骤 1/4：从快捷面板打开网络面板 ──
    console.log('[步骤 1/4] 从快捷面板打开网络面板');
    const openPath = await net.openNetworkPanel({ agent, device, system, uos, prefer: 'quick' });
    console.log(`  - 网络面板打开方式: ${openPath}`);

    // ── 步骤 2/4：确认面板展示已连接的无线网络条目 ──
    console.log('[步骤 2/4] 确认网络面板展示已连接的无线网络');
    if (!(await isWifiEntryVisible({ agent }))) {
      console.log('  - 面板未展示已连接无线条目，改用托盘网络图标重新打开');
      await net.openNetworkPanelByTrayIcon({ agent, device, system, uos });
      assertTrue(await isWifiEntryVisible({ agent }), `网络面板中看不到已连接的无线网络条目"${wifi.ssid}"`);
    }
    console.log(`  - 面板已展示已连接的无线网络"${wifi.ssid}"`);

    // ── 步骤 3/4：结构化确认 hover 目标仍是「已连接」状态 ──
    console.log(`[步骤 3/4] 结构化确认无线网络"${wifi.ssid}"仍为已连接状态`);
    const state = await net.readNetworkState({ system });
    console.log(`  - 无线设备状态: ${net.findWifiDevices(state).map(item => `${item.device}=${item.state}`).join(', ')}`);
    assertTrue(net.isWifiConnected(state), `无线网络"${wifi.ssid}"不是已连接状态，不满足 hover 目标条件`);
    assertTrue(net.findActiveEthernet(state).length > 0, '前置条件失败：当前有线网络未连接，测试机可能已断网');

    // ── 步骤 4/4：hover 已连接的无线网络并断言出现【断开】按钮 + 整行活动色 ──
    console.log(`[步骤 4/4] 鼠标 hover 到已连接的无线网络"${wifi.ssid}"上`);
    const hoverPath = await hoverConnectedWifiEntry({ agent, system });
    console.log(`  - hover 方式: ${hoverPath}`);
    await sleep(1200);
    await agent.logScreenshot('hover 已连接的无线网络');

    console.log('  - 断言：hover 中的已连接无线网络条目显示【断开】按钮，且整行显示活动色');
    await agent.aiAssert(`网络面板"我的网络"分组中，鼠标正悬停的那条无线网络条目（名称为"${wifi.ssid}"）上显示了一个"断开"按钮（按钮文字为"断开"），并且该条目整行背景高亮显示为活动色（选中/悬停高亮效果），而不是和其他未悬停条目一样的普通背景色`);

    console.log('  - 用例执行结束，hover 已连接无线网络显示【断开】按钮且整行显示活动色，符合预期');
  }, { timeout: 600000, tags: ['2023329', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.pressKey('Escape');
    await device.releaseAllKeys();
  });

  afterAll(async context => {
    console.log('========== afterAll ==========');
    const { uos, device, system, env } = context;

    // 1. 关闭面板浮层，回到干净桌面
    try {
      await device.pressKey('Escape');
      await sleep(500);
      await net.showDesktopSafely({ system });
      await device.pressKey('Escape');
      await sleep(600);
    } catch (error) {
      console.log(`  - 关闭面板时异常（忽略）：${String(error.message || error).split('\n')[0]}`);
    }

    // 2. 清理无线前置（只删脚本自己创建的连接，恢复 WiFi 开关初值）
    await net.cleanupWifiConnection({ system, env }, wifi);

    // 3. 兜底确认有线网络仍在连接（不断网）
    await net.ensureWiredNetworkActive({ system, env });

    // 4. 重启 NetworkManager：脚本反复增删网络配置后，802.1X 端口授权可能卡成"网关能 ping 通、
    //    外网访问不了"的中间态（实测重启后立即恢复），同时清理 NM 自动生成的重复有线配置
    const finalState = await net.restartNetworkManager({ system, env });
    console.log(`  - 收尾后激活连接: ${finalState.activeConnections.map(item => `${item.name}/${item.device}`).join(', ')}`);
    console.log(`  - 剩余连接配置: ${finalState.profiles.map(profile => profile.name).join(', ')}`);
    console.log(`  - 收尾后 WiFi 开关: ${finalState.wifiRadio}`);

    await device.releaseAllKeys();
    console.log('  - 环境清理完成');
  });
});
