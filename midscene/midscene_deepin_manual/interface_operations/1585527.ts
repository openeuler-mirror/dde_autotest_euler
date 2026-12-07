// @ts-nocheck
/**
 * 用例 PMSID: 1585527
 * 用例标题: 【主界面】查看【帮助手册】的主界面显示
 * 生成时间: 2026-11-25 14:14:03
 * 用例编写人: UT000649(黄甜)
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('1585527-主界面显示', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    await uos.showDesktop();
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f uos-service-support 2>/dev/null || true');
    await sleep(2000);
  });

  test('1585527-主界面显示', async ({ device, agent, uos }) => {
    // 步骤1：在启动器找到帮助手册，单击打开，观察界面显示
    await uos.openApp("帮助手册");
    await agent.aiWaitFor("帮助手册界面已显示");
    await agent.aiAssert("帮助手册界面上方存在搜索框");
    await agent.aiAssert("帮助手册界面下方展示快速入门、系统、应用等分组");
    await agent.aiAssert("帮助手册界面右下角存在服务与支持图标按钮");
  }, { timeout: 600000, tags: ['1585527', 'level1', 'Interface_operations', 'DITT', 'huangtian'] });

  afterAll(async ({ device, agent, system }) => {
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f uos-service-support 2>/dev/null || true');
    await sleep(1000);
  });

});
