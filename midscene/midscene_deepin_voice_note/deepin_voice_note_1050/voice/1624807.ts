/**
 * 用例 PMSID: 1624807
 * 用例标题: 删除语音笔记
 * 生成时间: 2026-11-19
 * 用例编写人: UT006487(王薇)
 */

// 语音记事本正文真值库：tiptap JSON 中的 voiceBlock 节点即语音笔记
const NOTE_DB = '$HOME/.local/share/deepin/deepin-voice-note/deepin-voice-note1.0.db';
const VOICE_TOKEN = '"type":"voiceBlock"';

describe('1624807-删除语音笔记', () => {
  // 前置1：清理残留进程与应用数据，保证每次从空数据开始
  beforeAll(async ({ system, uos }) => {
    console.log('1. beforeAll: 清理环境');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await uos.showDesktop();
  });

  // 前置2：打开语音记事本并最大化
  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 打开语音记事本');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await uos.maximizeWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1624807-删除语音笔记', async ({ agent, device, system }) => {
    // 前置：新建记事本并录制一条语音笔记（未进行语音转文字）
    console.log('前置: 新建记事本并录制语音笔记');
    await agent.aiWaitFor('新建记事本按钮');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('顶部栏中图片按钮旁边的的录音按钮', { deepThink: true });
    await agent.aiWaitFor('录音开始');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiTap('右侧文本区域下方的圆点状的停止按钮');
    await agent.aiWaitFor('右侧编辑区中显示录音条目和时长');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiAssert('笔记列表中存在一条笔记，右侧编辑区中显示一条带播放按钮和时长的录音条目');

    // 前置真值校验：voiceBlock 存在且 text 为空，确认未进行语音转文字
    const metaRes = await system.exec(`sqlite3 "${NOTE_DB}" "select meta_data from vnote_items_tbl order by note_id desc limit 1;"`);
    const meta = (((metaRes && metaRes.stdout) || '') + '');
    if (!meta.includes(VOICE_TOKEN)) {
      throw new Error(`前置失败：正文真值中未找到 voiceBlock，meta_data=${meta.slice(0, 300)}`);
    }
    if (/"text":"[^"]+"/.test(meta)) {
      throw new Error('前置失败：语音笔记已进行语音转文字（voiceBlock 的 text 非空）');
    }
    console.log('前置完成: 已生成未转文字的语音笔记');

    // 步骤1: 右键语音笔记，删除 -- 预期: 删除语音笔记无提示
    console.log('步骤1: 右键语音笔记选择删除');
    await agent.aiRightClick('语音条目');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiWaitFor('右键菜单中的“删除”选项');
    await agent.aiTap('右键菜单中的“删除”选项');
    await new Promise(resolve => setTimeout(resolve, 2000));
    if (await agent.aiBoolean('出现了删除语音条目的确认提示框')) {
      throw new Error('步骤1失败：右键删除语音条目时出现了删除确认提示框，与用例预期“删除语音条目无提示”不符');
    }
    await agent.aiAssert('内容编辑区中不存在语音条目');
    await agent.aiAssert('界面没有出现删除失败的报错提示');
    const dbAfterStep1 = await system.exec(`sqlite3 "${NOTE_DB}" "select meta_data from vnote_items_tbl;"`);
    if (((((dbAfterStep1 && dbAfterStep1.stdout) || '') + '').includes(VOICE_TOKEN))) {
      throw new Error('步骤1删除后数据库真值中仍存在 voiceBlock，语音笔记未真正删除');
    }
    console.log('✅ 步骤1 断言通过: 右键删除语音笔记成功，无报错提示');

    // 步骤2: 选中语音笔记，按 Delete -- 预期: 删除语音笔记无提示
    console.log('步骤2: 重新录制语音笔记并选中按 Delete');
    if (await agent.aiBoolean('顶部栏中有加号的新建笔记按钮')) {
      await agent.aiTap('顶部栏中有加号的新建笔记按钮');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    await agent.aiTap('顶部栏中图片按钮旁边的的录音按钮', { deepThink: true });
    await agent.aiWaitFor('录音开始');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiTap('右侧文本区域下方的圆点状的停止按钮');
    await agent.aiWaitFor('右侧编辑区中显示录音条目和时长');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiAssert('笔记列表中存在一条笔记，右侧编辑区中显示一条带播放按钮和时长的录音条目');

    await agent.aiTap('语音条目');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await device.pressKey('Delete');
    await new Promise(resolve => setTimeout(resolve, 2000));
    if (await agent.aiBoolean('出现了删除语音条目的确认提示框')) {
      throw new Error('步骤2失败：选中语音条目按 Delete 时出现了删除确认提示框，与用例预期“删除语音条目无提示”不符');
    }
    await agent.aiAssert('内容编辑区中不存在语音条目');
    await agent.aiAssert('界面没有出现删除失败的报错提示');
    const dbAfterStep2 = await system.exec(`sqlite3 "${NOTE_DB}" "select meta_data from vnote_items_tbl;"`);
    if (((((dbAfterStep2 && dbAfterStep2.stdout) || '') + '').includes(VOICE_TOKEN))) {
      throw new Error('步骤2删除后数据库真值中仍存在 voiceBlock，语音笔记未真正删除');
    }
    console.log('✅ 步骤2 断言通过: 选中语音条目按 Delete 删除成功，无报错提示');
  }, { timeout: 1200000, tags: ['1624807', 'level1', 'voice', 'DITT', 'wangwei'] });

  // 后置1：关闭应用并清空应用数据
  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 关闭应用并清理数据');
    await device.releaseAllKeys();
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
  });

  // 后置2：回到桌面
  afterAll(async ({ uos }) => {
    console.log('5. afterAll: 回到桌面');
    await uos.showDesktop();
  });
});
