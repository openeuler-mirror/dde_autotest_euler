
/**
 * 用例 PMSID: 1676321
 * 用例标题: V25 -语音记事本 多选状态下，点击详情页“保存语音”按钮
 * 生成时间: 2026-04-23 19:41:30
 * 用例编写人: UT006252(杨通)
 */
async function safeExec(system, cmd) {
  console.log('[LOG] shell ->', cmd);
  try {
    const res = await system.exec(cmd);
    if (res && res.stdout) console.log('[LOG] shell stdout ->', res.stdout.trim());
    return res;
  } catch (e) {
    console.error('[ERROR] shell failed ->', cmd, e);
    throw e;
  }
}

describe('1676321-V25-语音记事本 多选状态下，点击详情页“保存语音”按钮', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.showDesktop();
    const caseDir = process.env.TESTCASE_DIR;
    await uos.showDesktop();
    //清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await safeExec(system, `rm ~/Desktop/*.mp3 -f`);
  });

  beforeEach(async ({ device, agent, system,uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
     // 打开记事本并全屏显示
    await uos.openApp("语音记事本");
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log('全屏显示记事本');
    await uos.maximizeWindow();
  });

  test('1676321-V25-语音记事本 多选状态下，点击详情页“保存语音”按钮', async ({ device, agent, uos, system }) => {
    // 点击新建记事本按钮
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    //右键文本新建笔记
    await agent.aiRightClick('记事本1下方的“文本”');
    await agent.aiWaitFor('新建笔记');
    await agent.aiTap('新建笔记');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor('文本1');
    // 点击录音按钮，开始录音
    await agent.aiTap('顶部栏中图片按钮旁边的的录音按钮' ,{ deepThink: true });
    await agent.aiWaitFor('录音开始');
    // 在录音过程中点击完成按钮
    await agent.aiTap('右侧文本区域下方的圆点状的停止按钮');

    //点击另一个笔记进行录音
    await agent.aiTap('"文本1"下方的"文本"');
    await agent.aiTap('顶部栏中图片按钮旁边的的录音按钮' ,{ deepThink: true });
    await agent.aiWaitFor('录音开始');
    // 在录音过程中点击完成按钮
    await agent.aiTap('右侧文本区域下方的圆点状的停止按钮');
    await device.keyDown("Ctrl");
    await agent.aiTap('文本1');
    await agent.aiRightClick('“文本1”');
    await device.keyUp("Ctrl");
    await agent.aiWaitFor('保存语音选项');
    await agent.aiTap('右下角操作栏中的保存语音选项');
    const result = await agent.aiBoolean('"桌面"选项背景为蓝色');
    if (result) {
        console.log('将保存语音至桌面');
    } else {
        console.log('保存路径未选择桌面，选择桌面作为保存路径');
        await agent.aiTap('"桌面"选项');
    }
    await agent.aiTap('"打开"选项');
    // 验证语音已保存
    const result1 = await safeExec(system, `ls ~/Desktop/`);
    console.log(result1 && result1.stdout ? result1.stdout : '无输出');
    
    const expectedFileName1 = "mp3"; 
    if (result1.stdout && result1.stdout.includes(expectedFileName1)) {
      console.log(`✅ 验证成功：桌面已找到包含 "${expectedFileName1}" 的文件`);
    } else {
      console.error(`❌ 验证失败：桌面未找到 "${expectedFileName1}"`);
      console.error("当前桌面文件列表:", result1.stdout);
      throw new Error(`语音保存失败：未在桌面找到文件 ${expectedFileName1}`);
    }
  }, { timeout: 1200000, tags: ['1676321', 'level1','smoke','DITT', 'yangtong'] });

  afterEach(async ({ device,system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    const caseDir = process.env.TESTCASE_DIR;
    //清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await safeExec(system, `rm ~/Desktop/*.mp3 -f`);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.releaseAllKeys();
  });
});
