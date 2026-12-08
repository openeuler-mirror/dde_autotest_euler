/**
 * 用例 PMSID: 1818369
 * 用例标题: 【任务栏】【插件区域】【声音】鼠标滚轮在托盘处调节音量
 * 生成时间: 2026-11-03 10:55:00
 * 用例编写人: UT002998(熊林辉)
 */

// 用例来源：Q4DDE-任务栏测试用例自动化脚本转换-用例.json
//   需求：SR-01314 任务栏旧插件兼容
//   前置条件：测试机有输出设备，输出音量为 50%
//   步骤：1) 鼠标移动至任务栏音量图标，向下滑动滚轮
//         2) 鼠标移动至任务栏音量图标，向上滑动滚轮
//   预期：1) 音量降低 2%，tips 显示当前音量为 48%
//         2) 音量升高 2%，tips 显示当前音量为 50%
//
// 实测环境结论（UOS 25 2500 / PipeWire + pulse 兼容层，dde-tray-loader 音量插件）：
//   1) 托盘音量图标每滚一格 = ±2%（实测 50 → 48 → 50），与用例预期一致；向下滚 = `xdotool click 5`，
//      向上滚 = `xdotool click 4`（滚轮事件由 dde-shell 面板的音量插件消费）。
//   2) hover 后约 1s 弹出提示气泡，文案为「当前音量 50%」；滚动时气泡文字实时刷新为「当前音量 48%」。
//   3) 气泡是独立 X 窗口 `dde-shell/paneltooltip`：可见时尺寸 85x24，隐藏时退化为 10x10，
//      所以「气泡有没有出现」用 xwininfo 判尺寸即可，不用花 AI 时间（与 network-common 判面板浮层同一套路）。
//   4) 音量的结构化读取用 pactl（整数百分比，无取整歧义），AI 只负责读气泡文案，
//      避免用 AI 判数值（视觉读数字易误判，且每次调用 8~15s）。
//   5) 不能用框架的 uos.showDesktop()：它把 Super+D 注入成「先按 Super、再按 d」两次独立按键，
//      Super 单独按下就是启动器快捷键 → 启动器被打开、d 被输进启动器搜索框（桌面并未显示）。
//      改用 common 的 showDesktopSafely（xdotool 组合键 super+d + 启动器回读校验）。
//
// 断言策略（精简但保留最终视觉断言）：
//   1) 结构化：前置「有输出设备」+ 输出音量 50%
//   2) 结构化：下滚一格后 pactl 读到 48%（滚轮没落到音量图标上会读不到变化 → 重新定位重试）
//   3) AI 视觉：气泡显示「当前音量 48%」
//   4) 结构化：上滚一格后回到 50%
//   5) AI 视觉：气泡显示「当前音量 50%」
const caseDir = process.env.TESTCASE_DIR;
// 公共方法为 ESM 形式（根 package.json type=module），不能用 require，用动态 import 加载
// 复用 network-common.js 里与网络无关的通用工具：locatePointOnScreen（AI 定位 + 截图坐标还原）
const NET_COMMON_PATH = `${caseDir}midscene_dde/common/network-common.js`;
let net = null;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const DEFAULT_VOLUME = 50; // 用例前置音量（%）
const STEP = 2; // 托盘滚轮一格 = 2%
// 托盘音量图标（喇叭形状，位于麦克风图标和网络图标之间）
const VOLUME_ICON_PROMPT = '任务栏最右侧托盘区域里的音量图标（喇叭形状，位于麦克风图标右侧、网络图标左侧）';
// AI 读气泡文案的提问（气泡是 Qt 浮层，AT-SPI 不暴露文字，只能靠视觉读）
const TIP_QUERY = '任务栏音量图标上方弹出的提示气泡里显示的文字内容是什么？请原样输出气泡中的全部文字（例如"当前音量 48%"）；如果屏幕上没有提示气泡，只回答"无"。';

// hover 后记住的图标坐标，用于后续在气泡消失时重新 hover（不必再花 AI 调用）
let volumeIconPoint = null;

const readSinkVolume = async ({ system }) => {
  const result = await system.exec('pactl get-sink-volume @DEFAULT_SINK@');
  const matched = String(result.stdout || '').match(/(\d+)%/);
  if (!matched) {
    throw new Error(`读取输出音量失败: ${String(result.stdout || '').trim() || '(空)'}`);
  }
  return parseInt(matched[1], 10);
};

const listSinks = async ({ system }) => {
  const result = await system.exec('pactl list short sinks');
  return String(result.stdout || '')
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && line.indexOf('null-sink') === -1);
};

const setSinkVolume = async ({ system }, percent) => {
  await system.exec(`pactl set-sink-volume @DEFAULT_SINK@ ${percent}%`);
  const current = await readSinkVolume({ system });
  console.log(`  - 设置输出音量 ${percent}%，读回: ${current}%`);
  return current;
};

// 音量变化是异步生效的，轮询等目标值（最多 4s）
const waitSinkVolume = async ({ system }, expected, timeoutMs = 4000) => {
  const deadline = Date.now() + timeoutMs;
  let current = await readSinkVolume({ system });
  while (current !== expected && Date.now() < deadline) {
    await sleep(200);
    current = await readSinkVolume({ system });
  }
  return current;
};

// 托盘提示气泡是否可见：`dde-shell/paneltooltip` 隐藏时是 10x10，可见时恢复正常尺寸
const isVolumeTooltipVisible = async ({ system }) => {
  const result = await system.exec('xwininfo -root -tree 2>/dev/null | grep "dde-shell/paneltooltip"');
  const lines = String(result.stdout || '').split('\n').filter(Boolean);
  return lines.some(line => {
    const matched = line.match(/(\d+)x(\d+)\+/);
    return !!matched && parseInt(matched[1], 10) > 10 && parseInt(matched[2], 10) > 10;
  });
};

// 鼠标移到托盘音量图标上（AI 定位 + xdotool 移动；AI hover 兜底），并确认气泡出现
const hoverVolumeIcon = async context => {
  const { agent, system } = context;
  const point = await net.locatePointOnScreen(agent, context, VOLUME_ICON_PROMPT, 3);
  assertTrue(!!point, '无法定位任务栏托盘区域的音量图标');
  await system.exec(`xdotool mousemove ${point[0]} ${point[1]}`);
  await sleep(1300);
  if (!(await isVolumeTooltipVisible(context))) {
    console.log('  - 定位后气泡未出现，改用 AI hover 兜底');
    try {
      await agent.aiHover(VOLUME_ICON_PROMPT, { deepThink: true });
    } catch (error) {
      console.log(`  - AI hover 失败: ${String(error.message || error).split('\n')[0]}`);
    }
    await sleep(1300);
    const location = await system.exec('xdotool getmouselocation --shell');
    const matchedX = String(location.stdout || '').match(/X=(\d+)/);
    const matchedY = String(location.stdout || '').match(/Y=(\d+)/);
    if (matchedX && matchedY) {
      volumeIconPoint = [parseInt(matchedX[1], 10), parseInt(matchedY[1], 10)];
    }
  } else {
    volumeIconPoint = point;
  }
  const visible = await isVolumeTooltipVisible(context);
  assertTrue(visible, '鼠标停在任务栏音量图标上后没有出现提示气泡');
  console.log(`  - 鼠标已停在音量图标 (${volumeIconPoint ? volumeIconPoint.join(', ') : '未知'})，提示气泡已出现`);
};

// 气泡可能在一段时间/AI 调用后消失：离开再移回图标上重新触发 hover
const hoverVolumeIconAgain = async ({ system }) => {
  assertTrue(!!volumeIconPoint, '还没有记录音量图标坐标，无法重新 hover');
  const [x, y] = volumeIconPoint;
  await system.exec(`xdotool mousemove ${x} ${y - 60}`);
  await sleep(400);
  await system.exec(`xdotool mousemove ${x} ${y}`);
  await sleep(1300);
  return isVolumeTooltipVisible({ system });
};

// 读气泡文案（AI 视觉），失败重试一次；返回去掉空白的文案便于比对
const readTooltipText = async context => {
  const result = await context.agent.aiQuery(TIP_QUERY);
  const text = typeof result === 'string' ? result : JSON.stringify(result === undefined ? '' : result);
  return String(text || '').replace(/\s+/g, '');
};

const assertTooltipShowsVolume = async (context, percent) => {
  let last = '';
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (!(await isVolumeTooltipVisible(context))) {
      console.log('  - 气泡已消失，重新 hover 音量图标');
      await hoverVolumeIconAgain(context);
    }
    last = await readTooltipText(context);
    console.log(`  - 第${attempt}次读取提示气泡: ${last || '(空)'}`);
    if (last.indexOf(`${percent}%`) !== -1 && last.indexOf('音量') !== -1) {
      return last;
    }
    if (attempt < 2) await sleep(600);
  }
  assertTrue(false, `提示气泡未显示"当前音量 ${percent}%"，实际读到: ${last || '(空)'}`);
};

// 滚轮一格：向下 = 音量 -2%，向上 = 音量 +2%（xdotool click 4/5 作用在当前鼠标位置）
const scrollWheel = async ({ system }, direction) => {
  const button = direction === 'down' ? 5 : 4;
  await system.exec(`xdotool click ${button}`);
  await sleep(400);
};

describe('1818369-【任务栏】【插件区域】【声音】鼠标滚轮在托盘处调节音量', () => {
  beforeAll(async context => {
    console.log('========== beforeAll ==========');
    const { system } = context;
    net = await import(NET_COMMON_PATH);
    // 显示桌面（安全版）：框架的 uos.showDesktop() 会把 Super+D 拆成两次按键 → 误开启动器
    const desktopReady = await net.showDesktopSafely({ system });
    assertTrue(desktopReady, '显示桌面后启动器仍然处于打开状态');
    // 前置条件 1：有输出设备
    const sinks = await listSinks({ system });
    console.log(`  - 检查输出设备: ${sinks.length} 个`);
    sinks.forEach(sink => console.log(`    · ${sink}`));
    assertTrue(sinks.length > 0, '前置条件不满足：测试机没有输出设备');
    // 前置条件 2：输出音量 50%
    const volume = await setSinkVolume({ system }, DEFAULT_VOLUME);
    assertEqual(volume, DEFAULT_VOLUME, `前置条件不满足：输出音量应为 ${DEFAULT_VOLUME}%`);
    // 托盘面板若残留浮层会挡住音量图标，先按 Esc 收起
    if (await net.isPanelPopupOpen({ system })) {
      console.log('  - 检测到托盘面板浮层未关闭，按 Esc 收起');
      await context.device.pressKey('Escape');
      await sleep(600);
    }
  });

  beforeEach(async ({ device }) => {
    console.log('========== beforeEach ==========');
    await device.releaseAllKeys();
  });

  test('1818369-【任务栏】【插件区域】【声音】鼠标滚轮在托盘处调节音量', async context => {
    console.log('========== 用例执行开始 ==========');
    const { agent, system } = context;

    // 步骤 1：鼠标移动至任务栏音量图标，向下滑动滚轮 → 音量降低 2%（50% → 48%）
    console.log('[步骤 1/2] 鼠标移动至任务栏音量图标，向下滚动滚轮一格，预期音量 48% 且 tips 显示“当前音量 48%”');
    await hoverVolumeIcon(context);
    await scrollWheel({ system }, 'down');
    let volume = await waitSinkVolume({ system }, DEFAULT_VOLUME - STEP);
    if (volume !== DEFAULT_VOLUME - STEP) {
      console.log(`  - 向下滚动未生效（当前 ${volume}%），重新定位音量图标后重试`);
      await hoverVolumeIcon(context);
      await scrollWheel({ system }, 'down');
      volume = await waitSinkVolume({ system }, DEFAULT_VOLUME - STEP);
    }
    console.log(`  - 向下滚动一格后音量: ${volume}%`);
    assertEqual(volume, DEFAULT_VOLUME - STEP, `向下滚动滚轮后音量应降低 ${STEP}%，实际 ${volume}%`);
    const downTip = await assertTooltipShowsVolume(context, DEFAULT_VOLUME - STEP);
    console.log(`  - 结果: 音量降低 ${STEP}% 到 ${volume}%，tips 显示「${downTip}」`);

    // 步骤 2：鼠标移动至任务栏音量图标，向上滑动滚轮 → 音量升高 2%（48% → 50%）
    console.log('[步骤 2/2] 鼠标移动至任务栏音量图标，向上滚动滚轮一格，预期音量 50% 且 tips 显示“当前音量 50%”');
    await hoverVolumeIconAgain({ system });
    await scrollWheel({ system }, 'up');
    volume = await waitSinkVolume({ system }, DEFAULT_VOLUME);
    if (volume !== DEFAULT_VOLUME) {
      console.log(`  - 向上滚动未生效（当前 ${volume}%），重新定位音量图标后重试`);
      await hoverVolumeIcon(context);
      await scrollWheel({ system }, 'up');
      volume = await waitSinkVolume({ system }, DEFAULT_VOLUME);
    }
    console.log(`  - 向上滚动一格后音量: ${volume}%`);
    assertEqual(volume, DEFAULT_VOLUME, `向上滚动滚轮后音量应升高 ${STEP}%，实际 ${volume}%`);
    const upTip = await assertTooltipShowsVolume(context, DEFAULT_VOLUME);
    console.log(`  - 结果: 音量升高 ${STEP}% 到 ${volume}%，tips 显示「${upTip}」`);

    await agent.logScreenshot('滚轮调节音量后的托盘提示气泡');
    console.log('  - 用例执行结束，滚轮调节音量与提示气泡校验通过');
  }, { timeout: 600000, tags: ['1818369', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('========== afterEach ==========');
    await device.releaseAllKeys();
  });

  afterAll(async context => {
    console.log('========== afterAll ==========');
    const { system, device } = context;
    // 1. 恢复输出音量到前置状态 50%
    const volume = await setSinkVolume({ system }, DEFAULT_VOLUME);
    assertEqual(volume, DEFAULT_VOLUME, `收尾恢复输出音量 ${DEFAULT_VOLUME}% 失败，实际 ${volume}%`);
    // 2. 鼠标移开，收起托盘提示气泡
    await system.exec('xdotool mousemove 960 540');
    await sleep(800);
    const visible = await isVolumeTooltipVisible({ system });
    console.log(`  - 鼠标移开后提示气泡是否残留: ${visible ? '是' : '否'}`);
    assertFalse(visible, '收尾失败：鼠标已移开，托盘提示气泡仍然显示');
    // 3. 释放按键，避免残留修饰键
    await device.releaseAllKeys();
    console.log('========== 用例执行结束 ==========');
  });
});
