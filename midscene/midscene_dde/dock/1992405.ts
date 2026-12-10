/**
 * 用例 PMSID: 1992405
 * 用例标题: 【任务栏】【固定区域】【多任务视图】多任务视图界面，最多添加6个工作区
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

let workspaceCount = 2;

describe('1992405-【任务栏】【固定区域】【多任务视图】多任务视图界面，最多添加6个工作区', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1992405-【任务栏】【固定区域】【多任务视图】多任务视图界面，最多添加6个工作区', async ({ device, agent, uos, system }) => {
    // 步骤1: 点击任务栏的多任务视图图标
    console.log('步骤1: 点击任务栏的多任务视图图标');
    await agent.aiTap('任务栏上左侧区域的第三个橙色的多任务视图图标', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('顶部中央位置显示两个工作区小窗口，默认选中第一个窗口，最右侧展示"+"图案按钮');

    // 步骤2: 循环点击"+"按钮添加工作区，直到达到6个
    console.log('步骤2: 循环点击"+"按钮添加工作区，直到达到6个');
    while (workspaceCount < 6) {
      // workspaceCount小于6时，"+"按钮存在，点击添加
      await agent.aiTap('顶部最右侧的"+"图案按钮', { deepThink: true });
      await new Promise(r => setTimeout(r, 2000));
      const wsResult = await system.exec('wmctrl -d | wc -l');
      workspaceCount = parseInt(String(wsResult.stdout || '').trim(), 10);
      console.log(`当前工作区数量：${workspaceCount}`);

      if (workspaceCount < 6) {
        // 小于6个时，验证新增工作区且"+"按钮仍存在
        await agent.aiAssert(`顶部有${workspaceCount}个工作区，背景壁纸随机（与其它工作区的壁纸不同），总共显示${workspaceCount}个工作区小窗口(不包含最右侧的"+"图案按钮)，默认焦点在${workspaceCount}个工作区小窗口，界面中央显示提示：无打开的窗口，底部展示任务栏`);
      } else {
        // 等于6个时，验证"+"按钮消失，结束循环
        await agent.aiAssert(`顶部有${workspaceCount}个工作区，背景壁纸随机（与其它工作区的壁纸不同），总共显示${workspaceCount}个工作区小窗口，顶部最右侧不存在"+"图案按钮，默认焦点在${workspaceCount}个工作区小窗口，界面中央显示提示：无打开的窗口，底部展示任务栏`);
        console.log(`已达到最大工作区数量：${workspaceCount}，结束添加`);
      }
    }

  }, { timeout: 600000, tags: ['1992405', 'level4'] });

  afterEach(async ({ device, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();

    // 点击第一个工作区，切换到第一个工作区
    await agent.aiTap('顶部第一个工作区', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await device.pressKey('esc');

    // 清理工作区数量，保留2个工作区
    console.log(`实际工作区数量：${workspaceCount}`);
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
