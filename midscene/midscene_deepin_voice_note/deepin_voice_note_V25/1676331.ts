/**
 * 用例 PMSID: 1676331
 * 用例标题: V25-语音记事本 鼠标点击选中任意笔记，按住shift键，点击笔记列表其他笔记，松开shift键
 * 生成时间: 2026-11-19
 * 用例编写人: UT006487(王薇)
 */

describe('1676331-V25-语音记事本 鼠标点击选中任意笔记，按住shift键，点击笔记列表其他笔记，松开shift键', () => {
  // 前置1：清理残留进程与应用数据，保证每次从空数据开始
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

  test('1676331-V25-语音记事本 鼠标点击选中任意笔记，按住shift键，点击笔记列表其他笔记，松开shift键', async ({ agent, device }) => {
    // 前置：新建记事本1并准备4条笔记，用于验证起止范围选择
    console.log('前置: 新建记事本1及4条笔记');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('右侧文本区域');
    await device.typeText('shift范围选择文本0', true);
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiTap('左侧笔记列表区域');
    for (let i = 1; i <= 3; i++) {
      await agent.aiTap('顶部栏中有加号的新建笔记按钮');
      await new Promise(resolve => setTimeout(resolve, 2500));
      await agent.aiTap('右侧文本区域');
      await device.typeText(`shift范围选择文本${i}`, true);
      await new Promise(resolve => setTimeout(resolve, 1200));
      await agent.aiTap('左侧笔记列表区域');
      await new Promise(resolve => setTimeout(resolve, 1500));
    }

    // 步骤1: 鼠标点击选中任意笔记 -- 预期该笔记被选中且颜色发生变化
    console.log('步骤1: 点击选中第一条笔记');
    await agent.aiTap('笔记列表中第一条笔记');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiAssert('笔记列表中第一条笔记处于选中高亮状态，显示颜色发生变化');
    console.log('步骤1 断言通过: 第一条笔记已选中');

    // 步骤2: 按住shift键，点击笔记列表其他笔记 -- 预期其他笔记也被选中（起止之间全部选中）
    console.log('步骤2: 按住Shift点击第三条笔记');
    await device.keyDown('Shift');
    await agent.aiTap('笔记列表中第三条笔记');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('笔记列表中存在三条笔记处于选中高亮状态');
    await agent.aiAssert('右侧详情区域显示“已选择3个笔记”');
    console.log('步骤2 断言通过: 起止之间3条笔记均被选中');

    // 步骤3: 松开shift键 -- 预期原焦点位笔记与本次点击笔记及二者之间笔记均保持选中
    console.log('步骤3: 松开Shift键');
    await device.keyUp('Shift');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('笔记列表中三条笔记仍然处于选中高亮状态');
    await agent.aiAssert('右侧详情区域仍显示“已选择3个笔记”');
    await agent.aiAssert('笔记列表中第四条笔记未处于选中高亮状态');
    console.log('步骤3 断言通过: 松开shift键后选中范围保持不变');
  }, { timeout: 1200000, tags: ['1676331', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
