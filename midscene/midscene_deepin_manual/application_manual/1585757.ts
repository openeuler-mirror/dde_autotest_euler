// @ts-nocheck
/**
 * 用例 PMSID: 1585757
 * 用例标题: 语音记事本
 * 生成时间: 2026-11-25 11:12:53
 * 用例编写人: UT000649(黄甜)
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ASSERT = "帮助手册已打开并进入语音记事本项目，页面显示'语音记事本'相关帮助内容";

describe('1585757-语音记事本', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    await uos.showDesktop();
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f deepin-voice-note 2>/dev/null || true');
    await sleep(2000);
  });

  test('1585757-语音记事本', async ({ device, agent, uos }) => {
    // 步骤1：打开语音记事本，直接按F1键，系统打开帮助手册并进入语音记事本项目
    await uos.openApp("语音记事本");
    await agent.aiWaitFor("语音记事本界面已显示");
    await device.pressKey('F1');
    await agent.aiWaitFor("帮助手册已启动");
    await agent.aiAssert(ASSERT);
    await sleep(1000);

    // 关闭帮助手册，准备步骤2
    await agent.aiTap("帮助手册窗口右上角关闭按钮:X");
    await agent.aiWaitFor("帮助手册窗口已关闭");
    await sleep(1000);

    // 步骤2：打开语音记事本，点击设置-帮助按钮，系统打开帮助手册并进入语音记事本项目
    await agent.aiTap("语音记事本窗口右上角的菜单按钮");
    await agent.aiTap("菜单中的帮助项");
    await agent.aiWaitFor("帮助手册已启动");
    await agent.aiAssert(ASSERT);
  }, { timeout: 600000, tags: ['1585757', 'level1', 'Application_manual', 'DITT', 'huangtian'] });

  afterAll(async ({ device, agent, system }) => {
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f deepin-voice-note 2>/dev/null || true');
    await sleep(1000);
  });

});
