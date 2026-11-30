/**
 * 用例 PMSID: 1973773
 * 用例标题: [006][core]右侧预览-图片类型信息栏基本信息-2
 * 生成时间: 2025-12-16 10:30:00
 * 用例编写人: UT000211（陈依）
 */


describe('1973773-[006][core]右侧预览-图片类型信息栏基本信息-2', () => {
  beforeAll(async ({ device, uos, system,agent }) => {
    // 1.打开文件管理器，进入到桌面目录
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true');
    await device.pressKey('Esc');
    await uos.showDesktop();
    await agent.aiWaitFor('桌面已出现');
  });

  beforeEach(async ({ device, agent, uos,system, env }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    // 2.启用预览面板
    await uos.openApp('文件管理器');
    await device.pressKey('Super', 'Up');
    await agent.aiAssert("文件管理器窗口已打开");
    await agent.aiTap('点击侧边栏桌面');
    await agent.aiAssert("进入到桌面目录");
    const caseDir = process.env.TESTCASE_DIR;
    await system.exec(`cp -r "${caseDir}"/midscene_dde_file_manager/resources/1807223/* ~/Desktop`);
    await agent.aiTap('列表视图右数的第二个图标上下箭头左边的图标',{ deepThink: true });
    await agent.aiWaitFor('视图选项弹框')
    await agent.aiTap('点击显示预览前方方框');
    await agent.aiWaitFor('显示预览前方方框被勾选')
    await agent.aiAssert('预览前方方框被勾选');
    await agent.aiTap('点击桌面空白处');
  });

  test('1973773-[006][core]右侧预览-图片类型信息栏基本信息-2', async ({ uos, agent, env, device, system }) => {
    // 覆盖图片类型： svg, webp
      await agent.aiTap('test.svg');
      await agent.aiWaitFor('test.svg文件被选中');
      await agent.aiAssert('右侧面板展示图片');
      await agent.aiAssert('右侧面板展示名称');
      await agent.aiAssert('右侧面版展示大小');
      await agent.aiAssert('右侧面版展示类型为图像');
      await agent.aiAssert('右侧面版展示访问时间');
      await agent.aiAssert('右侧面版展示修改时间');
      await agent.aiAssert('右侧面板显示标记');
      await agent.aiAssert('右侧面板标记下方框显示为空');
  

      await agent.aiTap('test.webp');
      await agent.aiWaitFor('test.webp文件被选中');
      await agent.aiAssert('右侧面板展示图片');
      await agent.aiAssert('右侧面板展示名称');
      await agent.aiAssert('右侧面版展示大小'); 
      await agent.aiAssert('右侧面版展示分辨率');
      await agent.aiAssert('右侧面版展示类型为图像');
      await agent.aiAssert('右侧面版展示访问时间');
      await agent.aiAssert('右侧面版展示修改时间');
      await agent.aiAssert('右侧面板显示标记');
      await agent.aiAssert('右侧面板标记下方框显示为空');
      }, { timeout: 600000, tags: ["1973773", 'level2', 'smoke', 'DITT', 'chenyi'] });

  afterEach(async ({ device, agent ,system}) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.pressKey("esc");
    // 删除复制的文件
    await agent.aiTap('列表视图右数的第二个图标上下箭头左边的图标');
    await agent.aiTap('点击显示预览前方方框');
    await agent.aiAssert('预览前方方框没有被勾选');
    await system.exec("rm -f ~/Desktop/test.bmp ~/Desktop/test.jpg ~/Desktop/test.png ~/Desktop/test.tif ~/Desktop/test.gif ~/Desktop/test.svg  ~/Desktop/test.webp");
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('桌面目录中不存在test.bmp,test.jpg,test.tif,test.gif,test.svg,test.webp');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await device.pressKey('Super', 'Down');
    await system.exec(`rm -rf ~/.config/deepin/dde-file-manager/*.json`);
    await system.exec(`rm -f ~/.config/deepin/dde-file-manager.json`);
    await system.exec('pkill -f dde-file-manager || true');
    await uos.showDesktop();
  });
});

