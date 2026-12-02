/**
 * 用例 PMSID: 1504095
 * 用例标题: 【任务栏】【固定区域】最右侧区域-默认驻留插件展示
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1504095-【任务栏】【固定区域】最右侧区域-默认驻留插件展示', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1504095-【任务栏】【固定区域】最右侧区域-默认驻留插件展示', async ({ device, agent, uos, system }) => {
    // 步骤1: 任务栏最右侧区域展示内容
    console.log('步骤1: 任务栏最右侧区域展示内容');
    await agent.aiAssert('任务栏最右侧区域展示了时间插件图标和方形的紫底（带图案）图标');
  
    console.log('步骤4: 再次hover验证tips可重复展示');
    await agent.aiHover('任务栏右侧托盘区域的时间插件图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiAssert('任务栏右侧托盘区域的时间插件图标上方存在tips提示文字，包含时间和日期信息');

    await agent.aiHover('任务栏右侧托盘区域的方形黑底图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiAssert('任务栏右侧托盘区域的方形紫底（带图案）图标上方存在tips提示文字：小U同学');

  }, { timeout: 600000, tags: ['1504095', 'level3'] });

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
