/**
 * 用例 PMSID: 1672043
 * 用例标题: 桌面快捷键切换工作区
 * 生成时间: 2026-07-24 14:51:00
 * 用例编写人: UT006439(韩铨定)
 */
describe('1672043-桌面快捷键切换工作区', () => {
  beforeAll(async ({ device, uos, agent }) => {
    // 初始化：显示桌面
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    // 每个测试前的准备
  });
  //测试用例步骤
  test('1672043-桌面快捷键切换工作区', async ({ device, agent, uos }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
    // 保证只有一个工作区
    await device.pressKey('Super', 'S');
    // 连续输入5次快捷键alt+-，使工作区的数量为1
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Alt', 'minus');
    }
    // 添加工作区到6个，并回到第一个工作区
    // 连续输入5次快捷键alt+-，使工作区的数量为1
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Alt', 'equal');
    }
    await device.pressKey("Esc");
    //键入桌面快捷键切换工作区
    await device.pressKey('Ctrl','Alt','1');
    await device.pressKey('Ctrl','Alt','2');
    await device.pressKey('Ctrl','Alt','3');
    await device.pressKey('Ctrl','Alt','4');
    await device.pressKey('Ctrl','Alt','5');
    await device.pressKey('Ctrl','Alt','6');
    //验证切换工作区壁纸显示不一致
    await device.pressKey('Super', 'S');
    await sleep(1000);
    await agent.aiAssert('多任务视图预览界面已显示', { deepThink: true });
    await agent.aiAssert("屏幕顶部那一排6个工作区内的壁纸缩略图均不相同,包含带有蓝色边框的那张", { deepThink: true });

    //键入桌面快捷键切换工作区
    await device.pressKey("Esc");
    for (let i = 0; i < 6; i++) {
      await device.pressKey('Ctrl','Alt','Left');
    }
    await device.pressKey('Super', 'S');
    await sleep(1000);
    await agent.aiAssert('多任务视图预览界面已显示', { deepThink: true });
    await agent.aiAssert("屏幕顶部那一排6个工作区内的壁纸缩略图均不相同,包含带有蓝色边框的那张", { deepThink: true });
  }, {
    timeout: 600000,
    tags: ['1672043', 'level2','smoke','kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    // 每个测试后的清理
  });

  afterAll(async ({ uos, agent, device }) => {
    // 保证只有一个工作区
    // 连续输入5次快捷键alt+-，使工作区的数量为1
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Alt', 'minus');
    }
    await device.pressKey('Esc');
    await uos.showDesktop();
  // 恢复桌面状态
    await uos.showDesktop();
});
});
