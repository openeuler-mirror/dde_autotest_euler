/**
 * 用例 PMSID: 1846701
 * 用例标题: 【任务栏】【显示桌面区域】显示桌面区域hover时无功能反馈（不支持显示桌面）
 * 生成时间: 2026-11-06
 * 用例编写人: UT005044(王亮)
 */

describe('1846701-【任务栏】【显示桌面区域】显示桌面区域hover时无功能反馈（不支持显示桌面）', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v left');
    await new Promise(r => setTimeout(r, 2000));
    await uos.showDesktop();
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1846701-【任务栏】【显示桌面区域】显示桌面区域hover时无功能反馈（不支持显示桌面）', async ({ device, agent, uos, system }) => {
    // 步骤1: 打开任意应用到桌面，再鼠标hover到任务栏最右侧边界的"显示桌面空白区域"
    console.log('步骤1: 打开应用窗口并hover到显示桌面区域');
    await uos.openApp('文件管理器', { waitAfterOpen: 3000 });
    await new Promise(r => setTimeout(r, 1000));
    await agent.aiHover('任务栏最右侧边界的显示桌面区域', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏最右侧的显示桌面区域存在hover底色效果和tips提示文字，文件管理器窗口仍然显示在桌面上');

    // 步骤2: 鼠标移出到桌面
    console.log('步骤2: 鼠标移出到桌面');
    await agent.aiHover('桌面空白区域');
    await new Promise(r => setTimeout(r, 1500));
    await agent.aiAssert('任务栏最右侧的显示桌面区域不存在hover底色效果和tips提示文字');

    // 步骤3: 多次hover到"显示桌面空白区域"
    console.log('步骤3: 多次hover到显示桌面区域');
    // 第一次hover
    await agent.aiHover('任务栏最右侧边界的显示桌面区域', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏最右侧的显示桌面区域存在hover底色效果和tips提示文字，文件管理器窗口仍然显示在桌面上');
    // 移出
    await agent.aiHover('桌面空白区域');
    await new Promise(r => setTimeout(r, 1500));
    await agent.aiAssert('任务栏最右侧的显示桌面区域不存在hover底色效果和tips提示文字');
    // 第二次hover
    await agent.aiHover('任务栏最右侧边界的显示桌面区域', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    await agent.aiAssert('任务栏最右侧的显示桌面区域存在hover底色效果和tips提示文字，文件管理器窗口仍然显示在桌面上');

  }, { timeout: 600000, tags: ['1846701', 'level3'] });

  afterEach(async ({ device, system, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await agent.aiHover('桌面空白区域');
    await system.exec('killall dde-file-manager 2>/dev/null');
    await new Promise(r => setTimeout(r, 1000));
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await uos.showDesktop();
  });
});
