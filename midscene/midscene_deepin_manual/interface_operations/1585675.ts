// @ts-nocheck
/**
 * 用例 PMSID: 1585675
 * 用例标题: 主菜单项显示
 * 生成时间: 2026-11-25 14:14:03
 * 用例编写人: UT000649(黄甜)
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('1585675-主菜单项显示', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    await uos.showDesktop();
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await sleep(2000);
  });

  test('1585675-主菜单项显示', async ({ device, agent, uos }) => {
    // 步骤1：打开帮助手册，打开右上角的菜单项，检查菜单项
    await uos.openApp("帮助手册");
    await agent.aiWaitFor("帮助手册界面已显示");
    await agent.aiTap("帮助手册窗口右上角的菜单按钮");
    await agent.aiWaitFor("菜单已显示");
    await agent.aiAssert("菜单中显示服务与支持项");
    await agent.aiTap("菜单中的服务与支持项");
    await agent.aiWaitFor("服务与支持应用窗口已显示");
    await agent.aiAssert("已在新窗口打开服务与支持应用");
  }, { timeout: 600000, tags: ['1585675', 'level1', 'Interface_operations', 'DITT', 'huangtian'] });

  afterAll(async ({ device, agent, system }) => {
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await agent.aiTap("服务与支持应用窗口右上角的关闭按钮");
    await sleep(1000);
  });

});
