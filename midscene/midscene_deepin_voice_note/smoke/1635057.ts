
/**
 * 用例 PMSID: 1635057
 * 用例标题: 播放/暂停播放录音
 * 生成时间: 2026-04-24 10:15:40
 * 用例编写人: UT006252(杨通)
 */

describe('1635057-播放/暂停播放录音', () => {
  beforeAll(async ({ device, uos, agent, system}) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    // 清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  beforeEach(async ({ device, agent, uos}) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await uos.openApp("语音记事本");
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log('全屏显示记事本');
    await uos.maximizeWindow();
  });

  test('1635057-播放/暂停播放录音', async ({ device, agent, uos }) => {
    // 若未创建记事本，先新建一个再开始录音
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');

    // 点击录音按钮，开始录音
    await agent.aiTap('顶部栏中图片按钮旁边的的录音按钮' ,{ deepThink: true });
    await agent.aiWaitFor('录音开始');

    // 录音进行约40秒
    await new Promise(resolve => setTimeout(resolve, 40000));

    // 在录音过程中点击完成按钮
    await agent.aiTap('右侧文本区域下方的圆点状的停止按钮');
    //点击生成录音的播放按钮
    await agent.aiTap('页面右侧笔记区域新录音的三角形状按钮');
    await agent.aiWaitFor('录音显示两根竖线的暂停按钮');
    //点击生成录音的暂停按钮
    await agent.aiTap('页面右侧笔记区域新录音的暂停按钮');
    await agent.aiWaitFor('录音显示三角状的播放按钮');
    //再次点击播放按钮继续播放
    await agent.aiTap('页面右侧笔记区域新录音的播放按钮');
    await agent.aiWaitFor('录音显示两根竖线的暂停按钮');
    //点击生成录音的暂停按钮
    await agent.aiTap('页面右侧笔记区域新录音的暂停按钮');
    await agent.aiWaitFor('录音显示三角状的播放按钮');
    //再次点击播放按钮继续播放
    await agent.aiTap('页面右侧笔记区域新录音的播放按钮');
    await new Promise(resolve => setTimeout(resolve, 30000));
    //断言录音播放结束后页面右侧笔记区域新录音的播放按钮变为初始状态
    await agent.aiAssert('页面右侧笔记区域新显示三角状的播放按钮');

  }, { timeout: 1200000, tags: ['1635057', 'level1'] });

  afterEach(async ({ device, uos, agent, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
  });
});
