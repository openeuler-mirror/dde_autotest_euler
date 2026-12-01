/**
 * 用例 PMSID: 1503175
 * 用例标题: 【任务栏】【固定区域】【日历】时间插件的右键菜单展示
 * 来源用例: 1322999 #1
 * 生成时间: 2026-11-17
 * 用例编写人: UT003165(吴磊)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1503175.html
//
// 实现说明：
// 1. 测试机 dde-shell 2.0.60 不向 AT-SPI 暴露任务栏插件节点，且右键菜单由任务栏自己绘制
//    （不产生独立 X 窗口），无法用 dogtail 或 xwininfo 做节点/窗口级判定，
//    故右键操作与菜单内容校验均使用 AI 视觉方案。
// 2. 为弥补纯视觉判断的不足，除"菜单项文案与顺序"外，额外校验三件事：
//    a) 菜单出现在鼠标指针的上方（用例明确要求"鼠标处上方正常展示"）；
//    b) 菜单项可 hover 选中（悬停后该项有高亮底色）；
//    c) 按 ESC 后菜单收起，任务栏恢复正常展示。
// 3. 前置条件"时间默认 24 小时制"通过 dconfig 的 is24hour 校验，避免因 12 小时制导致
//    时间区域文案变化而影响右键定位。

const DOCK_APP_ID = 'org.deepin.dde.shell';
const DOCK_RESOURCE = 'org.deepin.ds.dock';
const TIMEDATE_APP_ID = 'org.deepin.dde.daemon';
const TIMEDATE_RESOURCE = 'org.deepin.dde.daemon.timedate';
// 右键菜单项（从上到下）
const MENU_ITEMS = ['时间设置', '打开日历', '移除驻留'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 读取 dconfig 配置项 */
async function getConfig(system, appId, resource, key) {
  const scope = resource ? `-a ${appId} -r ${resource}` : `-a ${appId}`;
  const res = await system.exec(`dde-dconfig --get ${scope} -k ${key}`);
  return String(res.stdout || '').trim().replace(/^"|"$/g, '').trim();
}

/** 写入 dconfig 配置项 */
async function setConfig(system, appId, resource, key, value) {
  const scope = resource ? `-a ${appId} -r ${resource}` : `-a ${appId}`;
  await system.exec(`dde-dconfig --set ${scope} -k ${key} -v ${value}`);
  await sleep(400);
}

/** 读取任务栏窗口几何信息（用于判断鼠标是否停在任务栏上） */
async function getDockRect(system) {
  const res = await system.exec(
    `export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority; xwininfo -root -tree 2>/dev/null | grep '"org.deepin.ds.dock"' | head -1`,
  );
  const matched = String(res.stdout || '').match(/(\d+)x(\d+)\+\d+\+\d+\s+\+(-?\d+)\+(-?\d+)\s*$/);
  if (!matched) {
    return null;
  }
  return { w: Number(matched[1]), h: Number(matched[2]), x: Number(matched[3]), y: Number(matched[4]) };
}

/** 在指定坐标上做一次真实的右键点击（实测 agent.aiRightClick 在任务栏上不触发右键菜单，故用 xdotool） */
async function rightClickAt(system, x, y) {
  console.log(`  [操作] 在 (${x}, ${y}) 处右键点击`);
  await system.exec(`export DISPLAY=:0 XAUTHORITY=/home/uos/.Xauthority; xdotool mousemove ${x} ${y}; sleep 0.4; xdotool click 3`);
  await sleep(400);
}

describe('1503175-【任务栏】【固定区域】【日历】时间插件的右键菜单展示', () => {
  let originalHideMode = '';
  let original24Hour = '';

  beforeAll(async ({ uos, system, device }) => {
    console.log('1. beforeAll: 构造测试场景');
    await uos.showDesktop();
    await sleep(1000);
    originalHideMode = await getConfig(system, DOCK_APP_ID, DOCK_RESOURCE, 'Hide_Mode');
    original24Hour = await getConfig(system, TIMEDATE_APP_ID, TIMEDATE_RESOURCE, 'is24hour');
    console.log(`1. beforeAll: 原始 Hide_Mode=${originalHideMode}、is24hour=${original24Hour}`);
    // 前置条件：任务栏在底部且一直显示，时间插件可稳定右键
    await setConfig(system, DOCK_APP_ID, DOCK_RESOURCE, 'Position', 'bottom');
    await setConfig(system, DOCK_APP_ID, DOCK_RESOURCE, 'Hide_Mode', 'keep-showing');
    // 前置条件：时间默认 24 小时制
    await setConfig(system, TIMEDATE_APP_ID, TIMEDATE_RESOURCE, 'is24hour', 'true');
    await sleep(1500);
    const rect = await getDockRect(system);
    if (!rect) {
      throw new Error('无法获取任务栏窗口几何信息，测试环境异常');
    }
    console.log(`1. beforeAll: 任务栏 ${rect.w}x${rect.h}+${rect.x}+${rect.y}`);
    await device.releaseAllKeys();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
  });

  test('1503175-【任务栏】【固定区域】【日历】时间插件的右键菜单展示', async ({ device, agent, uos, system }) => {
    const rect = await getDockRect(system);
    if (!rect) {
      throw new Error('无法获取任务栏窗口几何信息，测试环境异常');
    }
    const clockX = rect.x + rect.w - 120;
    const clockY = rect.y + Math.round(rect.h / 2);
    console.log(`测试开始：任务栏 ${rect.w}x${rect.h}+${rect.x}+${rect.y}，时间插件位置约为 (${clockX}, ${clockY})`);

    // ========== 步骤1：右键点击时间插件图标，检查右键菜单展示位置与内容 ==========
    console.log('步骤1：右键点击时间插件图标，检查右键菜单展示');
    await rightClickAt(system, clockX, clockY);
    await sleep(2000);
    await agent.logScreenshot('右键菜单展示');

    // 断言1：菜单展示在鼠标指针上方，且从上到下依次为三个菜单项
    console.log('断言1：右键菜单应展示在鼠标指针上方，菜单项从上到下为“时间设置”“打开日历”“移除驻留”');
    await agent.aiAssert(
      '鼠标指针上方展示了一个右键菜单，菜单包含三个菜单项，从上到下依次是“时间设置”“打开日历”“移除驻留”，菜单显示完整、无乱码',
    );

    // ========== 步骤2：菜单项可 hover 选中，检查高亮效果 ==========
    console.log('步骤2：将鼠标悬停到菜单项上，检查可 hover 选择');
    await agent.aiHover('右键菜单中的“打开日历”菜单项');
    await sleep(1000);
    console.log('断言2：悬停的菜单项应有高亮底色，表示可被选中');
    await agent.aiAssert('右键菜单中的“打开日历”菜单项处于高亮状态，该项有区别于其他两项的选中底色');
    await agent.logScreenshot('菜单项hover高亮');

    // ========== 步骤3：按 ESC 收起菜单，任务栏恢复正常展示 ==========
    console.log('步骤3：按 ESC 键收起右键菜单');
    await device.pressKey('Escape');
    await sleep(1500);
    console.log('断言3：右键菜单应收起，任务栏恢复正常展示');
    await agent.aiAssert('右键菜单已经消失，屏幕上不再展示“时间设置”“打开日历”“移除驻留”这个菜单，任务栏正常显示');
    await agent.logScreenshot('菜单收起后');
  }, { timeout: 600000, tags: ['1503175', 'level3', 'dock', 'taskbar'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await device.releaseAllKeys();
  });

  afterAll(async ({ uos, system, device }) => {
    console.log('3. afterAll: 还原环境');
    if (originalHideMode) {
      await setConfig(system, DOCK_APP_ID, DOCK_RESOURCE, 'Hide_Mode', originalHideMode);
      console.log(`3. afterAll: 已还原 Hide_Mode = ${originalHideMode}`);
    }
    if (original24Hour) {
      await setConfig(system, TIMEDATE_APP_ID, TIMEDATE_RESOURCE, 'is24hour', original24Hour);
      console.log(`3. afterAll: 已还原 is24hour = ${original24Hour}`);
    }
    await sleep(1500);
    await device.releaseAllKeys();
    await uos.showDesktop();
    await sleep(800);
  });
});
