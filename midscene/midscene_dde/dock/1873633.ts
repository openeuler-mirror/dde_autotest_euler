/**
 * 用例 PMSID: 1873633
 * 用例标题: 【任务栏】【固定区域】任务栏全局搜索图标hover展示tips
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1873633-【任务栏】【固定区域】任务栏全局搜索图标hover展示tips', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1873633-【任务栏】【固定区域】任务栏全局搜索图标hover展示tips', async ({ device, agent, uos, system }) => {
    // 步骤1: 鼠标移入到任务栏的全局搜索图标
    console.log('步骤1: 鼠标移入到任务栏的全局搜索图标');
    await agent.aiHover('任务栏全局搜索放大镜图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('任务栏全局搜索图标的上方存在tips提示文字，内容为全局搜索');

    // 步骤2: 鼠标移出图标外
    console.log('步骤2: 鼠标移出图标外');
    await agent.aiHover('桌面空白区域');
    await new Promise(r => setTimeout(r, 1500));
    await agent.aiAssert('全局搜索图标的tips提示文字不存在，已消失');

    // 步骤3: 多次移入或移出
    console.log('步骤3: 多次移入或移出');
    // 第一次移入
    await agent.aiHover('任务栏全局搜索放大镜图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('任务栏全局搜索图标的上方存在tips提示文字');
    // 第一次移出
    await agent.aiHover('桌面空白区域');
    await new Promise(r => setTimeout(r, 1500));
    await agent.aiAssert('全局搜索图标的tips提示文字不存在');
    // 第二次移入
    await agent.aiHover('任务栏全局搜索放大镜图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('任务栏全局搜索图标的上方存在tips提示文字');

  }, { timeout: 600000, tags: ['1873633', 'level3'] });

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
