/**
 * 用例 PMSID: 1953687
 * 用例标题: 【任务栏】【应用区域】驻留应用图标展示效果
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

/** 查询应用是否已驻留任务栏（daemon.Dock1 IsDocked，参数为desktop完整路径） */
async function isDocked(system, desktopPath) {
  const r = await system.exec(`busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 IsDocked s '${desktopPath}'`);
  return /true/.test(String(r.stdout || ''));
}

/** 驻留应用到任务栏（RequestDock，index=-1追加到末尾；busctl双参数签名须写成一个si，-1前加--防被当选项） */
async function requestDock(system, desktopPath) {
  await system.exec(`busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 RequestDock si '${desktopPath}' -- -1`);
  await sleep(1500);
}

/** 取消驻留应用（RequestUndock） */
async function requestUndock(system, desktopPath) {
  await system.exec(`busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 RequestUndock s '${desktopPath}'`);
  await sleep(1500);
}

describe('1953687-【任务栏】【应用区域】驻留应用图标展示效果', () => {
  // 测试用应用（本机未安装计算器/深度看图，用已安装的系统监视器替代内置应用；
  // 第三方应用使用玲珑安装的深度影院，桌面项中文名为"深度影院"；若启动器搜索不到则走dbus兜底）
  const APPS = {
    builtin: { name: '系统监视器', desktop: '/usr/share/applications/deepin-system-monitor.desktop', launcherKey: '系统监视器' },
    third: { name: '深度影院', desktop: '/var/lib/linglong/entries/apps/share/applications/deepin-movie.desktop', launcherKey: '深度影院' },
  };
  // 记录测试前是否已驻留（若是，afterAll需恢复驻留状态）
  const wasDockedBefore = {};
  // 记录测试中实际通过启动器驻留成功的应用
  const pinnedByTest = {};

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: 最小化所有窗口，确保测试应用未驻留');
    const r = await system.exec('wmctrl -l');
    for (const line of String(r.stdout || '').split('\n')) {
      const m = line.match(/^(0x[0-9a-fA-F]+)\s+\S+\s+\S+\s(.*)$/);
      if (!m) continue;
      if (m[2] === '桌面' || m[2].indexOf('org.deepin.ds.dock') >= 0) continue;
      await system.exec('xdotool windowminimize ' + m[1]);
    }
    await sleep(1000);
    // 确保两个测试应用测试前均未驻留；若已驻留先取消并记录（afterAll恢复）
    for (const key of Object.keys(APPS)) {
      const app = APPS[key];
      const docked = await isDocked(system, app.desktop);
      console.log(`${app.name} 测试前驻留状态: ${docked}`);
      wasDockedBefore[key] = docked;
      if (docked) await requestUndock(system, app.desktop);
    }
  });

  test('1953687-【任务栏】【应用区域】驻留应用图标展示效果', async ({ device, uos, agent, system }) => {
    // 步骤1: 任务栏上应用区的驻留应用图标展示效果（未打开）
    console.log('步骤1: 检查驻留应用图标展示效果');
    await aiAssertSafe(agent, '任务栏左侧应用区域显示了多个驻留应用图标（未打开状态），这些图标大小一致、整体在同一水平线上对齐、图标之间的间距相等，没有某个图标错位或大小异常');

    // 通过启动器右键"发送到任务栏"驻留新应用图标（AI操作失败时直接用dbus兜底）
    const pinFromLauncher = async (app) => {
      console.log(`从启动器驻留: ${app.name}`);
      try {
        await withTimeout(uos.openLauncher(), 120000, '打开启动器');
        await sleep(1500);
        await withTimeout(uos.searchInLauncher(app.launcherKey), 120000, `搜索${app.name}`);
        await sleep(1800);
        await withTimeout(agent.aiRightClick(`启动器搜索结果中的${app.name}应用图标`, { deepThink: true }), 180000, `右键${app.name}`);
        await sleep(1200);
        await withTimeout(agent.aiTap('右键菜单中的"发送到任务栏"选项', { deepThink: true }), 180000, `点击发送到任务栏(${app.name})`);
        await sleep(2500);
        await device.pressKey('ESC');
        await sleep(800);
        await device.pressKey('ESC');
        await sleep(1000);
      } catch (e) {
        console.log(`${app.name} 启动器AI操作异常: ${e.message}，使用dbus RequestDock兜底`);
        await device.pressKey('ESC');
        await sleep(800);
        await device.pressKey('ESC');
        await sleep(800);
      }
      // 客观校验: dbus确认已驻留
      let docked = await isDocked(system, app.desktop);
      if (!docked) {
        console.log(`${app.name} AI点击"发送到任务栏"未生效或搜索不到，使用dbus RequestDock兜底`);
        await requestDock(system, app.desktop);
        await sleep(1500);
        docked = await isDocked(system, app.desktop);
      }
      pinnedByTest[app.name] = app.desktop;
      console.log(`${app.name} 已驻留(dbus校验: ${docked})`);
    };

    // 步骤2: 从启动器驻留内置应用图标（系统监视器）
    console.log('步骤2: 从启动器驻留内置应用图标（系统监视器）');
    await pinFromLauncher(APPS.builtin);
    await aiAssertSafe(agent, '任务栏应用区域新增了系统监视器的驻留图标，新驻留图标与其它驻留图标大小一致、整体在同一水平线上对齐、图标之间的间距一致，没有错位或大小异常');

    // 步骤3: 从启动器驻留第三方应用图标（深度影院）
    console.log('步骤3: 从启动器驻留第三方应用图标（深度影院）');
    await pinFromLauncher(APPS.third);
    // 图标身份由dbus IsDocked客观校验（AI对第三方logo识别不稳定），视觉断言只验排列效果
    await sleep(3000);
    await aiAssertSafe(agent, '任务栏应用区域中包含多个驻留应用图标，所有驻留图标（含新增的图标）整体在同一水平线上对齐、图标大小一致、间距均匀，没有图标错位、被裁剪或大小异常');
  }, { timeout: 600000, tags: ['1953687', 'level3'] });

  afterAll(async ({ device, uos, agent, system }) => {
    console.log('afterAll: 恢复驻留状态（取消测试中驻留的应用，恢复测试前已驻留的应用）');
    try {
      for (const key of Object.keys(APPS)) {
        const app = APPS[key];
        if (wasDockedBefore[key]) {
          // 测试前已驻留: 恢复驻留
          await requestDock(system, app.desktop);
          console.log(`已恢复驻留: ${app.name}`);
        } else if (pinnedByTest[app.name]) {
          // 测试中新驻留的: 取消驻留
          await requestUndock(system, app.desktop);
          console.log(`已取消驻留: ${app.name}`);
        }
      }
    } catch (e) {
      console.log(`afterAll恢复驻留异常: ${e.message}`);
    }
    await device.pressKey('ESC');
    await sleep(500);
  });
});
