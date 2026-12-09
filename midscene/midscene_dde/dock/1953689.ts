/**
 * 用例 PMSID: 1953689
 * 用例标题: 【任务栏】【应用区域】已打开应用图标展示效果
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

describe('1953689-【任务栏】【应用区域】已打开应用图标展示效果', () => {
  let baseline = [];

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 记录窗口基线，最小化所有窗口');
    baseline = (await system.exec('wmctrl -l')).stdout.split('\n').map(l => l.trim().split(/\s+/)[0]).filter(Boolean);
    const r = await system.exec('wmctrl -l');
    for (const line of String(r.stdout || '').split('\n')) {
      const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
      if (!m) continue;
      if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
      await system.exec('xdotool windowminimize ' + m[1]);
    }
    await sleep(1000);
  });

  test('1953689-【任务栏】【应用区域】已打开应用图标展示效果', async ({ device, uos, agent, system }) => {
    // 步骤1: 打开多个已驻留的应用，观察任务栏的图标展示
    console.log('步骤1: 打开驻留应用（文件管理器、终端）');
    await withTimeout(uos.openApp('文件管理器', { waitAfterOpen: 2500 }), 120000, '打开文管');
    await sleep(1000);
    await withTimeout(uos.openApp('终端', { waitAfterOpen: 2000 }), 120000, '打开终端');
    await sleep(1500);
    await aiAssertSafe(agent, '任务栏应用区域中文件管理器和终端图标下方都显示已打开状态的指示标记');
    await aiAssertSafe(agent, '任务栏应用区域的各个应用图标大小风格统一，整体对齐、间距一致');
    await aiAssertSafe(agent, '当前处于最前端的激活窗口对应的应用图标有高亮激活样式，其它已打开应用图标没有激活高亮样式');

    // 步骤2: 打开其它未驻留的应用，观察任务栏的图标展示（本机未安装画板，用系统监视器替代）
    console.log('步骤2: 打开未驻留应用（系统监视器）');
    await withTimeout(uos.openApp('系统监视器', { waitAfterOpen: 2500 }), 120000, '打开系统监视器');
    await sleep(1500);
    await aiAssertSafe(agent, '任务栏应用区域出现了系统监视器的应用图标，图标下方显示已打开状态的指示标记');
    await aiAssertSafe(agent, '任务栏应用区域的各个应用图标整体对齐、间距一致');
    await aiAssertSafe(agent, '系统监视器窗口为当前激活窗口，任务栏中系统监视器图标有高亮激活样式，其它已打开应用图标没有激活高亮样式');

    // 步骤3: 打开非驻留应用（归档管理器/压缩软件，系统自带且无需玲珑容器），观察任务栏的图标展示
    console.log('步骤3: 打开非驻留应用（归档管理器）');
    await system.exec('nohup /usr/bin/deepin-compressor >/dev/null 2>&1 &');
    await sleep(5000);
    // 激活归档管理器窗口，确保任务栏能稳定显示其打开状态
    try {
      const r = await system.exec('wmctrl -l -x');
      for (const line of String(r.stdout || '').split('\n')) {
        if (/deepin-compressor/i.test(line)) {
          const id = line.trim().split(/\s+/)[0];
          await system.exec('xdotool windowactivate ' + id);
          await sleep(800);
          break;
        }
      }
    } catch (e) { console.log('激活归档管理器窗口失败（非致命）:', e.message); }
    await aiAssertSafe(agent, '任务栏应用区域出现了一个新打开的应用图标，图标下方显示已打开状态的指示标记');
    await aiAssertSafe(agent, '任务栏中这个新打开的应用图标与其它应用图标整体对齐、间距一致，大小协调统一');
  }, { timeout: 600000, tags: ['1953689', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 仅关闭测试新开的窗口（基线之外），不影响用户已有窗口');
    try {
      // 用 wmctrl -l -x -G 按 WM_CLASS 精确匹配测试应用窗口（deepin终端标题不含"终端"二字，须按class匹配）
      const r = await system.exec('wmctrl -l -x -G');
      for (const line of String(r.stdout || '').split('\n')) {
        const p = line.trim().split(/\s+/);
        if (p.length < 8 || !/^0x/.test(p[0])) continue;
        if (baseline.indexOf(p[0]) !== -1) continue;
        // WM_CLASS占p[6]+p[7]两列（instance class，不同应用列位有差异），联合匹配
        const cls = (p[6] || '') + ' ' + (p[7] || '');
        if (/file-manager|filemanager|terminal|system-monitor|compressor|music/i.test(cls)) {
          await system.exec('wmctrl -ic ' + p[0]);
          await sleep(600);
        }
      }
    } catch (e) {
      console.log(`afterAll清理异常: ${e.message}`);
    }
    await device.pressKey('ESC');
    await sleep(500);
  });
});
