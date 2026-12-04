/**
 * 用例 PMSID: 1676215
 * 用例标题: Ctrl+Z撤销和Ctrl+Shift+Z重做功能验证---文本编辑
 * 生成时间: 2026-11-18
 * 用例编写人: UT006487(王薇)
 */

// 语音记事本正文真值库：tiptap JSON 中的 text 节点即正文文本
const NOTE_DB = '$HOME/.local/share/deepin/deepin-voice-note/deepin-voice-note1.0.db';

// 读取指定笔记正文中的纯文本（按 text 节点顺序拼接）
async function readNoteText(system, noteId) {
  const res = await system.exec(`sqlite3 "${NOTE_DB}" "select meta_data from vnote_items_tbl where note_id=${noteId};"`);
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

async function maxNoteId(system) {
  const res = await system.exec(`sqlite3 "${NOTE_DB}" "select ifnull(max(note_id),0) from vnote_items_tbl;"`);
  return parseInt((((res && res.stdout) || '') + '').trim(), 10) || 0;
}

// 新建笔记并锁定其 note_id，避免读到上一篇笔记的真值造成误判
async function createNoteAndLockId(agent, system, prevId) {
  await agent.aiTap('页面中间的“新建记事本”按钮');
  await new Promise(resolve => setTimeout(resolve, 2500));
  const deadline = Date.now() + 20000;
  let id = await maxNoteId(system);
  while (id <= prevId && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    id = await maxNoteId(system);
  }
  if (id <= prevId) {
    throw new Error(`新建笔记失败：note_id 未从 ${prevId} 增长`);
  }
  await agent.aiTap('右侧正文编辑区', { deepThink: true });
  await new Promise(resolve => setTimeout(resolve, 800));
  return id;
}

// 轮询等待指定笔记的正文真值等于期望值
async function waitNoteText(system, noteId, expected, desc, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  let text = '';
  while (Date.now() < deadline) {
    text = await readNoteText(system, noteId);
    if (text === expected) {
      return text;
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(`等待正文真值超时：${desc}；实际为“${text}”，预期“${expected}”`);
}

describe('1676215-Ctrl+Z撤销和Ctrl+Shift+Z重做功能验证---文本编辑', () => {
  // 前置1：清理环境（残留进程、应用数据）
  beforeAll(async ({ system }) => {
    console.log('1. beforeAll: 清理环境');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
  });

  // 前置2：打开语音记事本并全屏
  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 打开语音记事本');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await uos.maximizeWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1676215-Ctrl+Z撤销和Ctrl+Shift+Z重做功能验证---文本编辑', async ({ agent, device, system }) => {
    let prevId = await maxNoteId(system);

    // ============ 子场景1：添加文字 ============
    console.log('子场景1: 添加文字，Ctrl+Z 撤销，Ctrl+Shift+Z 重做');
    let noteId = await createNoteAndLockId(agent, system, prevId);
    prevId = noteId;
    await device.typeText('ABCDE', false);
    await waitNoteText(system, noteId, 'ABCDE', '添加文字后正文真值为 ABCDE');
    await agent.aiAssert('正文编辑区中显示了文本 ABCDE');
    console.log('添加文字断言通过');

    await device.pressKey('ctrl+z');
    await waitNoteText(system, noteId, '', '撤销添加文字后正文真值为空');
    await agent.aiAssert('正文编辑区中的文本已被撤销，正文内容为空');
    console.log('Ctrl+Z 撤销添加文字断言通过');

    await device.pressKey('ctrl+shift+z');
    await waitNoteText(system, noteId, 'ABCDE', '重做后正文真值恢复为 ABCDE');
    await agent.aiAssert('正文编辑区中重新显示文本 ABCDE');
    console.log('Ctrl+Shift+Z 重做添加文字断言通过');

    // ============ 子场景2：删除文字 ============
    console.log('子场景2: 删除文字，Ctrl+Z 撤销，Ctrl+Shift+Z 重做');
    noteId = await createNoteAndLockId(agent, system, prevId);
    prevId = noteId;
    await device.typeText('ABCDE', false);
    await waitNoteText(system, noteId, 'ABCDE', '输入文字后正文真值为 ABCDE');
    await device.pressKey('ctrl+a');
    await new Promise(resolve => setTimeout(resolve, 800));
    await device.pressKey('Delete');
    await waitNoteText(system, noteId, '', '删除文字后正文真值为空');
    await agent.aiAssert('正文编辑区中的文字已被删除，正文内容为空');
    console.log('删除文字断言通过');

    await device.pressKey('ctrl+z');
    await waitNoteText(system, noteId, 'ABCDE', '撤销删除后正文真值恢复为 ABCDE');
    await agent.aiAssert('正文编辑区中重新显示文本 ABCDE');
    console.log('Ctrl+Z 撤销删除文字断言通过');

    await device.pressKey('ctrl+shift+z');
    await waitNoteText(system, noteId, '', '重做删除后正文真值为空');
    await agent.aiAssert('正文编辑区中的文字再次被删除，正文内容为空');
    console.log('Ctrl+Shift+Z 重做删除文字断言通过');

    // ============ 子场景3：剪切文字 ============
    console.log('子场景3: 剪切文字，Ctrl+Z 撤销，Ctrl+Shift+Z 重做');
    noteId = await createNoteAndLockId(agent, system, prevId);
    prevId = noteId;
    await device.typeText('ABCDE', false);
    await waitNoteText(system, noteId, 'ABCDE', '输入文字后正文真值为 ABCDE');
    await device.pressKey('ctrl+a');
    await new Promise(resolve => setTimeout(resolve, 800));
    await device.pressKey('ctrl+x');
    await waitNoteText(system, noteId, '', '剪切文字后正文真值为空');
    await agent.aiAssert('正文编辑区中的文字已被剪切，正文内容为空');
    console.log('剪切文字断言通过');

    await device.pressKey('ctrl+z');
    await waitNoteText(system, noteId, 'ABCDE', '撤销剪切后正文真值恢复为 ABCDE');
    await agent.aiAssert('正文编辑区中重新显示文本 ABCDE');
    console.log('Ctrl+Z 撤销剪切文字断言通过');

    await device.pressKey('ctrl+shift+z');
    await waitNoteText(system, noteId, '', '重做剪切后正文真值为空');
    await agent.aiAssert('正文编辑区中的文字再次被剪切，正文内容为空');
    console.log('Ctrl+Shift+Z 重做剪切文字断言通过');

    // ============ 子场景4：复制文字（复制后粘贴形成一次编辑） ============
    console.log('子场景4: 复制文字后粘贴，Ctrl+Z 撤销，Ctrl+Shift+Z 重做');
    noteId = await createNoteAndLockId(agent, system, prevId);
    prevId = noteId;
    await device.typeText('ABCDE', false);
    await waitNoteText(system, noteId, 'ABCDE', '输入文字后正文真值为 ABCDE');
    await device.pressKey('ctrl+a');
    await new Promise(resolve => setTimeout(resolve, 800));
    await device.pressKey('ctrl+c');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiTap('右侧正文编辑区的空白区域');
    await new Promise(resolve => setTimeout(resolve, 800));
    await device.pressKey('ctrl+v');
    await waitNoteText(system, noteId, 'ABCDEABCDE', '复制粘贴后正文真值为 ABCDEABCDE');
    await agent.aiAssert('正文编辑区中显示了复制粘贴后的文本 ABCDEABCDE');
    console.log('复制粘贴文字断言通过');

    await device.pressKey('ctrl+z');
    await waitNoteText(system, noteId, 'ABCDE', '撤销粘贴后正文真值恢复为 ABCDE');
    await agent.aiAssert('正文编辑区中恢复为文本 ABCDE');
    console.log('Ctrl+Z 撤销复制粘贴断言通过');

    await device.pressKey('ctrl+shift+z');
    await waitNoteText(system, noteId, 'ABCDEABCDE', '重做粘贴后正文真值为 ABCDEABCDE');
    await agent.aiAssert('正文编辑区中重新显示复制粘贴后的文本 ABCDEABCDE');
    console.log('Ctrl+Shift+Z 重做复制粘贴断言通过');
  }, { timeout: 1200000, tags: ['1676215', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  // 后置1：关闭应用并清空应用数据
  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 关闭应用并清理数据');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await device.releaseAllKeys();
  });

  // 后置2：回到桌面
  afterAll(async ({ uos }) => {
    console.log('5. afterAll: 回到桌面');
    await uos.showDesktop();
  });
});
