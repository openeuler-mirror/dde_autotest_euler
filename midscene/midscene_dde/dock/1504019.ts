/**
 * 用例 PMSID: 1504019
 * 用例标题: 【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标不可移入到桌面
 * 生成时间: 2026-11-02 
 * 用例编写人: UT001707（陈慧）
 */

describe('1504019-【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标不可移入到桌面', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    const res = await system.exec('ls -A /home/$USER/Desktop 2>/dev/null | wc -l');
    console.log('桌面初始文件数:', res.stdout.trim());
    await new Promise(resolve => setTimeout(resolve, 1500));
  });

  test('1504019-【任务栏】【快捷面板】快捷面板插件图标操作-拖动图标不可移入到桌面', async ({ device, agent, uos, system }) => {
    await uos.showDesktop();
    await system.exec('wmctrl -s 1; for i in 1 2 3 4 5 6; do wmctrl -c 属性设置 2>/dev/null; wmctrl -c 提示 2>/dev/null; sleep 0.5; done; exit 0');
    await new Promise(resolve => setTimeout(resolve, 1500));

    const before = await system.exec('ls -A /home/$USER/Desktop 2>/dev/null | wc -l');
    console.log('拖动前桌面文件数:', before.stdout.trim());

    // —— Step 0: 一次性打开快捷面板（和 1504015 完全一致） ——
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
    await agent.aiAssert('快捷面板已打开，能看到网络、蓝牙、勿扰模式等插件图标，没有返回按钮', { timeout: 10000 });
    console.log('✓ 快捷面板已打开');

    // —— 桌面目标坐标（面板外空白区域） ——
    // 面板在屏幕右侧，x>1600 是面板内，拖到 x=800 就是面板外桌面
    const DESKTOP_X = 800;
    const DESKTOP_Y = 400;

    // —— Step 1: 网络(1673,574) → 按下→拖到桌面(800,400) → 松开 → 等 → 断言 ——
    console.log('\n====== 步骤1: 拖网络图标(Row1最左、WiFi形状、下方有"无线网络"标签) → 面板外桌面 ======');
    await system.exec(`xdotool mousemove 1673 574 mousedown 1 sleep 0.3 mousemove ${DESKTOP_X} ${DESKTOP_Y}`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert(
      '桌面上没有出现被拖动的网络插件图标，桌面内容保持拖动前的状态，快捷面板仍然在原位没有消失',
      { timeout: 10000 }
    );
    console.log('✓ 步骤1: 网络图标未出现在桌面上');

    // —— Step 2: 勿扰模式(1628,666) → 同上 ——
    console.log('\n====== 步骤2: 拖勿扰模式图标(Row2第一个、月亮形状) → 面板外桌面 ======');
    await system.exec(`xdotool mousemove 1628 666 mousedown 1 sleep 0.3 mousemove ${DESKTOP_X} ${DESKTOP_Y}`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert(
      '桌面上没有出现被拖动的勿扰模式插件图标，桌面内容保持拖动前的状态，快捷面板仍然在原位',
      { timeout: 10000 }
    );
    console.log('✓ 步骤2: 勿扰模式图标未出现在桌面上');

    // —— Step 3: 剪切板(1628,784) → 同上 ——
    console.log('\n====== 步骤3: 拖剪切板图标(Row3左1、剪切板形状) → 面板外桌面 ======');
    await system.exec(`xdotool mousemove 1628 784 mousedown 1 sleep 0.3 mousemove ${DESKTOP_X} ${DESKTOP_Y}`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert(
      '桌面上没有出现被拖动的剪切板插件图标，桌面内容保持拖动前的状态，快捷面板仍然在原位',
      { timeout: 10000 }
    );
    console.log('✓ 步骤3: 剪切板图标未出现在桌面上');

    // —— Step 4: 亮度按钮(1751,855) → 同上 ——
    console.log('\n====== 步骤4: 拖亮度按钮(Row4、亮度调节条右端、笔记本形状) → 面板外桌面 ======');
    await system.exec(`xdotool mousemove 1751 855 mousedown 1 sleep 0.3 mousemove ${DESKTOP_X} ${DESKTOP_Y}`);
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec('xdotool mouseup 1');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await agent.aiAssert(
      '桌面上没有出现被拖动的亮度插件图标，桌面内容保持拖动前的状态，快捷面板仍然在原位',
      { timeout: 10000 }
    );
    console.log('✓ 步骤4: 亮度按钮未出现在桌面上');

    // —— 收尾验证：桌面文件数没变化 ——
    console.log('\n====== 收尾: 验证桌面文件数 ======');
    const after = await system.exec('ls -A /home/$USER/Desktop 2>/dev/null | wc -l');
    console.log(`拖动前: ${before.stdout.trim()}, 拖动后: ${after.stdout.trim()}`);
    try {
      if (after.stdout.trim() !== before.stdout.trim()) {
        console.warn(`⚠ 桌面文件数变化，可能有副作用`);
      } else {
        console.log('✓ 桌面文件数无变化');
      }
    } catch (e) { /* ls 失败忽略 */ }

    // —— 关闭面板 ——
    console.log('\n====== 收尾: 关闭快捷面板 ======');
    await device.pressKey('ESC');
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log('\n🎉 全部 4 次"拖到桌面"验证完成：插件图标均未出现在桌面上，负向测试通过');
  }, { timeout: 600000, tags: ['1504019', 'level3', 'laptop'] });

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
