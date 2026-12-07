/**
 * 用例 PMSID: 1676315
 * 用例标题: V25 语音记事本-多选状态下，右键菜单"删除"
 * 生成时间: 2026-04-27
 * 用例编写人: UT006252(杨通)
 */

describe('1676315-V25 语音记事本-多选状态下，右键菜单删除', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    // 清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  beforeEach(async ({ device, agent, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.openApp("语音记事本");
    await new Promise(resolve => setTimeout(resolve, 3000));
    await uos.maximizeWindow();
    // 点击新建记事本按钮
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    // 保证有至少3个可用笔记
    for (let i = 0; i < 2; i++) {
        await agent.aiTap('顶部栏中有加号的新建笔记按钮');
        await new Promise(resolve => setTimeout(resolve, 2000));
        await agent.aiAssert(`页面出现"文本${i+1}"`);
    }
  });

  test('1676315-V25 语音记事本-多选状态下，右键菜单删除', async ({ device, agent, uos }) => {
    // 步骤1: 多选笔记
    // 先选中第一个笔记
    await agent.aiTap('文本');
    // 按住Ctrl多选第二、第三个笔记
    await device.keyDown('Ctrl');
    await agent.aiTap('文本1');
    await agent.aiTap('文本2');
    await device.keyUp('Ctrl');
    // 验证多选状态
    await agent.aiAssert('文本1处于选中状态');
    await agent.aiAssert('文本2处于选中状态');
    await agent.aiAssert('文本处于选中状态');

    // 步骤2: 右键删除操作
    await agent.aiRightClick('文本'); // 在多选状态下右键
    await agent.aiWaitFor('删除');
    await agent.aiTap('删除');
    // 验证弹窗出现且文案正确
    await agent.aiWaitFor('您确定要删除选中的3条笔记');
    // 步骤3: 确认删除
    await agent.aiTap('删除'); // 弹窗中的删除按钮
    await new Promise(resolve => setTimeout(resolve, 2000));
    // 验证所有选中的笔记已被删除
    await agent.aiAssert('文本1不显示');
    await agent.aiAssert('文本2不显示');
  }, { timeout: 600000, tags: ['1676315', 'level1', 'smoke', 'yangtong','DITT'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.releaseAllKeys();
  });
});