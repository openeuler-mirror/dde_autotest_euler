/**
 * 用例 PMSID: 1812285
 * 用例标题: 【文件选择对话框】长文件名功能(关闭) - 文件选择对话框(保存)，保存
 * 生成时间: 2026-08-21
 * 用例编写人: UT006487(王薇)
 */

describe('1812285-【文件选择对话框】长文件名功能(关闭) - 文件选择对话框(保存)，保存', () => {
  const username = process.env.TEST_USERNAME;
  const longFileName = '啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒';

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('killall dde-file-manager', 500);
    await system.exec('killall browser', 500);
    await system.exec(`rm -rf /home/${username}/Desktop/*.htm`);
  });

  beforeEach(async ({ device, agent, uos, system }) => {
    console.log('3. beforeEach: 每个测试前的准备');
    await uos.showDesktop();
  });

  test('1812285-【文件选择对话框】长文件名功能(关闭) - 文件选择对话框(保存)，保存', async ({ device, agent, uos, system }) => {
    console.log('===== 步骤1: 打开浏览器，按下快捷键Ctrl+s打开文件选择界面，点击文件名输入框，CTRL+A，输入文本长文件名，点击左侧桌面选项，点击保存 =====');

    await uos.openApp('浏览器', { maximizeWindow: true });
    await agent.aiWaitFor('左上角出现新标签页');
    await device.pressKey('Ctrl+S');
    await agent.aiWaitFor('侧边栏已出现主目录');
    await agent.aiTap('文件名输入框');
    await device.pressKey('Ctrl+A');
    await device.typeText(longFileName);
    await agent.aiTap('侧边栏桌面选项');
    await agent.aiTap('保存按钮');
    await device.pressKey('Alt+F4');
    await system.exec('killall browser', 500);

    console.log('===== 预期1: 获取桌面htm文件的文件名长度为83 =====');
    const htmlFile = await system.exec(`ls /home/${username}/Desktop/*.htm 2>/dev/null | head -n 1`);
    const fileNameBase = await system.exec(`basename "${htmlFile.stdout.trim()}" .htm`);
    const fileNameLength = await system.exec(`echo -n "${fileNameBase.stdout.trim()}" | wc -m`);
    console.log(` ${fileNameLength.stdout.trim()}等于83`);
    await agent.aiAssert(`${fileNameLength.stdout.trim()}等于83`);
    await system.exec(`rm -rf /home/${username}/Desktop/*.htm`);
    console.log('✅ 预期1验证通过: 桌面htm文件的文件名长度为83字符');

    console.log('✅ 测试用例执行完成');

  }, { timeout: 1200000, tags: ['1812285', 'level2', 'smoke', 'file_operations', 'wangwei'] });

  afterEach(async ({ device, uos, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await system.exec('killall dde-file-manager', 500);
    await system.exec('killall browser', 500);
    await system.exec(`rm -rf /home/${username}/Desktop/*.htm`);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall dde-file-manager', 500);
  });
});
