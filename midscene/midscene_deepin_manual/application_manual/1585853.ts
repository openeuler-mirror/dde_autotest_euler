// @ts-nocheck
/**
 * 用例 PMSID: 1585853
 * 用例标题: 桌面环境
 * 生成时间: 2026-11-25 09:57:40
 * 用例编写人: UT000649(黄甜)
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('1585853-桌面环境', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    await uos.showDesktop();
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f dde-control-center 2>/dev/null || true');
    await sleep(2000);
  });

  test('1585853-桌面环境', async ({ device, agent, uos, system }) => {
    // 步骤1：在桌面按F1，帮助手册启动并直接打开桌面环境项目
    await device.pressKey('F1');
    //await agent.aiWaitFor("帮助手册已启动");
    await agent.aiAssert("帮助手册已启动,左侧菜单概述下方存在桌面、任务栏");
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await sleep(1000);

    // 步骤2：打开控制中心，按F1，帮助手册启动并进入控制中心项目
    await uos.openApp("控制中心");
    await agent.aiWaitFor("系统设置界面已显示");
    await device.pressKey('F1');
    await agent.aiWaitFor("帮助手册已启动");
    await agent.aiAssert("帮助手册已启动,页面显示'控制中心'相关帮助内容");
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await sleep(1000);
    await system.exec('pkill -f dde-control-center 2>/dev/null || true');
    await sleep(1000);

    // 步骤3：打开启动器，按F1，帮助手册启动并进入启动器项目
    await device.pressKey('Super');
    await agent.aiWaitFor("启动器已打开");
    await device.pressKey('F1');
    await agent.aiWaitFor("帮助手册已启动");
    await agent.aiAssert("帮助手册已启动,页面显示'启动器'相关帮助内容");
  }, { timeout: 600000, tags: ['1585853', 'level1', 'Application_manual', 'DITT', 'huangtian'] });

  afterAll(async ({ device, agent, system }) => {
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await system.exec('pkill -f dde-control-center 2>/dev/null || true');
    await sleep(1000);
  });

});
