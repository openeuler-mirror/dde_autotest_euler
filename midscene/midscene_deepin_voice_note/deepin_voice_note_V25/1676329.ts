/**
 * 用例 PMSID: 1676329
 * 用例标题: V25 语音记事本-多选状态下，按住shift键，点击已选中的任意笔记，保持选择原焦点位笔记和本次点击的笔记及二者之间的全部笔记，不在此范围的已选笔记则取消选中
 * 生成时间: 2026-11-19
 * 用例编写人: UT006487(王薇)
 */

describe('1676329-V25 语音记事本-多选状态下，按住shift键，点击已选中的任意笔记，保持选择原焦点位笔记和本次点击的笔记及二者之间的全部笔记，不在此范围的已选笔记则取消选中', () => {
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

  test('1676329-V25 语音记事本-多选状态下，按住shift键，点击已选中的任意笔记，保持选择原焦点位笔记和本次点击的笔记及二者之间的全部笔记，不在此范围的已选笔记则取消选中', async ({ agent, device }) => {
    // 前置：新建记事本1并准备4条笔记，用于验证范围外已选笔记被取消选中
    console.log('前置: 新建记事本1及4条笔记');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('右侧文本区域');
    await device.typeText('shift点选已选笔记文本0', true);
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiTap('左侧笔记列表区域');
    for (let i = 1; i <= 3; i++) {
      await agent.aiTap('顶部栏中有加号的新建笔记按钮');
      await new Promise(resolve => setTimeout(resolve, 2500));
      await agent.aiTap('右侧文本区域');
      await device.typeText(`shift点选已选笔记文本${i}`, true);
      await new Promise(resolve => setTimeout(resolve, 1200));
      await agent.aiTap('左侧笔记列表区域');
      await new Promise(resolve => setTimeout(resolve, 1500));
    }

    // 步骤1: 鼠标点击选中任意笔记 -- 预期笔记已选中
    console.log('步骤1: 点击选中第一条笔记');
    await agent.aiTap('笔记列表中第一条笔记');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiAssert('笔记列表中第一条笔记处于选中高亮状态');
    console.log('步骤1 断言通过: 第一条笔记已选中');

    // 步骤2: 按住shift键，点击笔记列表其他笔记 -- 预期起止之间的笔记同时选中
    console.log('步骤2: 按住Shift点击第四条笔记');
    await device.keyDown('Shift');
    await agent.aiTap('笔记列表中第四条笔记');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('笔记列表中四条笔记均处于选中高亮状态');
    await agent.aiAssert('右侧详情区域显示“已选择4个笔记”');
    console.log('步骤2 断言通过: 第一条到第四条笔记均被选中');

    // 步骤3: 继续按住shift键，点击已选中的第二条笔记 -- 预期选中范围收缩为原焦点笔记到本次点击笔记
    console.log('步骤3: 继续按住Shift点击已选中的第二条笔记');
    await agent.aiTap('笔记列表中第二条笔记');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await device.keyUp('Shift');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('右侧详情区域显示“已选择2个笔记”');
    await agent.aiAssert('笔记列表中第一条和第二条笔记处于选中高亮状态');
    await agent.aiAssert('笔记列表中第三条和第四条笔记未处于选中高亮状态');
    console.log('步骤3 断言通过: 选中范围收缩为第一、二条笔记，范围外的已选笔记已取消选中');
  }, { timeout: 1200000, tags: ['1676329', 'level1', 'deepin_voice_note_V25', 'DITT', 'wangwei'] });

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
