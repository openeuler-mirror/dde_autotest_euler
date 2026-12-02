/**
 * 用例 PMSID: 1503835
 * 用例标题: 快捷面板插件展示-最多插件数展示效果(缩放/分辨率/任务栏位置验证)
 * 生成时间: 2026-11-03
 * 用例编写人: UT001707（陈慧）
 */

describe('1503835-快捷面板插件展示-最多插件数展示效果(缩放/分辨率/任务栏位置)', () => {
  // ==== 系统设置辅助命令 ====
  // 任务栏位置: busctl --user set-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 Position i <0|1|2|3>
  const setDockPosition = (v) =>
    `busctl --user set-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 Position i ${v}`;
  const setScale = (v) =>
    `busctl --user call org.deepin.dde.Appearance1 /org/deepin/dde/Appearance1 org.deepin.dde.Appearance1 SetScaleFactor "d" ${v}`;

  let defaultScale;
  let defaultPosition;
  let primaryOutput;
  let defaultMode;

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('beforeAll: record current system state');
    await uos.showDesktop();

    // 记录当前缩放
    const scaleRes = await system.exec(
      'busctl --user call org.deepin.dde.Appearance1 /org/deepin/dde/Appearance1 org.deepin.dde.Appearance1 GetScaleFactor'
    );
    const m = scaleRes.stdout.match(/d\s+([\d.]+)/);
    defaultScale = m ? parseFloat(m[1]) : 1.0;
    console.log('defaultScale:', defaultScale);

    // 记录当前任务栏位置
    const posRes = await system.exec(
      'busctl --user get-property org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.daemon.Dock1 Position'
    );
    const pm = posRes.stdout.match(/i\s+(\d+)/);
    defaultPosition = pm ? parseInt(pm[1]) : 2;
    console.log('defaultPosition:', defaultPosition, '(0=上 1=右 2=下 3=左)');

    // 记录当前分辨率
    const xr = await system.exec('xrandr');
    const lines = xr.stdout.split('\n');
    const connected = lines.find(l => / connected /.test(l));
    if (connected) {
      primaryOutput = connected.split(' ')[0];
      const modeMatch = lines.find(l => primaryOutput && l.includes(primaryOutput) && /\*/.test(l));
      defaultMode = modeMatch ? modeMatch.trim().match(/\d+x\d+(?:\.\d+)?/)[0] : null;
    }
    console.log('primaryOutput:', primaryOutput, 'defaultMode:', defaultMode);

    // 确保任务栏在底部
    await system.exec(setDockPosition(2));
    await new Promise(r => setTimeout(r, 2000));
  });

  test('1503835-最多插件数展示-缩放/分辨率/任务栏位置', async ({ device, agent, uos, system }) => {
    // ==== 打开快捷面板辅助 ====
    const openPanel = async () => {
      await device.pressKey('ESC');
      await new Promise(r => setTimeout(r, 400));
      await device.pressKey('ESC');
      await new Promise(r => setTimeout(r, 400));
      await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
      await new Promise(r => setTimeout(r, 800));
      for (let t = 0; t < 3; t++) {
        await agent.aiTap('任务栏右下角声音图标右侧的快捷设置图标', { deepThink: true });
        await new Promise(r => setTimeout(r, 1500));
        if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
      }
    };

    const closeScaleTip = async () => {
      const shown = await agent.aiBoolean('屏幕上弹出了控制中心提示窗口，内容为“设置成功，屏幕缩放需注销后才能生效”，带有“立即注销”和“稍后注销”两个按钮');
      if (shown) {
        await agent.aiTap('控制中心提示窗口右下角的「稍后注销」按钮', { deepThink: true });
        await new Promise(r => setTimeout(r, 1000));
      }
    };

    const checkPanelLayout = async (label) => {
      await agent.aiAssert(
        '快捷面板已打开，界面展示的快捷面板中的效果和排列正常，无出界或重叠情况，展示插件图标数不变',
        { timeout: 10000 }
      );
      console.log(label, 'PASS');
    };

    // ========== 步骤1: 缩放 125% → 检查 → 恢复 100% ==========
    console.log('\n====== 步骤1: 缩放 125% ======');
    await system.exec(setScale(1.25));
    await new Promise(r => setTimeout(r, 4000));
    await closeScaleTip();
    await openPanel();
    await checkPanelLayout('步骤1 缩放125%');
    // 立马恢复 100%
    await system.exec(setScale(1.0));
    await new Promise(r => setTimeout(r, 4000));
    await closeScaleTip();
    console.log('步骤1: 缩放已恢复 100%');

    // ========== 步骤2: 分辨率 1680x1050 → 检查 → 恢复 ==========
    console.log('\n====== 步骤2: 分辨率 1680x1050 ======');
    if (primaryOutput) {
      await system.exec(`xrandr --output ${primaryOutput} --mode 1680x1050`);
      await new Promise(r => setTimeout(r, 3000));
      await openPanel();
      await checkPanelLayout('步骤2 分辨率1680x1050');
      // 恢复默认分辨率
      if (defaultMode) {
        await system.exec(`xrandr --output ${primaryOutput} --mode ${defaultMode}`);
        await new Promise(r => setTimeout(r, 3000));
      }
    } else {
      console.log('步骤2 SKIP: primaryOutput not found');
    }
    console.log('步骤2: 分辨率已恢复');

    // ========== 步骤3: 任务栏位置 左→右→上 依次检查 ==========
    console.log('\n====== 步骤3: 任务栏位置 左/右/上 ======');

    // 3a 任务栏位置=左
    console.log('--- 3a: 任务栏位置=左 (Position 3) ---');
    await system.exec(setDockPosition(3));
    await new Promise(r => setTimeout(r, 3000));
    await openPanel();
    await checkPanelLayout('步骤3a 任务栏左');


    // 3b 任务栏位置=右
    console.log('--- 3b: 任务栏位置=右 (Position 1) ---');
    await system.exec(setDockPosition(1));
    await new Promise(r => setTimeout(r, 3000));
    await openPanel();
    await checkPanelLayout('步骤3b 任务栏右');

    // 3c 任务栏位置=上
    console.log('--- 3c: 任务栏位置=上 (Position 0) ---');
    await system.exec(setDockPosition(0));
    await new Promise(r => setTimeout(r, 3000));
    await openPanel();
    await checkPanelLayout('步骤3c 任务栏上');

  }, { timeout: 600000, tags: ['1503835', 'level3', 'laptop'] });

  afterEach(async ({ device }) => {
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(r => setTimeout(r, 800));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('afterAll: restore all system settings');
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    // 恢复任务栏到底部
    await system.exec(setDockPosition(defaultPosition !== undefined ? defaultPosition : 2));
    await new Promise(r => setTimeout(r, 2000));
    // 恢复缩放
    if (defaultScale !== undefined && defaultScale !== 1.0) {
      await system.exec(setScale(defaultScale));
      await new Promise(r => setTimeout(r, 4000));
    }
    // 恢复分辨率
    if (primaryOutput && defaultMode) {
      await system.exec(`xrandr --output ${primaryOutput} --mode ${defaultMode}`);
      await new Promise(r => setTimeout(r, 3000));
    }
    await uos.showDesktop();
    console.log('afterAll: done');
  });
});
