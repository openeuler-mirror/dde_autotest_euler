
/**
 * 用例 PMSID: 1676417
 * 用例标题: 保存为TXT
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

describe('1676417-保存为TXT', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR;
    await uos.showDesktop();
    //清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await safeExec(system, `rm ~/Desktop/*.txt -f`);
  });

  beforeEach(async ({ device, agent, system,uos }) => {
    console.log('2. beforeEach: 每个测试前的准备');
     // 打开记事本并全屏显示
    await uos.openApp("语音记事本");
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log('全屏显示记事本');
    await uos.maximizeWindow();
  });

  test('1676417-保存为TXT', async ({ device, agent, uos, system }) => {
    // 点击新建记事本按钮
    await agent.aiTap('新建记事本按钮');
    await agent.aiWaitFor('记事本1');
    //在右侧笔记区域输入文本
    await agent.aiTap('右侧文本区域');
    await device.typeText('文本文本文本', true);
    await agent.aiTap('"文本"');
    //使用快捷键打开右键菜单
    await device.pressKey('Alt+m');
    await agent.aiWaitFor('保存笔记选项');
    //循环四次输入下方向键
    for (let i = 0; i < 5; i++) {
      await device.pressKey('Down');
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    await device.pressKey('Enter');
    await device.pressKey('Down');
    await device.pressKey('Enter');
    // 根据判断结果执行下一步操作
    const result = await agent.aiBoolean('"桌面"选项背景为蓝色');
    if (result) {
        console.log('将笔记语音至桌面');
    } else {
        console.log('保存路径未选择桌面，选择桌面作为保存路径');
        await agent.aiTap('"桌面"选项');
    }
    await agent.aiTap('"保存"选项');
    // 验证笔记已保存
    const result1 = await safeExec(system, `ls ~/Desktop/`);
    console.log(result1 && result1.stdout ? result1.stdout : '无输出');
    
    const expectedFileName1 = "txt"; 
    if (result1.stdout && result1.stdout.includes(expectedFileName1)) {
      console.log(`✅ 验证成功：桌面已找到包含 "${expectedFileName1}" 的文件`);
    } else {
      console.error(`❌ 验证失败：桌面未找到 "${expectedFileName1}"`);
      console.error("当前桌面文件列表:", result1.stdout);
      throw new Error(`笔记保存失败：未在桌面找到文件 ${expectedFileName1}`);
    }
  }, { timeout: 1200000, tags: ['1676417', 'level1','smoke','DITT', 'yangtong'] });

  afterEach(async ({ device,system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    const caseDir = process.env.TESTCASE_DIR;
    //清理语音记事本的缓存数据，保证测试环境干净
    const { clearVoiceNote } = await import(`${caseDir}midscene_deepin_voice_note/common/common.ts`);
    await clearVoiceNote(system);
    await safeExec(system, `rm ~/Desktop/*.txt -f`);
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
  });
});
