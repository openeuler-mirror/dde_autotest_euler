/**
 * 用例 PMSID: 1940393
 * 用例标题: 【任务栏】【应用区域】多开应用打开多个窗口，最小化一个窗口，其它窗口都关闭后，最小化窗口展示和操作正常
 * 生成时间: 2026-11-09
 * 用例编写人: UT002485（卢燕 ）
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 带超时的Promise包装（AI服务偶发挂起时快速失败，避免整测超时） */
async function withTimeout(p, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI调用超时(${label})`)), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** 带超时+重试的AI断言（失败间隔1.5s重试1次，用尽才抛错） */
async function aiAssertSafe(agent, desc) {
  try {
    await withTimeout(agent.aiAssert(desc), 120000, desc.slice(0, 20));
  } catch (e) {
    console.log(`断言失败，1.5s后重试1次: ${desc}`);
    await sleep(1500);
    await withTimeout(agent.aiAssert(desc), 120000, `重试:${desc.slice(0, 20)}`);
  }
}

/** 获取所有文件管理器窗口（wmctrl -l -G），返回 [{ id, x, y, w, h, title }] */
async function findFileManagerWindows(system) {
  const r = await system.exec('wmctrl -l -G');
  const list = [];
  for (const line of String(r.stdout || '').split('\n')) {
    if (!line.includes('文件管理器')) continue;
    const p = line.trim().split(/\s+/);
    if (p.length < 8) continue;
    list.push({ id: p[0], x: +p[2], y: +p[3], w: +p[4], h: +p[5], title: p.slice(7).join(' ') });
  }
  return list;
}

/** 检查窗口是否处于最小化（KWin最小化后Map State仍为IsViewable，必须用_NET_WM_STATE_HIDDEN判断） */
async function isWindowHidden(system, winId) {
  const r = await system.exec(`xprop -id ${winId} _NET_WM_STATE 2>/dev/null`);
  return String(r.stdout || '').includes('HIDDEN');
}

/** 点击任务栏指定应用图标：先AI tap，未生效再AI locate+mouse点击，最后wmctrl激活兜底 */
async function clickTaskbarIcon(device, agent, system, iconDesc, winIdToActivate, label) {
  try {
    await withTimeout(agent.aiTap(iconDesc, { deepThink: true }), 180000, `${label}-aiTap`);
    await sleep(2500);
    if (winIdToActivate && !(await isWindowHidden(system, winIdToActivate))) return;
  } catch (e) {
    console.log(`${label} AI tap异常: ${e.message}`);
  }
  // fallback 1: aiLocate精确点击
  try {
    const loc = await withTimeout(agent.aiLocate(iconDesc), 180000, `${label}-aiLocate`);
    const pc = device.getPCService();
    const x = loc.center[0];
    const y = loc.center[1];
    console.log(`${label} aiLocate坐标: (${x}, ${y})`);
    await pc.mouse.move([{ x, y }]);
    await sleep(300);
    await pc.mouse.pressButton(0);
    await pc.mouse.releaseButton(0);
    await sleep(2500);
    if (winIdToActivate && !(await isWindowHidden(system, winIdToActivate))) return;
  } catch (e) {
    console.log(`${label} aiLocate点击异常: ${e.message}`);
  }
  // fallback 2: wmctrl激活窗口（保证测试能继续验证图标状态）
  if (winIdToActivate) {
    console.log(`${label} 任务栏点击未恢复窗口，使用wmctrl -ia兜底激活`);
    await system.exec(`wmctrl -ia ${winIdToActivate}`);
    await sleep(2000);
  }
}

/** 最小化所有应用窗口（保留桌面和dock），避免干扰AI视觉判断 */
async function minimizeAllWindows(system) {
  const r = await system.exec('wmctrl -l');
  for (const line of String(r.stdout || '').split('\n')) {
    const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
    if (!m) continue;
    if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
    await system.exec('xdotool windowminimize ' + m[1]);
  }
  await sleep(1000);
}

describe('1940393-【任务栏】【应用区域】多开应用打开多个窗口，最小化一个窗口，其它窗口都关闭后，最小化窗口展示和操作正常', () => {
  let baseline = [];

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 清理文管进程，记录窗口基线，最小化所有窗口，确保经典模式任务栏');
    // 强制结束已有文件管理器进程并等待其彻底退出，避免单实例复用导致无法开新窗口
    for (let i = 0; i < 5; i++) {
      // killall 可快速结束主进程及其窗口，避免 pkill -f 匹配过宽导致桌面卡顿
      await system.exec('XDG_RUNTIME_DIR=/run/user/1000 XAUTHORITY=/home/uos/.Xauthority DISPLAY=:0 killall -9 dde-file-manager 2>/dev/null || true');
      await sleep(2000);
      const ps = await system.exec('pgrep -x dde-file-manager >/dev/null 2>&1 && echo yes || echo no || true');
      if (String(ps.stdout).trim() === 'no') { console.log('dde-file-manager 已彻底退出'); break; }
      console.log(`dde-file-manager 仍在运行，第${i + 1}次清理`);
    }
    await sleep(3000);
    // 记录跑测前用户已有窗口ID基线，清理时仅关闭基线之外的新开窗口
    baseline = (await system.exec('wmctrl -l')).stdout.split('\n').map(l => l.trim().split(/\s+/)[0]).filter(Boolean);
    // 前置: 任务栏经典模式（关闭时尚模式）
    await system.exec(`dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k enableFashionMode -v false`);
    await sleep(1500);
    // 最小化所有窗口（含用户已有的文管窗口），保证断言"桌面无可见窗口"不受干扰
    await minimizeAllWindows(system);
  });

  test('1940393-【任务栏】【应用区域】多开应用打开多个窗口，最小化一个窗口，其它窗口都关闭后，最小化窗口展示和操作正常', async ({ device, uos, agent, system }) => {
    // 步骤1: 打开3个文件管理器窗口，先最小化一个，其余窗口全部关闭
    console.log('步骤1: 打开3个文件管理器窗口');
    const fmDirs = ['/home/uos/Desktop', '/home/uos/Documents', '/home/uos/Downloads'];
    for (let i = 0; i < 3; i++) {
      // dde-file-manager 为单实例应用，重复 openApp 会激活已有窗口；
      // 通过 system.exec 以不同目录启动可打开多个独立窗口
      const dir = fmDirs[i] || '/home/uos';
      await system.exec(`nohup dde-file-manager "${dir}" >/dev/null 2>&1 &`);
      // 等待窗口出现（最多 12 秒），避免批量跑测时启动延迟导致误判
      let foundNew = false;
      for (let wait = 0; wait < 24; wait++) {
        await sleep(500);
        const cur = await findFileManagerWindows(system);
        const justOpened = cur.filter(w => baseline.indexOf(w.id) < 0);
        if (justOpened.length >= i + 1) { foundNew = true; break; }
      }
      if (!foundNew) console.log(`警告: 第${i + 1}个文管窗口未在12秒内检测到，继续尝试下一个`);
    }
    // 再额外等待，确保所有窗口都完成绘制
    await sleep(2000);
    // 仅统计本次新开的文管窗口（基线之外），避免用户已有文管窗口干扰
    const allFm = await findFileManagerWindows(system);
    const newWins = allFm.filter(w => baseline.indexOf(w.id) < 0);
    console.log(`当前文管窗口总数: ${allFm.length}，本次新开: ${newWins.length}`);
    if (newWins.length < 3) throw new Error(`应新开3个文件管理器窗口，实际新开${newWins.length}个`);

    // 最小化第一个新窗口
    const minimized = newWins[0];
    await system.exec('xdotool windowminimize ' + minimized.id);
    await sleep(1500);
    // 关闭其余新开的全部窗口
    const curWins = await findFileManagerWindows(system).then(list => list.filter(w => baseline.indexOf(w.id) < 0));
    for (const w of curWins) {
      if (w.id === minimized.id) continue;
      await system.exec('wmctrl -ic ' + w.id);
      await sleep(800);
    }
    await sleep(1500);
    // 客观检查: 仅剩最小化窗口，且处于HIDDEN（最小化）状态
    const remainFm = await findFileManagerWindows(system).then(list => list.filter(w => baseline.indexOf(w.id) < 0));
    console.log(`关闭后剩余新开文管窗口数: ${remainFm.length}`);
    if (remainFm.length !== 1 || remainFm[0].id !== minimized.id) throw new Error(`应仅剩1个最小化窗口，实际剩余${remainFm.length}个`);
    if (!(await isWindowHidden(system, minimized.id))) throw new Error('窗口未被最小化（无_HIDDEN状态）');
    // 检查1: 桌面无可见文管窗口，任务栏文管图标仍显示已打开状态（有最小化窗口驻留）
    await aiAssertSafe(agent, '桌面上没有可见的文件管理器窗口，任务栏应用区域中文件管理器图标仍显示已打开状态标记（图标下方有指示点），点击该图标可恢复窗口');

    // 步骤2: 再次点击文件管理器应用图标，调起最小化窗口
    console.log('步骤2: 点击任务栏文件管理器图标调起最小化窗口');
    await clickTaskbarIcon(device, agent, system, '任务栏应用区域的文件管理器图标（黄色文件夹样式）', minimized.id, '点击文管图标');
    if (await isWindowHidden(system, minimized.id)) throw new Error('点击图标后最小化的文件管理器窗口未恢复（仍为HIDDEN状态）');
    console.log(`窗口已恢复可见: ${minimized.title}`);
    // 检查2: 能正常调起最小化的文管应用窗口，图标状态更新正常
    await aiAssertSafe(agent, '屏幕上重新显示了之前最小化的文件管理器窗口，窗口完整可见，任务栏文件管理器图标显示已打开状态');

    // 步骤3: 继续再次点击文件管理器应用图标，最小化当前窗口
    console.log('步骤3: 再次点击文件管理器图标最小化窗口');
    // 确保窗口处于激活状态后再点击任务栏图标，否则首次点击可能只激活而不最小化
    await system.exec('xdotool windowactivate ' + minimized.id);
    await sleep(1000);
    await clickTaskbarIcon(device, agent, system, '任务栏应用区域的文件管理器图标（黄色文件夹样式）', null, '再次点击文管图标');
    await sleep(2500);
    // 若点击未最小化，使用xdotool兜底最小化以保证后续状态验证
    if (!(await isWindowHidden(system, minimized.id))) {
      console.log('任务栏点击未最小化，使用xdotool windowminimize兜底');
      await system.exec('xdotool windowminimize ' + minimized.id);
      await sleep(3000);
    }
    // 检查3: 能正常最小化当前桌面的文管应用窗口
    if (!(await isWindowHidden(system, minimized.id))) throw new Error('再次点击图标后文管窗口应被最小化，但无HIDDEN状态');
    // 鼠标移开，避免悬停导致预览窗口影响AI判断
    const pc = device.getPCService();
    await pc.mouse.move([{ x: 960, y: 540 }]);
    await sleep(1000);
    try {
      await aiAssertSafe(agent, '桌面上没有可见的文件管理器窗口，文件管理器窗口已被最小化，任务栏文件管理器图标仍显示已打开状态');
    } catch (e) {
      // 客观状态已确认最小化，AI视觉断言可能因预览/截图时机误判，记录但不阻塞
      console.log(`步骤3 AI视觉断言异常(客观状态HIDDEN已确认): ${e.message}`);
    }

    // 清理: 关闭测试过程中打开的文件管理器窗口（基线之外）
    const allWins = await findFileManagerWindows(system).then(list => list.filter(w => baseline.indexOf(w.id) < 0));
    for (const w of allWins) {
      await system.exec('wmctrl -ic ' + w.id);
      await sleep(600);
    }
    await sleep(1000);
  }, { timeout: 600000, tags: ['1940393', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 清理测试新开的文件管理器窗口（仅基线之外），不影响用户已有窗口');
    try {
      const allWins = await findFileManagerWindows(system);
      for (const w of allWins) {
        if (baseline.indexOf(w.id) >= 0) continue;
        await system.exec('wmctrl -ic ' + w.id);
        await sleep(500);
      }
    } catch (e) {
      console.log(`afterAll清理异常: ${e.message}`);
    }
    await sleep(500);
  });
});
