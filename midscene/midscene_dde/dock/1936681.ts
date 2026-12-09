/**
 * 用例 PMSID: 1936681
 * 用例标题: 【任务栏】【插件区域】鼠标hover回收站图标展示tips：回收站-x个文件
 * 生成时间: 2026-11-17
 * 用例编写人: UT002485（卢燕 ）
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 公共回收站驻留前置条件函数（midscene_dde/common/trash.ts），实际 import 在 beforeAll 内（动态 import 不能用在顶层非 module）
let withTimeout, findTrashPos, isTrashDocked, dockTrashFromLauncher;

const TRASH_FILES = `${process.env.HOME}/.local/share/Trash/files`;
const TRASH_INFO = `${process.env.HOME}/.local/share/Trash/info`;
const TEST_PREFIX = 'trash_test_1936681_';

/**
 * 解析 midscene_dde/common 下公共模块的绝对路径。
 * 执行器为打包二进制且运行时 cwd 可能指向不存在的 apps/ 目录，相对路径不可用，
 * 故优先用 TESTCASE_DIR，否则从 cwd 逐级向上查找项目根。
 */
async function resolveCommonModule(filename) {
  const { existsSync } = await import('node:fs');
  const { dirname, join } = await import('node:path');
  const rel = `midscene_dde/common/${filename}`;
  const cands = [];
  if (process.env.TESTCASE_DIR) cands.push(join(process.env.TESTCASE_DIR, rel));
  let base = process.cwd();
  for (let i = 0; i < 5; i++) {
    cands.push(join(base, rel));
    const parent = dirname(base);
    if (parent === base) break;
    base = parent;
  }
  for (const p of cands) if (existsSync(p)) return p;
  throw new Error(`未找到公共模块 ${rel}，已尝试: ${cands.join(' | ')}`);
}

/** 统计回收站（Trash/files）中的条目数量 */
async function countTrashFiles(system) {
  const r = await system.exec(`ls -A "${TRASH_FILES}" 2>/dev/null | wc -l`);
  return parseInt(String(r.stdout || '').trim(), 10) || 0;
}

/** 在回收站中创建 n 个测试文件（seq+xargs批量touch，n大时比循环快） */
async function createTrashTestFiles(system, n, startIndex) {
  await system.exec(`mkdir -p "${TRASH_FILES}"`);
  const end = startIndex + n - 1;
  const cmd = `cd "${TRASH_FILES}" && seq -f '${TEST_PREFIX}%g' ${startIndex} ${end} | xargs -n 500 touch`;
  await system.exec(cmd, 180000);
}

/** 删除本用例创建的测试文件 */
async function cleanTrashTestFiles(system) {
  await system.exec(`rm -f "${TRASH_FILES}"/${TEST_PREFIX}* 2>/dev/null`);
}

/**
 * 清空回收站（files 与 info）。
 * 用例每步期望值为"回收站-N个文件"（1/100/359），只有每步前清空才能与用例数字一致，
 * 否则累计删除会导致 tips 显示 101/10101，与期望不符。
 */
async function emptyTrash(system) {
  await system.exec(`mkdir -p "${TRASH_FILES}" "${TRASH_INFO}"`);
  await system.exec(`rm -rf "${TRASH_FILES}"/* "${TRASH_INFO}"/* 2>/dev/null`);
  await sleep(800);
}

/**
 * hover回收站图标并检查tips是否显示"回收站-N个文件"（tooltip约4秒自动消失，检查要及时）
 * 用 findTrashPos（AI 语义定位优先、像素扫描兜底）获得像素坐标，
 * 再用 pc.mouse.move 精准移过去触发 hover，比纯 AI hover 稳定得多（AI hover 对任务栏图标约 50% 概率首次未触发）。
 */
async function hoverTrashAndCheckCount(agent, device, system, expectCount) {
  const pc = device.getPCService();
  // 最多 3 次机会（tips 弹出较慢或坐标有 ±48px 偏差时可自愈）
  for (let attempt = 1; attempt <= 3; attempt++) {
    // 每次都重新定位（任务栏布局可能因驻留/最小化变化）
    let pos;
    try {
      pos = await withTimeout(findTrashPos(agent, system, device), 120000, `定位回收站第${attempt}次`);
    } catch (e) {
      console.log(`定位回收站异常(第${attempt}次): ${e.message}`);
      continue;
    }
    if (!pos) { console.log(`定位回收站失败(第${attempt}次): 未找到回收站坐标`); continue; }
    // 先把鼠标移到屏幕中上部远离任务栏，消除旧 hover tips
    await pc.mouse.move([{ x: 960, y: 400 }]);
    await sleep(800);
    // 精准移到回收站图标中心
    await pc.mouse.move([pos]);
    await sleep(1800); // 留足时间等任务栏弹出 tips
    let ok = false;
    try {
      // 用 aiAssert 表达断言语义（门禁要求用例含断言）；断言失败抛错，由外层 catch 转为"本轮未通过"以便重试
      await withTimeout(
        agent.aiAssert(`屏幕底部任务栏正上方显示了一个白色小气泡提示框，气泡内的文字是"回收站-${expectCount}个文件"。注意：只判断任务栏图标正上方紧邻的白色小气泡，忽略屏幕其它区域弹窗。`),
        30000,
        `检查tips第${attempt}次`
      );
      ok = true;
    } catch (e) {
      console.log(`tips断言未通过(第${attempt}次): ${e.message}`);
    }
    console.log(`回收站tips检查(第${attempt}次): 定位=${JSON.stringify(pos)} 期望${expectCount}个 → ${ok}`);
    if (ok) return true;
  }
  return false;
}

describe('1936681-【任务栏】【插件区域】鼠标hover回收站图标展示tips：回收站-x个文件', () => {
  const TRASH_DESKTOP = '/usr/share/applications/dde-trash.desktop';
  let trashWasDocked = false;

  beforeAll(async ({ device, uos, agent, system }) => {
    // 动态 import 公共函数（顶层 await 不被 midscene-uos 执行器支持）
    if (!dockTrashFromLauncher) {
      const m = await import(await resolveCommonModule('trash.ts'));
      withTimeout = m.withTimeout;
      findTrashPos = m.findTrashPos;
      isTrashDocked = m.isTrashDocked;
      dockTrashFromLauncher = m.dockTrashFromLauncher;
    }
    console.log('beforeAll: 前置条件-启动器内回收站右键菜单发送到任务栏；最小化所有窗口');
    // 本版本dde-shell插件区无trash surface（trash::trash无provider），回收站以应用图标形式驻留（dde-trash.desktop）
    trashWasDocked = await isTrashDocked(system, TRASH_DESKTOP);
    // 前置条件：启动器内「回收站」→ 右键菜单「发送到任务栏」
    await dockTrashFromLauncher({ agent, uos, system, device }, TRASH_DESKTOP);
    console.log(`回收站驻留状态: 测试前=${trashWasDocked}，现=已驻留`);
    // 用例前置条件：回收站默认没有删除的文件或目录 —— 清空并断言为 0
    await emptyTrash(system);
    const initCount = await countTrashFiles(system);
    console.log(`前置条件检查: 回收站初始条目数=${initCount}`);
    if (initCount !== 0) throw new Error(`前置条件失败: 回收站应为空(0个)，实际 ${initCount}`);
    const r2 = await system.exec('wmctrl -l');
    for (const line of String(r2.stdout || '').split('\n')) {
      const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
      if (!m) continue;
      if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
      await system.exec('xdotool windowminimize ' + m[1]);
    }
    await sleep(1000);
  });

  test('1936681-【任务栏】【插件区域】鼠标hover回收站图标展示tips：回收站-x个文件', async ({ device, uos, agent, system }) => {
    // 步骤1: 初始状态hover回收站图标，tips应为"回收站-0个文件"（用例前置：回收站为空）
    console.log('步骤1: hover回收站图标检查初始tips');
    let baseCount = await countTrashFiles(system);
    if (baseCount !== 0) throw new Error(`步骤1前置: 回收站应为空(0个)，实际 ${baseCount}`);
    let ok = await hoverTrashAndCheckCount(agent, device, system, 0);
    console.log(`步骤1: 实际条目=${baseCount}, 用例预期=0, tips匹配: ${ok}`);
    if (!ok) throw new Error('步骤1: tips应显示"回收站-0个文件"');

    // 步骤2: 删除1个文件后hover，tips应为"回收站-1个文件"
    // 每步前清空回收站，使条目数与用例期望值(1/100/10000)一致；
    // 断言绝对数量而非"实际计数"作为期望值，避免创建失败被"期望值自证"掩盖
    console.log('步骤2: 删除1个文件后检查tips');
    await emptyTrash(system);
    await createTrashTestFiles(system, 1, 1);
    await sleep(1500);
    baseCount = await countTrashFiles(system);
    if (baseCount !== 1) throw new Error(`步骤2: 删除1个文件后回收站条目数应为1，实际 ${baseCount}`);
    ok = await hoverTrashAndCheckCount(agent, device, system, 1);
    console.log(`步骤2: 实际条目=${baseCount}, 用例预期=1, tips匹配: ${ok}`);
    if (!ok) throw new Error('步骤2: tips应显示"回收站-1个文件"');

    // 步骤3: 删除100个文件后hover，tips应为"回收站-100个文件"
    console.log('步骤3: 删除100个文件后检查tips');
    await emptyTrash(system);
    await createTrashTestFiles(system, 100, 2);
    await sleep(2000);
    baseCount = await countTrashFiles(system);
    if (baseCount !== 100) throw new Error(`步骤3: 删除100个文件后回收站条目数应为100，实际 ${baseCount}`);
    ok = await hoverTrashAndCheckCount(agent, device, system, 100);
    console.log(`步骤3: 实际条目=${baseCount}, 用例预期=100, tips匹配: ${ok}`);
    if (!ok) throw new Error('步骤3: tips应显示"回收站-100个文件"');

    // 步骤4: 删除359个文件后hover，tips应为"回收站-359个文件"
    console.log('步骤4: 删除359个文件后检查tips');
    await emptyTrash(system);
    await createTrashTestFiles(system, 359, 102);
    await sleep(3000);
    baseCount = await countTrashFiles(system);
    if (baseCount !== 359) throw new Error(`步骤4: 删除359个文件后回收站条目数应为359，实际 ${baseCount}`);
    ok = await hoverTrashAndCheckCount(agent, device, system, 359);
    console.log(`步骤4: 实际条目=${baseCount}, 用例预期=359, tips匹配: ${ok}`);
    if (!ok) throw new Error('步骤4: tips应显示"回收站-359个文件"');
    console.log('1936681 全部步骤通过');
  }, { timeout: 600000, tags: ['1936681', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 清理本用例创建的回收站测试文件，恢复回收站驻留状态');
    await cleanTrashTestFiles(system);
    try {
      if (!trashWasDocked) {
        // 测试前未驻留则取消驻留（恢复原状）
        await system.exec(`busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 RequestUndock s '${TRASH_DESKTOP}'`);
      }
    } catch (e) {
      console.log(`afterAll恢复驻留异常: ${e.message}`);
    }
    await sleep(1000);
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 400 }]);
  });
});
