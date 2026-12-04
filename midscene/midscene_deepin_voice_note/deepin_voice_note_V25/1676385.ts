/**
 * 用例 PMSID: 1676385
 * 用例标题: 从启动器打开应用
 * 生成时间: 2026-11-17
 * 用例编写人: UT006487(王薇)
 */

const APP_NAME = '语音记事本';

describe('1676385-从启动器打开应用', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await uos.showDesktop();
  });

  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.showDesktop();
  });

  test('1676385-从启动器打开应用', async ({ device, agent, uos }) => {
    // 步骤1: 点击启动器语音记事本应用 -- 预期: 正常打开语音记事本应用无异常
    console.log('步骤1: 点击启动器中的语音记事本图标');
    await uos.openLauncher();
    await uos.searchInLauncher(APP_NAME);
    await agent.aiWaitFor('启动器搜索结果中的“语音记事本”应用图标');
    await agent.aiTap('启动器搜索结果中的“语音记事本”应用图标', { deepThink: true });
    await agent.aiWaitFor('语音记事本应用窗口，界面包含“新建记事本”按钮', { timeoutMs: 60000 });
    await agent.aiAssert('语音记事本应用正常打开，界面内容完整且没有报错或异常提示');
    console.log('步骤1 断言通过: 点击启动器图标可正常打开语音记事本');

    // 关闭应用，保证步骤2 是从启动器重新拉起
    await uos.closeCurrentWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();

    // 步骤2: 右键启动器语音记事本，选择"打开" -- 预期: 正常打开语音记事本应用无异常
    console.log('步骤2: 右键启动器图标选择“打开”');
    await uos.openLauncher();
    await uos.searchInLauncher(APP_NAME);
    await agent.aiWaitFor('启动器搜索结果中的“语音记事本”应用图标');
    await agent.aiRightClick('启动器搜索结果中的“语音记事本”应用图标', { deepThink: true });
    await agent.aiWaitFor('应用图标的右键菜单');
    await agent.aiTap('右键菜单中的“打开”选项', { deepThink: true });
    await agent.aiWaitFor('语音记事本应用窗口，界面包含“新建记事本”按钮', { timeoutMs: 60000 });
    await agent.aiAssert('语音记事本应用正常打开，界面内容完整且没有报错或异常提示');
    console.log('步骤2 断言通过: 启动器右键“打开”可正常打开语音记事本');
  }, { timeout: 1200000, tags: ['1676385', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  afterEach(async ({ device, system, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await device.releaseAllKeys();
    await uos.showDesktop();
  });

  afterAll(async ({ uos, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await uos.showDesktop();
  });
});
