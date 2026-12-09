/**
 * 用例 PMSID: 1848995
 * 用例标题: 【任务栏】【显示桌面区域】点击显示桌面区域和Super+D快捷键可循环触发显示桌面功能
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1848995-【任务栏】【显示桌面区域】点击显示桌面区域和Super+D快捷键可循环触发显示桌面功能', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await uos.openApp('文件管理器');
    await uos.openApp('控制中心');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1848995-【任务栏】【显示桌面区域】点击显示桌面区域和Super+D快捷键可循环触发显示桌面功能', async ({ device, agent, uos, system }) => {
    // 步骤1: 第一次点击任务栏最右侧的"显示桌面空白区域"
    console.log('步骤1: 第一次点击任务栏最右侧的"显示桌面空白区域"');
    await agent.aiTap('任务栏最右侧边界区域的显示桌面空白区域', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('直接显示桌面，隐藏桌面已打开的应用窗口');

    // 步骤2: 第二次直接快捷键Super+d
    console.log('步骤2: 第二次直接快捷键Super+d');
    await device.pressKey('Super', 'd');
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('还原展现桌面已打开的应用窗口，保持相应的状态');

    // 步骤3: 第三次点击任务栏最右侧的"显示桌面空白区域"
    console.log('步骤3: 第三次点击任务栏最右侧的"显示桌面空白区域"');
    await agent.aiTap('任务栏最右侧边界区域的显示桌面空白区域', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('直接显示桌面，隐藏桌面已打开的应用窗口');

    // 步骤4: 第四次点击任务栏最右侧的"显示桌面空白区域"
    console.log('步骤4: 第四次点击任务栏最右侧的"显示桌面空白区域"');
    await agent.aiTap('任务栏最右侧边界区域的显示桌面空白区域', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('还原展现桌面已打开的应用窗口，保持相应的状态');

    // 步骤5: 第五次直接快捷键Super+d
    console.log('步骤5: 第五次直接快捷键Super+d');
    await device.pressKey('Super', 'd');
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('直接显示桌面，隐藏桌面已打开的应用窗口'); 

    // 步骤6: 继续多次无规则的顺序交叉操作
    console.log('步骤6: 继续多次无规则的顺序交叉操作');
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiTap('任务栏最右侧边界区域的显示桌面空白区域', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('还原展现桌面已打开的应用窗口，保持相应的状态');

  }, { timeout: 600000, tags: ['1848995', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 恢复任务栏默认设置
    await system.exec('killall dde-file-manager 2>/dev/null || true');
    await system.exec('killall dde-control-center  2>/dev/null || true');
    await new Promise(r => setTimeout(r, 2000));
    await uos.showDesktop();
  });
});
