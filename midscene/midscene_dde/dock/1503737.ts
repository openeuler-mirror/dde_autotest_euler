/**
 * 用例 PMSID: 1503737
 * 用例标题: 【任务栏】【快捷面板】【蓝牙】蓝牙开关为关闭状态，蓝牙列表界面检查
 * 生成时间: 2026-10-23 09:30:00
 * 用例编写人: UT003072（陈佳梅）
 */

describe('1503737-【任务栏】【快捷面板】【蓝牙】蓝牙开关为关闭状态，蓝牙列表界面检查', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置条件：关闭蓝牙
    await system.exec(`bluetoothctl power off`);
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  test('1503737-【任务栏】【快捷面板】【蓝牙】蓝牙开关为关闭状态，蓝牙列表界面检查', async ({ device, agent, uos }) => {
    // 步骤1: 打开快捷面板
    console.log('步骤1: 打开快捷面板');
    let panelOk = false;
    for (let attempt = 1; attempt <= 4 && !panelOk; attempt++) {
      if (attempt > 1) {
        console.log(`第 ${attempt} 次尝试打开快捷面板`);
        await device.pressKey('ESC');
        await uos.showDesktop();
        await new Promise(resolve => setTimeout(resolve, 800));
      }
      await agent.aiTap('任务栏右侧托盘区域中的声音图标', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 2000));
      try {
        await agent.aiAssert('快捷面板已打开，面板中显示无线网络、蓝牙等功能图标');
        panelOk = true;
      } catch (e) {
        console.log(`第 ${attempt} 次快捷面板断言未通过: ${e.message}`);
      }
    }
    if (!panelOk) {
      throw new Error('多次尝试后快捷面板未打开');
    }

    // 步骤2: 点击快捷面板中蓝牙选项右侧的展开箭头，进入蓝牙列表
    console.log('步骤2: 点击快捷面板蓝牙选项右侧的展开箭头');
    await agent.aiTap('快捷面板中蓝牙选项右侧的展开箭头（>）', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 检查1: 蓝牙列表界面顶部显示返回按钮，标题为"蓝牙"
    console.log('步骤3: 检查顶部返回按钮及标题');
    await agent.aiAssert('已进入蓝牙列表界面，界面顶部左侧显示返回按钮（左箭头），顶部中间标题显示"蓝牙"');

    // 检查2: 蓝牙列表界面显示蓝牙模块名称及蓝牙开关
    console.log('步骤4: 检查蓝牙模块名称及蓝牙开关');
    await agent.aiAssert('蓝牙列表界面显示本机蓝牙模块名称（如uos-PC）以及对应的蓝牙开关');

    // 检查3: 蓝牙开关处于关闭状态，图案为灰色关闭样式，显示文案"蓝牙关闭"
    console.log('步骤5: 检查蓝牙开关关闭状态及文案');
    await agent.aiAssert('蓝牙开关处于关闭状态（灰色/关闭图案），蓝牙模块名称下方或开关旁显示"蓝牙关闭"文案');

    // 检查4: 蓝牙列表界面底部显示"蓝牙设置"
    console.log('步骤6: 检查底部"蓝牙设置"显示');
    await agent.aiAssert('蓝牙列表界面底部显示"蓝牙设置"选项');
  }, { timeout: 600000, tags: ['1503737', 'level3', 'laptop'] });

  afterEach(async ({ device, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('ESC');
    await uos.showDesktop();
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('ESC');
    // 恢复环境：开启蓝牙
    try {
      await system.exec(`bluetoothctl power on`);
    } catch (e) {}
    await new Promise(resolve => setTimeout(resolve, 1500));
    await uos.showDesktop();
  });
});
