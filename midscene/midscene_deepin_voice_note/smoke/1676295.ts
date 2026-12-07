/**
 * 用例 PMSID: 1676295
 * 用例标题: 录音进行过程中完成录音
 * 生成时间: 2026-04-23
 * 用例编写人: UT006252(杨通)
 */

describe('1676295-录音进行过程中完成录音', () => {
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

  test('1676295-录音进行过程中完成录音', async ({ device, agent, uos, system }) => {
    // 若未创建记事本，先新建一个再开始录音
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');

    // 点击录音按钮，开始录音
    await agent.aiTap('顶部栏中图片按钮旁边的的录音按钮' ,{ deepThink: true });
    await agent.aiWaitFor('录音开始');

    // 录音进行约2秒
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 在录音过程中点击完成按钮
    await agent.aiTap('右侧文本区域下方的圆点状的停止按钮');

    // 等待录音结束并在列表中显示新录音
    await agent.aiWaitFor('页面右侧笔记区域有新录音');

    // 验证录音文件已被保存到后台目录
    const dir = '~/.local/share/deepin/deepin-voice-note';
    const result = await system.exec(`ls -A ${dir} || true`);
    if (result && result.success) {
      console.log('目录列表:', result.stdout);
    }
    if (!result || !result.stdout || result.stdout.trim() === '') {
      throw new Error(`录音文件未保存到 ${dir}`);
    }
  }, { timeout: 600000, tags: ['1676295', 'level1','smoke','AUTOGEN'] });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    const caseDir = process.env.TESTCASE_DIR;
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
  });
});
