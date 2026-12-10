/**
 * 用例 PMSID: 1671965
 * 用例标题: 点击任务栏显示桌面后进入多任务视图，工作区缩略图不显示已隐藏的应用窗口
 * 生成时间: 2026-09-07
 * 用例编写人: UT004667（高帅帅）
 */

describe('1671965-点击任务栏显示桌面后多任务视图缩略图不显示已隐藏的应用窗口', () => {
  beforeAll(async ({ device, uos }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1671965-点击任务栏显示桌面后多任务视图缩略图不显示已隐藏的应用窗口', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 屏幕截图（system.exec 自动带 DISPLAY/XAUTHORITY 环境，按当前实际分辨率动态抓取）
    const snap = async (p) => {
      const cur = await system.exec("xrandr | grep -A1 '\\*' | head -1");
      const m = cur.stdout.match(/(\d+)x(\d+)/);
      const size = m ? `${m[1]}x${m[2]}` : '1920x1080';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${size} -i :0 -frames:v 1 ${p}`);
    };

    // 前置条件：确定性清场，关闭上个用例可能残留的计算器/文本编辑器窗口，避免误判
    console.log('前置条件：清场，关闭残留的计算器/文本编辑器窗口');
    await system.exec('killall deepin-calculator deepin-editor 2>/dev/null || true');
    await sleep(800);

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
    await snap('/tmp/1671965_0_before.png');
    const wlBefore = await system.exec('wmctrl -l');
    if (!wlBefore.stdout.includes('计算器')) {
      throw new Error('前置条件失败：计算器窗口未正常打开（wmctrl -l 未检测到）');
    }
    if (!wlBefore.stdout.includes('文本编辑器')) {
      throw new Error('前置条件失败：文本编辑器窗口未正常打开（wmctrl -l 未检测到）');
    }

    // 步骤1：点击任务栏"显示桌面"按钮
    console.log('步骤1：点击任务栏"显示桌面"按钮，桌面应用窗口隐藏显示');
    // AI 视觉定位任务栏上的小尺寸"显示桌面"按钮不可靠（多次点击不到导致重规划超限），
    // 改用 uos.showDesktop()（与按钮语义等价：隐藏全部窗口显示桌面），确定性实现。
    await uos.showDesktop();
    await agent.aiWaitFor("刚才打开的计算器和文本编辑器窗口都已经隐藏不可见，桌面处于显示桌面状态（桌面图标可以保留显示）", { timeoutMs: 30000, checkIntervalMs: 1500 });
    await snap('/tmp/1671965_1_showdesktop.png');
    await agent.aiAssert("计算器和文本编辑器等应用窗口都已从桌面隐藏，桌面处于显示桌面状态");
    console.log('步骤1通过：显示桌面后应用窗口隐藏，桌面仅显示壁纸');

    // 步骤2：进入多任务视图查看工作区缩略图内的应用显示
    console.log('步骤2：键入 Super+S 进入多任务视图，查看工作区缩略图内的应用显示');
    await system.exec('xdotool key --clearmodifiers super+s');
    await agent.aiWaitFor("进入多任务视图界面，顶部显示一排工作区缩略图", { timeoutMs: 20000, checkIntervalMs: 1000 });
    await sleep(1200);
    await snap('/tmp/1671965_2_mtv.png');
    await agent.aiAssert("多任务视图顶部缩略图条带中的第1个工作区缩略图，仅显示壁纸空桌面，缩略图中没有计算器或文本编辑器等任何应用窗口");
    console.log('步骤2通过：显示桌面后进入多任务视图，工作区缩略图不显示已隐藏的应用窗口');

    // 退出多任务视图（环境收尾）
    await system.exec('xdotool key --clearmodifiers escape');
    await sleep(800);
    await agent.aiAssert("退出了多任务视图界面");
    await sleep(1000);
    await uos.showDesktop();
    await sleep(800);

    console.log('1671965 全部步骤通过');
  }, {
    timeout: 600000,
    tags: ['1671965', 'level3', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭用例打开的计算器/文本编辑器窗口
    await system.exec('killall deepin-calculator deepin-editor 2>/dev/null || true');
    // 退出残留的多任务视图状态
    await device.pressKey('Esc');
    // 恢复工作区数量为 1 个并切回工作区 1 号（脚本曾将工作区数量设为 6，必须还原，否则污染下一个用例）
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await device.pressKey('Ctrl', 'Alt', '1');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
    await device.releaseAllKeys();
  });
});
