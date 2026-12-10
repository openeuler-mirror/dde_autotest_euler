/**
 * 用例 PMSID: 1671987
 * 用例标题: 鼠标拖拽窗口缩略图至其它工作区
 * 生成时间: 2026-08-28 10:53:42
 * 用例编写人: UT004667（高帅帅）
 */
describe('1671987-鼠标拖拽窗口缩略图至其它工作区', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.setWindowEffect("最佳视觉")
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });
  //测试用例步骤
  test('1671987-鼠标拖拽窗口缩略图至其它工作区', async ({ device, agent, uos, system }) => {
    // 保证只有一个工作区
    await device.pressKey('Super', 'S');

    // 连续输入5次快捷键alt+-，使工作区的数量为1
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Alt', 'minus');
    }
    
    // 添加工作区到4个，并回到第一个工作区
    await device.pressKey('Alt', 'equal');
    await device.pressKey('Alt', 'equal');
    await device.pressKey('Alt', 'equal');
    await device.pressKey("Esc");
    await device.pressKey('Ctrl','Alt','1');
    // 打开一个终端窗口，一个文件管理器窗口
    await device.pressKey('Ctrl', 'Alt', 'T');
    await device.pressKey('Super', 'E');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 步骤1：将窗口拖拽到上方缩略图中
    await device.pressKey('Super', 'S');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiDrag("屏幕下方的80%区域内的某一个终端页面", "屏幕上方的20%区域内的第二个工作区");

    // 预期：去第二个工作区查看终端窗口
    await device.pressKey('Esc');
    await device.pressKey('Ctrl','Alt','2');
    await agent.aiAssert('桌面显示终端窗口');
  }, {
    timeout: 600000,
    tags: ['1671987', 'level1','smoke','kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭用例打开的文件管理器和终端窗口
    await system.exec('killall deepin-terminal');
    await system.exec('killall dde-file-manager');
    await device.pressKey('Ctrl','Alt','1');
  });
});
