/**
 * 用例 PMSID: 1806045
 * 用例标题: 【普通目录】拖拽普通目录文件至侧边栏其他目录/桌面
 * 生成时间：2026-07-18
 * 用例编写人：UT006487（王薇）
 */

describe('1806045-【普通目录】拖拽普通目录文件至侧边栏其他目录/桌面', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    //await uos.showDesktop();
    await system.exec('killall dde-file-manager', 500);
  });

  beforeEach(async ({ device, agent, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log('3. beforeEach: 桌面新建文件夹test1和文件夹test2');
    await system.exec('rm -rf ~/Desktop/test1 ~/Desktop/test2');
    await system.exec('rm -rf ~/Videos/test1');
    await system.exec('rm -rf ~/Pictures/test2');
    await system.exec('mkdir -p ~/Desktop/test1');
    await system.exec('mkdir -p ~/Desktop/test2');
  });

  test('1806045-【普通目录】拖拽普通目录文件至侧边栏其他目录/桌面', async ({ device, agent, uos, system }) => {
    console.log('===== 步骤1: 打开文件管理器，在侧边栏点击桌面，点击拖拽文件夹test1到侧边栏的视频目录 =====');
    await uos.openApp('文件管理器', { maximizeWindow: true });
    await agent.aiWaitFor('文件管理器窗口已打开');
    await agent.aiTap('侧边栏桌面选项');
    await agent.aiWaitFor('桌面页面已显示');
    await agent.aiTap('当前界面右上角四个点的图标视图选项');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAction('将文件夹test1拖拽到侧边栏视频目录');
    //await agent.aiWaitFor('文件夹test1已移动到视频目录');

    console.log('===== 预期1: 文件管理器的桌面目录下不存在文件夹test1，文管-侧边栏点击视频-视频目录下存在文件夹test1 =====');
    await agent.aiAssert('桌面目录下不存在文件夹test1');
    await agent.aiTap('侧边栏视频选项');
    await agent.aiWaitFor('视频页面已显示');
    await agent.aiAssert('视频目录下存在文件夹test1');

    console.log('===== 步骤2: 在文件管理器-侧边栏点击桌面-按住Ctrl不放开-点击新建的文件夹test2拖拽到图片目录下后放开Ctrl =====');
    await agent.aiTap('侧边栏桌面选项');
    await agent.aiWaitFor('桌面页面已显示');
    await device.keyDown('Ctrl');
    await agent.aiAction('将文件夹test2拖拽到侧边栏图片目录,不管成功与否，只拖一次');
    await device.keyUp('Ctrl');
    //await agent.aiWaitFor('文件夹2已复制到图片目录');

    console.log('===== 预期2: 文件管理器的桌面目录下仍存在文件夹test2，文管侧边栏的图片目录也存在文件夹test2 =====');
    await agent.aiAssert('桌面目录下仍存在文件夹test2');
    await agent.aiTap('侧边栏图片选项');
    await agent.aiWaitFor('图片页面已显示');
    await agent.aiAssert('图片目录下存在文件夹test2');


    await device.pressKey('Alt+F4');
    console.log('✅ 测试用例执行完成');

  }, { timeout: 1200000, tags: ['1806045', 'level2', 'smoke', 'file_operations', 'wangwei'] });

  afterEach(async ({ device, uos, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await system.exec('killall dde-file-manager', 500);
    await system.exec('rm -rf ~/Desktop/test1 ~/Desktop/test2');
    await system.exec('rm -rf ~/Videos/test1');
    await system.exec('rm -rf ~/Pictures/test2');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall dde-file-manager', 500);
  });
});