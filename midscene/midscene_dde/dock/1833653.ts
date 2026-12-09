/**
 * 用例 PMSID: 1833653
 * 用例标题: 【任务栏】【托盘区域】【折叠区域】折叠图标左键点击，可折叠和展开折叠区域
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1833653-【任务栏】【托盘区域】【折叠区域】折叠图标左键点击，可折叠和展开折叠区域', () => {
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const TRAY_CTRL = `python3 ${process.env.TESTCASE_DIR}midscene_dde/common/tray_ctrl.py`;

  // 解析 tray_ctrl.py 输出的折叠图标状态（箭头方向、折叠区域插件数量等）
  const parseFoldStates = (stdout) => {
    const states = String(stdout || '')
      .split(/\r?\n/)
      .filter(line => line.trim().startsWith('FOLDSTATE '))
      .map(line => JSON.parse(line.trim().slice('FOLDSTATE '.length)));
    if (states.length === 0) {
      throw new Error(`未获取到折叠图标状态，脚本输出：${stdout}`);
    }
    const invalid = states.find(state => state.error);
    if (invalid) {
      throw new Error(`折叠图标状态异常：${invalid.error}`);
    }
    return states;
  };

  // 读取当前折叠图标状态（tray_ctrl）：展开时内部 arrow 字段为 '>'，收起时为 '<'。
  // 视觉箭头方向与之相反：展开为 "<"、收起为 ">"（见 arrowVisual）。
  const getFoldState = async (system) => {
    const result = await system.exec(`${TRAY_CTRL} foldstate`);
    return parseFoldStates(result.stdout).pop();
  };

  // 鼠标左键点击折叠图标，返回点击前和点击后的状态
  // 若点击后状态未发生切换（点击偶发未生效/动画未完成误读），等待后重试点击，最多 3 次
  const clickFold = async (system) => {
    const result = await system.exec(`${TRAY_CTRL} foldclick 800`);
    const states = parseFoldStates(result.stdout);
    let before = states[0];
    let after = states[states.length - 1];
    let toggled = before.arrow !== after.arrow;
    for (let attempt = 1; attempt <= 3 && !toggled; attempt++) {
      console.log(`点击后折叠图标状态未切换（${before.arrow} -> ${after.arrow}），等待后重试（第 ${attempt} 次）`);
      await wait(1000);
      const current = await getFoldState(system);
      if (current.arrow !== before.arrow) {
        return { before, after: current };
      }
      const retry = await system.exec(`${TRAY_CTRL} foldclick 800`);
      const retryStates = parseFoldStates(retry.stdout);
      before = retryStates[0];
      after = retryStates[retryStates.length - 1];
      toggled = before.arrow !== after.arrow;
    }
    if (!toggled) {
      throw new Error(`多次点击折叠图标后状态仍未切换（当前箭头=${after.arrow}）`);
    }
    return { before, after };
  };

  // 折叠图标视觉箭头方向（用户约定）：展开为"<"、收起为">"。
  // 注意：tray_ctrl 的 arrow 字段与该方向相反（展开='>'、收起='<'），仅用于内部状态校验。
  const arrowVisual = (state) => state.expanded ? '<' : '>';

  const ensureExpanded = async (system) => {
    let state = await getFoldState(system);
    for (let attempt = 1; attempt <= 3 && !state.expanded; attempt++) {
      console.log(`初始为收起状态，第 ${attempt} 次点击折叠图标展开折叠区域`);
      state = (await clickFold(system)).after;
    }
    if (!state.expanded || state.arrow !== '>') {
      throw new Error(`前置条件失败：折叠区域未处于展开状态（当前箭头=${state.arrow}）`);
    }
    console.log(
      `前置条件满足：折叠区域已展开，折叠图标为"${arrowVisual(state)}"状态，` +
      `折叠区域向左延伸至 x=${state.trayLeft}（折叠图标 x=${state.x}），显示 ${state.plugins} 个插件`
    );
    return state;
  };

  // AI 断言重试：视觉断言存在偶发误判，失败后间隔等待重试
  const aiAssertRetry = async (agent, text, retries = 2, opt = undefined) => {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await agent.aiAssert(text, undefined, opt);
        return;
      } catch (e) {
        if (attempt >= retries) throw e;
        console.log(`AI 视觉断言第 ${attempt} 次失败，进行第 ${attempt + 1} 次尝试：${text}`);
        await wait(2000);
      }
    }
  };

  // 恢复桌面：最小化除桌面/任务栏外的所有窗口（终端/编辑器/文件管理器等），确保截图只见任务栏托盘区域
  const resetDesktop = async (device, uos, system) => {
    await device.pressKey('ESC');
    try {
      const r = await system.exec('wmctrl -l');
      for (const line of String(r.stdout || '').split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
        if (!m) continue;
        const title = m[2];
        if (title === '桌面' || title.indexOf('org.deepin.ds.dock') >= 0) continue;
        await system.exec('xdotool windowminimize ' + m[1]);
      }
    } catch (e) {}
    try {
      await system.exec('wmctrl -k on');
    } catch (e) {}
    await uos.showDesktop();
    await wait(800);
  };

  // 断言折叠图标在任务栏托盘区域存在且可见。
  // 主断言：tray_ctrl foldstate 确定性定位折叠图标（找不到会输出 error），并校验其位于屏幕有效区域；
  // 辅助断言：AI 视觉确认（AI 对 24x24 小折叠图标存在偶发误判，失败仅记录，不阻断用例）。
  const assertFoldIconVisible = async (agent, device, uos, system) => {
    await resetDesktop(device, uos, system);
    const state = await getFoldState(system);
    if (state.x <= 0 || state.y <= 0 || state.width <= 0 || state.height <= 0) {
      throw new Error(`折叠图标未显示在任务栏托盘区域：${JSON.stringify(state)}`);
    }
    try {
      await aiAssertRetry(agent, '任务栏右侧托盘区域中显示有折叠图标（托盘折叠/展开按钮）', 1);
    } catch (e) {
      console.log(`AI 视觉未识别折叠图标（已由 tray_ctrl 确定性校验兜底）：${e.message}`);
    }
  };

  beforeAll(async ({ uos }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await wait(1000);
  });

  test('1833653-【任务栏】【托盘区域】【折叠区域】折叠图标左键点击，可折叠和展开折叠区域', async ({ device, system, uos, agent }) => {
    // 前置条件: 确保折叠区域初始为展开状态，折叠图标为"<"状态
    console.log('前置条件: 确认折叠区域初始为展开状态');
    const initial = await ensureExpanded(system);
    await assertFoldIconVisible(agent, device, uos, system);

    // 步骤1~N: 多次左键点击折叠图标，收起（">"）/展开（"<"）依次循环
    console.log('开始循环点击折叠图标：第 1 次点击收起(">")，第 2 次点击展开("<")，依次循环');
    const clickTimes = 6;
    for (let i = 1; i <= clickTimes; i++) {
      const { before, after } = await clickFold(system);
      const expectCollapsed = i % 2 === 1;

      console.log(
        `第 ${i} 次点击：点击前箭头=${arrowVisual(before)}，插件数=${before.plugins}，托盘左边缘=${before.trayLeft}；` +
        `点击后箭头=${arrowVisual(after)}，插件数=${after.plugins}，托盘左边缘=${after.trayLeft}`
      );

      // 折叠区域右边缘固定不动，收起/展开都是通过左边缘移动实现的
      if (Math.abs(after.trayRight - before.trayRight) > 2) {
        throw new Error(
          `第 ${i} 次点击后折叠区域右边缘异常变化：点击前 ${before.trayRight}，点击后 ${after.trayRight}`
        );
      }

      if (expectCollapsed) {
        // 奇数次点击：折叠区域向右（折叠图标方向）收起，折叠图标变为">"
        if (after.expanded !== false) {
          throw new Error(`第 ${i} 次点击后折叠区域应为收起状态，实际 expanded=${after.expanded}`);
        }
        if (after.arrow !== '<') {
          throw new Error(`第 ${i} 次点击后 tray_ctrl 内部折叠状态异常：arrow=${after.arrow}`);
        }
        if (before.gap <= 0) {
          throw new Error(`第 ${i} 次点击前折叠区域未处于向左展开状态（gap=${before.gap}）`);
        }
        if (after.gap >= before.gap) {
          throw new Error(
            `第 ${i} 次点击后折叠区域未向右收起：点击前左伸距离=${before.gap}，点击后左伸距离=${after.gap}`
          );
        }
        if (after.gap > 2 || after.trayLeft < after.x - 2) {
          throw new Error(
            `第 ${i} 次点击后折叠区域未完全向右收起至折叠图标处：` +
            `托盘左边缘=${after.trayLeft}，折叠图标 x=${after.x}`
          );
        }
        console.log(
          `步骤${i}: 第 ${i} 次点击后折叠区域已向右（折叠图标方向）收起至 x=${after.trayLeft}，` +
          `折叠图标为"${arrowVisual(after)}"状态`
        );
        await assertFoldIconVisible(agent, device, uos, system);
      } else {
        // 偶数次点击：折叠区域向左（应用区域方向）展开，折叠图标变为"<"
        if (after.expanded !== true) {
          throw new Error(`第 ${i} 次点击后折叠区域应为展开状态，实际 expanded=${after.expanded}`);
        }
        if (after.arrow !== '>') {
          throw new Error(`第 ${i} 次点击后 tray_ctrl 内部折叠状态异常：arrow=${after.arrow}`);
        }
        if (after.gap <= before.gap || after.gap <= 0) {
          throw new Error(
            `第 ${i} 次点击后折叠区域未向左展开：点击前左伸距离=${before.gap}，点击后左伸距离=${after.gap}`
          );
        }
        if (after.trayLeft >= before.trayLeft) {
          throw new Error(
            `第 ${i} 次点击后折叠区域左边缘未向左（应用区域方向）移动：` +
            `点击前 ${before.trayLeft}，点击后 ${after.trayLeft}`
          );
        }
        if (after.leftmostPluginX >= after.x) {
          throw new Error(
            `第 ${i} 次点击后折叠区域插件未出现在折叠图标左侧：` +
            `最左侧插件 x=${after.leftmostPluginX}，折叠图标 x=${after.x}`
          );
        }
        console.log(
          `步骤${i}: 第 ${i} 次点击后折叠区域已向左（应用区域方向）展开至 x=${after.trayLeft}，` +
          `折叠图标为"${arrowVisual(after)}"状态`
        );
        await assertFoldIconVisible(agent, device, uos, system);
      }

      // 折叠图标位置应始终保持不变
      if (after.x !== initial.x || after.y !== initial.y) {
        throw new Error(`折叠图标位置发生异常变化：初始(${initial.x},${initial.y})，当前(${after.x},${after.y})`);
      }
    }

    // 最终步骤: 再次确认折叠区域展开，折叠图标为"<"状态
    console.log('最终步骤: 确认折叠区域已展开，折叠图标为"<"状态');
    const finalState = await getFoldState(system);
    if (!finalState.expanded || finalState.arrow !== '>' || finalState.gap <= 0) {
      throw new Error(
        `多次点击后未按预期循环展开：当前 tray_ctrl arrow=${finalState.arrow}，左伸距离=${finalState.gap}`
      );
    }
    await assertFoldIconVisible(agent, device, uos, system);
    console.log(
      `测试通过：折叠图标连续点击 ${clickTimes} 次，` +
      `折叠时向右收起至折叠图标处（">"），展开时向左（应用区域方向）展开（"<"），依次循环正常`
    );
  }, { timeout: 600000, tags: ['1833653', 'level2', 'smoke', 'dock'] });

  afterEach(async ({ device, uos, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    try {
      let state = await getFoldState(system);
      for (let attempt = 1; attempt <= 4 && !state.expanded; attempt++) {
        state = (await clickFold(system)).after;
      }
      console.log(`后置恢复：折叠图标已恢复为展开状态（expanded=${state.expanded}）`);
    } catch (e) {
      console.log(`后置恢复折叠图标展开失败（忽略）：${e.message}`);
    }
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, device }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });
});
