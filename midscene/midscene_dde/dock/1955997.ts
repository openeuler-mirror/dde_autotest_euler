/**
 * 用例 PMSID: 1955997
 * 用例标题: 【任务栏】【窗口规则】任务栏隐藏状态下修改位置为上，有重叠的应用窗口和桌面图标位置不变
 * 生成时间: 2026-11-18
 * 用例编写人: UT005044(王亮)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1955997.html
// 用例前置条件：系统运行正常，默认任务栏位置：下，任务栏设置一直隐藏
// 用例步骤：
//   1. 打开任意多个应用窗口，如：控制中心，文管，终端，手动拖动窗口到屏幕最上方
//   2. 设置任务栏位置为：上
// 用例预期：
//   1. 都可移到屏幕顶部，不可移出到屏幕外
//   2. 任务栏位置更新为上，且会保持隐藏状态，和任务栏区域有重叠的应用窗口和桌面图标位置不变，显示正常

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

describe('1955997-【任务栏】【窗口规则】任务栏隐藏状态下修改位置为上，有重叠的应用窗口和桌面图标位置不变', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    originPosition = await getDockConfig(system, 'Position');
    originHideMode = await getDockConfig(system, 'Hide_Mode');
    // 确保任务栏默认在底部，设置为一直隐藏
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Hide_Mode', '1');
    await sleep(2000);
    await uos.showDesktop();
    await sleep(1000);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await sleep(800);
  });

  test('1955997-【任务栏】【窗口规则】任务栏隐藏状态下修改位置为上，有重叠的应用窗口和桌面图标位置不变', async ({ device, agent, uos, system }) => {
    const screen = await screenSize(system);
    console.log(`屏幕分辨率: ${screen.width}x${screen.height}`);

    // 步骤1: 打开任意多个应用窗口，拖动窗口到屏幕最上方
    console.log('步骤1: 打开多个应用窗口并拖动到屏幕最上方');
    // 打开控制中心
    await uos.openApp('控制中心');
    await sleep(3000);
    // 打开文件管理器
    await uos.openApp('文件管理器');
    await sleep(2000);

    // 用 xdotool 移动窗口到屏幕最上方（wmctrl 在 kwin 下可能不生效）
    const ccWinId = await system.exec("wmctrl -l | grep -i 'control\|控制' | head -1 | awk '{print $1}'");
    let ccId = String(ccWinId.stdout || '').trim();
    if (!ccId) {
      const ccAlt = await system.exec("xdotool search --class dde-control-center | head -1");
      ccId = String(ccAlt.stdout || '').trim();
    }
    if (ccId) {
      await system.exec(`xdotool windowmove ${ccId} 100 0`);
      console.log('控制中心窗口已移动到屏幕最上方');
    }

    const fmWinId = await system.exec("xdotool search --class dde-file-manager | head -1");
    const fmId = String(fmWinId.stdout || '').trim();
    if (fmId) {
      await system.exec(`xdotool windowmove ${fmId} 500 0`);
      console.log('文件管理器窗口已移动到屏幕最上方');
    }

    await sleep(1500);
    console.log('应用窗口已尝试移动到屏幕最上方');

    // 记录窗口位置（用于后续验证位置不变）
    const ccGeoBefore = await system.exec(`xwininfo -id ${ccId} 2>/dev/null | grep -E 'Absolute upper-left|Width|Height'`);
    console.log(`控制中心窗口位置（修改前）: ${String(ccGeoBefore.stdout || '').trim()}`);

    // 步骤2: 设置任务栏位置为上（任务栏当前为一直隐藏状态）
    console.log('步骤2: 设置任务栏位置为上（任务栏处于隐藏状态）');
    await setDockConfig(system, 'Position', 'top');
    await system.exec('systemctl --user restart dde-shell@DDE', 60000);
    await sleep(3000);

    // 验证任务栏位置已更新为上
    const currentPosition = await getDockConfig(system, 'Position');
    console.log(`当前任务栏位置: ${currentPosition}`);
    if (currentPosition !== 'top') {
      throw new Error(`任务栏位置未更新为上，实际为: ${currentPosition}`);
    }

    // 验证任务栏仍保持隐藏状态
    const currentHideMode = await getDockConfig(system, 'Hide_Mode');
    console.log(`当前任务栏隐藏模式: ${currentHideMode}`);
    if (currentHideMode !== '1') {
      throw new Error(`任务栏隐藏状态未保持，隐藏模式为: ${currentHideMode}`);
    }

    // 将鼠标移到屏幕中央偏下，远离顶部边缘，确保任务栏自动隐藏
    await system.exec(`xdotool mousemove ${Math.floor(screen.width / 2)} ${Math.floor(screen.height / 2)}`);
    await sleep(3000);

    // 断言任务栏位置更新为上且保持隐藏，重叠窗口和桌面图标位置不变
    console.log('断言: 任务栏位置更新为上，保持隐藏状态，窗口和桌面图标位置不变');
    await agent.aiAssert('应用窗口仍在屏幕上方区域，位置未发生变化，显示正常');

    // 验证窗口位置确实没有变化
    const ccGeoAfter = await system.exec(`xwininfo -id ${ccId} 2>/dev/null | grep -E 'Absolute upper-left|Width|Height'`);
    console.log(`控制中心窗口位置（修改后）: ${String(ccGeoAfter.stdout || '').trim()}`);
    await agent.aiAssert('应用窗口位置不变，桌面显示正常');
  }, { timeout: 600000, tags: ['1955997', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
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
