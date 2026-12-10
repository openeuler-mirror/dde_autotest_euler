/**
 * 用例 PMSID: 2023325
 * 用例标题: 【任务栏】【托盘区域】我的设置列表，鼠标hover至已连接的有线网络上
 * 生成时间: 2026-11-02 14:50:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json
//   前置条件：已连接有线网络
//   步骤：点击任务栏网络图标打开网络面板，鼠标 hover 到有线网络 SSID 上
//   预期：显示【断开】按钮，整行显示活动色
// 需求背景：【任务栏】任务栏WiFi/蓝牙列表断开连接交互优化(#41277)
//   已连接的条目 hover 时才出现「断开」按钮，并整行高亮为活动色
//
// 公共方法：网络状态读取、面板浮层判定、「其他网络」分组收起、面板打开（托盘/快捷面板双入口）
//   统一由 common/network-common.js 提供（ESM，用 await import 加载）。
//
// 与 2023331 的区别：本用例入口是「点击任务栏网络图标」（托盘区域），
// 2023331 是「快捷面板 → 无线网络卡片」；其余断言一致。
//
// 实测环境结论（UOS 25 2500 / dde-tray-loader 2.0.42）：
//   1) 两个入口弹出的面板都含「无线网络」与「有线网络」分区（有线网络名称从 nmcli 实时读取）。
//   2) 当「其他网络」分组处于展开状态（10+ 个 SSID）时，「有线网络」分区会被挤出可视区，
//      AI 截图里看起来\"没有有线网络\"，其实只是滚动到视野外 —— 踩过这个坑，别再误判成
//      \"两种入口面板结构不同\"。→ 打开面板后先收起「其他网络」分组再判定条目是否可见。
//   3) 因此\"打开成功\"的判据不是\"弹出了网络面板\"，而是\"面板里能看到目标条目\"；
//      点偏（弹出快捷面板）时关闭后用另一入口重试，由 openNetworkPanelForEntry 统一处理。
//   4) 托盘面板是独立 X 窗口 `dde-shell/panelpopup`：关闭时 10x10，「有没有弹浮层」用 xwininfo
//      判断，不花 AI 时间。
//
// 环境约束（重要）：测试机靠有线网络联网，只 hover 不点击「断开」，收尾兜底断言有线仍 active。
//
// 断言策略（单次 AI 调用 5~10s，只保留必要断言）：
//   1) 结构化：前置条件「已连接有线网络」成立
//   2) 结构化：hover 前该有线连接仍为 active（hover 不会断开）
//   3) 结构化：收尾后有線网络仍 active（不断网）
//   4) AI 视觉：hover 中的已连接有线网络条目显示【断开】按钮且整行显示活动色（本用例最后一次断言，必须保留）
const caseDir = process.env.TESTCASE_DIR;
// 公共方法为 ESM 形式（根 package.json type=module），不能用 require，用动态 import 加载
const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
let net = null;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// 已连接的有线网络名称（hover 目标），beforeAll 从 nmcli 读取
let wiredConnectionName = '';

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

// 网络面板「有线网络」分区中是否能看到已连接的有线条目
const isWiredEntryVisible = ({ agent }) =>
  agent.aiBoolean(`网络面板的"有线网络"分区里能看到名称为"${wiredConnectionName}"的有线网络条目，且该条目右侧带对勾（表示已连接）`);

// hover 到已连接的有线网络条目：AI hover 失败时用 aiLocate + xdotool 兜底
const hoverConnectedWiredEntry = async ({ agent, system }) => {
  const prompt = `网络面板"有线网络"分区中名称为"${wiredConnectionName}"的有线网络条目（该条目右侧带对勾，表示已连接）`;
  try {
    await agent.aiHover(prompt, { deepThink: true });
    return 'AI hover';
  } catch (error) {
    console.log(`  - AI hover 失败，改用定位后移动鼠标: ${String(error.message || error).split('\n')[0]}`);
  }
  const point = await locateCenter(agent, { system }, prompt);
  assertTrue(!!point, `无法定位已连接的有线网络条目"${wiredConnectionName}"`);
  await system.exec(`xdotool mousemove ${point[0]} ${point[1]}`);
  return `定位移动鼠标 (${point[0]}, ${point[1]})`;
};

describe('2023325-【任务栏】【托盘区域】我的设置列表，鼠标hover至已连接的有线网络上', () => {
  beforeAll(async context => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    const { system, uos } = context;
    await net.showDesktopSafely({ system });
    const state = await net.readNetworkState({ system });
    const activeEthernet = net.findActiveEthernet(state);
    console.log(`  - 当前激活的有线连接: ${activeEthernet.length ? activeEthernet.map(item => `${item.name}(${item.device})`).join(', ') : '(无)'}`);
    console.log(`  - 当前激活连接: ${state.activeConnections.map(item => `${item.name}/${item.device}`).join(', ')}`);
    console.log(`  - 当前 WiFi 开关: ${state.wifiRadio}（本用例不改动无线开关）`);
    assertTrue(activeEthernet.length > 0, '前置条件失败：当前没有已连接的有线网络，不满足"已连接有线网络"');
    wiredConnectionName = activeEthernet[0].name;
    console.log(`  - hover 目标（已连接的有线网络）: ${wiredConnectionName}`);
  });

  beforeEach(async ({ device }) => {
    console.log('========== beforeEach ==========');
    await device.releaseAllKeys();
  });

  test('2023325-【任务栏】【托盘区域】我的设置列表，鼠标hover至已连接的有线网络上', async context => {
    const { device, agent, uos, system, env } = context;
    console.log('========== 用例执行开始 ==========');

    // ── 步骤 1/3：点击任务栏网络图标，打开网络面板（判据：有线分区里的目标条目可见） ──
    console.log('[步骤 1/3] 点击任务栏网络图标打开网络面板');
    const openPath = await net.openNetworkPanelForEntry({
      agent,
      device,
      system,
      uos,
      prefer: 'tray',
      isEntryVisible: isWiredEntryVisible,
    });
    console.log(`  - 网络面板打开方式: ${openPath}`);
    console.log(`  - 面板已展示已连接的有线网络"${wiredConnectionName}"`);

    // ── 步骤 2/3：结构化确认 hover 目标仍是「已连接」状态 ──
    console.log(`[步骤 2/3] 结构化确认"${wiredConnectionName}"仍为已连接状态`);
    const state = await net.readNetworkState({ system });
    const activeEthernet = net.findActiveEthernet(state);
    console.log(`  - 激活的有线连接: ${activeEthernet.length ? activeEthernet.map(item => `${item.name}(${item.device})`).join(', ') : '(无)'}`);
    assertTrue(
      activeEthernet.filter(item => item.name === wiredConnectionName).length > 0,
      `"${wiredConnectionName}"不是已连接状态，不满足 hover 目标条件`
    );

    // ── 步骤 3/3：hover 已连接的有线网络并断言出现【断开】按钮 + 整行活动色 ──
    console.log(`[步骤 3/3] 鼠标 hover 到已连接的有线网络"${wiredConnectionName}"上`);
    const hoverPath = await hoverConnectedWiredEntry({ agent, system });
    console.log(`  - hover 方式: ${hoverPath}`);
    await sleep(1200);
    await agent.logScreenshot('hover 已连接的有线网络');

    console.log('  - 断言：hover 中的已连接有线网络条目显示【断开】按钮，且整行显示活动色');
    await agent.aiAssert(`网络面板"有线网络"分区中，鼠标正悬停的那条网络条目（名称为"${wiredConnectionName}"）上显示了一个"断开"按钮（按钮文字为"断开"），并且该条目整行背景高亮显示为活动色（选中/悬停高亮效果），而不是和其他未悬停条目一样的普通背景色`);

    console.log('  - 用例执行结束，hover 已连接有线网络显示【断开】按钮且整行显示活动色，符合预期');
  }, { timeout: 600000, tags: ['2023325', 'level3'] });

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

    // 2. 兜底确认有线网络仍在连接（不断网）
    await net.ensureWiredNetworkActive({ system, env });

    // 3. 重启 NetworkManager：脚本反复增删网络配置后，802.1X 端口授权可能卡成"网关能 ping 通、
    //    外网访问不了"的中间态（实测重启后立即恢复），同时清理 NM 自动生成的重复有线配置
    const finalState = await net.restartNetworkManager({ system, env });
    console.log(`  - 收尾后激活连接: ${finalState.activeConnections.map(item => `${item.name}/${item.device}`).join(', ')}`);
    console.log(`  - 剩余连接配置: ${finalState.profiles.map(profile => profile.name).join(', ')}`);
    console.log(`  - 收尾后 WiFi 开关: ${finalState.wifiRadio}`);

    await device.releaseAllKeys();
    console.log('  - 环境清理完成');
  });
});
