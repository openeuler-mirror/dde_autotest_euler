/**
 * 用例 PMSID: 1676365
 * 用例标题: 主菜单布局
 * 生成时间: 2026-11-16 09:24:00
 * 用例编写人: UT006487(王薇)
 */

// 打开语音记事本并最大化：uos.openApp 未拉起窗口时用 ll-cli 兜底，修复启动器 D-Bus 校验偶发失败
async function openVoiceNote(uos, system) {
  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
  const hasWindow = async () => {
    const res = await system.exec("wmctrl -l | grep -F '语音记事本'");
    const text = ((((res && res.stdout) || '') + '') + (((res && res.stderr) || '') + ''));
    return text.includes('语音记事本');
  };
  await uos.openApp('语音记事本');
  await sleep(3000);
  if (!(await hasWindow())) {
    console.log('[openVoiceNote] uos.openApp 未拉起窗口，使用 ll-cli 兜底启动');
    await system.exec('qdbus org.deepin.dde.Launcher1 /org/deepin/dde/Launcher1 org.deepin.dde.Launcher1.Hide >/dev/null 2>&1 || true');
    await system.exec('nohup ll-cli run org.deepin.voice.note >/dev/null 2>&1 &');
    for (let i = 0; i < 20; i++) {
      await sleep(1000);
      if (await hasWindow()) break;
    }
    await system.exec("wmctrl -a '语音记事本'");
    await sleep(1000);
  }
  await uos.maximizeWindow();
  await sleep(1500);
}

describe('1676365-主菜单布局', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    await uos.showDesktop();
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  beforeEach(async ({ device, agent, uos, system }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await openVoiceNote(uos, system);
  });

  test('1676365-主菜单布局', async ({ device, agent, uos }) => {
    // 步骤1: 启用语音记事本
    console.log('步骤1: 启用语音记事本');
    await agent.aiAssert('语音记事本应用已正常打开并显示主界面', { deepThink: true });

    // 步骤2: 点击工具栏菜单按钮，检查主菜单布局与顺序
    console.log('步骤2: 点击工具栏菜单按钮并校验主菜单');
    await agent.aiTap('窗口顶部工具栏右侧的主菜单按钮（三条横线或汉堡菜单图标）', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert(
      '已展开主菜单，菜单项从上到下依次为：设置、隐私政策、主题、帮助、关于、退出',
      { deepThink: true }
    );
  }, { timeout: 600000, tags: ['1676365', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
  });
});
