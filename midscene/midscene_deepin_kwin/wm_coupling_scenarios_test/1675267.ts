/**
 * 用例 PMSID: 1675267
 * 用例标题: 【235121bug转】新增快捷键
 * 生成时间: 2026-09-07
 * 用例编写人: UT003620（孙翠）
 */

describe('1675267-【235121bug转】新增快捷键', () => {
  let suiteStartTime = '';
  beforeAll(async ({ device, uos, agent }) => {
    suiteStartTime = new Date().toLocaleString('zh-CN', { hour12: false });
    console.log('1. beforeAll: 初始化测试套件');
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { cleanDesktopEnvironment } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);
    await cleanDesktopEnvironment(device, uos, agent);
    await uos.showDesktop();
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1675267-【235121bug转】新增快捷键', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：打开控制中心
    console.log('步骤1：打开控制中心');
    await uos.openApp('控制中心');
    await agent.aiWaitFor('系统设置窗口已显示', { timeout: 10000 });

    // 步骤2：点击蓝牙和其他设备
    console.log('步骤2：点击蓝牙和其他设备');
    await agent.aiTap('控制中心左侧导航栏的蓝牙和其他设备选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('蓝牙和其他设备设置页面已显示', { timeout: 10000 });

    // 步骤3：点击键盘
    console.log('步骤3：点击键盘');
    await agent.aiTap('蓝牙和其他设备页面中的键盘选项', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('键盘设置页面已显示', { timeout: 10000 });

    // 步骤4：滚动页面到最下方，直到看到快捷键
    console.log('步骤4：滚动页面到最下方，直到看到快捷键');
    await agent.aiAction('在键盘设置页面中向下滚动直到看到快捷键选项', { deepThink: true, timeout: 15000 });
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 步骤5：点击快捷键
    console.log('步骤5：点击快捷键');
    await agent.aiTap('快捷键', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('快捷键设置页面已显示', { timeout: 10000 });

    // 步骤6：搜索快捷键是否有打印机
    console.log('步骤6：搜索快捷键是否存在打印机');
    await agent.aiTap('快捷键设置页面的搜索框', { deepThink: true });
    await device.typeText('打印机', false);
    await new Promise(resolve => setTimeout(resolve, 500));
    // 若已存在则先删除，保证后续新增流程可重复执行
    try {
      await agent.aiAssert('快捷键列表中没有打印机相关快捷键，搜索结果为空', { timeout: 5000 });
      console.log('搜索结果为空白，未存在打印机快捷键');
    } catch (e) {
      console.log('检测到已存在打印机快捷键，先删除该快捷键');
      await agent.aiTap('打印机快捷键所在行后面的编辑按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 500));
      await agent.aiTap('打印机快捷键后面的垃圾桶按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 500));
      await agent.aiAssert('打印机快捷键已删除，搜索结果为空', { timeout: 5000 });
    }
    // 清空搜索框
    await agent.aiTap('快捷键设置页面的搜索框', { deepThink: true });
    await device.pressKey('LeftCtrl', 'A');
    await device.pressKey('Delete');
    await new Promise(resolve => setTimeout(resolve, 500));

    // 步骤7：点击右下角添加快捷键
    console.log('步骤7：点击右下角添加快捷键');
    await agent.aiTap('快捷键设置页面右下角的添加快捷键按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('添加自定义快捷键窗口已显示', { timeout: 10000 });

    // 步骤8：名称输入打印机，命令为dde-printer
    console.log('步骤8：名称输入打印机，命令为dde-printer');
    await agent.aiTap('添加快捷键窗口的名称输入框', { deepThink: true });
    await device.typeText('打印机', false);
    await new Promise(resolve => setTimeout(resolve, 300));
    await agent.aiTap('添加快捷键窗口的命令输入框', { deepThink: true });
    await device.typeText('dde-printer', false);
    await new Promise(resolve => setTimeout(resolve, 300));

    // 步骤9：点击快捷键后面的无，弹出请输入快捷键，键入Alt+V
    console.log('步骤9：点击快捷键后面的无，弹出请输入快捷键，键入Alt+V');
    await agent.aiTap('添加快捷键窗口快捷键后面的无按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('请输入快捷键提示已弹出', { timeout: 5000 });
    await device.pressKey('LeftAlt', 'v');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 步骤10：验证快捷键后面显示Alt V
    console.log('步骤10：验证快捷键后面显示Alt V');
    await agent.aiAssert('添加快捷键窗口快捷键后面显示Alt V', { timeout: 5000 });

    // 步骤11：点击添加按钮，添加成功
    console.log('步骤11：点击添加按钮，添加成功');
    await agent.aiTap('添加快捷键窗口的添加按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    // 说明：新增的自定义快捷键显示在快捷键设置页面最下方"自定义快捷键"模块中，
    // 需向下滚动页面到最下方后验证打印机快捷键已显示
    console.log('步骤11：向下滚动快捷键设置页面到最下方，查看自定义快捷键模块');
    await agent.aiAction('在快捷键设置页面中向下滚动直到页面最下方，显示自定义快捷键模块', { deepThink: true, timeout: 15000 });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('快捷键设置页面最下方自定义快捷键模块中显示打印机快捷键', { timeout: 10000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675267', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件1：搜索框输入打印机，检索出新增的打印机快捷键
    await agent.aiAction('在快捷键设置页面中向上滚动直到页面最上方，显示搜索快捷键输入框', { deepThink: true, timeout: 15000 });
    console.log('后置条件1：搜索框输入打印机，检索出新增的打印机快捷键');
    await agent.aiTap('快捷键设置页面的搜索框', { deepThink: true });
    await device.typeText('打印机', false);
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiWaitFor('搜索结果显示打印机快捷键', { timeout: 5000 });

    // 后置条件2：点击编辑按钮
    console.log('后置条件2：点击编辑按钮');
    await agent.aiTap('打印机快捷键所在行后面的编辑按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));

    // 后置条件3：快捷键后面显示垃圾桶
    console.log('后置条件3：快捷键后面显示垃圾桶');
    await agent.aiAssert('打印机快捷键后面显示垃圾桶按钮', { timeout: 5000 });

    // 后置条件4：点击垃圾桶删除
    console.log('后置条件4：点击垃圾桶删除');
    await agent.aiTap('打印机快捷键后面的垃圾桶按钮', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // 后置条件：关闭控制中心
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
