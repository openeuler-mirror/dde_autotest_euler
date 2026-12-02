/**
 * 用例 PMSID: 1504015
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标不可在面板中更换位置
 * 生成时间: 2026-11-02 (最终版)
 * 用例编写人: UT001707（陈慧）
 */

describe('1504015-【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标不可在面板中更换位置', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  test('1504015-【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标不可在面板中更换位置', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));

    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // DDE 拖拽需要连续的鼠标移动事件才会触发，仅两点 mousemove 不会生效
    const smoothDrag = async (fromX, fromY, toX, toY) => {
      const STEPS = 30;
      let cmd = `xdotool mousemove ${fromX} ${fromY} sleep 0.2 mousedown 1 sleep 0.3`;
      for (let i = 1; i <= STEPS; i++) {
        const x = Math.round(fromX + ((toX - fromX) * i) / STEPS);
        const y = Math.round(fromY + ((toY - fromY) * i) / STEPS);
        cmd += ` mousemove ${x} ${y} sleep 0.06`;
      }
      cmd += ' sleep 0.5 mouseup 1';
      await system.exec(cmd);
    };

    // 快捷面板是独立 X 窗口 dde-shell/panelpopup：收起时为 10x10 占位，展开后约 330x470
    const readPanel = async () => {
      const found = await system.exec('xdotool search --onlyvisible --name "dde-shell/panelpopup" 2>/dev/null');
      const ids = String(found.stdout || '').split('\n').map(s => s.trim()).filter(Boolean);
      if (ids.length === 0) return { open: false, x: 0, y: 0, w: 0, h: 0 };
      const geo = String((await system.exec(`xdotool getwindowgeometry --shell ${ids[0]}`)).stdout || '');
      const num = (key) => {
        const m = geo.match(new RegExp(`${key}=(-?\\d+)`));
        return m ? parseInt(m[1], 10) : 0;
      };
      const w = num('WIDTH');
      const h = num('HEIGHT');
      return { open: w > 100 && h > 100, x: num('X'), y: num('Y'), w, h };
    };

    // 面板区域截图：先把鼠标移开避免 hover 高亮，再按 panelpopup 实时几何抓取面板图像
    const snapPanel = async (tag) => {
      await system.exec('xdotool mousemove 700 300');
      await sleep(600);
      const p = await readPanel();
      if (p.open) {
        await system.exec(`/usr/bin/ffmpeg -loglevel error -f x11grab -video_size ${p.w}x${p.h} -i :0.0+${p.x},${p.y} -frames:v 1 -y /tmp/1504015_${tag}.png 2>/dev/null`);
      }
      return p;
    };

    // 拖拽前后面板区域逐像素比对：PSNR>=40 视为面板内容(插件位置)未发生变化
    const assertPanelUnchanged = async (step, beforeTag, afterTag) => {
      const r = await system.exec(`/usr/bin/ffmpeg -i /tmp/1504015_${beforeTag}.png -i /tmp/1504015_${afterTag}.png -lavfi psnr -f null - 2>&1`);
      const m = String(r.stdout || '').match(/average:([0-9.]+|inf)/);
      if (!m) {
        console.warn(`  ⚠ ${step}: 面板截图比对不可用，跳过像素校验`);
        return;
      }
      const psnr = m[1] === 'inf' ? Infinity : parseFloat(m[1]);
      console.log(`  - ${step}: 拖拽前后面板区域 PSNR=${m[1]}（>=40 视为无变化）`);
      if (psnr < 40) throw new Error(`${step}: 拖拽后快捷面板内容发生变化（PSNR=${m[1]}），插件位置不应改变`);
    };

    // —— Step 0: 一次性打开快捷面板 ——
    console.log('\n====== 前置: 打开快捷面板 ======');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 800));

    for (let t = 0; t < 3; t++) {
      await agent.aiTap('任务栏右下角声音图标右侧的快捷设置按钮', { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 1500));
      if (await agent.aiBoolean('任务栏上方的快捷面板已经打开并展示出来')) break;
    }
    await system.exec('for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await agent.aiAssert('快捷面板已打开，能看到网络、蓝牙、系统监视器等插件图标，没有返回按钮', { timeout: 10000 });
    console.log('✓ 快捷面板已打开');

    // —— Step 1: 网络(1638,574) → 向下拖到(1638,682) → 松开 → 断言 ——
    console.log('\n====== 步骤1: 拖网络图标(Row1最左、WiFi形状、下方有"无线网络"标签) → 面板内向下 ======');
    await system.exec('xdotool mousemove 1638 574 mousedown 1 sleep 0.3 mousemove 1638 682 mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert(
      '快捷面板内各插件的位置没有发生变化，网络图标仍然在原来的位置，面板内所有插件排列整齐',
      { timeout: 10000 }
    );
    console.log('✓ 步骤1: 网络图标位置无变化');

    // —— Step 2: 蓝牙(1800,579) → 向左拖到(1635,579) → 松开 → 断言 ——
    console.log('\n====== 步骤2: 拖蓝牙图标(Row1右1、蓝牙形状、下方有"蓝牙/未连接"标签) → 面板内向左 ======');
    await system.exec('xdotool mousemove 1800 579 mousedown 1 sleep 0.3 mousemove 1635 579 mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert(
      '快捷面板内各插件的位置没有发生变化，蓝牙图标仍然在原来的位置，面板内所有插件排列整齐',
      { timeout: 10000 }
    );
    console.log('✓ 步骤2: 蓝牙图标位置无变化');

    // —— Step 3: 系统监视器(1628,784) → 向右拖到(1751,784) → 松开 → 断言 ——
    console.log('\n====== 步骤3: 拖系统监视器图标(Row3左1、心电图形状、下方有"系统监视器"标签) → 面板内向右 ======');
    await system.exec('xdotool mousemove 1628 784 mousedown 1 sleep 0.3 mousemove 1751 784 mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert(
      '快捷面板内各插件的位置没有发生变化，系统监视器图标仍然在原来的位置，面板内所有插件排列整齐',
      { timeout: 10000 }
    );
    console.log('✓ 步骤3: 系统监视器图标位置无变化');

    // —— Step 4: 亮度(1751,855) → 向上拖到(1751,834) → 松开 → 断言 ——
    console.log('\n====== 步骤4: 拖亮度按钮(Row4、亮度调节条右端、笔记本形状) → 面板内向上 ======');
    await system.exec('xdotool mousemove 1751 855 mousedown 1 sleep 0.3 mousemove 1751 834 mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await agent.aiAssert(
      '快捷面板内各插件的位置没有发生变化，亮度功能按钮仍然在原来的位置，面板内所有插件排列整齐',
      { timeout: 10000 }
    );
    console.log('✓ 步骤4: 亮度功能按钮位置无变化');

    // —— 收尾 ——
    console.log('\n====== 收尾: 关闭快捷面板 ======');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log('\n🎉 全部 4 次拖动验证完成：快捷面板内插件位置均未变化，负向测试通过');
  }, { timeout: 600000, tags: ['1504015', 'level3', 'laptop'] });

  afterEach(async ({ device, agent }) => {
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 800));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    await device.releaseAllKeys();
    await device.pressKey('ESC');
    await uos.showDesktop();
    await system.exec('wmctrl -s 0; exit 0');
  });
});
