
/**
 * 用例 PMSID: 1676369
 * 用例标题: V25-语音记事本 搜索关键字匹配详情页文本
 * 生成时间: 2026-04-23 19:41:30
 * 用例编写人: UT006252(杨通)
 */

describe('1676369-V25-语音记事本 搜索关键字匹配详情页文本', () => {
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

  test('1676369-V25-语音记事本 搜索关键字匹配详情页文本', async ({ device, agent, uos, system }) => {
    // 点击新建记事本按钮
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    //在右侧笔记区域输入文本
    await agent.aiTap('右侧文本区域');
    await device.typeText('搜索测试', true);
    //重命名记事本
    await agent.aiRightClick('最左侧栏中的记事本1');
    await agent.aiWaitFor('重命名');
    await agent.aiTap('重命名');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.typeText('搜索测试', true);
    await agent.aiTap('顶部带有放大镜图标的搜索框');
    await device.typeText('搜索测试', true);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('仅最右侧笔记区域显示背景高亮的搜索测试文本');
  }, { timeout: 1200000, tags: ['1676369', 'level1','smoke','DITT', 'yangtong'] });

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
