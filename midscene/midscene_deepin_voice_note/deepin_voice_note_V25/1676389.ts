/**
 * 用例 PMSID: 1676389
 * 用例标题: 编辑光标前面有文本，每按一下backspace，删除编辑光标前面一个字符，长按连续删除
 * 生成时间: 2026-11-17
 * 用例编写人: UT006487(王薇)
 */

const NOTE_DB = '$HOME/.local/share/deepin/deepin-voice-note/deepin-voice-note1.0.db';

// 读取最新一条笔记的正文真值（tiptap JSON 中的 text 节点）
async function readNoteText(system) {
  const res = await system.exec(`sqlite3 "${NOTE_DB}" "select meta_data from vnote_items_tbl order by note_id desc limit 1;"`);
  const raw = (((res && res.stdout) || '') + '');
  const re = /"text":"((?:[^"\\]|\\.)*)"/g;
  let text = '';
  let match = re.exec(raw);
  while (match !== null) {
    text += match[1].replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    match = re.exec(raw);
  }
  return text;
}

describe('1676389-编辑光标前面有文本，每按一下backspace，删除编辑光标前面一个字符，长按连续删除', () => {
  beforeAll(async ({ uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await uos.showDesktop();
  });

  beforeEach(async ({ agent, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.openApp('语音记事本');
    await agent.aiWaitFor('新建记事本按钮', { timeoutMs: 30000 });
    await uos.maximizeWindow();
  });

  test('1676389-编辑光标前面有文本，每按一下backspace，删除编辑光标前面一个字符，长按连续删除', async ({ device, agent, system }) => {
    // 前置: 新建记事本与文本笔记，在正文编辑区输入文本（光标停在末尾）
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('顶部栏中有加号的新建笔记按钮', { deepThink: true });
    await agent.aiWaitFor('未命名文本1');
    await agent.aiTap('右侧正文编辑区', { deepThink: true });
    await device.typeText('ABCDEFGHIJ', false);
    await new Promise(resolve => setTimeout(resolve, 3000));
    let text = await readNoteText(system);
    if (text !== 'ABCDEFGHIJ') {
      console.log(`[前置] 首次输入后正文真值为“${text}”，重新全选输入一次`);
      await agent.aiTap('右侧正文编辑区', { deepThink: true });
      await device.pressKey('ctrl+a');
      await new Promise(resolve => setTimeout(resolve, 300));
      await device.typeText('ABCDEFGHIJ', false);
      await new Promise(resolve => setTimeout(resolve, 3000));
      text = await readNoteText(system);
    }
    if (text !== 'ABCDEFGHIJ') {
      throw new Error(`前置失败: 正文真值为“${text}”，预期“ABCDEFGHIJ”`);
    }
    console.log('前置完成: 正文真值 ABCDEFGHIJ，光标位于文本末尾');

    // 步骤1(单次): 按 backspace -- 预期: 删除编辑光标前面一个字符
    console.log('步骤1: 单次按 backspace，删除光标前一个字符');
    await device.pressKey('Backspace');
    await new Promise(resolve => setTimeout(resolve, 3000));
    text = await readNoteText(system);
    if (text !== 'ABCDEFGHI') {
      throw new Error(`单次 backspace 后正文真值为“${text}”，预期“ABCDEFGHI”（应只删除 1 个字符）`);
    }
    await agent.aiAssert('右侧正文编辑区中显示的文本不再以字母 J 结尾，文本长度明显减少');
    console.log('步骤1 断言通过: 单次 backspace 精确删除光标前一个字符（真值 ABCDEFGHI）');

    // 步骤1(长按): 长按 backspace -- 预期: 连续删除
    console.log('步骤1: 长按 backspace 2.5s，连续删除');
    await device.keyDown('Backspace');
    await new Promise(resolve => setTimeout(resolve, 2500));
    await device.keyUp('Backspace');
    await new Promise(resolve => setTimeout(resolve, 3000));
    text = await readNoteText(system);
    if (text.length > 5) {
      throw new Error(`长按 backspace 后正文真值为“${text}”（${text.length} 个字符），未发生连续删除`);
    }
    await agent.aiAssert('右侧正文编辑区中的文本已被连续删除，剩余内容很少或已为空');
    console.log(`步骤1 断言通过: 长按 backspace 连续删除生效（真值剩余“${text}”）`);
  }, { timeout: 1200000, tags: ['1676389', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  afterEach(async ({ device, system, uos }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await uos.showDesktop();
  });

  afterAll(async ({ uos, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await uos.showDesktop();
  });
});
