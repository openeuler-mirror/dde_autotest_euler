/**
 * 用例 PMSID: 1675211
 * 用例标题: 【bug243703转】拖动文本内容到控制中心输入框
 * 生成时间: 2026-09-07
 * 用例编写人: UT003620（孙翠）
 */

describe('1675211-【bug243703转】拖动文本内容到控制中心输入框', () => {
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

  test('1675211-【bug243703转】拖动文本内容到控制中心输入框', async ({ device, agent, uos, system }) => {
    const caseDir = process.env.TESTCASE_DIR || '../';
    const { checkKwinCrash } = await import(`${caseDir}midscene_deepin_kwin/common/common.ts`);

    // 步骤1：打开控制中心并最大化
    console.log('步骤1：打开控制中心并最大化');
    await uos.openApp('控制中心');
    await agent.aiWaitFor('系统设置窗口已显示', { timeout: 10000 });
    await device.pressKey('Super', 'Up');
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 步骤2：打开文本编辑器
    console.log('步骤2：打开文本编辑器');
    await uos.openApp('文本编辑器');
    await agent.aiWaitFor('文本编辑器窗口已显示', { timeout: 10000 });

    // 步骤3：在文本编辑器中输入"测试拖拽内容"
    console.log('步骤3：在文本编辑器中输入"测试拖拽内容"');
    await agent.aiTap('文本编辑器编辑区域', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    // 输入前先检查编辑器中是否有残留内容，如有则全选删除，保证输入内容唯一
    await device.pressKey('LeftCtrl', 'A');
    await new Promise(resolve => setTimeout(resolve, 300));
    await device.pressKey('Delete');
    await new Promise(resolve => setTimeout(resolve, 300));
    await device.typeText('测试拖拽内容', false);
    await new Promise(resolve => setTimeout(resolve, 500));

    // 步骤4：全部选中输入的文本内容
    console.log('步骤4：全部选中输入的文本内容');
    await device.pressKey('LeftCtrl', 'A');
    await new Promise(resolve => setTimeout(resolve, 500));

    // 步骤5：记录选中文本所在位置，为拖拽做准备
    console.log('步骤5：定位选中文本位置');
    await agent.aiHover('文本编辑器中被选中的"测试拖拽内容"文本', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    const startPosResult = await system.exec('xdotool getmouselocation');
    const startPosMatch = startPosResult.stdout.match(/x:(\d+)\s+y:(\d+)/);
    const startX = startPosMatch ? parseInt(startPosMatch[1]) : 0;
    const startY = startPosMatch ? parseInt(startPosMatch[2]) : 0;
    console.log(`选中文本位置: (${startX}, ${startY})`);

    // 步骤6：定位控制中心左上角的搜索编辑框位置
    console.log('步骤6：定位控制中心左上角的搜索编辑框位置');
    await agent.aiHover('系统设置窗口左上角的搜索编辑框', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    const endPosResult = await system.exec('xdotool getmouselocation');
    const endPosMatch = endPosResult.stdout.match(/x:(\d+)\s+y:(\d+)/);
    const endX = endPosMatch ? parseInt(endPosMatch[1]) : 0;
    const endY = endPosMatch ? parseInt(endPosMatch[2]) : 0;
    console.log(`搜索编辑框位置: (${endX}, ${endY})`);

    // 步骤7：按住左键拖拽选中内容到控制中心左上角搜索编辑框并释放
    console.log('步骤7：拖拽选中内容到控制中心左上角搜索编辑框并释放');
    try {
      await system.exec(`xdotool mousemove ${startX} ${startY}`);
      await new Promise(resolve => setTimeout(resolve, 300));
      await system.exec('xdotool mousedown 1');
      await new Promise(resolve => setTimeout(resolve, 300));

      // 分步移动鼠标到搜索编辑框，模拟真实拖拽过程
      const steps = 10;
      const dx = Math.floor((endX - startX) / steps);
      const dy = Math.floor((endY - startY) / steps);
      for (let i = 1; i <= steps; i++) {
        const moveX = startX + dx * i;
        const moveY = startY + dy * i;
        await system.exec(`xdotool mousemove ${moveX} ${moveY}`);
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      // 确保最终到达搜索编辑框位置
      await system.exec(`xdotool mousemove ${endX} ${endY}`);
      await new Promise(resolve => setTimeout(resolve, 500));
      await system.exec('xdotool mouseup 1');
      console.log('已将选中文本拖拽到控制中心搜索编辑框并释放左键');
    } finally {
      await system.exec('xdotool mouseup 1');
      console.log('鼠标左键已确保释放');
    }
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 步骤8：验证控制中心搜索编辑框显示"测试拖拽内容"
    console.log('步骤8：验证控制中心搜索编辑框显示"测试拖拽内容"');
    await agent.aiAssert('系统设置窗口左上角的搜索编辑框中显示"测试拖拽内容"', { timeout: 5000 });

    // 执行coredumpctl list查看有无kwin_x11崩溃日志
    console.log('执行coredumpctl list检查kwin_x11崩溃日志');
    const hasKwinCrash = await checkKwinCrash(system, suiteStartTime);

    // 检查是否有kwin_x11相关的崩溃记录
    assertFalse(hasKwinCrash, "检测到kwin_x11进程崩溃coredump记录，测试失败");

  }, { timeout: 1800000, tags: ['1675211', 'level4', 'wm_coupling_scenarios_test'] });

  afterEach(async ({ device, agent }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：关闭文本编辑器窗口，还原控制中心窗口并关闭
    // 说明：测试中控制中心已通过Super+Up最大化，需先还原为窗口化再关闭
    console.log('后置条件：关闭文本编辑器，还原控制中心窗口并关闭');
    await system.exec('killall deepin-editor 2>/dev/null || true');
    await system.exec('xdotool search --class dde-control-center windowactivate 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 500));
    await device.pressKey('Super', 'Down');
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('控制中心窗口已从最大化还原为窗口化显示', { timeout: 5000 });
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
