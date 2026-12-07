
/**
 * 用例 PMSID: 1625233
 * 用例标题: 重命名记事本-正向流程
 * 生成时间: 2026-04-23 19:12:56
 * 用例编写人: UT006252(杨通)
 */

describe('1625233-重命名记事本-正向流程', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    await uos.showDesktop();
    //清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  beforeEach(async ({ device, agent, uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 打开记事本并全屏显示
    await uos.openApp("语音记事本");
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log('全屏显示记事本');
    await uos.maximizeWindow();
  });

  test('1625233-重命名记事本-正向流程', async ({ device, agent, uos }) => {
     // 点击新建记事本按钮
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    // 右键重命名新建的记事本
    await agent.aiRightClick('最左侧栏中的记事本1');
    await agent.aiWaitFor('重命名');
    await agent.aiTap('重命名');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.typeText('重命名的记事本', true);
    await agent.aiAssert('最左侧栏中出现重命名的记事本');
    //F2:使用快捷键F2重命名记事本
    await agent.aiTap('最左侧栏中的重命名的记事本');
    await device.pressKey('F2');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.typeText('使用快捷键重命名的记事本', true);
    await agent.aiAssert('最左侧栏中出现使用快捷键重命名的记事本');
    //双击记事本名称重命名记事本
    await agent.aiDoubleClick('最左侧栏中的使用快捷键重命名的记事本');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.typeText('双击重命名的记事本', true);
    await agent.aiAssert('最左侧栏中出现双击重命名的记事本');
  }, { timeout: 1200000, tags: ['1625233', 'level1','smoke','DITT', 'yangtong'] });

  afterEach(async ({ device , system}) => {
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
