/**
 * 用例 PMSID: 1634933
 * 用例标题: 默认保存至桌面
 * 生成时间: 2026-11-19
 * 用例编写人: UT006487(王薇)
 */

const TEXT_LINE = '默认保存至桌面测试文本内容';
const TXT_PATH = '$HOME/Desktop/未命名文本1.txt';

describe('1634933-默认保存至桌面', () => {
  // 前置1：清理残留进程、应用数据与历史导出文件，保证每次从空数据开始
  beforeAll(async ({ system, uos }) => {
    console.log('1. beforeAll: 清理环境');
    await system.exec('killall deepin-voice-note deepin-editor 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await system.exec('rm -f ~/Desktop/未命名文本*.txt');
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

  test('1634933-默认保存至桌面', async ({ agent, device, system, uos }) => {
    // 前置：新建记事本并输入文字，构造“文本笔记中含文字记录”
    console.log('前置: 新建记事本并输入文字');
    await agent.aiWaitFor('新建记事本按钮');
    await agent.aiTap('页面中间的“新建记事本”按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('右侧文本区域');
    await device.typeText(TEXT_LINE, true);
    await new Promise(resolve => setTimeout(resolve, 2500));
    await agent.aiTap('左侧笔记列表区域');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('笔记列表中有一条标题为“未命名文本1”的文本笔记，正文含文字记录');

    // 步骤1: 右键文本笔记
    console.log('步骤1: 右键文本笔记');
    await agent.aiRightClick('笔记列表中标题为“未命名文本1”的文本笔记');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiWaitFor('右键菜单中的“保存笔记”选项');
    await agent.aiAssert('右键菜单已弹出，包含重命名、置顶、移动、删除、保存笔记等选项');

    // 步骤2: 选择“保存为TXT”，点击“保存” -- 预期保存位置默认为桌面
    console.log('步骤2: 右键菜单选择保存笔记-保存为TXT');
    await agent.aiHover('右键菜单中的“保存笔记”选项');
    await new Promise(resolve => setTimeout(resolve, 1800));
    await agent.aiWaitFor('子菜单中的“保存为TXT”选项');
    await agent.aiTap('子菜单中的“保存为TXT”选项');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await agent.aiAssert('弹出了文件保存对话框，底部有格式下拉框、“取消”和“保存”按钮');

    const onDesktop = await agent.aiBoolean('文件保存对话框当前位于桌面目录');
    if (!onDesktop) {
      throw new Error('默认保存位置不是桌面：文件保存对话框当前未位于桌面目录');
    }
    await agent.aiAssert('文件保存对话框的默认保存位置为桌面，文件名为“未命名文本1.txt”');

    await agent.aiTap('文件对话框右下角的“保存”按钮');
    await new Promise(resolve => setTimeout(resolve, 5000));
    await agent.aiAssert('文件保存对话框已经关闭，界面回到语音记事本');

    // 真值校验：桌面生成非空TXT且内容为笔记正文
    const stat1 = await system.exec(`stat -c %s "${TXT_PATH}" 2>/dev/null`);
    const size1 = (((stat1 && stat1.stdout) || '') + '').trim();
    if (!size1 || Number(size1) <= 0) {
      throw new Error('步骤2保存失败：桌面未生成非空的 未命名文本1.txt');
    }
    const content1 = await system.exec(`cat "${TXT_PATH}" 2>/dev/null`);
    if (!((((content1 && content1.stdout) || '') + '').includes(TEXT_LINE))) {
      throw new Error('步骤2保存内容缺失：桌面TXT中未找到笔记正文');
    }
    console.log('✅ 步骤2 断言通过: 默认保存至桌面，TXT内容完整');

    // 步骤3: 重复步骤2操作 -- 预期仍默认保存至桌面
    console.log('步骤3: 重复保存为TXT');
    await agent.aiRightClick('笔记列表中标题为“未命名文本1”的文本笔记');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiWaitFor('右键菜单中的“保存笔记”选项');
    await agent.aiHover('右键菜单中的“保存笔记”选项');
    await new Promise(resolve => setTimeout(resolve, 1800));
    await agent.aiWaitFor('子菜单中的“保存为TXT”选项');
    await agent.aiTap('子菜单中的“保存为TXT”选项');
    await new Promise(resolve => setTimeout(resolve, 4000));
    const onDesktop2 = await agent.aiBoolean('文件保存对话框当前位于桌面目录');
    if (!onDesktop2) {
      throw new Error('重复保存时默认保存位置不是桌面');
    }
    await agent.aiTap('文件对话框右下角的“保存”按钮');
    await new Promise(resolve => setTimeout(resolve, 2500));

    const hasOverwrite = await agent.aiBoolean('出现了文件已存在需要替换确认的提示框');
    if (hasOverwrite) {
      console.log('检测到同名文件替换提示，点击“替换”完成保存');
      await agent.aiTap('替换确认提示框中的“替换”按钮');
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
    const stat2 = await system.exec(`stat -c %s "${TXT_PATH}" 2>/dev/null`);
    const size2 = (((stat2 && stat2.stdout) || '') + '').trim();
    if (!size2 || Number(size2) <= 0) {
      throw new Error('步骤3保存失败：桌面未生成非空的 未命名文本1.txt');
    }
    console.log('✅ 步骤3 断言通过: 重复保存仍默认保存至桌面');

    // 步骤4: 打开步骤2~3保存的TXT文档 -- 预期可以正常打开和查看保存的TXT文档
    console.log('步骤4: 打开保存的TXT文档');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiDoubleClick('桌面上名为“未命名文本1.txt”的文件');
    await new Promise(resolve => setTimeout(resolve, 6000));
    await agent.aiAssert('文本编辑器窗口已打开并正常显示保存的TXT文档内容');
    const seen = await agent.aiBoolean(`文本编辑器窗口中显示了文本“${TEXT_LINE}”`);
    if (!seen) {
      throw new Error('步骤4打开TXT后，编辑器中未显示笔记正文内容');
    }
    console.log('✅ 步骤4 断言通过: 保存的TXT文档可正常打开和查看');
  }, { timeout: 1200000, tags: ['1634933', 'level1', 'textnote_details_page', 'DITT', 'wangwei'] });

  // 后置1：关闭应用、清理应用数据与本次导出文件
  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 关闭应用并清理数据');
    await device.releaseAllKeys();
    await system.exec('killall deepin-editor deepin-voice-note 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await system.exec('rm -f ~/Desktop/未命名文本*.txt');
  });

  // 后置2：回到桌面
  afterAll(async ({ uos }) => {
    console.log('5. afterAll: 回到桌面');
    await uos.showDesktop();
  });
});
