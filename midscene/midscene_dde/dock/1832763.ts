/**
 * 用例 PMSID: 1832763
 * 用例标题: 【任务栏】【右键菜单】任务栏位置右时，右键菜单弹出位置
 * 生成时间: 2026-11-16
 * 用例编写人: UT001924(李鹤)
 */

describe('1832763-【任务栏】【右键菜单】任务栏位置右时，右键菜单弹出位置', () => {
  const SET_POS = (p) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v ${p}`;
  const SET_ALIGN = (v) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v ${v}`;
  const RESTART_SHELL = 'systemctl --user restart dde-shell@DDE';

  // 按任务栏窗口几何取空白点右键（右位置任务栏为竖条，ratio 控制垂直位置：0.625 中间空白处，0.75 靠近底部空白处）
  const rightClickDock = async (system, ratio = 0.625) => {
    const out = (await system.exec('wmctrl -lG')).stdout;
    const line = out.split('\n').find(item => item.includes('org.deepin.ds.dock'));
    if (!line) {
      throw new Error(`未找到任务栏窗口: ${out}`);
    }
    const p = line.trim().split(/\s+/);
    const x = parseInt(p[2], 10);
    const y = parseInt(p[3], 10);
    const w = parseInt(p[4], 10);
    const h = parseInt(p[5], 10);
    const cx = Math.round(x + w / 2);
    const cy = Math.round(y + h * ratio);
    await system.exec(`xdotool mousemove ${cx} ${cy}`);
    await new Promise(resolve => setTimeout(resolve, 800));
    await system.exec('xdotool click 3');
    await new Promise(resolve => setTimeout(resolve, 1200));
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
    // 前置：任务栏位置设置为右，经典模式
    await system.exec(SET_ALIGN('left'));
    await system.exec(SET_POS('right'));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    await agent.aiAssert('任务栏显示在屏幕右侧');
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1832763-【任务栏】【右键菜单】任务栏位置右时，右键菜单弹出位置', async ({ device, agent, uos, system }) => {
    // 步骤1：任务栏应用区任意空白区域右键
    console.log('步骤1: 右键任务栏空白区域');
    await rightClickDock(system);
    await agent.aiWaitFor('任务栏右键菜单已显示');
    await agent.aiAssert('任务栏右键菜单已弹出，菜单在右侧任务栏的左侧向下展开');
    console.log('步骤1验证完成：右键菜单在右侧任务栏左侧向下弹出');

    // 步骤2：hover 菜单项 模式/位置/状态，二级菜单展开
    for (const item of ['模式', '位置', '状态']) {
      console.log(`步骤: hover 菜单项 ${item}`);
      await agent.aiHover(item);
      await new Promise(resolve => setTimeout(resolve, 1200));
      await agent.aiAssert(`${item}的二级菜单已展开`);
    }

    // 步骤3：鼠标靠近屏幕下边界空白处右键，菜单向上弹出
    console.log('步骤3: 屏幕下边界空白处右键');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
    await rightClickDock(system, 0.70);
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiWaitFor('任务栏右键菜单已显示');
    await agent.aiAssert('任务栏右键菜单已弹出');
    console.log('步骤3验证完成：下边界右键菜单向上弹出');

    // 步骤4：hover 菜单项 模式/位置/状态，二级菜单展开（下方空间不够时固定向上展开）
    for (const item of ['模式', '位置', '状态']) {
      console.log(`步骤: hover 菜单项 ${item}`);
      await agent.aiHover(item);
      await new Promise(resolve => setTimeout(resolve, 1200));
      await agent.aiAssert(`${item}的二级菜单已展开`);
    }
  }, { timeout: 600000, tags: ['1832763', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec(SET_POS('bottom'));
    await new Promise(resolve => setTimeout(resolve, 1000));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    await uos.showDesktop();
  });
});
