/**
 * 用例 PMSID: 1676333
 * 用例标题: V25 语音记事本- 多选状态下，按住ctrl键，点击已选中的任意笔记取消选中
 * 生成时间: 2026-11-19
 * 用例编写人: UT006487(王薇)
 */

describe('1676333-V25 语音记事本- 多选状态下，按住ctrl键，点击已选中的任意笔记取消选中', () => {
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
    await uos.maximizeWindow();
  });

  test('1676333-V25 语音记事本- 多选状态下，按住ctrl键，点击已选中的任意笔记取消选中', async ({ agent, device, uos }) => {
    // 前置：新建记事本1并准备3条笔记，用于构造多选状态
    console.log('前置: 新建记事本1及3条笔记');
    await agent.aiWaitFor('新建记事本按钮');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('右侧文本区域');
    await device.typeText('ctrl取消选中文本0', true);
    await agent.aiWaitFor('ctrl取消选中文本0');
    await agent.aiTap('左侧笔记列表区域');
    for (let i = 1; i <= 2; i++) {
      await agent.aiTap('顶部栏中有加号的新建笔记按钮');
      await agent.aiWaitFor(`未命名文本${i + 1}`);
      await agent.aiTap('右侧文本区域');
      await device.typeText(`ctrl取消选中文本${i}`, true);
      await agent.aiWaitFor(`ctrl取消选中文本${i}`);
      await agent.aiTap('左侧笔记列表区域');
    }
    await agent.aiAssert('笔记列表中包含未命名文本1、未命名文本2、未命名文本3三条笔记');

    // 步骤1: 鼠标点击选中任意笔记 -- 预期选中笔记颜色显示变化
    console.log('步骤1: 点击选中未命名文本1');
    await agent.aiTap('笔记列表中标题为“未命名文本1”的笔记');
    await agent.aiAssert('笔记列表中“未命名文本1”处于选中高亮状态，显示颜色发生变化');
    await agent.logScreenshot('步骤1-选中任意笔记');

    // 步骤2: 按住Ctrl键，点击笔记列表其他笔记 -- 预期其他笔记显示选中
    console.log('步骤2: 按住Ctrl点击未命名文本3');
    await device.keyDown('Control');
    await agent.aiTap('笔记列表中标题为“未命名文本3”的笔记');
    await agent.aiAssert('笔记列表中“未命名文本1”和“未命名文本3”均处于选中高亮状态');
    await agent.aiAssert('右侧详情区域显示“已选择2个笔记”');

    // 步骤3: 重复步骤2 -- 预期再次点击的其他笔记也被选中，形成多选状态
    console.log('步骤3: 继续按住Ctrl点击未命名文本2');
    await agent.aiTap('笔记列表中标题为“未命名文本2”的笔记');
    await agent.aiAssert('笔记列表中三条笔记均处于选中高亮状态');
    await agent.aiAssert('右侧详情区域显示“已选择3个笔记”');
    await agent.logScreenshot('步骤3-构造出三条笔记多选状态');

    // 步骤4: 按住Ctrl键，点击已选中的笔记 -- 预期选中的笔记取消选中
    console.log('步骤4: 按住Ctrl再次点击已选中的未命名文本2');
    await agent.aiTap('笔记列表中标题为“未命名文本2”的笔记');
    await device.keyUp('Control');
    await agent.aiAssert('笔记列表中“未命名文本2”已取消选中高亮状态');
    await agent.aiAssert('笔记列表中“未命名文本1”和“未命名文本3”仍处于选中高亮状态');
    await agent.aiAssert('右侧详情区域显示“已选择2个笔记”');
    await agent.logScreenshot('步骤4-Ctrl点击已选笔记后取消选中');
  }, { timeout: 1200000, tags: ['1676333', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
