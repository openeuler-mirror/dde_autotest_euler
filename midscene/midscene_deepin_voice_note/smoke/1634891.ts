
/**
 * 用例 PMSID: 1634891
 * 用例标题: 新建文本笔记
 * 生成时间: 2026-04-23 19:41:30
 * 用例编写人: UT006252(杨通)
 */

describe('1634891-新建文本笔记', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    await uos.showDesktop();
    //清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  beforeEach(async ({ device, agent, system,uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
     // 打开记事本并全屏显示
    await uos.openApp("语音记事本");
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log('全屏显示记事本');
    await uos.maximizeWindow();
  });

  test('1634891-新建文本笔记', async ({ device, agent, uos }) => {
    // 点击新建记事本按钮
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    //右键文本新建笔记
    await agent.aiRightClick('记事本1下方的“文本”');
    await agent.aiWaitFor('新建笔记选项');
    await agent.aiTap('新建笔记选项');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor('文本1');
    //点击新建笔记按钮新建文本笔记
    await agent.aiTap('顶部栏中有加号的新建笔记按钮');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('"文本2"显示"文本1"上方');
    //右键记事本新建文本笔记
    await agent.aiRightClick('最左侧栏中的记事本1');
    await agent.aiWaitFor('新建笔记选项');
    await agent.aiTap('新建笔记选项');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor('文本3');
    await agent.aiAssert('"文本3"显示在"文本2"上方');

  }, { timeout: 1200000, tags: ['1634891', 'level1','smoke','DITT', 'yangtong'] });

  afterEach(async ({ device,system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    const caseDir = process.env.TESTCASE_DIR;
    //清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
  });
});
