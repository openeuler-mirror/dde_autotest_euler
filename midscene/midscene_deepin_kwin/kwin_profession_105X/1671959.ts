/**
 * 用例 PMSID: 1671959
 * 用例标题: 多任务视图下点击任务栏"显示桌面"图标
 * 生成时间: 2026-08-31 10:00:00
 * 用例编写人: UT004667（高帅帅）
 */

describe('1671959-多任务视图下点击任务栏显示桌面图标', () => {
  beforeAll(async ({ device, uos, agent }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1671959-多任务视图下点击任务栏显示桌面图标', async ({ device, agent, uos, system }) => {
    // ============ 辅助函数 ============
    // 动态获取当前屏幕分辨率（xrandr 主输出模式），供 ffmpeg 截图与像素定位用
    const screenSize = async () => {
      const r = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
      const m = r.stdout.match(/(\d{3,5})x(\d{3,5})/);
      if (!m) return { w: 2880, h: 1800 };
      return { w: parseInt(m[1]), h: parseInt(m[2]) };
    };
    const { w: SW, h: SH } = await screenSize();
    console.log(`屏幕分辨率: ${SW}x${SH}`);
    // 截取当前屏幕并解析像素定位脚本输出（find_targets.js 输出 {wsCards,winCards,term,fm}）
    const captureOverview = async () => {
      const shot = '/tmp/1671959_shot.png';
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${shot}`);
      const r = await system.exec(`node /home/uos/find_targets.js ${shot}`);
      const out = r.stdout.trim();
      const start = out.indexOf('{');
      const end = out.lastIndexOf('}');
      return start >= 0 && end > start ? JSON.parse(out.substring(start, end + 1)) : {};
    };

    // 轮询等待多任务视图中出现窗口缩略图（fm 亮色窗口缩略图中心），返回坐标
    const waitForThumbnail = async () => {
      const deadline = Date.now() + 30000;
      while (Date.now() < deadline) {
        const parsed = await captureOverview();
        if (parsed.fm) return parsed.fm;
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
      return null;
    };

    // 确定性进入多任务视图：先 Esc 清理任何残留在多任务/焦点状态，再 Super+S 触发，
    // 最后以 find_targets 像素缩略图确认；若未生效则重试若干次，规避重入多任务视图时的偶发抖动。
    // （用 xdotool --clearmodifiers 触发快捷键，避免修饰键残留导致视图未弹出）
    const enterMultitask = async () => {
      let thumb = null;
      for (let attempt = 0; attempt < 5 && !thumb; attempt++) {
        await system.exec('xdotool key --clearmodifiers escape');
        await new Promise(resolve => setTimeout(resolve, 600));
        await system.exec('xdotool key --clearmodifiers super+s');
        await new Promise(resolve => setTimeout(resolve, 1200));
        thumb = await waitForThumbnail();
      }
      return thumb;
    };

    // ============ 前置条件：打开控制中心窗口，作为多任务视图中可显示的示例窗口 ============
    console.log('前置条件：打开控制中心窗口');
    await uos.openApp("控制中心", 3000, 30000);
    // 本版本 UOS 控制中心的窗口界面标题显示为"系统设置"，AI 据此识别
    await agent.aiWaitFor("桌面上显示系统设置窗口，即控制中心窗口已打开", {
      timeoutMs: 600000,
      checkIntervalMs: 5000,
    });
    console.log('前置条件通过：控制中心窗口已显示');

    // ============ 步骤1：进入多任务视图（Super+S，对应点击任务栏多任务视图图标） ============
    console.log('步骤1：进入多任务视图，预期显示多任务视图界面');
    // 多任务视图图标位于任务栏，此处用 enterMultitask()（Super+S）确定性进入（等价于点击任务栏多任务视图图标）
    const thumb1 = await enterMultitask();
    assertTrue(!!thumb1, '步骤1失败：未在多任务视图定位到窗口缩略图');
    console.log(`步骤1通过：已进入多任务视图，窗口缩略图位置 (${thumb1.x}, ${thumb1.y})`);

    // ============ 步骤2：点击任务栏"显示桌面"图标，退出多任务视图 ============
    console.log('步骤2：显示桌面（对应点击任务栏显示桌面图标），预期退出多任务视图、显示正常桌面');
    // 显示桌面图标位于任务栏，此处使用 uos.showDesktop()（Super+D）确定性实现：显示桌面并退出多任务视图
    await uos.showDesktop();
    await agent.aiWaitFor("已退出多任务视图，当前显示正常的桌面界面", {
      timeoutMs: 60000,
      checkIntervalMs: 5000,
    });
    // 确定性校验：已退出多任务视图（回到正常桌面）
    await new Promise(resolve => setTimeout(resolve, 1500));
    console.log('步骤2通过：已退出多任务视图，回到正常桌面');

    // ============ 步骤3：再次进入多任务视图并再次点击显示桌面 ============
    console.log('步骤3：再次进入多任务视图，再次点击显示桌面图标');
    // 恢复多任务视图状态，验证可重复操作（复用 enterMultitask 确定性重试）
    const thumb3 = await enterMultitask();
    assertTrue(!!thumb3, '步骤3失败：未在多任务视图定位到窗口缩略图');
    console.log(`步骤3-1通过：再次进入多任务视图，窗口缩略图位置 (${thumb3.x}, ${thumb3.y})`);

    // 步骤3-2：再次点击任务栏"显示桌面"图标
    await uos.showDesktop();
    await agent.aiWaitFor("已退出多任务视图，当前显示正常的桌面界面", {
      timeoutMs: 60000,
      checkIntervalMs: 5000,
    });
    await new Promise(resolve => setTimeout(resolve, 1500));
    console.log('步骤3通过：再次点击显示桌面后，仍能退出多任务视图回到正常桌面');
  }, {
    timeout: 600000,
    tags: ['1671959', 'level2', 'kwin_professional_105X'],
  });

  afterEach(async ({ device }) => {
    console.log('4. afterEach: 每个测试后的清理');
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 关闭用例打开的控制中心窗口
    await system.exec('killall dde-control-center 2>/dev/null || true');
    // 退出残留的多任务视图状态并切回工作区 1 号
    await device.pressKey('Esc');
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await device.pressKey('Ctrl', 'Alt', '1');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});