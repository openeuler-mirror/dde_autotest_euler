/**
 * 用例 PMSID: 1873631
 * 用例标题: 【任务栏】【固定区域】任务栏全局搜索图标展示
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1873631-【任务栏】【固定区域】任务栏全局搜索图标展示', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1873631-【任务栏】【固定区域】任务栏全局搜索图标展示', async ({ device, agent, uos, system }) => {
    // 步骤1: 全局搜索图标展示位置
    console.log('步骤1: 检查全局搜索图标展示位置');
    await agent.aiAssert('全局搜索图标固定在任务栏偏左侧区域，且紧靠在启动器图标的右侧，相对固定');

    // 步骤2: 图标展示
    console.log('步骤2: 检查图标展示状态');
    await agent.aiAssert('任务栏全局搜索图标为搜索图标形式，可点击状态');

  }, { timeout: 600000, tags: ['1873631', 'level4'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
