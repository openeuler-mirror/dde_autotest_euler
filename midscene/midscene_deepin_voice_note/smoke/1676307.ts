/**
 * 用例 PMSID: 1676307
 * 用例标题: V25 语音记事本-多选笔记拖拽到其他记事本
 * 生成时间: 2026-04-27
 * 用例编写人: UT006252(杨通)
 */

describe('1676307-V25 语音记事本-多选笔记拖拽到其他记事本', () => {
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
    // 保证有2个记事本，每个记事本下有2条笔记
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor(`记事本1`);
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor(`记事本2`);
    await new Promise(resolve => setTimeout(resolve, 500));
    // 切换到新建的记事本
    await agent.aiTap(`记事本1`);
    // 新建2条笔记
    for (let j = 0; j < 2; j++) {
    await agent.aiTap('顶部栏中有加号的新建笔记按钮');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert(`页面出现"文本${j+1}"`);
    }
    
  });

  test('1676307-V25 语音记事本-多选笔记拖拽到其他记事本', async ({ device, agent, uos }) => {
    // 步骤1: 多选笔记
    // 切换到记事本1
    await agent.aiTap('记事本1');
    await agent.aiWaitFor('文本1');
    // 选中笔记1
    await agent.aiTap('文本1');
    // 按住Ctrl多选笔记2
    await device.keyDown('Ctrl');
    await agent.aiTap('文本2');
    await device.keyUp('Ctrl');
    // 验证多选状态
    await agent.aiAssert('文本1处于选中状态');
    await agent.aiAssert('文本2处于选中状态');
    // 步骤2: 拖拽选中笔记至其他记事本
    // 源：多选的笔记（如“笔记1, 笔记2”），目标：记事本2
    await agent.aiDrag('文本1', '记事本2', { deepThink: true });
    // 步骤3: 松手释放
    // 拖拽释放后，验证笔记已移动
    await agent.aiTap('记事本2');
    await agent.aiAssert('文本1在记事本2下');
    await agent.aiAssert('文本2在记事本2下');
  }, { timeout: 600000, tags: ['1676307', 'level1', 'smoke', 'DITT', 'yangtong'] });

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