
/**
 * 用例 PMSID: 1676419
 * 用例标题: 删除笔记-通过快捷键操作
 * 生成时间: 2026-04-23 19:41:30
 * 用例编写人: UT006252(杨通)
 */
describe('1676419-删除笔记-通过快捷键操作', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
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

  test('1676419-删除笔记-通过快捷键操作', async ({ device, agent, uos, system }) => {
    // 点击新建记事本按钮
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    await agent.aiTap('"文本"');
    //使用快捷键打开右键菜单
    await device.pressKey('Alt+m');
    await agent.aiWaitFor('删除选项');
    //循环四次输入下方向键
    for (let i = 0; i < 4; i++) {
      await device.pressKey('Down');
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    await device.pressKey('Enter');
    await new Promise(resolve => setTimeout(resolve, 3000));
    await agent.aiAssert('出现您确定要删除这条笔记吗的提示'); 
  }, { timeout: 1200000, tags: ['1676419', 'level1','smoke','DITT', 'yangtong'] });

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
