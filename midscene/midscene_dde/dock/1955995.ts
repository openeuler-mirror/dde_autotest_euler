/**
 * 用例 PMSID: 1955995
 * 用例标题: 【任务栏】【窗口规则】任务栏位置修改为下，有重叠的应用窗口和桌面图标自动整体上移
 * 生成时间: 2026-11-18
 * 用例编写人: UT005044(王亮)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1955995.html
// 注意：K8 语义库未收录本用例，脚本标题与步骤基于同系列用例推断：
//   同系列 1955989(上→下移)、1955991(左→右移)、1955993(右→左移)，
//   本用例对应"下→上移"，步骤与预期与同系列保持一致。
// 用例前置条件：系统运行正常，任务栏默认一直显示，默认任务栏位置：上（或非下方位）
// 用例步骤：
//   1. 打开任意多个应用窗口，如：控制中心，文管，终端，手动拖动窗口到屏幕最下方
//   2. 设置任务栏位置为：下
// 用例预期：
//   1. 都可移到屏幕底部，不可移出到屏幕外
//   2. 任务栏位置更新为下，和任务栏区域有重叠的应用窗口和桌面图标都会自动整体上移，不会有重叠现象，显示正常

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

describe('1955995-【任务栏】【窗口规则】任务栏位置修改为下，有重叠的应用窗口和桌面图标自动整体上移', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    originPosition = await getDockConfig(system, 'Position');
    originHideMode = await getDockConfig(system, 'Hide_Mode');
    // 先设置任务栏到非下方位（上），使后续改回"下"可观察到窗口上移效果
    await setDockConfig(system, 'Position', 'top');
    await setDockConfig(system, 'Hide_Mode', '0');
    await system.exec('systemctl --user restart dde-shell@DDE', 60000);
    await sleep(2000);
    await uos.showDesktop();
    await sleep(1000);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await sleep(800);
  });

  test('1955995-【任务栏】【窗口规则】任务栏位置修改为下，有重叠的应用窗口和桌面图标自动整体上移', async ({ device, agent, uos, system }) => {
    const screen = await screenSize(system);
    console.log(`屏幕分辨率: ${screen.width}x${screen.height}`);

    // 步骤1: 打开任意多个应用窗口，拖动窗口到屏幕最下方
    console.log('步骤1: 打开多个应用窗口并最大化');
    // 打开控制中心
    await uos.openApp('控制中心');
    await sleep(3000);
    // 打开终端
    await uos.openApp('文件管理器');
    await sleep(2000);
    // 最大化终端窗口使其占满屏幕（任务栏在上方时最大化窗口会延伸到屏幕底部）
    const termWinId = await system.exec("xdotool search --class dde-file-manager | head -1");
    const termId = String(termWinId.stdout || '').trim();
    if (termId) {
      await system.exec(`xdotool windowactivate ${termId}`);
      await sleep(500);
      await system.exec(`xdotool windowmove ${termId} 100 ${screen.height - 200}`);
      console.log('文件管理器窗口已移动到屏幕最下方');
    }

    // 控制中心也移动到下方
    const ccWinId = await system.exec("wmctrl -l | grep -i 'control\|控制' | head -1 | awk '{print $1}'");
    let ccId = String(ccWinId.stdout || '').trim();
    if (!ccId) {
      const ccAlt = await system.exec("xdotool search --class dde-control-center | head -1");
      ccId = String(ccAlt.stdout || '').trim();
    }
    if (ccId) {
      await system.exec(`xdotool windowmove ${ccId} 500 ${screen.height - 300}`);
      console.log('控制中心窗口已移动到屏幕最下方');
    }

    await sleep(1500);
    console.log('应用窗口已移动到屏幕最下方，与底部区域有重叠');

    // 步骤2: 设置任务栏位置为下
    console.log('步骤2: 设置任务栏位置为下');
    await setDockConfig(system, 'Position', 'bottom');
    await system.exec('systemctl --user restart dde-shell@DDE', 60000);
    await sleep(3000);

    // 验证任务栏位置已更新为下
    const currentPosition = await getDockConfig(system, 'Position');
    console.log(`当前任务栏位置: ${currentPosition}`);
    if (currentPosition !== 'bottom') {
      throw new Error(`任务栏位置未更新为下，实际为: ${currentPosition}`);
    }

    // 断言任务栏位置更新为下，重叠窗口和桌面图标自动整体上移
    console.log('断言: 任务栏位置更新为下，任务栏显示正常');
    await agent.aiAssert('任务栏已显示在屏幕底部边缘，任务栏显示正常');
    await agent.aiAssert('应用窗口与任务栏区域无重叠现象，显示正常');
  }, { timeout: 600000, tags: ['1955995', 'level3'] });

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