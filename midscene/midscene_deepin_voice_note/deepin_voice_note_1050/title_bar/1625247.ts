/**
 * 用例 PMSID: 1625247
 * 用例标题: 关闭主界面
 * 生成时间: 2026-11-19
 * 用例编写人: UT006487(王薇)
 */

describe('1625247-关闭主界面', () => {
  // 前置1：清理残留进程与应用数据，保证每次从空数据开始
  beforeAll(async ({ system, uos }) => {
    console.log('1. beforeAll: 清理环境');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
    await uos.showDesktop();
  });

  // 前置2：打开语音记事本并最大化
  beforeEach(async ({ uos }) => {
    console.log('2. beforeEach: 打开语音记事本');
    await uos.openApp('语音记事本');
    await new Promise(resolve => setTimeout(resolve, 4000));
    await uos.maximizeWindow();
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  test('1625247-关闭主界面', async ({ agent, system }) => {
    // 前置：主界面正常显示
    console.log('前置: 确认语音记事本主界面已显示');
    await agent.aiWaitFor('新建记事本按钮');
    await agent.aiAssert('语音记事本主界面已正常显示');

    // 步骤1: 点击工具栏右上角的“x”图标
    console.log('步骤1: 点击主界面右上角的关闭按钮“x”');
    await agent.aiTap('窗口标题栏最右上角的关闭按钮x图标', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 预期1: 退出应用（主界面窗口消失、进程退出）
    console.log('预期1: 应用退出');
    const win = await system.exec("wmctrl -l | grep -F '语音记事本'");
    const winText = (((win && win.stdout) || '') + '');
    if (winText.includes('语音记事本')) {
      throw new Error(`点击关闭按钮后语音记事本窗口仍然存在：${winText.trim()}`);
    }
    const pid = await system.exec("pgrep -f '^deepin-voice-note$'");
    const pidText = (((pid && pid.stdout) || '') + '').trim();
    if (pidText) {
      throw new Error(`点击关闭按钮后语音记事本进程仍在运行：${pidText}`);
    }
    await agent.aiAssert('语音记事本主界面窗口已关闭，应用已退出');
    console.log('✅ 预期1 断言通过: 点击“x”后应用正常退出');
  }, { timeout: 1200000, tags: ['1625247', 'level1', 'title_bar', 'DITT', 'wangwei'] });

  // 后置1：关闭应用并清空应用数据
  afterEach(async ({ system }) => {
    console.log('4. afterEach: 关闭应用并清理数据');
    await system.exec('killall deepin-voice-note 2>/dev/null; true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await system.exec('rm -rf ~/.local/share/deepin/deepin-voice-note ~/.cache/deepin/deepin-voice-note');
  });

  // 后置2：回到桌面
  afterAll(async ({ uos }) => {
    console.log('5. afterAll: 回到桌面');
    await uos.showDesktop();
  });
});
