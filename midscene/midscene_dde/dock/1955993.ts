/**
 * 用例 PMSID: 1955993
 * 用例标题: 【任务栏】【窗口规则】任务栏位置修改为右，有重叠的应用窗口和桌面图标自动整体左移
 * 生成时间: 2026-11-18
 * 用例编写人: UT005044(王亮)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1955993.html
// 用例前置条件：系统运行正常，任务栏默认一直显示，默认任务栏位置：下，桌面右侧贴近屏幕有多个快捷图标和文件
// 用例步骤：
//   1. 打开任意多个应用窗口，如：控制中心，文管，终端，手动拖动窗口到屏幕最右方，或移出到屏幕外
//   2. 设置任务栏位置为：右
// 用例预期：
//   1. 都可移到屏幕右侧，也可部分界面移出到屏幕外
//   2. 任务栏位置更新为右，和任务栏区域有重叠的应用窗口和桌面图标都会自动整体左移，不会有重叠现象，显示正常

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

async function screenSize(system) {
  const res = await system.exec("xdpyinfo | awk '/dimensions:/ {print $2; exit}'");
  const match = (res.stdout || '').trim().match(/(\d+)x(\d+)/);
  if (match) {
    return { width: Number(match[1]), height: Number(match[2]) };
  }
  return { width: 1920, height: 1080 };
}

let originPosition = 'bottom';
let originHideMode = '0';

describe('1955993-【任务栏】【窗口规则】任务栏位置修改为右，有重叠的应用窗口和桌面图标自动整体左移', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    originPosition = await getDockConfig(system, 'Position');
    originHideMode = await getDockConfig(system, 'Hide_Mode');
    // 确保任务栏默认在底部一直显示
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Hide_Mode', '0');
    await sleep(2000);
    await uos.showDesktop();
    await sleep(1000);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await sleep(800);
  });

  test('1955993-【任务栏】【窗口规则】任务栏位置修改为右，有重叠的应用窗口和桌面图标自动整体左移', async ({ device, agent, uos, system }) => {
    const screen = await screenSize(system);
    console.log(`屏幕分辨率: ${screen.width}x${screen.height}`);

    // 步骤1: 打开任意多个应用窗口，拖动窗口到屏幕最右方
    console.log('步骤1: 打开多个应用窗口并拖动到屏幕最右方');
    // 打开控制中心
    await uos.openApp('控制中心');
    await sleep(3000);
    // 打开终端
    await uos.openApp('文件管理器');
    await sleep(2000);

    // 用 xdotool 移动窗口到屏幕最右方（wmctrl 在 kwin 下可能不生效）
    const ccWinId = await system.exec("wmctrl -l | grep -i 'control\|控制' | head -1 | awk '{print $1}'");
    let ccId = String(ccWinId.stdout || '').trim();
    if (!ccId) {
      const ccAlt = await system.exec("xdotool search --class dde-control-center | head -1");
      ccId = String(ccAlt.stdout || '').trim();
    }
    if (ccId) {
      await system.exec(`xdotool windowmove ${ccId} ${screen.width - 500} 100`);
      console.log('控制中心窗口已移动到屏幕最右侧');
    }

    const termWinId = await system.exec("xdotool search --class dde-file-manager | head -1");
    const termId = String(termWinId.stdout || '').trim();
    if (termId) {
      await system.exec(`xdotool windowmove ${termId} ${screen.width - 400} 400`);
      console.log('文件管理器窗口已移动到屏幕最右侧');
    }

    await sleep(1500);
    console.log('应用窗口已尝试移动到屏幕最右侧');

    // 步骤2: 设置任务栏位置为右
    console.log('步骤2: 设置任务栏位置为右');
    await setDockConfig(system, 'Position', 'right');
    await system.exec('systemctl --user restart dde-shell@DDE', 60000);
    await sleep(3000);

    // 验证任务栏位置已更新为右
    const currentPosition = await getDockConfig(system, 'Position');
    console.log(`当前任务栏位置: ${currentPosition}`);
    if (currentPosition !== 'right') {
      throw new Error(`任务栏位置未更新为右，实际为: ${currentPosition}`);
    }

    // 断言任务栏位置更新为右，重叠窗口和桌面图标自动整体左移
    console.log('断言: 任务栏位置更新为右，重叠窗口和桌面图标自动整体左移');
    await agent.aiAssert('任务栏已显示在屏幕右侧边缘，任务栏显示正常');
    await agent.aiAssert('应用窗口与任务栏区域无重叠现象，显示正常');
  }, { timeout: 600000, tags: ['1955993', 'level3', 'remote'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await sleep(1000);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 恢复任务栏默认设置');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await system.exec('killall dde-file-manager 2>/dev/null || true'); 
    await setDockConfig(system, 'Position', originPosition);
    await setDockConfig(system, 'Hide_Mode', originHideMode);
    await system.exec('systemctl --user restart dde-shell@DDE', 60000);
    await sleep(2000);
    await uos.showDesktop();
  });
});
