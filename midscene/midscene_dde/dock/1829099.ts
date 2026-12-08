/**
 * 用例 PMSID: 1829099
 * 用例标题: 【任务栏】【应用区域】已打开应用的图标预览图展示效果
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1829099-【任务栏】【应用区域】已打开应用的图标预览图展示效果', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1829099-【任务栏】【应用区域】已打开应用的图标预览图展示效果', async ({ device, agent, uos, system }) => {
    // 前置: 打开文件管理器
    console.log('前置: 打开文件管理器');
    await uos.openApp('文件管理器', { waitAfterOpen: 3000 });
    await new Promise(r => setTimeout(r, 1000));

    // 步骤1: 鼠标hover到任务栏上的文件管理器图标
    console.log('步骤1: hover到任务栏上的文件管理器图标');
    await agent.aiHover('任务栏上的黄色的文件管理器图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏文件管理器图标上方显示了预览图窗口');

    // 步骤2: 预览图展示效果
    console.log('步骤2: 检查预览图展示效果');
    await agent.aiAssert('预览图位于应用图标正上方，顶部显示图标和标题：文件管理器，存在有一定透明度的外边框，里面为当前打开的应用窗口的预览截图');

    // 步骤3: hover预览图展示效果
    console.log('步骤3: hover预览图检查关闭按钮');
    await agent.aiHover('预览图中的中间位置', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('预览图区域的右上角存在关闭X按钮');

  }, { timeout: 600000, tags: ['1829099', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await system.exec('killall dde-file-manager 2>/dev/null');
    await new Promise(r => setTimeout(r, 1000));
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall dde-file-manager 2>/dev/null');
    await new Promise(r => setTimeout(r, 1000));
    await uos.showDesktop();
  });
});
