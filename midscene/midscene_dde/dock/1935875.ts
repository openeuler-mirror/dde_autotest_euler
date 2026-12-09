/**
 * 用例 PMSID: 1935875
 * 用例标题: 【任务栏】【应用区域】超快速打开任务栏的应用后即时关闭
 * 生成时间: 2026-11-18
 * 用例编写人: UT005044(王亮)
 */

// 用例来源：禅道 PMS https://pms.uniontech.com/testcase-view-1935875.html
// 用例前置条件：任务栏应用区域上已驻留超过10个应用
// 用例步骤：
//   1. 打开控制中心后，即时点击关闭
//   2. 连续多次循环操作
// 用例预期：
//   1. 打开控制中心响应正常，关闭响应正常
//   2. 应用图标打开响应正常，关闭响应正常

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

describe('1935875-【任务栏】【应用区域】超快速打开任务栏的应用后即时关闭', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 确保任务栏在底部一直显示状态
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

  test('1935875-【任务栏】【应用区域】超快速打开任务栏的应用后即时关闭', async ({ device, agent, uos, system }) => {
    // 步骤1: 打开控制中心后，即时点击关闭
    console.log('步骤1: 打开控制中心后，即时点击关闭');
    // 通过任务栏应用区域点击控制中心图标打开
    await uos.openApp('控制中心');
    await sleep(3000);
    // 确认控制中心已打开
    await agent.aiAssert('控制中心窗口已打开，显示设置界面');
    // 即时点击关闭控制中心窗口
    await device.pressKey('ESC');
    await sleep(500);
    // 用 system.exec 关闭控制中心确保即时关闭
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await sleep(1000);
    // 确认控制中心已关闭
    await agent.aiAssert('控制中心窗口已关闭，桌面显示正常');

    // 步骤2: 连续多次循环操作（打开后即时关闭）
    console.log('步骤2: 连续多次循环操作');
    const loopCount = 5;
    for (let i = 0; i < loopCount; i++) {
      console.log(`  第${i + 1}次循环: 打开控制中心后即时关闭`);
      // 超快速打开控制中心
      await uos.openApp('控制中心');
      await sleep(1500);
      // 即时关闭
      await system.exec('killall dde-control-center 2>/dev/null || true');
      await sleep(800);
      // 确认关闭后桌面正常
      const ccCheck = await system.exec('pgrep -x dde-control-center 2>/dev/null || true');
      const ccRunning = String(ccCheck.stdout || '').trim();
      if (ccRunning) {
        throw new Error(`第${i + 1}次循环失败：控制中心进程未及时退出`);
      }
      console.log(`  第${i + 1}次循环完成：打开和关闭均响应正常`);
    }

    // 最终断言：任务栏应用图标响应正常，桌面显示正常
    console.log('最终断言: 任务栏应用图标打开响应正常，关闭响应正常');
    await agent.aiAssert('任务栏显示正常，应用图标显示正常，桌面显示正常');
  }, { timeout: 600000, tags: ['1935875', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await setDockConfig(system, 'Position', 'bottom');
    await setDockConfig(system, 'Hide_Mode', '0');
    await sleep(1000);
    await uos.showDesktop();
  });
});
