/**
 * 用例 PMSID: 1676241
 * 用例标题: 选中文本，点击有序列表
 * 生成时间: 2026-04-21 19:45:56
 * 用例编写人: UT006252(杨通)
 */

describe('1676241-选中文本，点击有序列表', () => {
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

  test('1676241-选中文本，点击有序列表', async ({ device, agent, uos }) => {
    // 步骤1: 点击新建记事本按钮
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');

    // 步骤2: 先输入文本内容
    console.log('步骤2: 在文本区域输入测试文本');
    await agent.aiTap('最右侧文本区域');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await device.typeText('测试文本内容用于有序列表测试', true);
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 步骤3: 手动拖拽选中目标文本（遵循文档阅读器交互方式）
    console.log('步骤3: 拖拽选中目标文本');
    await agent.aiDrag('测试文本内容', '列表测试', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert('文本处于选中状态');

    // 步骤4: 点击工具栏中的有序列表选项
    console.log('步骤4: 点击有序列表选项'); 
    await agent.aiTap('横条工具栏中最右侧的选项',{deepThink: true });
    await agent.aiWaitFor('最右侧文本区域显示1.测试文本内容用于有序列表测试');
    
    await agent.aiTap('横条工具栏中最右侧的选项',{deepThink: true });
    await agent.aiWaitFor('最右侧文本区域显示测试文本内容用于有序列表测试');
  }, { timeout: 600000, tags: ['1676241', 'level1','smoke','DITT', 'yangtong'] });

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