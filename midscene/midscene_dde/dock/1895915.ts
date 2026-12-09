/**
 * 用例 PMSID: 1895915
 * 用例标题: 【任务栏】【右键菜单】任务栏右键菜单和个性化-任务栏处的“禁用自由调节”项状态设置会相互同步
 * 生成时间: 2026-11-16
 * 用例编写人: UT001924(李鹤)
 */

describe('1895915-【任务栏】【右键菜单】任务栏右键菜单和个性化-任务栏处的“禁用自由调节”项状态设置会相互同步', () => {
  const SET_LOCKED = (v) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Locked -v ${v}`;
  const GET_LOCKED = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Locked';

  // 按任务栏窗口几何取空白点右键（经典/居中模式均能稳定唤出菜单）
  const rightClickDock = async (system) => {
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
    const cx = Math.round(x + w * 0.625);
    const cy = Math.round(y + h / 2);
    await system.exec(`xdotool mousemove ${cx} ${cy}`);
    await new Promise(resolve => setTimeout(resolve, 800));
    await system.exec('xdotool click 3');
    await new Promise(resolve => setTimeout(resolve, 1200));
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
    // 前置：任务栏默认可自由调节（Locked=false），dconfig 直改即时生效，无需重启 dde-shell
    await system.exec(SET_LOCKED('false'));
    await new Promise(resolve => setTimeout(resolve, 2000));
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1895915-【任务栏】【右键菜单】任务栏右键菜单和个性化-任务栏处的“禁用自由调节”项状态设置会相互同步', async ({ device, agent, uos, system }) => {
    // 步骤1：任务栏空白处右键，选择"禁用自由调节"
    console.log('步骤1: 右键任务栏选择禁用自由调节');
    await rightClickDock(system);
    await agent.aiWaitFor('任务栏右键菜单已显示');
    await agent.aiTap('禁用自由调节', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('右键菜单已消失');
    const locked1 = (await system.exec(GET_LOCKED)).stdout.trim();
    console.log(`步骤1后 Locked=${locked1}`);
    if (!locked1.includes('true')) {
      throw new Error(`选择禁用自由调节后 Locked 应变为 true，实际=${locked1}`);
    }
    console.log('步骤1验证完成：禁用自由调节项勾选，右键菜单消失');

    // 步骤2：打开控制中心-个性化-桌面和任务栏，检查开关同步
    console.log('步骤2: 控制中心检查禁用自由调节开关');
    await uos.openApp('控制中心', 2000, 20000, true);
    await agent.aiTap('个性化', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiTap('桌面和任务栏', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('界面中"禁用自由调节"开关项更新为开启状态');
    console.log('步骤2验证完成：控制中心开关同步为开启状态');

    // 步骤3：点击开关关闭，检查任务栏右键菜单同步
    console.log('步骤3: 关闭禁用自由调节开关');
    await agent.aiTap('点击禁用自由调节项同一水平线上对应右侧的开关', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('界面中"禁用自由调节"开关项更新为关闭状态');
    const locked3 = (await system.exec(GET_LOCKED)).stdout.trim();
    console.log(`步骤3后 Locked=${locked3}`);
    if (locked3.includes('true')) {
      throw new Error(`关闭开关后 Locked 应变为 false，实际=${locked3}`);
    }
    await uos.showDesktop();
    await new Promise(resolve => setTimeout(resolve, 1000));
    await rightClickDock(system);
    await agent.aiWaitFor('任务栏右键菜单已显示');
    await agent.aiAssert('右键菜单中"禁用自由调节"项为未勾选状态');
    await device.pressKey('Escape');
    console.log('步骤3验证完成：右键菜单同步为未勾选状态');

    // 步骤4：多次进行步骤1、2、3，观察状态更新展示
    console.log('步骤4: 重复同步校验');
    await rightClickDock(system);
    await agent.aiWaitFor('任务栏右键菜单已显示');
    await agent.aiTap('禁用自由调节', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    const locked4a = (await system.exec(GET_LOCKED)).stdout.trim();
    if (!locked4a.includes('true')) {
      throw new Error(`重复勾选后 Locked 应为 true，实际=${locked4a}`);
    }
    await uos.openApp('控制中心', 2000, 20000, true);
    await agent.aiTap('个性化', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiTap('桌面和任务栏', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('界面中"禁用自由调节"开关项为开启状态');
    await agent.aiTap('点击禁用自由调节项同一水平线上对应右侧的开关', { deepThink: true });
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert('界面中"禁用自由调节"开关项更新为关闭状态');
    console.log('步骤4验证完成：多次操作状态保持同步一致');
  }, { timeout: 600000, tags: ['1895915', 'level3'] });

  afterEach(async ({ device, uos }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    // 恢复为可自由调节（Locked=false）
    await system.exec(SET_LOCKED('false'));
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
  });
});
