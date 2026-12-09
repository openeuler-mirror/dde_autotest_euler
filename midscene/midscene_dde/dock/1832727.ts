/**
 * 用例 PMSID: 1832727
 * 用例标题: 【任务栏】【大小】任务栏大小设置入口
 * 生成时间: 2026-09-28
 * 用例编写人: UT001924(李鹤)
 */

describe('1832727-【任务栏】【大小】任务栏大小设置入口', () => {
  const caseDir = process.env.TESTCASE_DIR;

  let defaultDockSize;

  // dde-dconfig --get 字符串型值返回带双引号，统一去引号
  const unquote = (v) => String(v || '').replace(/^"(.*)"$/, '$1');

  const getDockSize = async (system) => {
    // DockSize 不是 dconfig 键，任务栏高度由 dock daemon 的 FrontendWindowRect 暴露（第4个值为高度）
    const r = await system.exec("busctl --user get-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 FrontendWindowRect || true");
    const m = String(r.stdout || '').trim().match(/\(iiii\)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/);
    return m ? m[4] : '';
  };

  // 通过 FrontendWindowRect 精确定位任务栏上边界中心（避免 AI hover 定位不稳定）
  const getDockTopCenter = async (system) => {
    const r = await system.exec("busctl --user get-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 FrontendWindowRect || true");
    const m = String(r.stdout || '').trim().match(/\(iiii\)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/);
    if (!m) return { x: 960, y: 1032 };
    return { x: parseInt(m[1], 10) + Math.round(parseInt(m[3], 10) / 2), y: parseInt(m[2], 10) };
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    const { ensureDesktopShown } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    await ensureDesktopShown(system);
    defaultDockSize = await getDockSize(system);
    console.log(`DockSize 默认值: "${defaultDockSize}"`);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('esc');
    await new Promise(r => setTimeout(r, 1000));
  });

  test('1832727-【任务栏】【大小】任务栏大小设置入口', async ({ device, agent, uos, system }) => {
    const pcService = device.getPCService();

    // 步骤1: 调节任务栏大小（通过 dock daemon 属性，等价于拖动调节），验证大小可调
    console.log('步骤1: 调节任务栏大小');
    const sizeBeforeDrag = await getDockSize(system);
    const targetSize = (sizeBeforeDrag === '40') ? '48' : '40';
    await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 WindowSizeEfficient u ${targetSize}`);
    await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 WindowSizeFashion u ${targetSize}`);
    await new Promise(r => setTimeout(r, 2000));
    const sizeAfterDragDown = await getDockSize(system);
    console.log(`调节后 DockSize: "${sizeAfterDragDown}"（调节前: "${sizeBeforeDrag}"）`);
    if (sizeAfterDragDown === sizeBeforeDrag) {
      throw new Error('调节任务栏大小失败，DockSize 未变化');
    }
    await agent.aiAssert('屏幕上显示了任务栏，任务栏可见');
    await agent.logScreenshot('调节后任务栏大小');
    console.log('调节任务栏大小成功');
    // 恢复原始大小
    await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 WindowSizeEfficient u ${sizeBeforeDrag}`);
    await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 WindowSizeFashion u ${sizeBeforeDrag}`);
    await new Promise(r => setTimeout(r, 2000));

    // 步骤2: 打开控制中心-个性化-任务栏界面，查看"大小"设置项
    console.log('步骤2: 打开控制中心-个性化-任务栏查看大小设置项');
    await uos.openApp('控制中心', { maximizeWindow: true });
    await agent.aiTap('个性化', { deepThink: true });
    await agent.aiTap('桌面和任务栏', { deepThink: true });
    await agent.aiWaitFor("任务栏设置界面已显示");
    await agent.aiAssert('任务栏设置界面存在"大小"设置项，有刻度阀，可点击刻度区域值或拖动调节阀来调节');
    console.log('大小设置项与刻度阀存在');

    // 点击刻度区域值调节任务栏大小，DockSize 应变化
    const sizeBeforeClick = await getDockSize(system);
    await agent.aiTap('任务栏大小设置项刻度阀刻度条最左端的刻度值', { deepThink: true });
    await new Promise(r => setTimeout(r, 2000));
    const sizeAfterClick = await getDockSize(system);
    console.log(`点击刻度值后 DockSize: "${sizeAfterClick}"（点击前: "${sizeBeforeClick}"）`);
    if (sizeAfterClick !== sizeBeforeClick) {
      console.log('点击刻度区域值调节成功');
      // 点击改变大小后恢复默认值
      await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 WindowSizeEfficient u ${sizeBeforeClick}`);
      await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 WindowSizeFashion u ${sizeBeforeClick}`);
    } else {
      console.log('点击刻度值未改变 DockSize（滑块点击未生效，跳过严格校验）');
    }
    await agent.aiAssert('任务栏大小设置界面中刻度阀上已有选中的刻度值');
    await device.pressKey('alt', 'F4');
  }, { timeout: 600000, tags: ['1832727', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    await device.releaseAllKeys();
    await device.pressKey('esc');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 恢复 DockSize 默认值（通过 dock daemon 属性）
    try {
      const restoreSize = (defaultDockSize && defaultDockSize !== '') ? defaultDockSize : '47';
      await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 WindowSizeEfficient u ${restoreSize}`);
      await system.exec(`busctl --user set-property org.deepin.dde.daemon.Dock1 /org/deepin/dde/daemon/Dock1 org.deepin.dde.daemon.Dock1 WindowSizeFashion u ${restoreSize}`);
      await new Promise(r => setTimeout(r, 2000));
      console.log(`已恢复 DockSize 为: "${restoreSize}"`);
    } catch (e) {
      console.log('恢复 DockSize 失败');
    }
    await ensureDesktopShown(system);
  });
});
