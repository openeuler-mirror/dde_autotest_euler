/**
 * 用例 PMSID: 1672039
 * 用例标题: 切换分辨率检查工作区缩略图
 * 生成时间: 2026-11-13
 * 用例编写人: UT000850(付亚红)
 * 前置条件: 系统运行正常
 * 步骤: 1.控制中心切换屏幕分辨率 2.调出多任务视图 3.检查工作区缩略图展示
 * 预期: 1.分辨率切换至对应分辨率 2.进入多任务视图 3.工作区缩略图无超出屏幕及显示异常情况
 */

describe('1672039-切换分辨率检查工作区缩略图', () => {
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  beforeAll(async ({ device, uos, agent }) => {
    // 初始化：显示桌面
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });

  //测试用例步骤
  test('1672039-切换分辨率检查工作区缩略图', async ({ device, agent, uos, system }) => {
    // 打开终端和控制中心窗口，保证多任务视图缩略图有实际窗口内容可展示
    await uos.openApp('终端');
    await agent.aiWaitFor('终端窗口已打开并显示', { timeout: 10000 });
    await uos.openApp('控制中心');
    await agent.aiWaitFor('控制中心窗口已打开并显示', { timeout: 10000 });

    // ========== 步骤1：切换屏幕分辨率 ==========
    // 分辨率切换用 xrandr 命令行执行（同 1671559 成熟方案），确定性高于
    // 控制中心 UI 操作；用例关注点是切换后的工作区缩略图展示。
    const monitorRes = await system.exec('xrandr --query | grep " connected" | head -n 1 | awk \'{print $1}\'');
    const monitor = (monitorRes.stdout || '').trim();
    const starredRes = await system.exec(`xrandr --query | grep -A 30 "^${monitor}" | grep '\\*' | head -1 | awk '{print $1}'`);
    const defaultMode = ((starredRes.stdout || '').trim().match(/\d+x\d+/) || [''])[0];
    if (!defaultMode) {
      throw new Error('未获取到当前默认分辨率');
    }
    const modesRes = await system.exec(`xrandr --query | grep -A 30 "^${monitor}" | grep -oE '^ +[0-9]+x[0-9]+' | awk '{print $1}'`);
    const modes = (modesRes.stdout || '').split('\n').map(s => s.trim()).filter(m => /^\d+x\d+$/.test(m));
    // 目标分辨率：像素数比当前小、且与当前不同的模式中取最大者（相邻低分辨率）。
    const [dw, dh] = defaultMode.split('x').map(Number);
    const lowerModes = modes.filter(m => {
      const [w, h] = m.split('x').map(Number);
      return w * h < dw * dh;
    });
    const targetMode = lowerModes.reduce((a, b) => {
      const [aw, ah] = a.split('x').map(Number);
      const [bw, bh] = b.split('x').map(Number);
      return (bw * bh > aw * ah) ? b : a;
    }, lowerModes[0] || '');
    if (!targetMode) {
      throw new Error(`未找到可切换的目标分辨率（当前：${defaultMode}，可选：${modes.join(', ')}）`);
    }
    await system.exec(`xrandr --output ${monitor} --mode ${targetMode}`);
    await wait(3000);
    // 验证分辨率已切换至对应分辨率
    const currentRes = await system.exec('xrandr --query | grep "\\*" | head -1 | awk \'{print $1}\'');
    const currentMode = ((currentRes.stdout || '').trim().match(/\d+x\d+/) || [''])[0];
    if (currentMode !== targetMode) {
      throw new Error(`分辨率切换失败，期望 ${targetMode}，实际 ${currentMode}`);
    }
    console.log(`[1672039] 分辨率已从 ${defaultMode} 切换至 ${targetMode}`);

    // ========== 步骤2：调出多任务视图 ==========
    await device.pressKey('Super', 'S');
    await wait(2000);
    await agent.aiAssert('已进入多任务视图界面');

    // ========== 步骤3：检查工作区缩略图展示 ==========
    // 切换分辨率后工作区缩略图应随新分辨率重绘：无超出屏幕、无显示异常。
    await agent.aiAssert('多任务视图中的工作区缩略图完整显示在屏幕内，没有超出屏幕边界，缩略图内容显示正常无异常', { deepThink: true });

    // 退出多任务视图
    await device.pressKey('Esc');
    await wait(1000);

    // ========== 环境还原：切回默认分辨率 ==========
    await system.exec(`xrandr --output ${monitor} --mode ${defaultMode}`);
    await wait(3000);
    const restoreRes = await system.exec('xrandr --query | grep "\\*" | head -1 | awk \'{print $1}\'');
    const restoreMode = ((restoreRes.stdout || '').trim().match(/\d+x\d+/) || [''])[0];
    if (restoreMode !== defaultMode) {
      throw new Error(`分辨率还原失败，期望 ${defaultMode}，实际 ${restoreMode}`);
    }
    console.log(`[1672039] 分辨率已还原为 ${defaultMode}`);
  }, {
    timeout: 600000,
    tags: ['1672039', 'level3', 'smoke', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    // 每个测试后的清理
  });

  afterAll(async ({ uos, agent, device, system }) => {
    // 必须进行环境清理：确保分辨率还原为默认（用例中断时兜底）
    try {
      const monitorRes = await system.exec('xrandr --query | grep " connected" | head -n 1 | awk \'{print $1}\'');
      const monitor = (monitorRes.stdout || '').trim();
      const starredRes = await system.exec(`xrandr --query | grep -A 30 "^${monitor}" | grep '\\*' | head -1 | awk '{print $1}'`);
      const currentMode = ((starredRes.stdout || '').trim().match(/\d+x\d+/) || [''])[0];
      // 当前模式不是常见默认 1920x1080 时还原（多数测试机默认分辨率）
      if (monitor && currentMode && currentMode !== '1920x1080') {
        await system.exec(`xrandr --output ${monitor} --mode 1920x1080`);
        await wait(3000);
      }
    } catch (e) {
      console.log('环境清理分辨率还原跳过：', (e.message || '').slice(0, 200));
    }
    await system.exec('killall -9 deepin-terminal dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
  });
});
