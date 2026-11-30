/**
 * 用例 PMSID: 1813259
 * 用例标题: [057][core]添加到我的共享根目录-从桌面拖拽文件/文件夹添加
 * 用例模块: 文件管理器/主界面区域/外设/SMB
 * 来源用例: 禅道 PMS https://pms.uniontech.com/testcase-view-1813259.html （v1，1 步）
 * 生成时间: 2026-11-05
 * 用例编写人: UT000159（游伟）
 */

// 用例原文：
//   前置条件：已进入我的共享根目录
//   步骤1 从桌面拖拽文件/文件夹到我的共享根目录下
//         预期：不能拖拽到我的共享
//
// 定位策略：
//   1) 侧边栏「我的共享」入口、视图内的共享条目都是 AT-SPI 无障碍节点（table cell / label），
//      优先走 dogtail；dogtail 动作后状态校验不过时用无障碍节点几何点击，仍失败才降级 AI；
//   2) 桌面图标由 dde-shell 桌面插件绘制、未暴露 AT-SPI 节点，按适配器“无障碍优先、AI 兜底”
//      规则降级为 AI 定位：仅用 aiLocate 取图标中心，鼠标按下/拖动/释放统一走
//      device.getPCService().mouse，落点由文件管理器窗口的运行时几何（xdotool）计算，
//      不使用写死的屏幕绝对坐标；
//   3) 「不能拖拽到我的共享」的判定不靠看图：拖拽前后对比共享目录真实内容（find）
//      与视图内条目（我的共享根目录只列出共享文件夹），并校验桌面源文件仍在原位。
//
// 前置说明：本机侧边栏「我的共享」入口只在存在本地 SMB 用户共享时才显示，
//   脚本 beforeAll 确保 smbd 运行并创建本次用例专用共享（share1813259），afterAll 还原。

const USERNAME = process.env.TEST_USERNAME;
const PASSWD = process.env.TEST_PASSWORD;
const CASEDIR = process.env.TESTCASE_DIR;

const HELPERS = `${CASEDIR}midscene_dde_file_manager/common/common.ts`;

const DESKTOP_DIR = `/home/${USERNAME}/Desktop`;

// 前置共享：侧边栏「我的共享」需要本机至少存在一个用户共享
const SHARE_NAME = 'share1813259';
const SHARE_PATH = `/home/${USERNAME}/${SHARE_NAME}`;
const USERSHARE_CONF = `/var/lib/samba/usershares/${SHARE_NAME}`;
const SHARE_COMMENT = '1813259-myshares-root-drag';

// 桌面拖拽源：覆盖用例要求的“文件/文件夹”两类
const DRAG_DIR = '1813259_drag_dir';
const DRAG_FILE = '1813259_drag.txt';
const DRAG_DIR_PATH = `${DESKTOP_DIR}/${DRAG_DIR}`;
const DRAG_FILE_PATH = `${DESKTOP_DIR}/${DRAG_FILE}`;

/** 以测试用户口令执行需要 root 的命令（与仓库内 1813293.ts 同一约定） */
async function runSudo(system, cmd) {
  return system.exec(`echo '${PASSWD}' | sudo -S ${cmd}`);
}

/** 确保 smbd 运行且存在本次用例的本地共享；返回用例开始前的原始状态用于还原 */
async function ensureLocalShare(system) {
  const state = { startedSmbd: false, createdShare: false };

  const smbdActive = await system.exec('systemctl is-active smbd');
  state.startedSmbd = !String(smbdActive.stdout || '').includes('active');
  if (state.startedSmbd) {
    console.log(`前置：smbd 未运行，启动 smbd`);
    await runSudo(system, 'systemctl start smbd');
  }

  const exists = await system.exec(`test -f '${USERSHARE_CONF}' && echo exists`);
  if (!String(exists.stdout || '').includes('exists')) {
    console.log(`前置：创建本地共享 ${SHARE_NAME} -> ${SHARE_PATH}`);
    await system.exec(`mkdir -p '${SHARE_PATH}'`);
    await system.exec(`net usershare add '${SHARE_NAME}' '${SHARE_PATH}' '${SHARE_COMMENT}' '${USERNAME}:F'`);
    state.createdShare = true;
  } else {
    console.log(`前置：本地共享 ${SHARE_NAME} 已存在，复用`);
  }
  return state;
}

/** 还原前置：仅删除本次用例创建的共享/启动的服务 */
async function restoreLocalShare(system, state) {
  if (!state) {
    return;
  }
  if (state.createdShare) {
    console.log(`清理：删除本次用例创建的本地共享 ${SHARE_NAME}`);
    await runSudo(system, `smbcontrol smbd close-share '${SHARE_NAME}' 2>/dev/null || true`);
    await runSudo(system, `rm -f '${USERSHARE_CONF}'`);
    await system.exec(`rmdir '${SHARE_PATH}' 2>/dev/null || true`);
  }
  if (state.startedSmbd) {
    console.log('清理：关闭本次用例启动的 smbd');
    await runSudo(system, 'systemctl stop smbd');
  }
}

/** 还原文管配置（与仓库公共 helper 一致），避免窗口会话/配置残留影响后续用例 */
async function resetFileManager(system) {
  const { clearEnvironment, closeFileManager } = await import(HELPERS);
  await closeFileManager(system);
  await clearEnvironment(system);
}

/** 文件管理器窗口 id 列表（按窗口类匹配，避免命中同名但非文管主窗口的窗口） */
async function fileManagerWindowIds(system) {
  const res = await system.exec("xdotool search --class 'dde-file-manager'");
  const ids = String(res.stdout || '').trim().split('\n').map((v) => v.trim()).filter(Boolean);
  if (ids.length === 0) {
    throw new Error('未找到文件管理器窗口，无法确定拖拽落点区域');
  }
  return ids;
}

/** 读取窗口运行时几何，返回 {x,y,w,h} */
async function windowRect(system, winId) {
  const res = await system.exec(`xdotool getwindowgeometry --shell ${winId}`);
  const text = String(res.stdout || '');
  const pick = (key) => {
    const m = text.match(new RegExp(`${key}=(-?\\d+)`));
    return m ? Number(m[1]) : NaN;
  };
  const rect = { x: pick('X'), y: pick('Y'), w: pick('WIDTH'), h: pick('HEIGHT') };
  if (![rect.x, rect.y, rect.w, rect.h].every(Number.isFinite)) {
    throw new Error(`解析文件管理器窗口几何失败: ${text}`);
  }
  return rect;
}

/**
 * 调整文件管理器窗口：固定到屏幕右侧、取消最大化，保证左侧桌面图标列可见（拖拽源在桌面）。
 * 同进程可能存在多个文管窗口（会话恢复产生），逐个移动到同一位置，再以实际读回的几何为准。
 */
async function prepareFileManagerWindow(system) {
  const ids = await fileManagerWindowIds(system);
  const screen = await system.exec('xdotool getdisplaygeometry');
  const [sw, sh] = String(screen.stdout || '').trim().split(/\s+/).map(Number);
  // 右侧固定宽度 + 整屏高度：既保证左侧桌面图标列可点击，又保证侧边栏「我的共享」不被窗口下沿截断
  const w = Math.round(sw * 0.55);
  const h = sh;
  const x = sw - w;
  const y = 0;

  for (const id of ids) {
    const hexId = `0x${Number(id).toString(16)}`;
    await system.exec(`wmctrl -i -r ${hexId} -b remove,maximized_vert,maximized_horz`);
    await system.exec(`xdotool windowactivate ${id} windowsize ${id} ${w} ${h} windowmove ${id} ${x} ${y}`);
  }
  await system.exec('sleep 2');

  const active = await system.exec('xdotool getactivewindow');
  const activeId = String(active.stdout || '').trim();
  const rect = await windowRect(system, ids.indexOf(activeId) !== -1 ? activeId : ids[ids.length - 1]);
  console.log(`文件管理器窗口 ids=[${ids.join(',')}] 落点参考几何=${JSON.stringify(rect)}`);
  return rect;
}

/** 无障碍定位桌面图标（桌面图标无 AT-SPI 节点，按适配器规则降级 AI 定位） */
async function locateDesktopIcon(agent, system, name, rect) {
  const prompts = [
    `桌面最左侧图标列中的"${name}"图标`,
    `桌面上的"${name}"`,
  ];
  for (const prompt of prompts) {
    try {
      const loc = await agent.aiLocate(prompt);
      const center = Array.isArray(loc && loc.center) ? loc.center : null;
      if (!center || !Number.isFinite(center[0]) || !Number.isFinite(center[1])) {
        continue;
      }
      // 桌面图标必须落在文件管理器窗口左侧的桌面区域，避免点到文管窗口里的同名条目
      if (center[0] < rect.x - 10 && center[1] > 0) {
        console.log(`定位桌面图标「${name}」: (${center[0]}, ${center[1]}) via "${prompt}"`);
        return { x: Math.round(center[0]), y: Math.round(center[1]) };
      }
      console.log(`定位「${name}」落在文件管理器窗口内(${center[0]},${center[1]})，换用其它描述重试`);
    } catch (error) {
      console.log(`AI 定位「${name}」失败: ${String(error).slice(0, 120)}`);
    }
  }
  throw new Error(`无法在桌面定位到「${name}」图标`);
}

/** 平滑按住拖拽：起点按下 → 分段移动到落点 → 释放 */
async function dragFromTo(device, from, to) {
  const mouse = device.getPCService().mouse;
  const totalDist = Math.round(Math.hypot(to.x - from.x, to.y - from.y));
  const step = Math.min(24, Math.max(8, Math.round(totalDist / 30)));

  await mouse.move([{ x: from.x, y: from.y }]);
  await new Promise((resolve) => setTimeout(resolve, 400));
  await mouse.pressButton(0);
  // 按住等待：让桌面识别为“拖拽”而不是“单击选中”
  await new Promise((resolve) => setTimeout(resolve, 800));

  const steps = Math.max(1, Math.ceil(totalDist / step));
  for (let i = 1; i <= steps; i++) {
    const ratio = i / steps;
    await mouse.move([{
      x: Math.round(from.x + (to.x - from.x) * ratio),
      y: Math.round(from.y + (to.y - from.y) * ratio),
    }]);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  await mouse.move([{ x: to.x, y: to.y }]);
  // 落点悬停，等待文管给出拖拽落点反馈后再释放
  await new Promise((resolve) => setTimeout(resolve, 900));
  await mouse.releaseButton(0);
  await new Promise((resolve) => setTimeout(resolve, 1500));
}

/** 读取共享目录真实内容（判定“是否被拖入”的确定性依据） */
async function snapshotShare(system) {
  const res = await system.exec(`find '${SHARE_PATH}' -mindepth 1 2>/dev/null | sort`);
  return String(res.stdout || '').trim();
}

/** 文管窗口置前，避免 AT-SPI 节点落在其它窗口之下导致点击失效 */
async function raiseFileManager(system) {
  const ids = await fileManagerWindowIds(system);
  for (const id of ids) {
    await system.exec(`xdotool windowactivate ${id} windowraise ${id}`);
  }
  await system.exec('sleep 1');
}

/** 我的共享根目录是否已展示（以无障碍树中的共享条目为准，作为“已进入”的判定） */
async function shareEntryVisible(dogtail, timeoutMs) {
  try {
    const nodes = await dogtail.findAppChildren('dde-file-manager', SHARE_NAME, { exact: true, timeoutMs });
    return Boolean(nodes && nodes.length > 0);
  } catch (error) {
    console.log(`无障碍树查找共享条目失败: ${String(error).slice(0, 100)}`);
    return false;
  }
}

/** 点击侧边栏「我的共享」入口：dogtail 优先 → 无障碍节点几何点击 → AI 兜底 */
async function clickMySharesEntry(agent, device, dogtail) {
  let nodes = [];
  try {
    nodes = await dogtail.findAppChildren('dde-file-manager', '我的共享', { exact: true, role: 'table cell', underAncestorNameIncludes: 'left_side_bar', timeoutMs: 8000 });
  } catch (error) {
    console.log(`dogtail 查找「我的共享」失败: ${String(error).slice(0, 120)}`);
  }

  if (nodes && nodes.length > 0) {
    try {
      await dogtail.openAppChildByText('dde-file-manager', '我的共享', { exact: true, role: 'table cell', underAncestorNameIncludes: 'left_side_bar' });
      return true;
    } catch (error) {
      // 无 AccessibleAction 或点击后状态校验不过时，改用无障碍节点中心点点击（仍是无障碍定位）
      console.log(`dogtail 点击「我的共享」未生效: ${String(error).slice(0, 120)}`);
      const center = nodes[0].center || {};
      if (Number.isFinite(center.cx) && Number.isFinite(center.cy)) {
        const mouse = device.getPCService().mouse;
        await mouse.move([{ x: Math.round(center.cx), y: Math.round(center.cy) }]);
        await new Promise((resolve) => setTimeout(resolve, 300));
        await mouse.click(0);
        return true;
      }
    }
  }

  console.log('无障碍树中未取到「我的共享」入口，降级 AI 点击');
  await agent.aiTap('文件管理器左侧边栏"网络"分组下的"我的共享"', { deepThink: true });
  return true;
}

/** 进入我的共享根目录：置前 → 点击 → 校验，失败重试 */
async function enterMyShares(agent, device, system, dogtail) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (await shareEntryVisible(dogtail, 2000)) {
      return;
    }
    await raiseFileManager(system);
    await clickMySharesEntry(agent, device, dogtail);
    if (await shareEntryVisible(dogtail, 8000)) {
      console.log(`第 ${attempt} 次点击后已进入我的共享根目录`);
      return;
    }
    console.log(`第 ${attempt} 次进入「我的共享」未生效，重试`);
  }
  throw new Error('无法进入「我的共享」根目录：入口已定位但视图切换未生效');
}

/** 断言当前处于我的共享根目录（视图内出现本机共享文件夹条目） */
async function assertInMySharesRoot(agent, dogtail) {
  if (await shareEntryVisible(dogtail, 5000)) {
    console.log(`无障碍树确认已进入我的共享根目录（可见共享条目 ${SHARE_NAME}）`);
    return;
  }
  await agent.aiAssert(`文件管理器当前位于"我的共享"根目录，内容区域可以看到共享文件夹"${SHARE_NAME}"`);
}

describe('1813259-[057][core]添加到我的共享根目录-从桌面拖拽文件/文件夹添加', () => {
  let shareState = null;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    shareState = await ensureLocalShare(system);

    // 关闭历史残留的文管窗口，保证只有一个窗口参与拖拽
    const { closeFileManager } = await import(HELPERS);
    await closeFileManager(system);
    await uos.openApp('文件管理器');
    await agent.aiWaitFor('文件管理器窗口已打开', { timeoutMs: 30000 }).catch(() => {});
  });

  beforeEach(async ({ device, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1813259-[057][core]添加到我的共享根目录-从桌面拖拽文件/文件夹添加', async ({ device, agent, uos, system, dogtail }) => {
    // 前置1：窗口就位（确定性几何：右侧固定宽度、整屏高度，保证侧边栏完整可见且不遮挡桌面图标列）
    const rect = await prepareFileManagerWindow(system);

    // 前置2：进入我的共享根目录
    await enterMyShares(agent, device, system, dogtail);
    await assertInMySharesRoot(agent, dogtail);

    // 准备桌面拖拽源（文件 + 文件夹）
    await system.exec(`rm -rf '${DRAG_DIR_PATH}' '${DRAG_FILE_PATH}'`);
    await system.exec(`mkdir -p '${DRAG_DIR_PATH}' && echo 1813259 > '${DRAG_DIR_PATH}/inner.txt'`);
    await system.exec(`echo 1813259 > '${DRAG_FILE_PATH}'`);

    const before = await snapshotShare(system);
    console.log(`共享目录拖拽前内容: [${before}]`);

    // 落点：文管窗口内容区域（左侧栏宽约 200px、标题/工具栏之上留出边距）
    const drop = {
      x: Math.round(rect.x + Math.min(rect.w - 60, 220 + (rect.w - 220) * 0.6)),
      y: Math.round(rect.y + rect.h * 0.5),
    };
    console.log(`拖拽落点（文件管理器内容区域）: (${drop.x}, ${drop.y}), 窗口几何=${JSON.stringify(rect)}`);

    // 步骤1-1：从桌面拖拽文件夹到我的共享根目录
    const fromDir = await locateDesktopIcon(agent, system, DRAG_DIR, rect);
    await agent.logScreenshot('1813259_before_drag_dir');
    await dragFromTo(device, fromDir, drop);
    const afterDir = await snapshotShare(system);
    console.log(`拖拽文件夹后共享目录内容: [${afterDir}]`);
    if (afterDir !== before) {
      throw new Error(`拖拽文件夹到我的共享根目录后共享目录内容发生变化（预期不可拖入）: [${afterDir}]`);
    }
    const dirKept = await system.exec(`test -d '${DRAG_DIR_PATH}' && echo kept`);
    if (!String(dirKept.stdout || '').includes('kept')) {
      throw new Error(`拖拽后桌面源文件夹不应消失/被移动: ${DRAG_DIR_PATH}`);
    }
    await agent.aiAssert(`文件管理器内容区域没有出现"${DRAG_DIR}"条目`);
    await agent.logScreenshot('1813259_after_drag_dir');

    // 步骤1-2：从桌面拖拽文件到我的共享根目录
    const fromFile = await locateDesktopIcon(agent, system, DRAG_FILE, rect);
    await dragFromTo(device, fromFile, drop);
    const afterFile = await snapshotShare(system);
    console.log(`拖拽文件后共享目录内容: [${afterFile}]`);
    if (afterFile !== before) {
      throw new Error(`拖拽文件到我的共享根目录后共享目录内容发生变化（预期不可拖入）: [${afterFile}]`);
    }
    const fileKept = await system.exec(`test -f '${DRAG_FILE_PATH}' && echo kept`);
    if (!String(fileKept.stdout || '').includes('kept')) {
      throw new Error(`拖拽后桌面源文件不应消失/被移动: ${DRAG_FILE_PATH}`);
    }
    await agent.aiAssert(`文件管理器内容区域没有出现"${DRAG_FILE}"条目`);
    await agent.logScreenshot('1813259_after_drag_file');

    // 预期：不能拖拽到我的共享 —— 视图内仍只有共享条目，且桌面源文件/文件夹未被移动
    const desktopState = await system.exec(`ls -d '${DRAG_DIR_PATH}' '${DRAG_FILE_PATH}' 2>/dev/null`);
    const kept = String(desktopState.stdout || '');
    if (!kept.includes(DRAG_DIR) || !kept.includes(DRAG_FILE)) {
      throw new Error(`桌面拖拽源不应被移动/删除，当前桌面命中: ${kept}`);
    }
    console.log('✅ 拖拽文件/文件夹到我的共享根目录均被拒绝，共享目录与桌面源文件保持不变');
  }, { timeout: 600000, tags: ['1813259', 'level3', 'smb', 'myshares', 'youwei'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec(`rm -rf '${DRAG_DIR_PATH}' '${DRAG_FILE_PATH}'`);
    try {
      await resetFileManager(system);
    } catch (error) {
      console.log(`重置文件管理器配置失败（忽略）: ${String(error).slice(0, 120)}`);
    }
    await restoreLocalShare(system, shareState);
    await uos.showDesktop();
  });
});
