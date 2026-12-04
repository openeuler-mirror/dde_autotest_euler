/**
 * 用例 PMSID: 1676317
 * 用例标题: V25 语音记事本-多选状态下，右键菜单“移动”
 * 生成时间: 2026-11-18
 * 用例编写人: UT006487(王薇)
 */

describe('1676317-V25 语音记事本-多选状态下，右键菜单“移动”', () => {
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

  test('1676317-V25 语音记事本-多选状态下，右键菜单“移动”', async ({ agent, device, system }) => {
    // 前置：新建两个记事本，在记事本1下准备3条笔记，供移动到记事本2
    console.log('前置: 新建记事本1、记事本2及3条笔记');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本2');
    await agent.aiTap('记事本1');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiTap('右侧文本区域');
    await device.typeText('多选移动文本0', true);
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiTap('左侧笔记列表区域');
    for (let i = 1; i <= 2; i++) {
      await agent.aiTap('顶部栏中有加号的新建笔记按钮');
      await new Promise(resolve => setTimeout(resolve, 2500));
      await agent.aiTap('右侧文本区域');
      await device.typeText(`多选移动文本${i}`, true);
      await new Promise(resolve => setTimeout(resolve, 1200));
      await agent.aiTap('左侧笔记列表区域');
      await new Promise(resolve => setTimeout(resolve, 1500));
    }

    // 步骤1: 通过Ctrl键/Shift键同时选中多个笔记 -- 预期被选中笔记显示颜色变化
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

    // 步骤2: 右键 -> 移动 -- 预期显示移动笔记对话框
    console.log('步骤2: 右键菜单选择移动');
    await agent.aiRightClick('笔记列表中第一条笔记');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiWaitFor('右键菜单中的“移动”选项');
    await agent.aiTap('右键菜单中的“移动”选项');
    await new Promise(resolve => setTimeout(resolve, 2500));
    await agent.aiWaitFor('移动笔记对话框');
    await agent.aiAssert('移动笔记对话框显示“移动 3 个笔记到：”');
    await agent.aiAssert('移动笔记对话框中列出“记事本2”');
    console.log('步骤2 断言通过: 移动笔记对话框正常弹出');

    // 步骤3: 选择记事本并确定移动 -- 预期所有选中笔记正常移动到指定记事本
    console.log('步骤3: 选择记事本2并确定');
    await agent.aiTap('移动笔记对话框中的记事本2');
    await new Promise(resolve => setTimeout(resolve, 800));
    await agent.aiTap('移动笔记对话框底部的确定按钮');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiAssert('移动笔记对话框已经关闭');
    await agent.aiAssert('左侧记事本1右侧显示的笔记数量为0');
    await agent.aiAssert('左侧记事本2右侧显示的笔记数量为4');

    // 真值校验：切换到记事本2，被移动的笔记确实在新记事本下
    await agent.aiTap('记事本2');
    await new Promise(resolve => setTimeout(resolve, 1500));
    const moved = await agent.aiBoolean('记事本2的笔记列表中是否有“未命名文本2”和“未命名文本3”');
    if (!moved) {
      throw new Error('移动失败：记事本2下未找到被移动的笔记（未命名文本2/未命名文本3）');
    }
    await agent.aiAssert('记事本2的笔记列表中包含被移动的笔记“未命名文本2”和“未命名文本3”');
    console.log('步骤3 断言通过: 3条笔记已全部移动到记事本2');
  }, { timeout: 1200000, tags: ['1676317', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
