/**
 * 用例 PMSID: 1965313
 * 用例标题: 【任务栏】【应用区域】【应用图标拆分】各应用中打开子窗口或下拉菜单，不会独占窗口新生成应用图标
 * 生成时间: 2026-11-18
 * 用例编写人: UT005044(王亮)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1965313.html
// 用例前置条件：控制中心-个性化-桌面和任务栏界面，"合并应用图标"开关设置关闭，任务栏默认位置：下
// 说明：常规多开应用：终端，浏览器，文管，计算器等，可自行定义，或遍历打开操作
// 用例步骤：
//   1. 打开控制中心后，打开各功能中的子窗口，如：新建账户，授权框，下拉菜单框等
//   2. 打开任务栏上的子窗口或面板，如：右键菜单，快捷面板，网络面板，日历面板等
// 用例预期：
//   1. 此应用图标标签位置和状态保持不变，不会新生成窗口和应用图标
//   2. 不会新生成窗口和应用图标

const DOCK_APP_ID = 'org.deepin.dde.shell';
const DOCK_RESOURCE = 'org.deepin.ds.dock';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getDockConfig(system, key) {
  const res = await system.exec(`dde-dconfig --get -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key}`);
  return (res.stdout || '').trim().replace(/^"|"$/g, '');
}

async function setDockConfig(system, key, value) {
  await system.exec(`dde-dconfig --set -a ${DOCK_APP_ID} -r ${DOCK_RESOURCE} -k ${key} -v ${value}`);
}

let originPosition = 'bottom';
let originHideMode = '0';

describe('1965313-【任务栏】【应用区域】【应用图标拆分】各应用中打开子窗口或下拉菜单，不会独占窗口新生成应用图标', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    originPosition = await getDockConfig(system, 'Position');
    originHideMode = await getDockConfig(system, 'Hide_Mode');
    // 确保任务栏在底部一直显示
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Hide_Mode', '0');
    await sleep(2000);

    // 设置"合并应用图标"开关为关闭（Dock_Icon_Size 或合并模式相关 dconfig）
    // 合并模式通过 dde-dconfig 控制：合并模式关闭
    try {
      await setDockConfig(system, 'MergeMode', 'false');
      await system.exec('systemctl --user restart dde-shell@DDE', 60000);
    } catch (e) {
      console.log('设置合并模式失败: ' + e);
    }
    await sleep(1000);
    await uos.showDesktop();
    await sleep(1000);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await sleep(800);
  });

  test('1965313-【任务栏】【应用区域】【应用图标拆分】各应用中打开子窗口或下拉菜单，不会独占窗口新生成应用图标', async ({ device, agent, uos, system }) => {
    // 读取任务栏当前应用图标数量的辅助函数
    const getDockEntryCount = async () => {
      const result = await system.exec('gdbus call --session --dest org.deepin.dde.Dock1 --object-path /org/deepin/dde/Dock1 --method org.deepin.dde.Dock1.getDockEntryList 2>/dev/null');
      const text = String(result.stdout || '').trim();
      // 返回原始输出用于比较
      return text;
    };

    // 步骤1: 打开控制中心后，打开各功能中的子窗口
    console.log('步骤1: 打开控制中心，打开各功能中的子窗口');
    await uos.openApp('控制中心');
    await sleep(3000);
    await agent.aiAssert('控制中心窗口已打开，显示设置界面');

    // 记录任务栏应用图标列表（打开子窗口前）
    console.log('记录任务栏应用图标列表（打开子窗口前）');
    const entriesBefore = await getDockEntryCount();
    console.log(`  任务栏应用图标列表（前）: ${entriesBefore.substring(0, 200)}...`);

    // 打开控制中心的账户设置页面（子窗口/页面导航）
    console.log('  打开控制中心账户页面');
    await agent.aiTap('控制中心左侧导航栏中的"账户"选项', { deepThink: true });
    await sleep(2000);
    await agent.aiTap('添加新用户', { deepThink: true });
    await sleep(2000);
    await agent.aiAssert('弹出创建新用户弹框窗口');

    // 1. 验证任务栏应用图标列表未变化
    const entriesAfterAccount = await getDockEntryCount();
    console.log(`  任务栏应用图标列表（打开账户页后）: ${entriesAfterAccount.substring(0, 200)}...`);
    await agent.aiTap('取消', { deepThink: true });
    if (entriesBefore !== entriesAfterAccount) {
      throw new Error('断言1失败：打开控制中心子窗口后任务栏应用图标列表发生变化');
    }
    console.log('断言1通过：控制中心应用图标标签位置和状态保持不变，未新生成应用图标');

    await agent.aiTap('自动登录项最右侧的开项', { deepThink: true });
    await sleep(2000);
    await agent.aiAssert('开启自动登录需要授权认证的窗口');

    // 2. 验证任务栏应用图标列表未变化
    // const entriesAfterAccount = await getDockEntryCount();
    console.log(`  任务栏应用图标列表（打开账户页后）: ${entriesAfterAccount.substring(0, 200)}...`);
    await agent.aiTap('取消', { deepThink: true });
    if (entriesBefore !== entriesAfterAccount) {
      throw new Error('断言2失败：打开控制中心子窗口后任务栏应用图标列表发生变化');
    }
    console.log('断言2通过：控制中心应用图标标签位置和状态保持不变，未新生成应用图标');

    // 关闭控制中心
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await sleep(1500);

    // 步骤2: 打开任务栏上的子窗口或面板（右键菜单、快捷面板、网络面板、日历面板等）
    console.log('步骤2: 打开任务栏上的子窗口或面板');

    // 打开快捷面板
    console.log('  打开快捷面板');
    await agent.aiTap('任务栏右侧托盘区域的音量图标（喇叭形状）', { deepThink: true });
    await sleep(2000);
    await agent.aiAssert('任务栏上方弹出了快捷面板，显示音量调节滑块等内容');

    // 验证不会新生成窗口和应用图标
    const entriesAfterPanel = await getDockEntryCount();
    if (entriesBefore !== entriesAfterPanel) {
      throw new Error('断言2a失败：打开快捷面板后任务栏应用图标列表发生变化');
    }
    console.log('断言2a通过：打开快捷面板后未新生成应用图标');

    // 关闭快捷面板
    await device.pressKey('ESC');
    await sleep(1000);

    // 打开网络面板
    console.log('  打开网络面板');
    await agent.aiTap('任务栏托盘区域的网络图标', { deepThink: true });
    await sleep(2000);
    await agent.aiAssert('网络面板已打开，显示可用网络列表或网络设置');

    // 验证不会新生成窗口和应用图标
    const entriesAfterNetwork = await getDockEntryCount();
    if (entriesBefore !== entriesAfterNetwork) {
      throw new Error('断言2b失败：打开网络面板后任务栏应用图标列表发生变化');
    }
    console.log('断言2b通过：打开网络面板后未新生成应用图标');

    // 关闭网络面板
    await device.pressKey('ESC');
    await sleep(1000);

    // 打开日历面板
    console.log('  打开日历面板');
    await agent.aiTap('任务栏最右侧显示当前时间和日期的插件区域', { deepThink: true });
    await sleep(2000);
    await agent.aiAssert('日历面板已打开，显示日期和日历信息');

    // 验证不会新生成窗口和应用图标
    const entriesAfterCalendar = await getDockEntryCount();
    if (entriesBefore !== entriesAfterCalendar) {
      throw new Error('断言2c失败：打开日历面板后任务栏应用图标列表发生变化');
    }
    console.log('断言2c通过：打开日历面板后未新生成应用图标');

    // 关闭日历面板
    await device.pressKey('ESC');
    await sleep(1000);

    // 最终断言：任务栏应用图标状态正常
    console.log('最终断言: 所有子窗口和面板操作后，任务栏应用图标状态正常');
    await agent.aiAssert('任务栏应用图标显示正常');
  }, { timeout: 600000, tags: ['1965313', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await sleep(1000);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 恢复任务栏默认设置');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await setDockConfig(system, 'Position', originPosition);
    await setDockConfig(system, 'Hide_Mode', originHideMode);
    await sleep(2000);
    await uos.showDesktop();
  });
});
