/**
 * 用例 PMSID: 1676341
 * 用例标题: 新建笔记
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
    for (let i = 0; i < 10; i++) {
      await sleep(1000);
      if (await hasWindow()) break;
    }
    await system.exec("wmctrl -a '语音记事本'");
    await sleep(1000);
  }
  await uos.maximizeWindow();
  await sleep(1500);
}

// 把焦点移到笔记列表：列表项名称为“未命名文本N”，AI 定位偶发解析失败时多目标重试
async function focusNoteList(agent) {
  const targets = [
    '中间的笔记列表中的任意一条文本笔记',
    '记事本1下方笔记列表中的“未命名文本3”',
    '记事本1下方笔记列表中的“未命名文本2”',
    '记事本1下方笔记列表中的“未命名文本1”',
    '中间的笔记列表区域'
  ];
  let lastErr;
  for (const target of targets) {
    try {
      await agent.aiTap(target);
      await new Promise(resolve => setTimeout(resolve, 800));
      return;
    } catch (err) {
      lastErr = err;
      console.log(`[focusNoteList] 点击“${target}”失败，换目标重试`);
    }
  }
  throw lastErr ?? new Error('无法将焦点移动到笔记列表');
}

describe('1676341-新建笔记', () => {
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
    await agent.aiWaitFor('新建记事本按钮');
  });

  test('1676341-新建笔记', async ({ device, agent, uos }) => {
    // 基础准备：新建记事本并创建一条笔记，作为“笔记列表任一笔记”
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('顶部栏中有加号的新建笔记按钮');
    await agent.aiWaitFor('未命名文本1');

    // 步骤1: 右键笔记列表任一笔记，选择新建笔记
    // 期望“详情页面显示输入光标，用户可以进行编辑”：新建后不点击编辑区直接输入文字，校验文字出现在编辑区
    console.log('步骤1: 右键笔记列表任一笔记，新建笔记');
    await agent.aiRightClick('记事本1下方笔记列表中的“未命名文本1”');
    await agent.aiWaitFor('新建笔记');
    await agent.aiTap('右键菜单中的新建笔记选项');
    await agent.aiWaitFor('请输入正文');
    await agent.aiAssert('右侧详情编辑区为新建的空白文本笔记，显示“请输入正文”占位提示', { deepThink: true });
    await device.typeText('note_step1_editable', true);
    await agent.aiWaitFor('note_step1_editable');
    await agent.aiAssert('右侧详情编辑区显示刚输入的 note_step1_editable，说明输入光标已定位且笔记可编辑', { deepThink: true });

    // 步骤2: 左侧记事本列表，右键任一记事本，选择新建笔记
    console.log('步骤2: 右键左侧记事本列表中的记事本1，新建笔记');
    await agent.aiRightClick('最左侧栏中的记事本1');
    await agent.aiWaitFor('新建笔记');
    await agent.aiTap('右键菜单中的新建笔记选项');
    await agent.aiWaitFor('请输入正文');
    await agent.aiAssert('右侧详情编辑区为新建的空白文本笔记，显示“请输入正文”占位提示', { deepThink: true });
    await device.typeText('note_step2_editable', true);
    await agent.aiWaitFor('note_step2_editable');
    await agent.aiAssert('右侧详情编辑区显示刚输入的 note_step2_editable，说明输入光标已定位且笔记可编辑', { deepThink: true });

    // 步骤3: 按Ctrl+B（焦点置于笔记列表后使用应用内的新建笔记快捷键）
    console.log('步骤3: 按Ctrl+B新建笔记');
    await focusNoteList(agent);
    await device.pressKey('ctrl+b');
    await agent.aiWaitFor('请输入正文');
    await agent.aiAssert('右侧详情编辑区为新建的空白文本笔记，显示“请输入正文”占位提示', { deepThink: true });
    await device.typeText('note_step3_editable', true);
    await agent.aiWaitFor('note_step3_editable');
    await agent.aiAssert('右侧详情编辑区显示刚输入的 note_step3_editable，说明输入光标已定位且笔记可编辑', { deepThink: true });
  }, { timeout: 1200000, tags: ['1676341', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
