/**
 * 用例 PMSID: 1832767
 * 用例标题: 【任务栏】【右键菜单】任务栏右键菜单中，二级子菜单项有勾选状态
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1832767-【任务栏】【右键菜单】任务栏右键菜单中，二级子菜单项有勾选状态', () => {
  const SET_POS = (p) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position -v ${p}`;
  const SET_HIDE = (m) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Hide_Mode -v ${m}`;
  // 任务栏模式：Item_Alignment=left 为经典模式（图标靠左、任务栏全宽），center 为居中模式
  const SET_ALIGN = (v) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment -v ${v}`;
  const RESTART_SHELL = 'systemctl --user restart dde-shell@DDE';
  const GET_POS = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Position';
  const GET_HIDE = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Hide_Mode';
  const GET_ALIGN = 'dde-dconfig --get -a org.deepin.dde.shell -r org.deepin.ds.dock -k Item_Alignment';

  // 任务栏图标集中在左侧，右侧为托盘图标，两者之间是空白区域。
  // AI 按"任务栏空白区域"取点时会落到屏幕水平居中处（图标上），导致偶发唤不出菜单；
  // 按任务栏窗口几何取水平 62.5% 处的空白点（该点在经典/居中模式下均不落在图标上），右键可稳定唤出任务栏菜单。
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
    // 智能隐藏状态任务栏收起，先把鼠标移到任务栏所在边缘唤出，再右键
    await system.exec(`xdotool mousemove ${cx} ${cy}`);
    await new Promise(resolve => setTimeout(resolve, 800));
    await system.exec('xdotool click 3');
    await new Promise(resolve => setTimeout(resolve, 1200));
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    // 前置：系统运行正常（本脚本复位为任务栏底部、经典模式、一直显示；运行中的 dock 不响应配置变更，需重启 dde-shell 生效）
    // 【基线约定 · 勿改】整套 dock 用例的对齐基线是"经典模式"（Item_Alignment=left），
    // 不是 dconfig schema 里写的 center；afterAll 同样回到 left。改成 center 会让整批用例基线错乱。
    await system.exec(SET_POS('bottom'));
    await system.exec(SET_ALIGN('left'));
    await system.exec(SET_HIDE('keep-showing'));
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    await agent.aiAssert('任务栏显示在屏幕底部，处于经典模式，界面状态正常');
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1832767-【任务栏】【右键菜单】任务栏右键菜单中，二级子菜单项有勾选状态', async ({ device, agent, uos, system }) => {
    // 步骤1：任务栏任意空白区域右键点击
    console.log('步骤 1: 右键任务栏空白区域');
    await rightClickDock(system);
    // 校验1：可触发弹出任务栏右键菜单
    await agent.aiWaitFor('任务栏右键菜单已显示');

    // 步骤2：鼠标hover到菜单项：模式
    console.log('步骤 2: hover 模式菜单项');
    await agent.aiHover('模式');
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 校验2：即时展示出二级子菜单，仅当前模式项标题左侧有勾选标识
    // 说明：先读 Item_Alignment 确定 UI 侧当前模式，再精确断言"仅当前项被勾选"
    const align = (await system.exec(GET_ALIGN)).stdout.trim();
    const currentMode = align.includes('center') ? '居中模式' : '经典模式';
    console.log(`当前任务栏模式配置 Item_Alignment=${align} -> 当前模式=${currentMode}`);
    await agent.aiAssert(`模式二级子菜单已即时展示，包含经典模式和居中模式，且仅${currentMode}标题左侧有勾选标识，另一项无勾选标识`);

    // 步骤3：点击模式下的其它子菜单项（居中模式）
    console.log('步骤 3: 点击居中模式');
    await agent.aiTap('居中模式');
    await new Promise(resolve => setTimeout(resolve, 6000));

    // 校验3：任务栏模式项设置生效，即更新仅当前模式项标题左侧有勾选标识
    await rightClickDock(system);
    await agent.aiWaitFor('任务栏右键菜单已显示');
    await agent.aiHover('模式');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiAssert('模式二级子菜单中，仅居中模式标题左侧有勾选标识，经典模式标题左侧无勾选标识');
    // 校验3 补充：模式配置已切到居中模式（确定性校验）
    const alignAfter = (await system.exec(GET_ALIGN)).stdout.trim();
    if (!alignAfter.includes('center')) {
      throw new Error(`点击居中模式后模式配置未生效，Item_Alignment=${alignAfter}`);
    }
    console.log(`点击居中模式后 Item_Alignment=${alignAfter}`);

    // 步骤4：鼠标hover到菜单项：位置
    console.log('步骤 4: hover 位置菜单项');
    await agent.aiHover('位置');
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 校验4：即时展示出二级子菜单，仅当前位置项标题左侧有勾选标识
    await agent.aiAssert('位置二级子菜单已即时展示，包含上、下、左、右，且仅当前位置项下标题左侧有勾选标识');

    // 步骤5：点击位置下的其它子菜单项（上）
    console.log('步骤 5: 点击上');
    await agent.aiTap('上');
    await new Promise(resolve => setTimeout(resolve, 6000));
    await agent.aiAssert('任务栏位置已更新为屏幕顶部');
    // 校验4 补充：位置配置确已更新为 top（确定性校验）
    const posAfterTop = (await system.exec(GET_POS)).stdout.trim();
    if (!posAfterTop.includes('top')) {
      throw new Error(`点击"上"后任务栏位置配置未更新，Position=${posAfterTop}`);
    }

    // 校验5：任务栏位置项设置生效，即更新仅当前位置项标题左侧有勾选标识
    await rightClickDock(system);
    await agent.aiWaitFor('任务栏右键菜单已显示');
    await agent.aiHover('位置');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiAssert('位置二级子菜单中，仅上标题左侧有勾选标识，下、左、右标题左侧均无勾选标识');

    // 步骤6：鼠标hover到菜单项：状态
    console.log('步骤 6: hover 状态菜单项');
    await agent.aiHover('状态');
    await new Promise(resolve => setTimeout(resolve, 1200));
    // 校验6：即时展示出二级子菜单，仅当前状态项标题左侧有勾选标识
    await agent.aiAssert('状态二级子菜单已即时展示，包含一直显示、一直隐藏、智能隐藏，且仅当前状态项标题左侧有勾选标识');

    // 步骤7：点击状态下的其它子菜单项（智能隐藏）
    console.log('步骤 7: 点击智能隐藏');
    await agent.aiTap('智能隐藏');
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 校验7：任务栏状态项设置生效，即更新仅当前状态项标题左侧有勾选标识
    await agent.aiHover('屏幕顶部边缘');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await rightClickDock(system);
    await agent.aiWaitFor('任务栏右键菜单已显示');
    await agent.aiHover('状态');
    await new Promise(resolve => setTimeout(resolve, 1200));
    await agent.aiAssert('状态二级子菜单中，仅智能隐藏标题左侧有勾选标识，一直显示、一直隐藏标题左侧均无勾选标识');
    // 校验7 补充：任务栏状态配置确已从"一直显示"变更（确定性校验；智能隐藏的配置字面量首次运行后固化）
    const hideAfter = (await system.exec(GET_HIDE)).stdout.trim();
    if (hideAfter.includes('keep-showing')) {
      throw new Error(`点击"智能隐藏"后任务栏状态配置未更新，Hide_Mode=${hideAfter}`);
    }
    console.log(`智能隐藏后 Hide_Mode=${hideAfter}`);

  }, { timeout: 600000, tags: ['1832767', 'level4'] });

  afterEach(async ({ device, agent }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
    await agent.aiTap('桌面空白处');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    await system.exec(SET_ALIGN('left'));
    await system.exec(SET_POS('bottom'));
    await system.exec(SET_HIDE('keep-showing'));
    await new Promise(resolve => setTimeout(resolve, 1000));
    // 重启 dde-shell 确保任务栏位置/模式/状态恢复
    await system.exec(RESTART_SHELL);
    await new Promise(resolve => setTimeout(resolve, 12000));
    await uos.showDesktop();
  });
});
