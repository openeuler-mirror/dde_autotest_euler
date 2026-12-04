/**
 * 用例 PMSID: 1676349
 * 用例标题: 删除文本笔记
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

describe('1676349-删除文本笔记', () => {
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

  test('1676349-删除文本笔记', async ({ device, agent, uos }) => {
    // 准备：新建记事本与文本笔记
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('顶部栏中有加号的新建笔记按钮');
    await agent.aiWaitFor('未命名文本1');

    // 步骤1: 右键笔记列表任一文本笔记，选择删除
    console.log('步骤1: 右键文本笔记选择删除，弹出确认框');
    await agent.aiRightClick('记事本1下方笔记列表中的“未命名文本1”');
    await agent.aiWaitFor('删除');
    await agent.aiTap('右键菜单中的“删除”选项');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('出现删除文本笔记的确认提示框', { deepThink: true });

    // 步骤2: 点击弹窗X按钮，取消删除
    console.log('步骤2: 点击弹窗X关闭，取消删除');
    await agent.aiTap('删除确认提示框右上角的关闭按钮X', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('删除确认提示框已关闭，笔记列表中仍然显示“未命名文本1”', { deepThink: true });

    // 步骤3: 重复步骤1,点击弹窗“取消”按钮
    console.log('步骤3: 再次删除并点击取消');
    await agent.aiRightClick('记事本1下方笔记列表中的“未命名文本1”');
    await agent.aiWaitFor('删除');
    await agent.aiTap('右键菜单中的“删除”选项');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('出现删除文本笔记的确认提示框', { deepThink: true });
    await agent.aiTap('删除确认提示框中的“取消”按钮');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('删除确认提示框已关闭，笔记列表中仍然显示“未命名文本1”', { deepThink: true });

    // 步骤4: 重复步骤1,点击弹窗“确定”按钮（该版本确认框按钮文案为“删除”）
    console.log('步骤4: 再次删除并点击弹窗中的删除按钮');
    await agent.aiRightClick('记事本1下方笔记列表中的“未命名文本1”');
    await agent.aiWaitFor('删除');
    await agent.aiTap('右键菜单中的“删除”选项');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('出现删除文本笔记的确认提示框', { deepThink: true });
    await agent.aiTap('删除确认提示框中的“删除”按钮');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('笔记列表中不再显示“未命名文本1”', { deepThink: true });

    // 步骤5: 焦点在文本笔记，按Delete键，可删除和取消删除
    console.log('步骤5: 清理残留笔记后按Delete键，验证删除与取消');
    // 前置整理：清空步骤1~4可能产生的其他笔记，保证步骤5中只有一条笔记，删除结果可唯一判定
    for (let i = 0; i < 5; i++) {
      const empty = await agent.aiBoolean('中间的笔记列表中没有显示任何文本笔记');
      if (empty) break;
      await agent.aiRightClick('中间的笔记列表中的任意一条文本笔记');
      await agent.aiWaitFor('删除');
      await agent.aiTap('右键菜单中的“删除”选项');
      await agent.aiWaitFor('删除确认提示框中的“删除”按钮');
      await agent.aiTap('删除确认提示框中的“删除”按钮');
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
    await agent.aiWaitFor('中间的笔记列表中没有显示任何文本笔记');

    await agent.aiTap('顶部栏中有加号的新建笔记按钮');
    await agent.aiWaitFor('请输入正文');
    await focusNoteList(agent);
    await device.pressKey('Delete');
    await agent.aiWaitFor('出现文本笔记删除确认提示窗口');
    await agent.aiTap('删除确认提示框中的“取消”按钮');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('删除确认提示窗口已关闭，笔记列表中仍然存在该文本笔记', { deepThink: true });

    await focusNoteList(agent);
    await device.pressKey('Delete');
    await agent.aiWaitFor('出现文本笔记删除确认提示窗口');
    await agent.aiTap('删除确认提示框中的“删除”按钮');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('笔记列表中没有任何文本笔记', { deepThink: true });
  }, { timeout: 1200000, tags: ['1676349', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
