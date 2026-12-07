// @ts-nocheck
/**
 * 用例 PMSID: 1585813
 * 用例标题: 匹配规则
 * 生成时间: 2026-11-25 15:52:14
 * 用例编写人: UT000649(黄甜)
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('1585813-匹配规则', () => {

  beforeAll(async ({ device, uos, agent, system }) => {
    await uos.showDesktop();
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await sleep(2000);
  });

  test('1585813-匹配规则', async ({ device, agent, uos }) => {
    // 步骤1：在搜索输入框中输入"文件"字样，开始搜索，验证匹配规则
    await uos.openApp("帮助手册");
    await agent.aiWaitFor("帮助手册界面已显示");
    await device.pressKey('Ctrl+F');
    await agent.aiWaitFor("搜索框已显示");
    await device.typeText("文件");
    await agent.aiWaitFor("搜索下拉框已显示");
    await agent.aiAssert("搜索结果优先显示标题中含有'文件'关键字的项目，其次显示正文中含有'文件'关键字的内容");
    await device.pressKey('enter');
    await agent.aiWaitFor("搜索结果已显示");
    await agent.aiAssert("搜索结果中显示'文件'关键字的项目");
  }, { timeout: 600000, tags: ['1585813', 'level1', 'search', 'DITT', 'huangtian'] });

  afterAll(async ({ device, agent, system }) => {
    await system.exec('ll-cli kill org.deepin.manual 2>/dev/null || true');
    await sleep(1000);
  });

});
