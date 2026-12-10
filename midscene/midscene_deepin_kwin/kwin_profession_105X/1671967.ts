/**
 * 用例 PMSID: 1671967
 * 用例标题: 切换屏幕分辨率后查看多任务内属性布局
 * 生成时间: 2026-09-07
 * 用例编写人: UT004667（高帅帅）
 */

describe('1671967-切换屏幕分辨率后查看多任务内属性布局', () => {
  let originalMode = '1920x1080';

  beforeAll(async ({ device, uos, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 记录当前分辨率，供跑测后还原
    const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
    const m = cur.stdout.match(/(\d+)x(\d+)/);
    if (m) originalMode = `${m[1]}x${m[2]}`;
    console.log(`当前分辨率: ${originalMode}`);
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1671967-切换屏幕分辨率后查看多任务内属性布局', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 屏幕截图（按当前实际分辨率动态抓取，system.exec 自动带 DISPLAY/XAUTHORITY 环境）
    const snap = async (p) => {
      const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
      const m = cur.stdout.match(/(\d+)x(\d+)/);
      const size = m ? `${m[1]}x${m[2]}` : '1920x1080';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 ${p}`);
    };

    // 前置条件：工作区数量为6个，当前工作区为1号
    console.log('前置条件：工作区数量调整为6个，当前工作区切到1号');
    await system.exec('wmctrl -n 6');
    await sleep(800);
    await device.pressKey('Ctrl', 'Alt', '1');
    await uos.showDesktop();
    await sleep(1000);

    // 前置条件：桌面打开一些应用窗口
    console.log('前置条件：桌面打开计算器、文本编辑器窗口');
    await uos.openApp("计算器", 3000, 30000);
    await agent.aiWaitFor("计算器窗口显示在桌面");
    await uos.openApp("文本编辑器", 3000, 30000);
    await agent.aiWaitFor("文本编辑器窗口显示在桌面");
    await sleep(1500);

    // 步骤1：切换当前电脑所支持的分辨率（选择与当前 16:9 同比例的 1280x720，保证多任务视图布局比例一致）
    console.log('步骤1：使用 xrandr 切换分辨率为 1280x720');
    const displayInfo = await system.exec("xrandr | grep ' connected' | head -1 | awk '{print $1}'");
    const displayName = displayInfo.stdout.trim();
    console.log(`显示器名称: ${displayName}`);
    assertTrue(displayName.length > 0, '未检测到已连接的显示器');

    const modeInfo = await system.exec("xrandr | grep '1280x720' | head -1");
    const rateMatch = modeInfo.stdout.match(/(\d+\.\d+)/);
    const refreshRate = rateMatch ? rateMatch[1] : '60.00';
    console.log(`1280x720 刷新率: ${refreshRate}Hz`);

    await system.exec(`xrandr --output ${displayName} --mode 1280x720 --rate ${refreshRate}`);
    await sleep(3000);

    const currentMode = await system.exec("xrandr | grep -A1 '\\*' | grep '1280x720'");
    assertTrue(currentMode.stdout.includes('1280x720'), '分辨率未成功更改为1280x720');
    console.log('分辨率已成功更改为1280x720');

    // 步骤1续：切换分辨率后进入多任务视图，查看属性显示
    console.log('步骤1续：键入 Super+S 进入多任务视图，查看多任务内属性显示');
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor("进入多任务视图界面，顶部显示一排工作区缩略图", { timeoutMs: 20000, checkIntervalMs: 1000 });
    await sleep(1500);
    await snap('/tmp/1671967_1_mtv_after_res.png');

    await agent.aiAssert("多任务视图顶部的工作区缩略图条带显示正常，各工作区缩略图完整显示，无错位、无变形、无空白异常");
    await agent.aiAssert("多任务视图中部的窗口缩略图卡片显示正常，卡片布局整齐，无重叠、无错位、无超出屏幕，属性显示正常");
    console.log('步骤1通过：切换分辨率后任务视图内属性显示正常');

    // 退出多任务视图，清理应用（环境收尾，不计入步骤判定）
    await device.pressKey('Esc');
    await sleep(800);
    await agent.aiAssert("退出了多任务视图界面");
    await system.exec('killall deepin-calculator 2>/dev/null || true');
    await system.exec('killall deepin-editor 2>/dev/null || true');
    await sleep(1000);
    await uos.showDesktop();
    await sleep(800);

    console.log('1671967 全部步骤通过');
  }, {
    timeout: 600000,
    tags: ['1671967', 'level3', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 后置条件：还原分辨率为切换前分辨率
    const displayInfo = await system.exec("xrandr | grep ' connected' | head -1 | awk '{print $1}'");
    const displayName = displayInfo.stdout.trim();
    if (displayName) {
      const modeInfo = await system.exec(`xrandr | grep '${originalMode}' | head -1`);
      const rateMatch = modeInfo.stdout.match(/(\d+\.\d+)/);
      const refreshRate = rateMatch ? rateMatch[1] : '60.00';
      await system.exec(`xrandr --output ${displayName} --mode ${originalMode} --rate ${refreshRate}`);
      console.log(`分辨率已还原为${originalMode} (${refreshRate}Hz)`);
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
    // 关闭用例打开的计算器/文本编辑器（即使断言中断也执行）
    await system.exec('killall deepin-calculator deepin-editor 2>/dev/null || true');
    await device.pressKey('Esc');
    // 还原工作区数量为 1 个并切回工作区 1 号（脚本曾 wmctrl -n 6）
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await device.pressKey('Ctrl', 'Alt', '1');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
    await device.releaseAllKeys();
  });
});
