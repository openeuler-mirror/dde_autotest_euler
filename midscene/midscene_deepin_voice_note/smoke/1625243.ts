
/**
 * 用例 PMSID: 1625243
 * 用例标题: 新建记事本
 * 生成时间: 2026-04-21 19:45:56
 * 用例编写人: UT006252(杨通)
 */

describe('1625243-新建记事本', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    await uos.showDesktop();
    //清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  beforeEach(async ({ device, agent,uos}) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 打开记事本并全屏显示
    await uos.openApp("语音记事本");
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log('全屏显示记事本');
    await uos.maximizeWindow();
  });

  test('1625243-新建记事本', async ({ device, agent, uos }) => {
    // 点击新建记事本按钮
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    // 右键删除新建的记事本
    await agent.aiRightClick('最左侧栏中的记事本1');
    await agent.aiWaitFor('删除');
    await agent.aiTap('删除');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor('您确定删除这个记事本么');
    await agent.aiTap('删除');
    await new Promise(resolve => setTimeout(resolve, 2000));
    // 检查记事本列表中不再显示被删除的记事本（期望不显示）
    await agent.aiAssert('记事本1不显示');
    //使用快捷键Ctrl+N新建记事本
    await device.pressKey('Control+N');
    await agent.aiWaitFor('记事本1');
    //点击底部新建记事本按钮新建记事本
    await agent.aiTap('左下角新建记事本按钮');
    await agent.aiWaitFor('记事本2');
  }, { timeout: 600000, tags: ['1625243', 'level1','smoke','DITT', 'yangtong'] });

  afterEach(async ({ device, system }) => {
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
