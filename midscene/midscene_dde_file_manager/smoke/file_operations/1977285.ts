/**
 * 用例 PMSID: 1977285
 * 用例标题: 主目录图标 - 右键操作-3
 * 生成时间: 2026-02-06
 * 用例编写人: UT000211(陈依)
 */


describe('1977285-主目录图标 - 右键操作-3', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('pkill -f dde-file-manager || true'); 
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await device.pressKey('Esc');
    await uos.showDesktop();
    await agent.aiWaitFor('桌面已出现');
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 清理选择状态

    await device.pressKey('esc');
  });

  test('1977285-主目录图标 - 右键操作-3', async ({ uos, agent, device, system, env }) => {
    // 1.点击桌面主目录，打开主目录的右键菜单，点击删除，桌面不存在主目录
    await agent.aiRightClick('桌面主目录图标');
    await agent.aiAssert('主目录右键菜单已打开');
    await agent.aiTap('右键菜单中的删除选项');
    await agent.aiAssert('桌面不存在名称为主目录的文件夹');
    
    // 2.执行快捷键操作ctrl z，桌面存在主目录
    await device.pressKey('Ctrl+Z');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiWaitFor('桌面主目录已恢复');
    
    // 3.选中文件管理器中的主目录，打开主目录的右键菜单，点击反选，预期：主目录没有被选中，计算机回收站被选中
    await uos.openApp('文件管理器');
    await agent.aiAssert("文件管理器窗口已打开");
    await agent.aiTap('侧边栏的桌面');
    await agent.aiAssert('进入到桌面目录');
    await agent.aiTap('桌面目录的主目录');
    await agent.aiAssert('桌面目录的主目录图标被选中');
    await agent.aiRightClick('桌面目录中的主目录');
    await agent.aiTap('右键菜单中的反选选项');
    await agent.aiAssert('当前打开的目录中的主目录未高亮显示');
    await agent.aiAssert('当前页面右侧区域中的回收站图标被选中',{deepThink:true});
    
    // 4.选中文件管理器中的主目录，打开主目录的右键菜单，点击病毒查杀，弹出页面开始扫描
    await agent.aiTap('桌面目录中的主目录');
    await agent.aiRightClick('桌面目录中的主目录');
    await agent.aiTap('右键菜单中的病毒查杀选项');
    await agent.aiAssert('病毒查杀扫描界面已弹出');
    await agent.aiAssert('打开扫描界面');
    
    // 5.关闭弹出的扫描界面，扫描界面被关闭
    await agent.aiTap('病毒查杀的关闭按钮');
    await agent.aiAssert('扫描界面已被关闭');
    
    // 6.选中文件管理器中的主目录，打开主目录的右键菜单，点击属性，预期：打开主目录的属性菜单，包括大小，类型
    await agent.aiRightClick('桌面目录中的主目录');
    await agent.aiTap('右键菜单中的属性选项');
    await agent.aiAssert('主目录属性菜单已打开');
    await agent.aiAssert('属性菜单中包含大小信息');
    await agent.aiAssert('属性菜单中包含类型信息');
    
    // 7.关闭属性框，属性框被关闭
    await agent.aiTap('属性框的关闭按钮');
    await agent.aiAssert('属性框已被关闭');
    
  }, { timeout: 1400000, tags: ['1977285', 'level2', 'smoke', 'DITT', 'chenyi'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭文件管理器
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true'); 
    await uos.showDesktop();
  });
});

