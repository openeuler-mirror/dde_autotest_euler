// @ts-nocheck
/**
 * 用例 PMSID: 1585755
 * 用例标题: 设备管理器
 * 生成时间: 2026-11-25 13:24:39
 * 用例编写人: UT000649(黄甜)
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ASSERT = "帮助手册已打开并进入设备管理器项目，页面显示'设备管理器'相关帮助内容";

describe('1585755-设备管理器', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    await uos.showDesktop();
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f deepin-devicemanager 2>/dev/null || true');
    await sleep(2000);
  });

  test('1585755-设备管理器', async ({ device, agent, uos }) => {
    // 步骤1：打开设备管理器（需鉴权，框架自动输入TEST_PASSWORD并确认），直接按F1键，系统打开帮助手册并进入设备管理器项目
    await uos.openApp("设备管理器", { auth: { password: process.env.TEST_PASSWORD } });
    await agent.aiWaitFor("设备管理器界面已显示");
    await device.pressKey('F1');
    await agent.aiWaitFor("帮助手册已启动");
    await agent.aiAssert(ASSERT);
    await sleep(1000);

    // 关闭帮助手册，准备步骤2
    await agent.aiTap("帮助手册窗口右上角关闭按钮:X");
    await agent.aiWaitFor("帮助手册窗口已关闭");
    await sleep(1000);

    // 步骤2：打开设备管理器，点击设置-帮助按钮，系统打开帮助手册并进入设备管理器项目
    await agent.aiTap("设备管理器窗口右上角的菜单按钮");
    await agent.aiTap("菜单中的帮助项");
    await agent.aiWaitFor("帮助手册已启动");
    await agent.aiAssert(ASSERT);
  }, { timeout: 600000, tags: ['1585755', 'level1', 'Application_manual', 'DITT', 'huangtian'] });

  afterAll(async ({ device, agent, system }) => {
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f deepin-devicemanager 2>/dev/null || true');
    await sleep(1000);
  });

});
