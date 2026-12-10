/**
 * 用例 PMSID: 2023335
 * 用例标题: 【任务栏】【托盘区域】我的设置列表，鼠标hover至未连接的有线网络上
 * 生成时间: 2026-11-02 15:15:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json
//   步骤：点击任务栏网络图标打开网络面板，鼠标 hover 到未连接的有线网络上
//   预期：不显示任何按钮
// 需求背景：【任务栏】任务栏WiFi/蓝牙列表断开连接交互优化(#41277)
//   已连接的条目 hover 时才出现「断开」按钮，未连接条目 hover 不应出现任何按钮
//
// 公共方法：网络状态读取、面板浮层判定、「其他网络」分组收起、面板打开（托盘/快捷面板双入口）
//   统一由 common/network-common.js 提供（ESM，用 await import 加载）。
//
// 环境约束（重要）：测试机靠有线网络联网，不能让网络中断。
//   前置条件用 nmcli 创建一个「未连接」的有线连接配置（autoconnect=no，且不绑定网卡），
//   它不会顶掉现有「有线连接」；收尾时删除该配置，并兜底确认原有线连接仍处于 active。
//
// 实测环境结论（UOS 25 2500 / dde-tray-loader 2.0.42）：
//   1) 托盘网络图标 → 「无线网络」详情面板，面板内含「有线网络」分区；但当「其他网络」分组
//      处于展开状态（10+ 个 SSID）时，有线分区会被挤出可视区 —— AI 截图里看起来\"没有有线网络\"，
//      其实是滚动到视野外。→ 打开面板后先收起「其他网络」分组即可看到未连接的有线条目。
//      （旧版本用\"关闭无线网络让面板刷新\"的绕法，现已不需要，本用例不再改动无线开关）
//   2) 有线连接配置不能绑定具体网卡（ifname），否则设置界面/托盘都不展示它；
//      用 `nmcli connection add type ethernet con-name X autoconnect no` 与设置界面一致。
//   3) 托盘面板是独立 X 窗口 `dde-shell/panelpopup`：关闭时 10x10，打开后为真实尺寸，
//      「面板是否打开」用 xwininfo 判断，不花 AI 时间。
//   4) 打开成功的判据是「目标条目可见」，不是\"弹出了面板\"（点偏会弹出快捷面板）。
//
// 断言策略（单次 AI 调用 5~10s，只保留必要断言）：
//   1) 结构化：临时有线配置已创建、autoconnect=no、未激活（保证 hover 目标存在）
//   2) 结构化：原有线连接全程保持 active（不断网）
//   3) AI 视觉：hover 中的未连接有线网络条目不显示任何按钮（本用例最后一次断言，必须保留）
const caseDir = process.env.TESTCASE_DIR;
// 公共方法为 ESM 形式（根 package.json type=module），不能用 require，用动态 import 加载
const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
let net = null;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// 临时创建的「未连接有线连接」名称（hover 目标）
const PROFILE_NAME = '构建未连接的有线连接';

// 按名称查连接配置
const findProfile = (state, name) => state.profiles.filter(profile => profile.name === name)[0];

// 创建「未连接的有线连接」配置：不绑定网卡（与设置界面一致）、autoconnect=no
const createUnconnectedWiredProfile = async ({ system, env }) => {
  const before = await net.readNetworkState({ system });
  const activeEthernet = net.findActiveEthernet(before);
  console.log(`  - 当前激活的有线连接: ${activeEthernet.length ? activeEthernet.map(item => `${item.name}(${item.device})`).join(', ') : '(无)'}`);
  console.log(`  - 当前 WiFi 开关: ${before.wifiRadio}（本用例不改动无线开关）`);

  // 幂等：先清理同名残留（上次异常退出的场景）
  if (findProfile(before, PROFILE_NAME)) {
    console.log(`  - 发现同名残留配置，先删除: ${PROFILE_NAME}`);
    await system.exec(net.sudoCmd(env.testPassword, `nmcli connection delete '${PROFILE_NAME}'`));
  }

  const addResult = await system.exec(
    net.sudoCmd(env.testPassword, `nmcli connection add type ethernet con-name '${PROFILE_NAME}' autoconnect no`)
  );
  console.log(`  - 创建结果: ${String(addResult.stdout || '').trim() || '(无输出)'}${String(addResult.stderr || '').trim() ? ` [stderr] ${String(addResult.stderr || '').trim()}` : ''}`);
  // 双重保险：显式再关一次自动连接
  await system.exec(net.sudoCmd(env.testPassword, `nmcli connection modify '${PROFILE_NAME}' connection.autoconnect no`));

  const after = await net.readNetworkState({ system });
  return { profile: findProfile(after, PROFILE_NAME), state: after };
};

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

// 网络面板「有线网络」分区中是否能看到未连接的有线条目（该条目右侧没有对勾）
const isWiredEntryVisible = ({ agent }) =>
  agent.aiBoolean(`网络面板中已显示"有线网络"分区，并且能看到名称为"${PROFILE_NAME}"的有线网络条目`);

// hover 到未连接的有线网络条目：AI hover 失败时用 aiLocate + xdotool 兜底
const hoverUnconnectedWiredEntry = async ({ agent, system }) => {
  const prompt = `网络面板"有线网络"分区中名称为"${PROFILE_NAME}"的条目`;
  try {
    await agent.aiHover(prompt, { deepThink: true });
    return 'AI hover';
  } catch (error) {
    console.log(`  - AI hover 失败，改用定位后移动鼠标: ${String(error.message || error).split('\n')[0]}`);
  }
  const point = await locateCenter(agent, { system }, prompt);
  assertTrue(!!point, `无法定位未连接的有线网络条目"${PROFILE_NAME}"`);
  await system.exec(`xdotool mousemove ${point[0]} ${point[1]}`);
  return `定位移动鼠标 (${point[0]}, ${point[1]})`;
};

describe('2023335-【任务栏】【托盘区域】我的设置列表，鼠标hover至未连接的有线网络上', () => {
  beforeAll(async context => {
    console.log('========== beforeAll ==========');
    net = await import(NET_COMMON_PATH);
    const { system, uos, env } = context;
    await net.showDesktopSafely({ system });
    const created = await createUnconnectedWiredProfile({ system, env });
    console.log(`  - 临时有线配置: ${created.profile ? `${created.profile.name} (type=${created.profile.type}, autoconnect=${created.profile.autoconnect})` : '(创建失败)'}`);
    console.log(`  - 激活连接（应仍为原有线连接）: ${created.state.activeConnections.map(item => `${item.name}/${item.device}`).join(', ')}`);
    assertTrue(!!created.profile, `前置条件失败：未创建出"${PROFILE_NAME}"有线配置`);
    assertEqual(created.profile.autoconnect, 'no', `前置条件失败："${PROFILE_NAME}"的自动连接开关未关闭`);
    assertTrue(
      created.state.activeConnections.filter(item => item.name === PROFILE_NAME).length === 0,
      `前置条件失败：临时有线配置"${PROFILE_NAME}"处于已连接状态，不是"未连接"网络`
    );
    assertTrue(net.findActiveEthernet(created.state).length > 0, '前置条件失败：当前没有已连接的有线网络（测试机可能已断网）');
  });

  beforeEach(async ({ device }) => {
    console.log('========== beforeEach ==========');
    await device.releaseAllKeys();
  });

  test('2023335-【任务栏】【托盘区域】我的设置列表，鼠标hover至未连接的有线网络上', async context => {
    const { device, agent, uos, system } = context;
    console.log('========== 用例执行开始 ==========');

    // ── 步骤 1/4：点击任务栏网络图标，打开网络面板（判据：未连接的有线条目可见） ──
    console.log('[步骤 1/4] 点击任务栏网络图标打开网络面板');
    const openPath = await net.openNetworkPanelForEntry({
      agent,
      device,
      system,
      uos,
      prefer: 'tray',
      isEntryVisible: isWiredEntryVisible,
    });
    console.log(`  - 网络面板打开方式: ${openPath}`);
    console.log(`  - 面板已展示未连接的有线网络"${PROFILE_NAME}"`);

    // ── 步骤 2/4：结构化确认目标仍是「未连接」的有线网络 ──
    console.log(`[步骤 2/4] 结构化确认"${PROFILE_NAME}"仍为未连接状态`);
    const state = await net.readNetworkState({ system });
    const profile = findProfile(state, PROFILE_NAME);
    console.log(`  - 配置存在=${!!profile}，autoconnect=${profile ? profile.autoconnect : '(无)'}，已激活=${state.activeConnections.filter(item => item.name === PROFILE_NAME).length > 0}`);
    assertTrue(!!profile, `网络面板中展示的"${PROFILE_NAME}"配置不存在`);
    assertTrue(
      state.activeConnections.filter(item => item.name === PROFILE_NAME).length === 0,
      `"${PROFILE_NAME}"已变成已连接状态，不属于"未连接的有线网络"`
    );
    assertTrue(net.findActiveEthernet(state).length > 0, '前置条件失败：当前有线网络未连接，测试机可能已断网');

    // ── 步骤 3/4：hover 未连接的有线网络 ──
    console.log(`[步骤 3/4] 鼠标 hover 到未连接的有线网络"${PROFILE_NAME}"上`);
    const hoverPath = await hoverUnconnectedWiredEntry({ agent, system });
    console.log(`  - hover 方式: ${hoverPath}`);
    await sleep(1200);
    await agent.logScreenshot('hover 未连接的有线网络');

    // ── 步骤 4/4：断言 hover 中不显示任何按钮 ──
    console.log('  - 断言：hover 中的未连接有线网络条目不显示任何按钮');
    await agent.aiAssert(`网络面板"有线网络"分区中，鼠标正悬停的那条网络条目（名称为"${PROFILE_NAME}"）上不显示任何按钮或操作图标（没有"连接"按钮、没有"断开"按钮、没有更多/省略号/设置按钮），该条目上只有网络名称文字与网卡图标`);

    console.log('  - 用例执行结束，hover 未连接有线网络不显示任何按钮，符合预期');
  }, { timeout: 600000, tags: ['2023335', 'level3'] });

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

    // 2. 删除临时有线配置（幂等），本用例未改动 WiFi 开关、无需恢复
    const beforeDelete = await net.readNetworkState({ system });
    if (findProfile(beforeDelete, PROFILE_NAME)) {
      const deleteResult = await system.exec(net.sudoCmd(env.testPassword, `nmcli connection delete '${PROFILE_NAME}'`));
      console.log(`  - 删除临时有线配置: ${String(deleteResult.stdout || '').trim() || '(无输出)'}`);
    } else {
      console.log('  - 临时有线配置不存在，无需删除');
    }
    const afterDelete = await net.readNetworkState({ system });
    assertTrue(!findProfile(afterDelete, PROFILE_NAME), `收尾失败：临时有线配置"${PROFILE_NAME}"未删除`);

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
