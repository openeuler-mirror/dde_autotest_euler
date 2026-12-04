/**
 * 用例 PMSID: 1676211
 * 用例标题: Ctrl+Z撤销和Ctrl+Shift+Z重做功能验证---保存/删除录音
 * 生成时间: 2026-11-18
 * 用例编写人: UT006487(王薇)
 */

// 语音记事本正文真值库：tiptap JSON 中的 voiceBlock 节点即录音/语音笔记
const NOTE_DB = '$HOME/.local/share/deepin/deepin-voice-note/deepin-voice-note1.0.db';
const VOICE_TOKEN = '"type":"voiceBlock"';

// 读取最新一篇笔记的正文 JSON（用于把断言落到数据真值上，避免只靠视觉判断）
async function readLatestNoteMeta(system) {
  const res = await system.exec(`sqlite3 "${NOTE_DB}" "select meta_data from vnote_items_tbl order by note_id desc limit 1;"`);
  return (((res && res.stdout) || '') + '');
}

// 轮询等待数据库真值满足条件，超时抛错（录音落库有延迟）
async function waitDb(system, predicate, desc, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  let meta = '';
  while (Date.now() < deadline) {
    meta = await readLatestNoteMeta(system);
    if (predicate(meta)) {
      return meta;
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(`等待正文真值超时：${desc}；当前 meta_data=${meta.slice(0, 300)}`);
}

describe('1676211-Ctrl+Z撤销和Ctrl+Shift+Z重做功能验证---保存/删除录音', () => {
  // 前置1：清理环境（残留进程、应用数据），保证每次执行从空数据开始
  beforeAll(async ({ system }) => {
    console.log('1. beforeAll: 清理环境');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
  });

  // 前置2：打开记事本并全屏
  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 打开语音记事本');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await uos.maximizeWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1676211-Ctrl+Z撤销和Ctrl+Shift+Z重做功能验证---保存/删除录音', async ({ agent, device, system }) => {
    // 前置：新建记事本，保证有可编辑的正文编辑区
    console.log('前置: 新建记事本');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');

    // 步骤1: 录音并保存录音
    console.log('步骤1: 录音并保存录音');
    await agent.aiTap('顶部栏中图片按钮旁边的的录音按钮', { deepThink: true });
    await agent.aiWaitFor('录音开始');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiTap('右侧文本区域下方的圆点状的停止按钮');
    await agent.aiWaitFor('正文编辑区中有一条录音');
    await waitDb(system, meta => meta.includes(VOICE_TOKEN), '录音保存后正文包含 voiceBlock');
    await agent.aiAssert('正文编辑区中显示了一条录音条目');
    console.log('步骤1 断言通过: 录音已保存到正文');

    // 步骤2: 按 Ctrl+Z -- 预期撤销保存录音这一次编辑
    console.log('步骤2: 按 Ctrl+Z 撤销保存录音');
    await agent.aiTap('正文编辑区中录音下方的空白区域');
    await new Promise(resolve => setTimeout(resolve, 800));
    await device.pressKey('ctrl+z');
    await waitDb(system, meta => !meta.includes(VOICE_TOKEN), '撤销后正文不再包含 voiceBlock');
    await agent.aiAssert('正文编辑区中不再显示录音条目');
    console.log('步骤2 断言通过: 保存录音已被撤销');

    // 步骤3: 按 Ctrl+Shift+Z -- 预期恢复被撤销的录音
    console.log('步骤3: 按 Ctrl+Shift+Z 重做');
    await device.pressKey('ctrl+shift+z');
    await waitDb(system, meta => meta.includes(VOICE_TOKEN), '重做后正文重新包含 voiceBlock');
    await agent.aiAssert('正文编辑区中重新显示录音条目');
    console.log('步骤3 断言通过: 录音已恢复');

    // 步骤4: 删除语音笔记（删除记事本内的录音块）
    console.log('步骤4: 右键录音选择删除');
    await agent.aiRightClick('正文编辑区中的录音条目');
    await agent.aiWaitFor('右键菜单');
    await agent.aiTap('右键菜单中的删除选项');
    await waitDb(system, meta => !meta.includes(VOICE_TOKEN), '删除录音后正文不再包含 voiceBlock');
    await agent.aiAssert('正文编辑区中不再显示录音条目');
    console.log('步骤4 断言通过: 语音笔记已删除');

    // 步骤5: 按 Ctrl+Z -- 预期撤销删除
    console.log('步骤5: 按 Ctrl+Z 撤销删除');
    await device.pressKey('ctrl+z');
    await waitDb(system, meta => meta.includes(VOICE_TOKEN), '撤销删除后正文重新包含 voiceBlock');
    await agent.aiAssert('正文编辑区中重新显示录音条目');
    console.log('步骤5 断言通过: 删除操作已被撤销');

    // 步骤6: 按 Ctrl+Shift+Z -- 预期重做删除
    console.log('步骤6: 按 Ctrl+Shift+Z 重做删除');
    await device.pressKey('ctrl+shift+z');
    await waitDb(system, meta => !meta.includes(VOICE_TOKEN), '重做删除后正文不再包含 voiceBlock');
    await agent.aiAssert('正文编辑区中不再显示录音条目');
    console.log('步骤6 断言通过: 删除操作已重做');
  }, { timeout: 1200000, tags: ['1676211', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  // 后置1：关闭应用并清空应用数据，保证下次执行环境干净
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
