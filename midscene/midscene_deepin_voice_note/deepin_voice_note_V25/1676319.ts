/**
 * 用例 PMSID: 1676319
 * 用例标题: V25 -语音记事本 多选状态下，点击详情页“删除”按钮
 * 生成时间: 2026-11-18
 * 用例编写人: UT006487(王薇)
 */

describe('1676319-V25 语音记事本 多选状态下，点击详情页“删除”按钮', () => {
  // 前置1：清理环境（残留进程、应用数据），保证每次执行从空数据开始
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

  test('1676319-V25 语音记事本 多选状态下，点击详情页“删除”按钮', async ({ agent, device, system }) => {
    // 前置：新建记事本并准备3条笔记，供多选删除
    console.log('前置: 新建记事本及3条笔记');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('右侧文本区域');
    await device.typeText('多选删除文本0', true);
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiTap('左侧笔记列表区域');
    for (let i = 1; i <= 2; i++) {
      await agent.aiTap('顶部栏中有加号的新建笔记按钮');
      await new Promise(resolve => setTimeout(resolve, 2500));
      await agent.aiTap('右侧文本区域');
      await device.typeText(`多选删除文本${i}`, true);
      await new Promise(resolve => setTimeout(resolve, 1200));
      await agent.aiTap('左侧笔记列表区域');
      await new Promise(resolve => setTimeout(resolve, 1500));
    }

    // 步骤1: 通过Ctrl键/Shift键同时选中多个笔记 -- 预期选中笔记显示变化
    console.log('步骤1: Ctrl 多选3条笔记');
    await agent.aiTap('笔记列表中第一条笔记');
    await device.keyDown('Ctrl');
    await agent.aiTap('笔记列表中第二条笔记');
    await agent.aiTap('笔记列表中第三条笔记');
    await device.keyUp('Ctrl');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('笔记列表中三条笔记均处于选中高亮状态');
    await agent.aiAssert('右侧详情区域显示“已选择3个笔记”');
    console.log('步骤1 断言通过: 3条笔记已多选');

    // 步骤2: 点击详情页“删除” -- 预期弹出“您是否要删除选中的？条记录”对话框
    console.log('步骤2: 点击详情页删除按钮');
    await agent.aiTap('右侧详情页面操作按钮组中最右侧的删除按钮');
    await new Promise(resolve => setTimeout(resolve, 2500));
    await agent.aiWaitFor('确认删除笔记的对话框');
    await agent.aiAssert('对话框显示“您确定要删除选中的3条笔记吗？”');
    await agent.aiAssert('对话框中有“取消”和红色的“删除”按钮');
    console.log('步骤2 断言通过: 删除确认对话框文案与按钮符合预期');

    // 步骤3: 确认删除 -- 预期正常删除所有笔记无异常
    console.log('步骤3: 点击对话框中的删除按钮确认');
    await agent.aiTap('删除确认对话框中的红色“删除”按钮');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiAssert('左侧记事本1右侧显示的笔记数量为0');
    await agent.aiAssert('中间的笔记列表区域没有显示任何笔记条目（不再出现未命名文本）');

    // 真值校验：笔记列表中发现不到任何笔记节点
    const noteList = await agent.aiBoolean('中间的笔记列表区域是否完全没有笔记条目');
    if (!noteList) {
      throw new Error('删除失败：笔记列表中仍有笔记条目');
    }
    console.log('步骤3 断言通过: 3条笔记已全部删除');
  }, { timeout: 1200000, tags: ['1676319', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
