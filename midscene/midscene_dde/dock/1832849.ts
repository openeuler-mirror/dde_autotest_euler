/**
 * 用例 PMSID: 1832849
 * 用例标题: 【任务栏】【应用区域】hover已打开应用的图标，即时展示预览图
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1832849-【任务栏】【应用区域】hover已打开应用的图标，即时展示预览图', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos, agent, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.openApp('控制中心');
    await uos.openApp('文件管理器');
    await uos.openApp('终端');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1832849-【任务栏】【应用区域】hover已打开应用的图标，即时展示预览图', async ({ device, agent, uos, system }) => {
    // 步骤1: 鼠标hover到应用图标 文件管理器
    console.log('步骤1: 鼠标hover到应用图标 文件管理器');
    await agent.aiHover('任务栏上左侧区域的黄色的文件管理器图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方显示文件管理器应用预览图，显示正常');
    await agent.aiHover('应用的预览图窗口', { deepThink: true });
    await agent.aiAssert('桌面上显示对应的文件管理器窗口界面');

    // 步骤2: 鼠标hover到应用图标 控制中心
    console.log('步骤2: 鼠标hover到应用图标 控制中心');
    await agent.aiHover('任务栏上左侧区域的齿轮状的控制中心图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方显示控制中心应用预览图，显示正常');
    await agent.aiHover('应用的预览图窗口', { deepThink: true });
    await agent.aiAssert('桌面上显示对应的控制中心窗口界面'); 

    // 步骤3: 鼠标hover到应用图标 终端
    console.log('步骤3: 鼠标hover到应用图标 终端');
    await agent.aiHover('任务栏上左侧区域黑色的终端图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方显示终端应用预览图，显示正常');
    await agent.aiHover('应用的预览图窗口', { deepThink: true });
    await agent.aiAssert('桌面上显示对应的终端窗口界面'); 

    // 步骤4: 打开多个文件管理器，再hover对应图标
    console.log('步骤4: 打开多个文件管理器，再hover对应图标');
    await device.pressKey('Super', 'E');
    await agent.aiHover('任务栏上左侧区域的黄色的文件管理器图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方显示2个文件管理器预览图，显示正常');

    // 步骤5: 打开多个终端，再hover对应图标
    console.log('步骤5: 打开多个终端，再hover对应图标');
    await device.pressKey('Ctrl', 'Alt', 'T');
    await agent.aiHover('任务栏上左侧区域黑色的终端图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方显示多个终端预览图');

    // 步骤6: 鼠标hover到其它任意应用图标上
    console.log('步骤6: 鼠标hover到其它任意应用图标上');
    await agent.aiHover('任务栏上左侧区域的齿轮状的控制中心图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏上方显示控制中心应用预览图，显示正常');
  }, { timeout: 600000, tags: ['1832849', 'level3'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall deepin-terminal  2>/dev/null || true');
    await new Promise(r => setTimeout(r, 1000));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
