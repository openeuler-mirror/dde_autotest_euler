/**
 * 用例 PMSID: 1676381
 * 用例标题: 验证可以正常启动应用
 * 生成时间: 2026-11-17
 * 用例编写人: UT006487(王薇)
 */

const APP_NAME = '语音记事本';
// DDE 任务栏 AppItem（按应用 ID 编码），用于读取固定的真值状态
const DOCK_ITEM = 'qdbus org.deepin.ds.Dock /org/deepin/ds/Dock/TaskManager/Item/AppItem/deepin_2dvoice_2dnote';
const DOCK_IFACE = 'org.deepin.ds.Dock.TaskManager.Item';

describe('1676381-验证可以正常启动应用（任务栏入口）', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await system.exec(`${DOCK_ITEM} ${DOCK_IFACE}.setDocked false >/dev/null 2>&1; true`);
    await uos.showDesktop();
  });

  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.showDesktop();
  });

  test('1676381-验证可以正常启动应用', async ({ device, agent, uos, system }) => {
    // 步骤1: 右键启动器语音记事本，发送到任务栏 -- 预期: 已发送至任务栏
    console.log('步骤1: 启动器右键语音记事本，发送到任务栏');
    await uos.openLauncher();
    await uos.searchInLauncher(APP_NAME);
    await agent.aiWaitFor('启动器搜索结果中的“语音记事本”应用图标');
    await agent.aiRightClick('启动器搜索结果中的“语音记事本”应用图标', { deepThink: true });
    await agent.aiWaitFor('应用图标的右键菜单');
    await agent.aiTap('右键菜单中的“发送到任务栏”选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    // 真值断言：任务栏 AppItem 进入驻留状态
    const dockedRes = await system.exec(`${DOCK_ITEM} org.freedesktop.DBus.Properties.Get ${DOCK_IFACE} isDocked 2>/dev/null`);
    if (((dockedRes && dockedRes.stdout) || '').trim() !== 'true') {
      throw new Error('步骤1: 发送到任务栏后，任务栏 AppItem 的 isDocked 不为 true');
    }
    await uos.showDesktop();
    await agent.aiHover('底部任务栏中麦克风形状的应用图标', { deepThink: true });
    await agent.aiAssert('底部任务栏图标的悬浮提示显示“语音记事本”');
    console.log('步骤1 断言通过: 已发送至任务栏（isDocked=true，悬浮提示为语音记事本）');

    // 步骤2: 点击任务栏语音记事本 -- 预期: 打开语音记事本
    console.log('步骤2: 点击任务栏上的语音记事本图标');
    await agent.aiTap('底部任务栏中麦克风形状的语音记事本应用图标', { deepThink: true });
    await agent.aiWaitFor('语音记事本应用窗口，界面包含“新建记事本”按钮', { timeoutMs: 60000 });
    await agent.aiAssert('语音记事本应用正常打开，界面内容完整且没有报错或异常提示');
    console.log('步骤2 断言通过: 点击任务栏图标可打开语音记事本');

    // 步骤3: 右键任务栏语音记事本，选择"打开" -- 预期: 打开语音记事本
    console.log('步骤3: 右键任务栏图标选择“打开”');
    await uos.closeCurrentWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiRightClick('底部任务栏中麦克风形状的语音记事本应用图标', { deepThink: true });
    await agent.aiWaitFor('任务栏图标的右键菜单');
    await agent.aiTap('右键菜单中的“打开”选项', { deepThink: true });
    await agent.aiWaitFor('语音记事本应用窗口，界面包含“新建记事本”按钮', { timeoutMs: 60000 });
    await agent.aiAssert('语音记事本应用正常打开，界面内容完整且没有报错或异常提示');
    console.log('步骤3 断言通过: 任务栏右键“打开”可打开语音记事本');
  }, { timeout: 1200000, tags: ['1676381', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  afterEach(async ({ device, system, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec(`${DOCK_ITEM} ${DOCK_IFACE}.setDocked false >/dev/null 2>&1; true`);
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await device.releaseAllKeys();
    await uos.showDesktop();
  });

  afterAll(async ({ uos, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec(`${DOCK_ITEM} ${DOCK_IFACE}.setDocked false >/dev/null 2>&1; true`);
    await uos.showDesktop();
  });
});
