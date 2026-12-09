/**
 * 用例 PMSID: 1833169
 * 用例标题: 【任务栏】【托盘区域】【折叠区域】折叠区域展示位置
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1833169-【任务栏】【托盘区域】【折叠区域】折叠区域展示位置', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1833169-【任务栏】【托盘区域】【折叠区域】折叠区域展示位置', async ({ device, agent, uos, system }) => {
    // 步骤1: 折叠区域展示位置
    console.log('步骤1: 检查折叠区域展示位置');
    await agent.aiAssert('任务栏托盘区域存在折叠图标:带方向箭头符号，其右侧存在插件图标：网络图标，音量图标等，其左侧存在插件图标：输入法图标');

  }, { timeout: 300000, tags: ['1833169', 'level3'] });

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
