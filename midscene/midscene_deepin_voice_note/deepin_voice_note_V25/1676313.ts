/**
 * 用例 PMSID: 1676313
 * 用例标题: V25 语音记事本-多选状态下，右键菜单“保存为HTML”
 * 生成时间: 2026-11-18
 * 用例编写人: UT006487(王薇)
 */

describe('1676313-V25 语音记事本-多选状态下，右键菜单“保存为HTML”', () => {
  // 前置1：清理环境（残留进程、应用数据、历史导出文件），保证每次执行从空数据开始
  beforeAll(async ({ system }) => {
    console.log('1. beforeAll: 清理环境');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec('kill -TERM $(pidof dde-file-dialog) 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await system.exec('rm -f ~/Desktop/未命名文本*.html');
  });

  // 前置2：打开语音记事本并全屏
  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 打开语音记事本');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await uos.maximizeWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1676313-V25 语音记事本-多选状态下，右键菜单“保存为HTML”', async ({ agent, device, system }) => {
    // 前置：新建记事本并保证有3条带文本内容的笔记（对应前置条件“笔记不为空”）
    console.log('前置: 新建记事本及3条文本笔记');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('右侧文本区域');
    await device.typeText('多选保存HTML文本0', true);
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiTap('左侧笔记列表区域');
    for (let i = 1; i <= 2; i++) {
      await agent.aiTap('顶部栏中有加号的新建笔记按钮');
      await new Promise(resolve => setTimeout(resolve, 2500));
      await agent.aiTap('右侧文本区域');
      await device.typeText(`多选保存HTML文本${i}`, true);
      await new Promise(resolve => setTimeout(resolve, 1200));
      await agent.aiTap('左侧笔记列表区域');
      await new Promise(resolve => setTimeout(resolve, 1500));
    }

    // 步骤1: 通过Ctrl键同时选中多个笔记 -- 预期多个笔记被选中且显示变化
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

    // 步骤2: 右键 -> 保存笔记 -> 保存为HTML -- 预期弹出保存对话框选择保存地和保存的名字
    console.log('步骤2: 右键菜单选择保存笔记-保存为HTML');
    await agent.aiRightClick('笔记列表中第一条笔记');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiWaitFor('右键菜单中的“保存笔记”选项');
    await agent.aiHover('右键菜单中的“保存笔记”选项');
    await new Promise(resolve => setTimeout(resolve, 1800));
    await agent.aiWaitFor('子菜单中的“保存为HTML”选项');
    await agent.aiTap('子菜单中的“保存为HTML”选项');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await agent.aiAssert('弹出了文件对话框，底部有格式下拉框、“取消”和“打开”按钮');
    console.log('步骤2 断言通过: 已弹出保存对话框');

    // 步骤3: 选择桌面作为保存位置并保存 -- 预期正常保存所有笔记内容无异常
    console.log('步骤3: 选择桌面并保存');
    const onDesktop = await agent.aiBoolean('文件对话框当前是否位于桌面目录');
    if (!onDesktop) {
      await agent.aiTap('文件对话框左侧的“桌面”');
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    await agent.aiTap('文件对话框右下角的“打开”按钮');
    await new Promise(resolve => setTimeout(resolve, 6000));
    await agent.aiAssert('文件保存对话框已经关闭，界面回到语音记事本');

    // 真值校验：3条笔记各自导出为HTML，内容为完整HTML文档且包含笔记正文
    const expected = ['多选保存HTML文本0', '多选保存HTML文本1', '多选保存HTML文本2'];
    let mergedText = '';
    for (const index of [1, 2, 3]) {
      const size = await system.exec(`stat -c %s "$HOME/Desktop/未命名文本${index}.html" 2>/dev/null`);
      const sizeText = (((size && size.stdout) || '') + '').trim();
      if (!sizeText || Number(sizeText) <= 0) {
        throw new Error(`保存失败：桌面未生成非空的 未命名文本${index}.html`);
      }
      const head = await system.exec(`head -c 200 "$HOME/Desktop/未命名文本${index}.html" 2>/dev/null`);
      const headText = (((head && head.stdout) || '') + '');
      if (!headText.includes('<!DOCTYPE html>')) {
        throw new Error(`HTML格式错误：未命名文本${index}.html 不是完整HTML文档`);
      }
      const body = await system.exec(`cat "$HOME/Desktop/未命名文本${index}.html" 2>/dev/null`);
      mergedText += (((body && body.stdout) || '') + '');
    }
    for (const word of expected) {
      if (!mergedText.includes(word)) {
        throw new Error(`HTML内容缺失：未找到文本“${word}”`);
      }
    }
    console.log('步骤3 断言通过: 3条笔记已按HTML格式保存到桌面');
  }, { timeout: 1200000, tags: ['1676313', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

  // 后置1：关闭应用、清理应用数据与本次导出文件
  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 关闭应用并清理数据');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await system.exec('kill -TERM $(pidof dde-file-dialog) 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await system.exec('rm -f ~/Desktop/未命名文本*.html');
    await device.releaseAllKeys();
  });

  // 后置2：回到桌面
  afterAll(async ({ uos }) => {
    console.log('5. afterAll: 回到桌面');
    await uos.showDesktop();
  });
});
