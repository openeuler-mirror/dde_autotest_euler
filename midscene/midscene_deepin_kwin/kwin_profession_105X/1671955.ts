/**
 * 用例 PMSID: 1671955
 * 用例标题: 应用窗口打开弹窗后进多任务视图切换工作区
 * 生成时间: 2026-09-04
 * 用例编写人: UT004667（高帅帅）
 */

describe('1671955-应用窗口打开弹窗后进多任务视图切换工作区', () => {
  beforeAll(async ({ device, uos }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1671955-应用窗口打开弹窗后进多任务视图切换工作区', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 屏幕截图（system.exec 自动带 DISPLAY/XAUTHORITY 环境，按当前实际分辨率动态抓取）
    const snap = async (p) => {
      const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
      const m = cur.stdout.match(/(\d+)x(\d+)/);
      const size = m ? `${m[1]}x${m[2]}` : '1920x1080';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 ${p}`);
    };
    // 计算两张截图"顶部工作区缩略图条带"区域的 PSNR：值越小差异越大，切换生效时显著小于不切换时
    // 条带裁剪区域按当前分辨率等比缩放（基准 1920x1080 -> 660x70@(100,55)），保证跨分辨率可移植
    const stripPsnr = async (f1, f2, size) => {
      const [SW, SH] = size.split('x').map(Number);
      const kx = SW / 1920, ky = SH / 1080;
      const cw = Math.round(660 * kx), ch = Math.round(70 * ky);
      const cx = Math.round(100 * kx), cy = Math.round(55 * ky);
      const r = await system.exec(`ffmpeg -y -i ${f1} -i ${f2} -filter_complex "[0:v]crop=${cw}:${ch}:${cx}:${cy}[a];[1:v]crop=${cw}:${ch}:${cx}:${cy}[b];[a][b]psnr" -f null - 2>&1`);
      const m = r.stdout.match(/average:([0-9.]+)/);
      return m ? parseFloat(m[1]) : Infinity;
    };
    // 判断切换工作区是否生效：条带区像素差异显著（PSNR 明显低于无切换基线）
    const assertSwitchVisual = async (before, after) => {
      const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
      const m = cur.stdout.match(/(\d+)x(\d+)/);
      const size = m ? `${m[1]}x${m[2]}` : '1920x1080';
      const psnr = await stripPsnr(before, after, size);
      console.log(`条带区 PSNR=${psnr}（判定切换生效阈值 <22，无切换基线约27）`);
      if (psnr >= 22) throw new Error(`切换工作区视觉未生效（条带区 PSNR=${psnr}>=22，画面无明显变化）`);
    };

    // 前置条件：工作区数量为6个，当前工作区为1号
    console.log('前置条件：工作区数量调整为6个，当前工作区切到1号');
    await system.exec('wmctrl -n 6');
    await sleep(800);
    await device.pressKey('Ctrl', 'Alt', '1');
    await uos.showDesktop();
    await sleep(1000);

    // ===== 场景一：应用商店搜索弹窗 =====
    console.log('场景一步骤1：桌面打开应用商店窗口，鼠标定位到搜索框位置，搜索框下方出现一个弹窗');
    await uos.openApp("应用商店", 3000, 30000);
    await agent.aiWaitFor("应用商店窗口显示在桌面");
    await agent.aiTap("应用商店窗口顶部的搜索框", { deepThink: true });
    await sleep(1500);
    await agent.aiWaitFor("应用商店搜索框下方出现搜索联想下拉弹窗");

    // 场景一步骤2：键入 super+s 进入多任务视图
    console.log('场景一步骤2：键入 Super+S 进入多任务视图');
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor("进入多任务视图界面，页面显示窗口缩略图", { timeoutMs: 20000, checkIntervalMs: 1000 });
    await sleep(1000);

    // 场景一步骤3a：鼠标点击其他工作区后再点击第1个工作区
    console.log('场景一步骤3a：鼠标点击第2个工作区缩略图');
    await agent.aiTap("多任务视图顶部一排工作区缩略图中的第2个缩略图", { deepThink: true });
    await sleep(1500);
    await agent.aiWaitFor("顶部工作区缩略图中，第2个工作区被选中（高亮/选中边框），当前切换到第2个工作区", { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert("当前处于第2个工作区，且仍处于多任务视图界面");

    console.log('场景一步骤3a：鼠标再点击第1个工作区缩略图');
    await agent.aiTap("多任务视图顶部一排工作区缩略图中的第1个缩略图", { deepThink: true });
    await sleep(1500);
    await agent.aiWaitFor("顶部工作区缩略图中，第1个工作区被选中（高亮/选中边框），当前切回第1个工作区", { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert("当前切回第1个工作区，且仍处于多任务视图界面");

    // 场景一步骤3b：通过快捷键 super+左/右键切换工作区（用截图像素差异判定切换生效）
    console.log('场景一步骤3b：键入 Super+Right 切换工作区');
    await snap('/tmp/1671955_s1a.png');
    await device.pressKey('Super', 'Right');
    await sleep(1500);
    await snap('/tmp/1671955_s1b.png');
    await assertSwitchVisual('/tmp/1671955_s1a.png', '/tmp/1671955_s1b.png');

    console.log('场景一步骤3b：键入 Super+Left 切换工作区');
    await snap('/tmp/1671955_s1c.png');
    await device.pressKey('Super', 'Left');
    await sleep(1500);
    await snap('/tmp/1671955_s1d.png');
    await assertSwitchVisual('/tmp/1671955_s1c.png', '/tmp/1671955_s1d.png');

    // 核心断言：上述切换操作后多任务视图仍处于活动状态（未自动退出）
    console.log('核心断言：切换工作区后仍处于多任务视图界面，未自动退出');
    await agent.aiAssert("切换工作区后仍处于多任务视图界面，未自动退出多任务视图");
    console.log('场景一通过：应用商店搜索弹窗场景下切换工作区功能正常，未自动退出多任务视图');

    // 退出多任务视图，清理应用商店（环境收尾，不计入步骤判定）
    await device.pressKey('Esc');
    await sleep(800);
    await agent.aiAssert("退出了多任务视图界面");
    await system.exec('killall deepin-home-appstore-client 2>/dev/null || true');
    await sleep(1000);
    await uos.showDesktop();
    await sleep(800);

    // ===== 场景二：日历新建日程弹窗 =====
    console.log('场景二步骤1：桌面打开日历窗口，点击新建日程按钮弹出新建日历弹窗');
    await uos.openApp("日历", 3000, 30000);
    await agent.aiWaitFor("日历窗口显示在桌面");
    await agent.aiTap("日历窗口中的新建日程按钮", { deepThink: true });
    await sleep(1500);
    await agent.aiWaitFor("日历界面弹出新建日程窗口/弹窗");

    // 场景二步骤2：键入 super+s 进入多任务视图
    console.log('场景二步骤2：键入 Super+S 进入多任务视图');
    await device.pressKey('Super', 'S');
    await agent.aiWaitFor("进入多任务视图界面，页面显示窗口缩略图", { timeoutMs: 20000, checkIntervalMs: 1000 });
    await sleep(1000);

    // 场景二步骤3a：鼠标点击其他工作区后再点击第1个工作区
    console.log('场景二步骤3a：鼠标点击第2个工作区缩略图');
    await agent.aiTap("多任务视图顶部一排工作区缩略图中的第2个缩略图", { deepThink: true });
    await sleep(1500);
    await agent.aiWaitFor("顶部工作区缩略图中，第2个工作区被选中（高亮/选中边框），当前切换到第2个工作区", { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert("当前处于第2个工作区，且仍处于多任务视图界面");

    console.log('场景二步骤3a：鼠标再点击第1个工作区缩略图');
    await agent.aiTap("多任务视图顶部一排工作区缩略图中的第1个缩略图", { deepThink: true });
    await sleep(1500);
    await agent.aiWaitFor("顶部工作区缩略图中，第1个工作区被选中（高亮/选中边框），当前切回第1个工作区", { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert("当前切回第1个工作区，且仍处于多任务视图界面");

    // 场景二步骤3b：通过快捷键 super+左/右键切换工作区（用截图像素差异判定切换生效）
    console.log('场景二步骤3b：键入 Super+Right 切换工作区');
    await snap('/tmp/1671955_s2a.png');
    await device.pressKey('Super', 'Right');
    await sleep(1500);
    await snap('/tmp/1671955_s2b.png');
    await assertSwitchVisual('/tmp/1671955_s2a.png', '/tmp/1671955_s2b.png');

    console.log('场景二步骤3b：键入 Super+Left 切换工作区');
    await snap('/tmp/1671955_s2c.png');
    await device.pressKey('Super', 'Left');
    await sleep(1500);
    await snap('/tmp/1671955_s2d.png');
    await assertSwitchVisual('/tmp/1671955_s2c.png', '/tmp/1671955_s2d.png');

    // 核心断言：上述切换操作后多任务视图仍处于活动状态（未自动退出）
    console.log('核心断言：切换工作区后仍处于多任务视图界面，未自动退出');
    await agent.aiAssert("切换工作区后仍处于多任务视图界面，未自动退出多任务视图");
    console.log('场景二通过：日历新建日程弹窗场景下切换工作区功能正常，未自动退出多任务视图');

    // 退出多任务视图，清理日历（环境收尾，不计入步骤判定）
    await device.pressKey('Esc');
    await sleep(800);
    await agent.aiAssert("退出了多任务视图界面");
    await system.exec('killall dde-calendar 2>/dev/null || true');
    await sleep(1000);
    await uos.showDesktop();

    console.log('1671955 全部步骤通过');
  }, {
    timeout: 600000,
    tags: ['1671955', 'level3', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭用例打开的应用（应用商店、日历），确保断言中断时仍被清理
    await system.exec('killall deepin-home-appstore-client dde-calendar 2>/dev/null || true');
    // 退出残留的多任务视图状态并切回工作区 1 号（脚本曾 wmctrl -n 6，必须还原，否则污染下一个用例）
    await device.pressKey('Esc');
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await device.pressKey('Ctrl', 'Alt', '1');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
    await device.releaseAllKeys();
  });
});
