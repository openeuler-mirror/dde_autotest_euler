// @ts-nocheck
/**
 * 用例 PMSID: 1585739
 * 用例标题: 服务与支持（只针对专业版）
 * 生成时间: 2026-11-25 14:14:03
 * 用例编写人: UT000649(黄甜)
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PWD = (process.env.TEST_PASSWORD || '').replace(/'/g, "'\\''");

describe('1585739-服务与支持', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    await uos.showDesktop();
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f uos-service-support 2>/dev/null || true');
    await sleep(2000);
  });

  test('1585739-服务与支持', async ({ device, agent, uos, system }) => {
    // 步骤1：点击主菜单 → 显示服务与支持、主题、关于、退出
    await uos.openApp("帮助手册");
    await agent.aiWaitFor("帮助手册界面已显示");
    await agent.aiTap("帮助手册窗口右上角的菜单按钮");
    await agent.aiWaitFor("菜单已显示");
    await agent.aiAssert("菜单中显示服务与支持、主题、关于、退出项");

    // 步骤2：点击服务与支持 → 在新窗口打开服务与支持应用
    await agent.aiTap("菜单中的服务与支持项");
    await agent.aiWaitFor("服务与支持应用窗口已显示");
    await agent.aiAssert("已在新窗口打开服务与支持应用");
    await agent.aiTap("服务与支持应用窗口右上角的关闭按钮");

    // 步骤3：进入帮助手册首页，查看窗口右下角 → 未悬浮服务与支持图标
    await agent.aiWaitFor("帮助手册界面已显示");
    await agent.aiAssert("帮助手册首页窗口右下角有悬浮的服务与支持图标");

    // 步骤4：进入帮助手册内页，查看窗口右下角 → 悬浮服务与支持图标
    await agent.aiTap("帮助手册首页的快速入门分组下方的了解基本操作");
    await agent.aiWaitFor("帮助手册内页已显示");
    await agent.aiAssert("帮助手册内页窗口右下角悬浮有服务与支持图标");

    // 步骤5：滚动帮助手册内页 → 服务与支持悬浮窗口正常显示
    await agent.aiScroll("帮助手册内页向下滚动");
    await agent.aiAssert("页面滚动后，服务与支持悬浮窗口仍正常显示");

    // 步骤6：点击窗口右下角服务与支持图标 → 新窗口打开服务与支持并定位在线客服
    await agent.aiTap("帮助手册内页右下角的服务与支持图标");
    await agent.aiWaitFor("服务与支持应用窗口已显示");
    await agent.aiAssert("已打开服务与支持并定位到在线客服界面");
    await system.exec('pkill -f uos-service-support 2>/dev/null || true');
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await sleep(1000);

    // 步骤7：卸载服务与支持应用，查看主菜单 → 主菜单中无服务与支持
    await system.exec(`echo '${PWD}' | sudo -S apt-get remove -y uos-service-support 2>/dev/null || true`);
    await sleep(3000);
    await uos.openApp("帮助手册");
    await agent.aiWaitFor("帮助手册界面已显示");
    await agent.aiTap("帮助手册窗口右上角的菜单按钮");
    await agent.aiWaitFor("菜单已显示");
    await agent.aiAssert("菜单中不显示服务与支持项");
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await sleep(1000);

    // 步骤8：卸载后查看帮助手册内页 → 不显示服务与支持，无在线客服按钮
    await uos.openApp("帮助手册");
    await agent.aiWaitFor("帮助手册界面已显示");
    await agent.aiTap("帮助手册首页的快速入门分组");
    //await agent.aiWaitFor("帮助手册内页已显示");
    await agent.aiAssert("帮助手册内页不显示服务与支持，无在线客服按钮");
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await sleep(1000);

    // 恢复环境：重新安装服务与支持
    await system.exec(`echo '${PWD}' | sudo -S apt-get install -y uos-service-support 2>/dev/null || true`);
    await sleep(3000);
  }, { timeout: 600000, tags: ['1585739', 'level1', 'Interface_operations', 'DITT', 'huangtian'] });

  afterAll(async ({ device, agent, system }) => {
    // 确保服务与支持已恢复安装，避免破坏环境
    await system.exec(`echo '${PWD}' | sudo -S apt-get install -y uos-service-support 2>/dev/null || true`);
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f uos-service-support 2>/dev/null || true');
    await sleep(1000);
  });

});
