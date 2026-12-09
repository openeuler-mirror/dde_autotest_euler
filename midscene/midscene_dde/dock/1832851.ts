/**
 * 用例 PMSID: 1832851
 * 用例标题: 【任务栏】【应用区域】连续hover已打开应用图标显示预览图
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1832851-【任务栏】【应用区域】连续hover已打开应用图标显示预览图', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');    await uos.openApp('控制中心');
    await uos.openApp('文件管理器');
    await uos.openApp('终端');
    await uos.openApp('音乐');    
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1832851-【任务栏】【应用区域】连续hover已打开应用图标显示预览图', async ({ device, agent, uos, system }) => {
    // 步骤1: 打开3个文件管理器窗口，2个终端窗口，1个音乐窗口
    console.log('步骤1: 打开3个文件管理器窗口，2个终端窗口，1个音乐窗口');
    await device.pressKey('Super', 'E');
    await device.pressKey('Super', 'E');
    await agent.aiAssert('桌面中央展示了文件管理器窗口，显示正常');

    await agent.aiHover('任务栏上左侧区域的黄色的文件管理器图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方显示3个文件管理器预览图，显示正常');
    await agent.aiHover('桌面中央的位置');
    await agent.aiAssert('任务栏上方不存在文件管理器的预览图');

    // 步骤2: 在任务栏上连续移动鼠标，分别在文件管理器，终端，音乐图标上
    console.log('步骤2: 在任务栏上连续移动鼠标，分别在文件管理器，终端，音乐图标上');
    await agent.aiHover('任务栏上左侧区域的黑色的终端图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方显示终端预览图，显示正常');
    await agent.aiHover('桌面中央的位置');
    await agent.aiAssert('任务栏上方不存在终端的预览图');

    // 步骤3: 在任务栏上连续移动鼠标，分别在文件管理器，终端，音乐图标上
    console.log('步骤2: 在任务栏上连续移动鼠标，分别在文件管理器，终端，音乐图标上');
    await agent.aiHover('任务栏上左侧区域的音乐图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方显示音乐应用的预览图，显示正常');
    await agent.aiHover('桌面中央的位置');
    await agent.aiAssert('任务栏上方不存在音乐应用的预览图'); 

  }, { timeout: 600000, tags: ['1832851', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall deepin-terminal  2>/dev/null || true');
    await system.exec('killall deepin-music 2>/dev/null || true');
    await new Promise(r => setTimeout(r, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
