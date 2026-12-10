/**
 * 用例 PMSID: 1672027
 * 用例标题: 检查默认工作区壁纸与多任务视图背景壁纸
 * 生成时间: 2026-10-30
 * 用例编写人: UT006415（孙忻心）
 */

describe('1672027-检查默认工作区壁纸与多任务视图背景壁纸', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1672027-检查默认工作区壁纸与多任务视图背景壁纸', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    const waitFor = async (cond, timeoutMs = 20000, intervalMs = 800) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (await cond()) return true;
        await sleep(intervalMs);
      }
      return false;
    };

    const screenSize = async () => {
      const r = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
      const m = r.stdout.match(/(\d{3,5})x(\d{3,5})/);
      if (!m) return { w: 1920, h: 1080 };
      return { w: parseInt(m[1]), h: parseInt(m[2]) };
    };
    const { w: SW, h: SH } = await screenSize();
    console.log(`屏幕分辨率: ${SW}x${SH}`);

    const snap = async (p) => {
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${p}`);
    };

    const workspaceCount = async () => {
      const r = await system.exec('wmctrl -d | wc -l');
      return parseInt(r.stdout.trim(), 10);
    };

    const inMultitaskView = async () => {
      const r = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects');
      return r.stdout.includes('multitaskview');
    };

    const enterMultitask = async () => {
      for (let attempt = 0; attempt < 4; attempt++) {
        await system.exec('xdotool key --clearmodifiers escape');
        await sleep(500);
        await system.exec('xdotool key --clearmodifiers super+s');
        await sleep(1500);
        if (await inMultitaskView()) return;
      }
      throw new Error('未能进入多任务视图（qdbus activeEffects 未含 multitaskview）');
    };

    // ===== 前置条件：新装系统桌面无打开窗口，工作区为默认 2 个，切回工作区 1 号 =====
    console.log('前置条件：显示桌面（无打开窗口），工作区数量调整为默认 2 个，切回工作区 1 号');
    await uos.showDesktop();
    await system.exec('killall deepin-calculator deepin-terminal dde-control-center deepin-editor 2>/dev/null || true');
    await system.exec('wmctrl -n 2');
    const wsOk = await waitFor(async () => (await workspaceCount()) === 2, 15000, 800);
    assertTrue(wsOk, `前置条件失败：工作区数量未调整为默认 2，实际=${await workspaceCount()}`);
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await sleep(1000);
    await snap('/tmp/1672027_0_desktop.png');

    // ===== 步骤1：键入 Super+S 调出多任务视图，默认顶部有两个工作区 =====
    console.log('步骤1：键入 Super+S 调出多任务视图，预期进入多任务视图界面且默认顶部有两个工作区');
    await enterMultitask();
    await sleep(1500);
    await snap('/tmp/1672027_1_mtv.png');
    await agent.aiWaitFor("进入多任务视图界面，页面上方显示一排工作区缩略图", { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert("已进入多任务视图界面");
    await agent.aiAssert("多任务视图顶部默认显示两个工作区缩略图，两个缩略图排列显示");
    const cntStep1 = await workspaceCount();
    console.log(`步骤1：当前工作区数量=${cntStep1}（应为2）`);
    assertTrue(cntStep1 === 2, `步骤1失败：多任务视图默认顶部应为两个工作区，实际=${cntStep1}`);
    console.log('步骤1通过：多任务视图正常，顶部默认两个工作区');

    // ===== 步骤2：检查任务视图壁纸，有一层深色蒙版，图案与工作区缩略图一致 =====
    console.log('步骤2：检查多任务视图壁纸，预期有一层深色蒙版，图案与工作区缩略图一致');
    await agent.aiAssert("当前多任务视图壁纸表面有一层深色蒙版（背景整体偏暗、做了变暗处理）");
    await agent.aiAssert("多任务视图壁纸的图案与顶部工作区缩略图的壁纸图案一致");
    console.log('步骤2通过：多任务视图壁纸存在深色蒙版，图案与工作区缩略图一致');

    // ===== 步骤3：查看顶部第一个工作区缩略图显示，缩略图与当前多任务视图壁纸相同 =====
    console.log('步骤3：查看顶部第一个工作区缩略图显示，预期缩略图显示与当前多任务视图壁纸相同');
    await agent.aiHover("多任务视图顶部从左至右的第一个工作区缩略图", { deepThink: true });
    await sleep(1000);
    await snap('/tmp/1672027_2_first_thumb.png');
    await agent.aiAssert("顶部第一个工作区缩略图显示正常，缩略图内容完整");
    await agent.aiAssert("顶部第一个工作区缩略图显示的壁纸图案与当前多任务视图背景壁纸相同（为同一张壁纸）");
    console.log('步骤3通过：顶部第一个工作区缩略图显示与多任务视图壁纸一致');

    await system.exec('xdotool key --clearmodifiers escape');
    await sleep(800);
    console.log('测试完成：默认工作区壁纸与多任务视图背景壁纸检查通过');
  }, {
    timeout: 600000,
    tags: ['1672027', 'level4', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
    try {
      await device.releaseAllKeys();
    } catch (e) {
      // 忽略错误
    }
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    await system.exec('xdotool key --clearmodifiers escape');
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});
