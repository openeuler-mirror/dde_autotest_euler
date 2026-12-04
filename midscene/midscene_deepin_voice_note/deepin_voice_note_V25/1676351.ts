/**
 * 用例 PMSID: 1676351
 * 用例标题: 按回车键完成重命名文本笔记
 * 生成时间: 2026-11-19
 * 用例编写人: UT006487(王薇)
 */

describe('1676351-按回车键完成重命名文本笔记', () => {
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

  test('1676351-按回车键完成重命名文本笔记', async ({ agent, device }) => {
    // 前置：新建记事本1并准备一条可重命名的文本笔记
    console.log('前置: 新建记事本1及1条文本笔记');
    await agent.aiWaitFor('新建记事本按钮');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('右侧文本区域');
    await device.typeText('回车重命名文本内容', true);
    await agent.aiWaitFor('回车重命名文本内容');
    await agent.aiTap('左侧笔记列表区域');
    await agent.aiAssert('笔记列表中存在标题为“未命名文本1”的文本笔记');

    // 步骤1: 右键任意文本笔记，选择“重命名”，输入字符，按回车键 -- 预期成功重命名
    console.log('步骤1: 右键重命名并回车提交');
    await agent.aiRightClick('笔记列表中标题为“未命名文本1”的笔记');
    await agent.aiWaitFor('重命名');
    await agent.aiTap('右键菜单中的重命名选项');
    await agent.aiAssert('笔记列表中“未命名文本1”的标题进入可编辑的重命名输入状态');
    await device.typeText('回车重命名笔记1');
    await device.pressKey('Enter');
    await agent.aiWaitFor('回车重命名笔记1');
    await agent.aiAssert('笔记列表中原“未命名文本1”已成功重命名为“回车重命名笔记1”');
    await agent.logScreenshot('步骤1-右键重命名后回车提交成功');

    // 步骤2: 焦点在文本笔记，按F3，输入字符，按回车键 -- 预期当前焦点笔记进入重命名状态并可重命名
    console.log('步骤2: 焦点在笔记上按F3重命名并回车提交');
    await agent.aiTap('笔记列表中标题为“回车重命名笔记1”的笔记');
    await device.pressKey('F3');
    await agent.aiAssert('笔记列表中“回车重命名笔记1”的标题进入可编辑的重命名输入状态');
    await device.typeText('回车重命名笔记2');
    await device.pressKey('Enter');
    await agent.aiWaitFor('回车重命名笔记2');
    await agent.aiAssert('笔记列表中原“回车重命名笔记1”已成功重命名为“回车重命名笔记2”');
    await agent.logScreenshot('步骤2-F3重命名后回车提交成功');

    // 步骤3: 鼠标左键双击文本笔记，输入字符，按回车键 -- 预期当前双击笔记进入重命名状态并可重命名
    console.log('步骤3: 双击笔记重命名并回车提交');
    await agent.aiDoubleClick('笔记列表中标题为“回车重命名笔记2”的笔记');
    await agent.aiAssert('笔记列表中“回车重命名笔记2”的标题进入可编辑的重命名输入状态');
    await device.typeText('回车重命名笔记3');
    await device.pressKey('Enter');
    await agent.aiWaitFor('回车重命名笔记3');
    await agent.aiAssert('笔记列表中原“回车重命名笔记2”已成功重命名为“回车重命名笔记3”');
    await agent.logScreenshot('步骤3-双击重命名后回车提交成功');
  }, { timeout: 1200000, tags: ['1676351', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
