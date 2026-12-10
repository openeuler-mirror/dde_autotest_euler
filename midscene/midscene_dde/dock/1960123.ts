/**
 * 用例 PMSID: 1960123
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】中间位置驻留的多开应用打开多个窗口后，右侧的应用图标和标签更新展示
 * 生成时间: 2026-11-10 20:10:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1960123-【任务栏】【应用区域】【应用图标拆分】中间位置驻留的多开应用打开多个窗口后，右侧的应用图标和标签更新展示', () => {
  const CONFIG_APP = 'org.deepin.dde.shell';
  const TASK_RESOURCE = 'org.deepin.ds.dock.taskmanager';
  const DOCK_RESOURCE = 'org.deepin.ds.dock';
  const GET_SPLIT = `dde-dconfig get -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping`;
  const SET_SPLIT = `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping -v true`;
  const SET_MERGE = `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k noTaskGrouping -v false`;
  const GET_POSITION = `dde-dconfig get -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position`;
  const SET_POSITION = `dde-dconfig set -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position -v bottom`;
  const GET_DOCKED = `dde-dconfig get -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k dockedElements`;
  const SET_DOCKED = (list) => `dde-dconfig set -a ${CONFIG_APP} -r ${TASK_RESOURCE} -k dockedElements -v '${JSON.stringify(list)}'`;
  const GET_WINDOW_SPLIT = `busctl --user get-property org.deepin.dde.shell /org/deepin/ds/Dock/TaskManager org.deepin.ds.Dock.TaskManager windowSplit`;
  const DOCK_ITEMS = `python3 ${process.env.TESTCASE_DIR}midscene_dde/common/dock_items.py`;
  const DOCK_INDICATOR = `python3 ${process.env.TESTCASE_DIR}midscene_dde/common/dock_indicator.py`;

  const CALC_APP_ID = 'desktop/deepin-calculator';
  const CALC_LAUNCH = `ll-cli run org.deepin.calculator -- deepin-calculator`;
  const CALC_WIN_TITLE = '计算器';

  const APPS = [
    { name: '系统监视器', title: '系统监视器', cmd: 'deepin-system-monitor', desktop: 'desktop/deepin-system-monitor', proc: 'deepin-system-monitor' },
    { name: '归档管理器', title: '归档管理器', cmd: 'deepin-compressor', desktop: 'desktop/deepin-compressor', proc: 'deepin-compressor' },
    { name: '日志收集工具', title: '日志收集工具', cmd: 'deepin-log-viewer', desktop: 'desktop/deepin-log-viewer', proc: 'deepin-log-viewer' },
  ];

  let originalSplitOn = false;
  let originalDocked = [];
  let originalPosition = 'bottom';
  let calcIndex = -1;

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  const commandOutput = (result) => {
    if (result === undefined || result === null) return '';
    if (typeof result === 'string') return result;
    if (result.stdout !== undefined) return String(result.stdout);
    if (result.output !== undefined) return String(result.output);
    return String(result);
  };

  const run = async (system, command) => commandOutput(await system.exec(command));

  const waitFor = async (description, timeout, check, interval = 800) => {
    const start = Date.now();
    let lastError = null;
    while (Date.now() - start < timeout) {
      try {
        const result = await check();
        if (result) return result;
      } catch (error) {
        lastError = error;
      }
      await sleep(interval);
    }
    throw new Error(`等待超时: ${description}${lastError ? ` (${lastError.message})` : ''}`);
  };

  const parseDconfigArray = (text) => {
    const matched = String(text).match(/\[[\s\S]*\]/);
    if (!matched) throw new Error(`无法解析任务栏驻留配置: ${text}`);
    return JSON.parse(matched[0]);
  };

  const aiAssertSafe = async (agent, desc) => {
    try {
      await agent.aiAssert(desc);
    } catch (e) {
      console.log(`AI断言失败，1.5s后重试: ${desc.slice(0, 30)} (${e.message})`);
      await sleep(1500);
      await agent.aiAssert(desc);
    }
  };

  const getDockItems = async (system) => {
    const text = await run(system, `${DOCK_ITEMS} 2>/dev/null`);
    const lines = text.trim().split(/\r?\n/).filter(line => line.trim().startsWith('[') || line.trim().startsWith('{'));
    if (!lines.length) throw new Error(`未获取到任务栏应用区域图标信息: ${text}`);
    const data = JSON.parse(lines[lines.length - 1]);
    if (!Array.isArray(data)) throw new Error(`任务栏应用区域图标信息异常: ${JSON.stringify(data)}`);
    return data;
  };

  const getActiveIndicator = async (system, item) => {
    const text = await run(system, `${DOCK_INDICATOR} ${item.x} ${item.y} ${item.w} ${item.h} 2>/dev/null`);
    const lines = text.trim().split(/\r?\n/).filter(line => line.trim().startsWith('{'));
    if (!lines.length) throw new Error(`未获取到任务栏激活横线信息: ${text}`);
    const data = JSON.parse(lines[lines.length - 1]);
    if (data.error) throw new Error(`任务栏激活横线检测失败: ${data.error}`);
    return data;
  };

  const waitActiveLine = async (system, item, description, timeout = 15000) => waitFor(
    description,
    timeout,
    async () => (await getActiveIndicator(system, item)).active_line
  );

  const assertNoActiveLine = async (system, item, description) => {
    const result = await getActiveIndicator(system, item);
    if (result.active_line) {
      throw new Error(`${description}：非激活图标下方仍检测到蓝色激活横线 (${JSON.stringify(result)})`);
    }
  };

  const waitWindowTitle = async (system, title, timeout = 30000) => waitFor(
    `窗口出现: ${title}`,
    timeout,
    async () => (await run(system, `wmctrl -l 2>/dev/null || true`)).includes(title)
  );

  const countCalcWindows = async (system) =>
    (await run(system, `wmctrl -l 2>/dev/null || true`)).split('\n').filter(line => line.includes(CALC_WIN_TITLE)).length;

  const openCalcWindow = async (system, currentCount) => {
    // linglong 首次启动可能较慢，最多重试3次
    for (let attempt = 1; attempt <= 3; attempt++) {
      await run(system, `nohup ${CALC_LAUNCH} >/tmp/1960123_calc.log 2>&1 &`);
      try {
        await waitFor(`计算器第${currentCount + 1}个窗口打开(第${attempt}次尝试)`, 45000, async () => {
          const n = await countCalcWindows(system);
          return n === currentCount + 1;
        });
        return;
      } catch (e) {
        console.log(`计算器第${currentCount + 1}个窗口打开失败，重试: ${e.message}`);
        if (attempt === 3) throw e;
      }
    }
  };

  const openStep1App = async (system, app) => {
    await run(system, `nohup ${app.cmd} >/tmp/1960123_${app.proc}.log 2>&1 &`);
    await waitWindowTitle(system, app.title);
  };

  const killTestApps = async (system) => {
    // 使用 [x] 括号写法避免 pkill -f 误杀自身命令行进程
    for (const app of APPS) {
      await run(system, `pkill -9 -f '[${app.proc[0]}]${app.proc.slice(1)}' 2>/dev/null || true`);
    }
    await run(system, `pkill -9 -f 'org[.]deepin[.]calculator' 2>/dev/null || true`);
    await run(system, `pkill -9 -f '[d]eepin-calculator' 2>/dev/null || true`);
    await sleep(1500);
  };

  const ensureCalcMiddle = async (system) => {
    const docked = parseDconfigArray(await run(system, GET_DOCKED));
    const testIds = APPS.map(a => a.desktop);
    const filtered = docked.filter(x => testIds.indexOf(x) === -1);
    let idx = filtered.indexOf(CALC_APP_ID);
    if (idx === -1) {
      const mid = Math.max(1, Math.min(filtered.length, Math.floor(filtered.length / 2)));
      filtered.splice(mid, 0, CALC_APP_ID);
    } else if (idx === 0 || idx === filtered.length - 1) {
      filtered.splice(idx, 1);
      const mid = Math.max(1, Math.min(filtered.length, Math.floor(filtered.length / 2)));
      filtered.splice(mid, 0, CALC_APP_ID);
    }
    if (JSON.stringify(filtered) !== JSON.stringify(docked)) {
      await run(system, SET_DOCKED(filtered));
      await sleep(2500);
    }
    return filtered.indexOf(CALC_APP_ID);
  };

  const calcClusterCount = (items, index) => {
    let n = 0;
    for (let i = index; i < items.length; i++) {
      if (items[i].w > 40) n++;
      else break;
    }
    return n;
  };

  const assertNoOverlap = (items, label) => {
    for (let i = 1; i < items.length; i++) {
      if (items[i].x < items[i - 1].x + items[i - 1].w) {
        throw new Error(`${label}：第${i + 1}个图标(${items[i].x})与第${i}个图标(${items[i - 1].x} 宽${items[i - 1].w})发生重叠`);
      }
    }
  };

  const assertGapsPreserved = (before, after, label) => {
    for (let i = 0; i < Math.min(before.length, after.length) - 1; i++) {
      const gapB = before[i + 1].x - (before[i].x + before[i].w);
      const gapA = after[i + 1].x - (after[i].x + after[i].w);
      if (Math.abs(gapA - gapB) > 2) {
        throw new Error(`${label}：第${i + 1}、${i + 2}个图标相对间距变化，前=${gapB} 后=${gapA}`);
      }
    }
  };

  const verifyCalcExpansion = (B, A, index, N, label) => {
    if (index >= A.length) {
      throw new Error(`${label}：打开计算器后任务栏应用区域数据异常，计算器位置${index}超出图标总数${A.length}`);
    }
    // 1. 计算器在当前位置展开：首个计算器图标左边缘保持不变，且变为"图标+标签"
    // 任务栏内容较多时会整体滚动以展示新打开的窗口，允许计算器图标随整体小幅左移，但不应向右跳动
    const clusterShift = A[index].x - B[index].x;
    if (clusterShift > 2 || clusterShift < -90) {
      throw new Error(`${label}：计算器图标未在当前位置向右展示，前x=${B[index].x} 后x=${A[index].x}`);
    }
    if (A[index].w <= 40) {
      throw new Error(`${label}：计算器图标未展示标签，宽度=${A[index].w}`);
    }
    // 2. 计算器窗口图标数量应为 N，且每个都展示图标+标签
    const cluster = calcClusterCount(A, index);
    if (cluster !== N) {
      throw new Error(`${label}：计算器窗口图标数量异常，期望 ${N} 个，实际 ${cluster} 个`);
    }
    // 3. 右侧的驻留图标和已打开应用相对整体右移、保持相对间距、无重叠
    const rightStart = N === 1 ? index + 1 : index + N - 1;
    const rightB = B.slice(rightStart);
    const rightA = A.slice(index + N);
    if (rightA.length === 0 || rightA.length !== rightB.length) {
      throw new Error(`${label}：计算器右侧图标数量异常，前=${rightB.length} 后=${rightA.length}`);
    }
    const delta = A[index + N].x - B[rightStart].x;
    // 扣除任务栏整体滚动的偏移，得到计算器展开带来的实际右移量
    const expansionShift = delta - Math.min(0, clusterShift);
    if (expansionShift < 20) {
      throw new Error(`${label}：计算器展开后右侧图标整体右移量不足，位移=${delta}px`);
    }
    // 任务栏空间紧张时标签可能被压缩，累积的宽度压缩会使后续图标位移略小于整体右移量
    let cumulativeShrink = 0;
    for (let i = 0; i < rightB.length; i++) {
      const expectedShift = delta - cumulativeShrink;
      const shift = rightA[i].x - rightB[i].x;
      if (Math.abs(shift - expectedShift) > 3) {
        throw new Error(`${label}：右侧第${i + 1}个图标未随整体右移，期望位移${expectedShift}px 实际${shift}px`);
      }
      const widthShrink = rightB[i].w - rightA[i].w;
      if (widthShrink < -3 || widthShrink > 20) {
        throw new Error(`${label}：右侧第${i + 1}个图标宽度变化异常，前=${rightB[i].w} 后=${rightA[i].w}`);
      }
      cumulativeShrink += Math.max(0, widthShrink);
    }
    assertGapsPreserved(rightB, rightA, label);
    assertNoOverlap(A, label);
    return { rightB, rightA, delta, cluster };
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件并准备前置条件');
    await uos.showDesktop();
    await sleep(1000);

    originalSplitOn = /\btrue\b/.test(await run(system, GET_SPLIT));
    originalDocked = parseDconfigArray(await run(system, GET_DOCKED));
    originalPosition = (await run(system, GET_POSITION)).replace(/"/g, '').trim() || 'bottom';

    // 前置条件1：保证计算器驻留在任务栏"偏中间"位置（非首位、非末位，右侧仍有驻留图标）
    calcIndex = await ensureCalcMiddle(system);
    console.log(`计算器驻留位置 index=${calcIndex}`);

    // 前置条件2：关闭"合并应用图标"（开启应用图标拆分）
    if (!originalSplitOn) {
      await run(system, SET_SPLIT);
    }
    // 前置条件3：任务栏位置为默认"下"
    if (originalPosition !== 'bottom') {
      await run(system, SET_POSITION);
    }
    await sleep(1500);

    // 清理可能残留的测试应用进程
    await killTestApps(system);

    // 等待拆分状态生效，任务栏应用区域恢复稳定
    await waitFor('任务栏拆分状态生效', 30000, async () =>
      new RegExp('\\btrue\\b').test(await run(system, `${GET_WINDOW_SPLIT} 2>/dev/null || true`))
    );
    await sleep(1500);
    await uos.showDesktop();
    await aiAssertSafe(agent, '任务栏位于屏幕底部并正常显示，任务栏应用区域存在多个驻留应用图标');
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await sleep(1000);
  });

  test('1960123-【任务栏】【应用区域】【应用图标拆分】中间位置驻留的多开应用打开多个窗口后，右侧的应用图标和标签更新展示', async ({ device, agent, uos, system }) => {
    // ========== 步骤1: 新打开3个新应用（非驻留应用）==========
    console.log('步骤1: 新打开3个新应用（系统监视器、归档管理器、日志收集工具）');
    let baseline = await getDockItems(system);
    await waitFor('任务栏应用区域图标稳定，计算器图标为未打开状态', 20000, async () => {
      baseline = await getDockItems(system);
      return baseline.length > calcIndex && baseline[calcIndex].w <= 40;
    });
    const baselineCount = baseline.length;

    for (let i = 0; i < APPS.length; i++) {
      const app = APPS[i];
      console.log(`步骤1.${i + 1}: 打开${app.name}`);
      await openStep1App(system, app);
      await waitFor(`${app.name}任务栏图标出现并展示标签`, 20000, async () => {
        const items = await getDockItems(system);
        return items.length === baselineCount + i + 1 && items[items.length - 1].w > 40;
      });
      await sleep(1200);
    }

    const afterStep1 = await getDockItems(system);
    if (afterStep1.length !== baselineCount + 3) {
      throw new Error(`步骤1 检查失败：任务栏应用图标数量异常，前=${baselineCount} 后=${afterStep1.length}`);
    }
    const newItems = afterStep1.slice(baselineCount);
    for (const item of newItems) {
      if (item.w <= 40) {
        throw new Error(`步骤1 检查失败：新增应用图标未展示标签文字，宽度=${item.w}px`);
      }
    }
    assertNoOverlap(afterStep1, '步骤1');
    await waitActiveLine(system, newItems[newItems.length - 1], '步骤1 最后打开的应用图标下方出现蓝色激活横线');
    await assertNoActiveLine(system, newItems[0], '步骤1 先打开的应用图标');
    await aiAssertSafe(agent, '任务栏应用区域最右侧按顺序新增了3个应用窗口图标（系统监视器、归档管理器、日志收集工具），每个图标均展示图标+应用名称标签，标签文字显示正常，图标按打开顺序排列，无重叠现象');

    // ========== 步骤2: 打开偏中间位置的驻留多开应用计算器（第1个窗口）==========
    console.log('步骤2: 打开中间位置驻留的计算器第1个窗口');
    const beforeStep2 = await getDockItems(system);
    await openCalcWindow(system, 0);
    // 任务栏中可能还存在其它已打开应用（如文件管理器、终端）插在驻留应用前，
    // 因此以"宽度由 ≤40 变为 >40"的实际变化位置确定计算器图标在当前任务栏中的真实下标
    let actualCalcIndex = -1;
    await waitFor('计算器图标在原地展开为图标+标签', 25000, async () => {
      const items = await getDockItems(system);
      if (items.length !== beforeStep2.length) return false;
      actualCalcIndex = items.findIndex((item, i) => item.w > 40 && beforeStep2[i].w <= 40);
      return actualCalcIndex >= 0;
    });
    if (actualCalcIndex >= 0) {
      calcIndex = actualCalcIndex;
    }
    console.log(`计算器在任务栏应用区域的实际下标: ${calcIndex}`);
    await sleep(1500);
    const afterStep2 = await getDockItems(system);
    verifyCalcExpansion(beforeStep2, afterStep2, calcIndex, 1, '步骤2');
    await waitActiveLine(system, afterStep2[calcIndex], '步骤2 计算器图标下方出现蓝色激活横线（打开状态）');
    await assertNoActiveLine(system, afterStep2[calcIndex + 1], '步骤2 计算器右侧的驻留图标');
    await aiAssertSafe(agent, '任务栏位于屏幕底部，任务栏中已打开应用的图标及其应用名称标签均正常显示，计算器图标下方有蓝色激活横线表示处于打开状态，图标排列整齐、无重叠现象');

    // ========== 步骤3: 继续打开计算器第2个窗口 ==========
    console.log('步骤3: 打开计算器第2个窗口');
    const beforeStep3 = await getDockItems(system);
    await openCalcWindow(system, 1);
    await waitFor('计算器第2个窗口图标出现', 25000, async () => {
      const items = await getDockItems(system);
      return items.length === beforeStep3.length + 1;
    });
    await sleep(1500);
    const afterStep3 = await getDockItems(system);
    verifyCalcExpansion(beforeStep3, afterStep3, calcIndex, 2, '步骤3');
    await waitActiveLine(system, afterStep3[calcIndex + 1], '步骤3 计算器第2个窗口图标下方出现蓝色激活横线');
    await assertNoActiveLine(system, afterStep3[calcIndex], '步骤3 计算器第1个窗口图标');
    await aiAssertSafe(agent, '任务栏位于屏幕底部正常显示，任务栏中已打开应用的图标及其应用名称标签均正常显示，图标排列整齐、无重叠，且有应用图标下方显示蓝色激活横线表示处于打开状态');

    // ========== 步骤4: 继续多次打开计算器的多个窗口 ==========
    console.log('步骤4: 继续多次打开计算器的多个窗口（共打开到5个窗口）');
    const MORE_WINDOWS = 3;
    for (let i = 0; i < MORE_WINDOWS; i++) {
      const N = 3 + i;
      console.log(`步骤4.${i + 1}: 打开计算器第${N}个窗口`);
      const beforeLoop = await getDockItems(system);
      const currentCount = await countCalcWindows(system);
      await openCalcWindow(system, currentCount);
      await waitFor(`计算器第${N}个窗口图标出现`, 25000, async () => {
        const items = await getDockItems(system);
        return items.length === beforeLoop.length + 1;
      });
      await sleep(1500);
      const afterLoop = await getDockItems(system);
      verifyCalcExpansion(beforeLoop, afterLoop, calcIndex, N, `步骤4.${i + 1}`);
      await waitActiveLine(system, afterLoop[calcIndex + N - 1], `步骤4.${i + 1} 计算器第${N}个窗口图标下方出现蓝色激活横线`);
      await assertNoActiveLine(system, afterLoop[calcIndex + N - 2], `步骤4.${i + 1} 计算器第${N - 1}个窗口图标`);
    }
    await aiAssertSafe(agent, '任务栏位于屏幕底部正常显示，任务栏中已打开应用的图标及其应用名称标签均正常显示，图标排列整齐、无重叠，且有应用图标下方显示蓝色激活横线表示处于打开状态');

    console.log('步骤1、步骤2、步骤3、步骤4 检查全部通过');
  }, { timeout: 600000, tags: ['1960123', 'level2', 'smoke', 'dock'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await killTestApps(system);
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件并恢复环境');
    await device.pressKey('ESC');
    try {
      await killTestApps(system);

      // 恢复"合并应用图标"为原始状态
      if (originalSplitOn) {
        await run(system, SET_SPLIT);
      } else {
        await run(system, SET_MERGE);
      }
      // 恢复任务栏驻留应用为原始配置
      await run(system, SET_DOCKED(originalDocked));
      // 恢复任务栏位置为原始配置
      if (originalPosition !== 'bottom') {
        await run(system, `dde-dconfig set -a ${CONFIG_APP} -r ${DOCK_RESOURCE} -k Position -v '${originalPosition}'`);
      }
      await sleep(1500);

      const restored = parseDconfigArray(await run(system, GET_DOCKED));
      if (JSON.stringify(restored) !== JSON.stringify(originalDocked)) {
        throw new Error(`后置还原失败：任务栏驻留配置未还原`);
      }
      console.log('后置还原完成：合并应用图标、驻留应用、任务栏位置均已还原');
    } catch (error) {
      console.log(`清理环境时出现异常: ${error.message}`);
    }
    await uos.showDesktop();
  });
});
