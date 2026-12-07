// @ts-nocheck
/**
 * 用例 PMSID: 1585677
 * 用例标题: 首页显示
 * 生成时间: 2026-11-25 14:14:03
 * 用例编写人: UT000649(黄甜)
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('1585677-首页显示', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    await uos.showDesktop();
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await sleep(2000);
  });

  test('1585677-首页显示', async ({ device, agent, uos }) => {
    // 步骤1：打开帮助手册，检查首页
    await uos.openApp("帮助手册");
    await agent.aiWaitFor("帮助手册界面已显示");
    await agent.aiAssert("帮助手册首页窗口右下角有悬浮的服务与支持图标");
    await agent.aiTap("帮助手册首页窗口右下角有悬浮的服务与支持图标");
    await agent.aiWaitFor("服务与支持界面已显示");
    await agent.aiAssert("已打开服务与支持文案界面");
  }, { timeout: 600000, tags: ['1585677', 'level1', 'Interface_operations', 'DITT', 'huangtian'] });

  afterAll(async ({ device, agent, system }) => {
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await agent.aiTap("服务与支持应用窗口右上角的关闭按钮");
    await sleep(1000);
  });

});
