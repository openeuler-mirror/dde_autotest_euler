/**
 * 用例 PMSID: 1503187
 * 用例标题: 【任务栏】【固定区域】鼠标移出插件图标后即时消失tips
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1503187-【任务栏】【固定区域】鼠标移出插件图标后即时消失tips', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1503187-【任务栏】【固定区域】鼠标移出插件图标后即时消失tips', async ({ device, agent, uos, system }) => {
    // 步骤1: hover全局搜索图标，验证tips展示
    console.log('步骤1: hover全局搜索图标验证tips展示');
    await agent.aiHover('任务栏左侧的搜索放大镜图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('任务栏左侧的搜索图标上方存在tips提示文字:全局搜索');

    // 检查1: 移出鼠标到桌面空白区域，验证tips消失
    console.log('检查1: 移出鼠标验证tips消失');
    await agent.aiHover('桌面空白区域');
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏左侧全局搜索图标的tips提示文字不存在');

    // 步骤2: 再次hover验证可重复
    console.log('步骤2: 再次hover验证tips可重复展示');
    await agent.aiHover('任务栏左侧第一个图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 3000));
    await agent.aiAssert('任务栏左侧第一个图标上方存在tips提示文字：启动器');

    // 检查2: 再次移出验证tips消失
    console.log('检查2: 再次移出验证tips消失');
    await agent.aiHover('桌面空白区域');
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏左侧第一个图标上方不存在tips提示文字:启动器');

    // 步骤3: 再次hover验证可重复
    console.log('步骤3: 再次hover验证tips可重复展示');
    await agent.aiHover('任务栏左侧第三个图标', { deepThink: true });
    await agent.aiAssert('任务栏上方存在tips提示文字：多任务视图');

    // 检查3: 再次移出验证tips消失
    console.log('检查3: 再次移出验证tips消失');
    await agent.aiHover('桌面空白区域');
    await agent.aiAssert('任务栏左侧第三个图标上方不存在tips提示文字:多任务视图'); 

    // 步骤4: 再次hover验证可重复
    console.log('步骤4: 再次hover验证tips可重复展示');
    await agent.aiHover('任务栏右侧托盘区域的时间插件图标', { deepThink: true });
    await agent.aiAssert('任务栏右侧托盘区域的时间插件图标上方存在tips提示文字，包含时间和日期信息');

    // 检查4: 再次移出验证tips消失
    console.log('检查4: 再次移出验证tips消失');
    await agent.aiHover('桌面空白区域');
    await agent.aiAssert('任务栏右侧托盘区域的时间插件图标上方不存在tips提示文字:包含时间和日期信息'); 

  }, { timeout: 600000, tags: ['1503187', 'level3'] });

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
