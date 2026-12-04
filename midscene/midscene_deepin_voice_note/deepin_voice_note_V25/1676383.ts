/**
 * 用例 PMSID: 1676383
 * 用例标题: 验证可以正常启动应用
 * 生成时间: 2026-11-17
 * 用例编写人: UT006487(王薇)
 */

const APP_NAME = '语音记事本';

describe('1676383-验证可以正常启动应用（桌面入口）', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec("rm -f ~/Desktop/deepin-voice-note.desktop ~/Desktop/*语音记事本*.desktop ~/Desktop/*voice-note*.desktop 2>/dev/null; true");
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await uos.showDesktop();
  });

  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.showDesktop();
  });

  test('1676383-验证可以正常启动应用', async ({ device, agent, uos, system }) => {
    // 步骤1: 右键启动器语音记事本，发送到桌面 -- 预期: 发送成功
    console.log('步骤1: 启动器右键语音记事本，发送到桌面');
    await uos.openLauncher();
    await uos.searchInLauncher(APP_NAME);
    await agent.aiWaitFor('启动器搜索结果中的“语音记事本”应用图标');
    await agent.aiRightClick('启动器搜索结果中的“语音记事本”应用图标', { deepThink: true });
    await agent.aiWaitFor('应用图标的右键菜单');
    await agent.aiTap('右键菜单中的“发送到桌面”选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    // 真值断言：桌面生成语音记事本的桌面文件
    const desktopRes = await system.exec("ls -1 ~/Desktop/*.desktop 2>/dev/null | grep -iE 'voice|语音' || true");
    const desktopFiles = (((desktopRes && desktopRes.stdout) || '') + '').trim();
    if (!desktopFiles) {
      throw new Error('步骤1: 发送到桌面后，~/Desktop 未生成语音记事本桌面文件');
    }
    console.log(`步骤1 桌面文件: ${desktopFiles}`);
    await uos.showDesktop();
    await agent.aiAssert('桌面上显示有“语音记事本”应用图标');
    console.log('步骤1 断言通过: 发送到桌面成功');

    // 步骤2: 双击桌面语音记事本应用 -- 预期: 打开语音记事本
    console.log('步骤2: 双击桌面上的语音记事本图标');
    await agent.aiDoubleClick('桌面上的“语音记事本”应用图标', { deepThink: true });
    await agent.aiWaitFor('语音记事本应用窗口，界面包含“新建记事本”按钮', { timeoutMs: 60000 });
    await agent.aiAssert('语音记事本应用正常打开，界面内容完整且没有报错或异常提示');
    console.log('步骤2 断言通过: 双击桌面图标可打开语音记事本');

    // 步骤3: 右键桌面语音记事本应用，选择"打开" -- 预期: 打开语音记事本
    console.log('步骤3: 右键桌面图标选择“打开”');
    await uos.closeCurrentWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
    await agent.aiRightClick('桌面上的“语音记事本”应用图标', { deepThink: true });
    await agent.aiWaitFor('桌面图标的右键菜单');
    await agent.aiTap('右键菜单中的“打开”选项', { deepThink: true });
    await agent.aiWaitFor('语音记事本应用窗口，界面包含“新建记事本”按钮', { timeoutMs: 60000 });
    await agent.aiAssert('语音记事本应用正常打开，界面内容完整且没有报错或异常提示');
    console.log('步骤3 断言通过: 桌面右键“打开”可打开语音记事本');
  }, { timeout: 1200000, tags: ['1676383', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  afterEach(async ({ device, system, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec("rm -f ~/Desktop/deepin-voice-note.desktop ~/Desktop/*语音记事本*.desktop ~/Desktop/*voice-note*.desktop 2>/dev/null; true");
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await device.releaseAllKeys();
    await uos.showDesktop();
  });

  afterAll(async ({ uos, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec("rm -f ~/Desktop/deepin-voice-note.desktop ~/Desktop/*语音记事本*.desktop ~/Desktop/*voice-note*.desktop 2>/dev/null; true");
    await uos.showDesktop();
  });
});
