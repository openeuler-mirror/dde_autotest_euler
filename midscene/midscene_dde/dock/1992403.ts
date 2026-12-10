/**
 * 用例 PMSID: 1992403
 * 用例标题: 【任务栏】【固定区域】【多任务视图】多任务视图界面，添加工作区
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

let workspaceCount = 2;

describe('1992403-【任务栏】【固定区域】【多任务视图】多任务视图界面，添加工作区', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1992403-【任务栏】【固定区域】【多任务视图】多任务视图界面，添加工作区', async ({ device, agent, uos, system }) => {
    // 步骤1: 点击任务栏的多任务视图图标
    console.log('步骤1: 点击任务栏的多任务视图图标');
    await agent.aiTap('任务栏上左侧区域的第三个橙色的多任务视图图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('顶部中央位置显示两个工作区小窗口，默认选中第一个窗口，最右侧展示"+"图案按钮');

    // 步骤2: 点击最右侧展示"+" 图案按钮
    console.log('步骤2: 点击最右侧展示"+" 图案按钮');
    await agent.aiTap('最右侧展示"+" 图案按钮', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    const ws2Result = await system.exec('wmctrl -d | wc -l');
    workspaceCount = parseInt(String(ws2Result.stdout || '').trim(), 10);
    await agent.aiAssert(`顶部有${workspaceCount}个工作区，背景壁纸随机（与其它工作区的壁纸不同），总共显示${workspaceCount}工作区小窗口(不包含最右侧的"+"图案按钮)，默认焦点在${workspaceCount}个工作区小窗口，界面中央显示提示：无打开的窗口，底部展示任务栏`);

    // 步骤3: 继续多次点击"+" 图案按钮（小于6个）
    console.log('步骤3: 继续多次点击"+" 图案按钮（小于6个）');
    await agent.aiTap('最右侧展示"+" 图案按钮', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    const ws3Result = await system.exec('wmctrl -d | wc -l');
    workspaceCount = parseInt(String(ws3Result.stdout || '').trim(), 10);
    await agent.aiAssert(`顶部有${workspaceCount}个工作区，背景壁纸随机（与其它工作区的壁纸不同），总共显示${workspaceCount}工作区小窗口(不包含最右侧的"+"图案按钮)，默认焦点在${workspaceCount}个工作区小窗口，界面中央显示提示：无打开的窗口，底部展示任务栏`);

    // 步骤4: 继续多次点击"+" 图案按钮（小于6个）
    await agent.aiTap('最右侧展示"+" 图案按钮', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    const ws4Result = await system.exec('wmctrl -d | wc -l');
    workspaceCount = parseInt(String(ws4Result.stdout || '').trim(), 10);
    console.log(`当前工作区数量：${workspaceCount}`);
    await agent.aiAssert(`顶部有${workspaceCount}个工作区，背景壁纸随机（与其它工作区的壁纸不同），总共显示${workspaceCount}工作区小窗口(不包含最右侧的"+"图案按钮)，默认焦点在${workspaceCount}个工作区小窗口，界面中央显示提示：无打开的窗口，底部展示任务栏`);

  }, { timeout: 600000, tags: ['1992403', 'level3'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    
    // 点击第一个工作区，切换到第一个工作区
    await agent.aiTap('顶部第一个工作区', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await device.pressKey('esc');
    
    // 清理工作区数量，保留2个工作区
    while (workspaceCount > 2) {
      const target = workspaceCount - 1;
      await system.exec(`wmctrl -n ${target}`);
      await new Promise(r => setTimeout(r, 500));
      workspaceCount = target;
    }
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
