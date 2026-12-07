/**
 * 用例 PMSID: 1676393
 * 用例标题: 编辑区支持delete键删除编辑光标后面的文本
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

describe('1676393-编辑区支持delete键删除编辑光标后面的文本', () => {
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

  test('1676393-编辑区支持delete键删除编辑光标后面的文本', async ({ device, agent, system }) => {
    // 前置: 新建记事本与文本笔记，输入文本后 Home 把光标移到行首（光标后有字符）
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
    await device.pressKey('Home');
    await new Promise(resolve => setTimeout(resolve, 800));
    console.log('前置完成: 正文真值 ABCDEFGHIJ，光标已移到行首');

    // 步骤1(单次): 按 Delete -- 预期: 删除编辑光标后面一个字符
    console.log('步骤1: 单次按 Delete，删除光标后一个字符');
    await device.pressKey('Delete');
    await new Promise(resolve => setTimeout(resolve, 3000));
    text = await readNoteText(system);
    if (text !== 'BCDEFGHIJ') {
      throw new Error(`单次 Delete 后正文真值为“${text}”，预期“BCDEFGHIJ”（应只删除光标后的 1 个字符）`);
    }
    await agent.aiAssert('右侧正文编辑区中显示的文本不再以字母 A 开头，文本长度明显减少');
    console.log('步骤1 断言通过: 单次 Delete 精确删除光标后一个字符（真值 BCDEFGHIJ）');

    // 步骤1(长按): 长按 Delete -- 预期: 连续删除
    console.log('步骤1: 长按 Delete 2.5s，连续删除');
    await device.keyDown('Delete');
    await new Promise(resolve => setTimeout(resolve, 2500));
    await device.keyUp('Delete');
    await new Promise(resolve => setTimeout(resolve, 3000));
    text = await readNoteText(system);
    if (text.length > 5) {
      throw new Error(`长按 Delete 后正文真值为“${text}”（${text.length} 个字符），未发生连续删除`);
    }
    await agent.aiAssert('右侧正文编辑区中的文本已被连续删除，剩余内容很少或已为空');
    console.log(`步骤1 断言通过: 长按 Delete 连续删除生效（真值剩余“${text}”）`);
  }, { timeout: 1200000, tags: ['1676393', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
