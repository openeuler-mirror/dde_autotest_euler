/**
 * 用例 PMSID: 1812323
 * 用例标题: 【文件选择对话框】长文件名功能-文件选择对话框(保存)，保存
 * 生成时间：2026-07-20
 * 用例编写人：UT006487(王薇)
 */

describe('1812323-【文件选择对话框】长文件名功能-文件选择对话框(保存)，保存', () => {
  const caseDir = process.env.TESTCASE_DIR;
  const username = process.env.TEST_USERNAME;
  const longFileName1 = '啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒';
  const longFileName2 = '啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科技撒啥都不急哈北师大科';
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    console.log('2. beforeAll: 开启长文件名功能');
    const { enableLongFileName } = await import(`${caseDir}midscene_dde_file_manager/common/common.ts`);
    await enableLongFileName(device, agent, system);
    console.log('3. beforeAll: 清理测试环境');
    await system.exec('killall dde-file-manager', 500);
    await system.exec('killall browser', 500);
    await system.exec(`rm -rf /home/${username}/Desktop/*.htm`);
  });

  beforeEach(async ({ device, agent, uos, system }) => {
    console.log('3. beforeEach: 每个测试前的准备');
    await uos.showDesktop();
  });

  test('1812323-【文件选择对话框】长文件名功能-文件选择对话框(保存)，保存', async ({ device, agent, uos, system }) => {
    console.log('===== 步骤1: 打开浏览器，按下快捷键Ctrl+s，弹出文管的输入文件名窗口，将longFileName1文档里面的内容复制到文件名中，侧边栏选择桌面，点击保存 =====');

    await uos.openApp('浏览器', { maximizeWindow: true });
    await agent.aiWaitFor('左上角出现新标签页');
    await device.pressKey('Ctrl+S');
    await agent.aiWaitFor('侧边栏已出现主目录');
    await agent.aiTap('文件名输入框');
    await device.pressKey('Ctrl+A');
    await device.typeText(longFileName1);
    await agent.aiTap('侧边栏桌面选项');
    await agent.aiTap('保存按钮');
    await device.pressKey('Alt+F4');
    await system.exec('killall browser', 500);
    await uos.showDesktop();
    // 检查第一个html文件的文件名长度是否为251
    const firstHtmlFile = await system.exec(`ls /home/${username}/Desktop/*.htm 2>/dev/null | head -n 1`);
    const firstFileNameBase = await system.exec(`basename "${firstHtmlFile.stdout.trim()}" .htm`);
    const firstFileNameLength = await system.exec(`echo -n "${firstFileNameBase.stdout.trim()}" | wc -m`);
    await agent.aiAssert(`${firstFileNameLength.stdout.trim()}等于251`);
    await system.exec(`rm -rf /home/${username}/Desktop/*.htm`);
    console.log('===== 预期1: 保存成功，第一个html文件的文件名长度为251字符 =====');

    console.log('===== 步骤2: 将longFileName2复制到文件名中，侧边栏选择桌面，点击保存 =====');
    await uos.openApp('浏览器', { maximizeWindow: true });
    await agent.aiWaitFor('浏览器窗口已打开');
    await device.pressKey('Ctrl+S');
    await agent.aiWaitFor('文件保存对话框已打开');
    await agent.aiTap('文件名输入框');
    await device.pressKey('Ctrl+A');
    await device.typeText(longFileName2);
    await agent.aiTap('侧边栏桌面选项');
    await agent.aiTap('保存按钮');
    await device.pressKey('Alt+F4');
    await system.exec('killall browser', 500);
    await uos.showDesktop();
    // 检查第二个html文件的文件名长度是否为251
    const secondHtmlFile = await system.exec(`ls /home/${username}/Desktop/*.htm 2>/dev/null | head -n 1`);
    const secondFileNameBase = await system.exec(`basename "${secondHtmlFile.stdout.trim()}" .htm`);
    const secondFileNameLength = await system.exec(`echo -n "${secondFileNameBase.stdout.trim()}" | wc -m`);
    await agent.aiAssert(`${secondFileNameLength.stdout.trim()}等于251`);
    await system.exec(`rm -rf /home/${username}/Desktop/*.htm`);
    console.log('===== 预期2: 保存成功，第二个html文件的文件名长度为251字符 =====');

    console.log('✅ 测试用例执行完成');

  }, { timeout: 1200000, tags: ['1812323', 'level2', 'smoke', 'file_operations', 'remote', 'wangwei'] });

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