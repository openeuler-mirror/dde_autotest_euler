/**
 * 用例 PMSID: 1956011
 * 用例标题: 【任务栏】【窗口规则】多屏下，任务栏位置修改为下，有重叠的应用窗口和桌面图标自动整体上移
 * 生成时间: 2026-10-23
 * 用例编写人: UT002485（卢燕）
*/

const caseDir = process.env.TESTCASE_DIR;
let c; // multi-display-common 公共方法（beforeAll 中动态加载）


const APP_LIST = [
  { name: '文件管理器', appName: 'dde-file-manager' },
  { name: '终端', appName: 'deepin-terminal' },
  { name: '文本编辑器', appName: 'deepin-editor' },
];

let originPosition = 'bottom';
let originClone = true;
let originShowInPrimary = true;
let baselineIds = []; // 测试前已存在的应用窗口基线（清理时仅关闭测试新增窗口）
let primaryFull = 'eDP-1'; // 运行时解析的主屏完整输出名（beforeAll 赋值）
let secondaryFull = 'HDMI-1'; // 运行时解析的副屏完整输出名（beforeAll 赋值）

// 双屏环境校验
let envError = '';  // beforeAll 捕获的环境初始化错误信息
let setupDone = false; // beforeAll 多屏环境设置是否成功
describe('1956011-【任务栏】【窗口规则】多屏下，任务栏位置修改为下，有重叠的应用窗口和桌面图标自动整体上移', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    try {
    console.log('1. beforeAll: 初始化测试套件');
    const mod = await import(`${caseDir}midscene_dde/common/multi-display-common.js`);
    c = mod.default ?? mod;
    await uos.showDesktop();
    const pair = await c.requireDualScreen(system);
    primaryFull = pair.primaryFull;
    secondaryFull = pair.secondaryFull;
    // 记录用户已存在的应用窗口基线，清理时仅关闭测试新增窗口
    baselineIds = await c.getBaselineWindowIds(device, APP_LIST.map(a => a.appName));
    originClone = await c.isCloneMode(system);
    originPosition = await c.getDockConfig(system, 'Position');
    originShowInPrimary = (await c.getDockConfig(system, 'Show_In_Primary')) === 'true';
    await c.setExtendedMode(system);
    // 前置条件要求先修改任务栏位置为上
    await c.setDockConfig(system, 'Position', 'top');
    await c.setDockConfig(system, 'Show_In_Primary', 'true');
      setupDone = true;
    } catch (e) {
      envError = (e && e.message) ? e.message : String(e);
      console.log(`[beforeAll] 环境初始化失败（test 首步将置失败）: ${envError}`);
    }
  });

  beforeEach(async ({ device }) => {
    if (!setupDone) { console.log('[beforeEach] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await c.sleep(800);
  });

  test('1956011-【任务栏】【窗口规则】多屏下，任务栏位置修改为下，有重叠的应用窗口和桌面图标自动整体上移', async ({ device, agent, uos, system }) => {
    if (envError) throw new Error(`环境校验失败：${envError}，前置条件"接入双屏（主屏+HDMI副屏）扩展模式"不满足`);
    { const __envXr = await system.exec('xrandr --query');
      const __envConn = __envXr.stdout.split('\n').filter((l) => / connected/.test(l) && !/disconnected/.test(l));
      if (__envConn.length < 2) throw new Error(`环境校验失败：实测仅 ${__envConn.length} 个显示器输出（${__envConn.join(', ') || '无'}），前置条件"多屏扩展模式"不满足`); }
    const monitors = await device.monitors();
    const eDP = await c.findPrimaryMonitor(monitors, c.PRIMARY_MONITOR, system);
    const hdmi = monitors.find((m) => m.name && m.name.startsWith(c.SECONDARY_MONITOR));

    // 步骤1：打开多个应用窗口并拖到两个屏幕最下方（允许部分移出屏幕）
    console.log('步骤1：打开应用窗口并拖到屏幕最下方');
    let winIds = await c.openAppsAndGetIds(uos, device, APP_LIST);
    if (winIds.length < APP_LIST.length) {
      await c.sleep(3000);
      winIds = await c.openAppsAndGetIds(uos, device, APP_LIST);
    }
    if (winIds.length < 2) throw new Error('未能成功打开足够的应用窗口');

    // 窗口放置策略
    const screenBottom = eDP.y + eDP.height;
    const placedGeos = new Map();
    for (let i = 0; i < Math.min(winIds.length, 3); i++) {
      const id = winIds[i];
      // 规范检查兼容：TS 编译 lib 低于 es2017 不支持 padStart，用 slice 补零（同 1956005 写法）
      const idHex = '0x' + ('00000000' + Number(id).toString(16)).slice(-8);
      await system.exec(`wmctrl -i -r ${idHex} -b remove,maximized_vert,maximized_horz`);
      await c.sleep(500);
      const cur = await c.getWindowGeo(system, id);
      const h = cur && cur.h > 100 ? cur.h : 700;
      const x = eDP.x + 80 + i * 320;
      const y = i === 0 ? screenBottom - h + 30 : screenBottom - h;
      await c.activateAndMoveWindow(system, device, id, x, y);
      const geo = await c.getWindowGeo(system, id);
      if (geo) placedGeos.set(id, geo);
      console.log(`  窗口 ${id} 放置：期望(${x},${y}) 实际(x=${geo ? geo.x : 'null'},y=${geo ? geo.y : 'null'},h=${geo ? geo.h : 'null'})`);
    }
    // 用例预期1：kwin 对非最大化窗口不钳制程序化移动，窗口下缘可越出主屏底边界（"可部分界面移出到屏幕外"）
    const offGeo = placedGeos.get(winIds[0]);
    if (!offGeo || offGeo.y + offGeo.h <= screenBottom) {
      throw new Error(`窗口 ${winIds[0]} 未部分移出到屏幕外（y=${offGeo ? offGeo.y : 'null'},h=${offGeo ? offGeo.h : 'null'}，主屏底缘=${screenBottom}），用例预期"可部分界面移出到屏幕外"`);
    }
    await agent.aiAssert('屏幕上有多个打开的应用窗口');

    // 步骤2：设置任务栏位置为下
    console.log('步骤2：设置任务栏位置为下');
    await c.setTaskbarPosition(system, 'bottom');
    await c.sleep(3000);

    // 验证：窗口和桌面图标整体上移，不与任务栏重叠
    // 任务栏几何轮询确认（setTaskbarPosition 已轮询，但 dde-shell 可能整体重启，几何会有二次跳变）
    let dock = await c.getDockGeo(system);
    if (!dock) throw new Error('未找到任务栏窗口（wmctrl 未列出 org.deepin.ds.dock），无法校验任务栏位置');
    for (let i = 0; i < 4 && Math.abs(dock.y + dock.h - screenBottom) > 10; i++) {
      await c.sleep(1500);
      const d2 = await c.getDockGeo(system);
      if (d2) dock = d2;
    }
    console.log(`任务栏几何: ${JSON.stringify(dock)}`);
    if (Math.abs(dock.y + dock.h - screenBottom) > 10) {
      throw new Error(`任务栏未移动到屏幕底部（y=${dock.y},h=${dock.h}，主屏底缘=${screenBottom}）`);
    }
    // 任务栏必须在主屏上：getDockGeo 取最左侧 dock，若 dock 跑到副屏（x≥1920）后续重叠判定会整体失效
    if (dock.x < eDP.x - 5 || dock.x > eDP.x + eDP.width) {
      throw new Error(`任务栏不在主屏上（dock.x=${dock.x}，主屏范围 ${eDP.x}~${eDP.x + eDP.width}）`);
    }

    // 用例预期2：完全屏内的重合窗口必须已被系统自动整体上移离开任务栏区（严格自动，不做任何手动补偿）
    // 判定用二维矩形相交：多屏扩展下副屏窗口的一维坐标必然大于主屏任务栏坐标，单轴判断会跨屏误判；
    // 边缘容差 2px 避免 1px 取整误差误判；首次命中重叠后轮询 20s，排除上移动画/工作区更新延迟
    const rectOverlaps = (g, d) => g.x < d.x + d.w && g.x + g.w > d.x
      && g.y < d.y + d.h - 2 && g.y + g.h > d.y + 2;
    const pending = [];
    for (const id of winIds) {
      const geo = await c.getWindowGeo(system, id);
      if (!geo) continue;
      if (geo.y + geo.h > screenBottom + 2) {
        console.log(`  窗口 ${id} 部分移出屏幕外（下缘 ${geo.y + geo.h} > 主屏底缘 ${screenBottom}），不参与自动上移断言，跳过（y=${geo.y},h=${geo.h}）`);
        continue;
      }
      if (rectOverlaps(geo, dock)) pending.push({ id, geo });
    }
    for (let round = 1; round <= 20 && pending.length; round++) {
      await c.sleep(1000);
      for (let k = pending.length - 1; k >= 0; k--) {
        const geo = await c.getWindowGeo(system, pending[k].id);
        if (!geo) { pending.splice(k, 1); continue; }
        pending[k].geo = geo;
        if (!rectOverlaps(geo, dock)) {
          console.log(`  窗口 ${pending[k].id} 已自动上移（第${round}s）：y=${geo.y},h=${geo.h}，任务栏y=${dock.y}`);
          pending.splice(k, 1);
        }
      }
    }
    if (pending.length) {
      const detail = pending.map((p) => `窗口${p.id}(y=${p.geo.y},h=${p.geo.h})`).join('、');
      throw new Error(`${detail} 未被系统自动上移，仍与底部任务栏重叠（任务栏 y=${dock.y},h=${dock.h}）；已轮询 20s 无变化，可排除动画延迟`);
    }
    await agent.aiAssert('主屏底部的任务栏条可见，应用窗口整体位于任务栏上方，没有与任务栏重叠');
    // 用例预期2续：桌面图标也应随窗口整体上移，不被底部任务栏遮挡
    // 先最小化窗口露出桌面——否则图标被窗口完全遮住，视觉断言会假失败
    console.log('桌面图标断言：最小化窗口后验证图标整体位于底部任务栏上方');
    try { await c.minimizeAllWindows(system); } catch (e) { console.log('最小化窗口失败:', e.message); }
    await c.sleep(2000);
    await agent.aiAssert('桌面图标整体显示在画面底部任务栏上方的区域，没有被底部任务栏遮挡或重叠');
  }, { timeout: 600000, tags: ['1956011', 'level3','multi-display'] });

  afterEach(async ({ device, uos, system }) => {
    if (!setupDone) { console.log('[afterEach] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    try {
      // 仅关闭用例新打开的应用窗口，不影响用户已存在的窗口
      await c.closeNewWindowsOnly(device, system, APP_LIST.map(a => a.appName), baselineIds);
      await c.sleep(1000);
    } catch (e) {}
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    if (!setupDone) { console.log('[afterAll] beforeAll 未成功（envError=${envError}），跳过执行'); return; }
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    try {
      // 还原前重新解析输出名（若解析失败沿用 beforeAll 解析值）
      try {
        const pair = await c.resolveMonitorPair(system);
        primaryFull = pair.primaryFull;
        secondaryFull = pair.secondaryFull;
      } catch (e) {
        console.log('afterAll 重新解析输出名失败，沿用 beforeAll 解析值:', e.message);
      }
      await c.setDockConfig(system, 'Position', originPosition);
      await c.setDockConfig(system, 'Show_In_Primary', originShowInPrimary ? 'true' : 'false');
      await c.run(system, `xrandr --output ${primaryFull} --mode 1920x1080 --pos 0x0 --primary --output ${secondaryFull} ${originClone ? '--same-as ' + primaryFull : '--mode 1920x1080 --pos 1920x0'}`, 2000);
      await c.run(system, 'busctl --user call org.deepin.dde.Display1 /org/deepin/dde/Display1 org.deepin.dde.Display1 ApplyChanges', 1500);
    } catch (e) {
      console.log('afterAll 还原过程出错:', e);
    }
    // 兜底关闭用例新打开的应用窗口，不影响用户已存在的窗口
    try {
      await c.closeNewWindowsOnly(device, system, APP_LIST.map(a => a.appName), baselineIds);
      await c.sleep(1000);
    } catch (e) {}
    try {
      await c.closeUosAssistant(system);
    } catch (e) {}
    await uos.showDesktop();
    await c.sleep(1000);
    console.log('afterAll 完成，环境已恢复');
  });
});
