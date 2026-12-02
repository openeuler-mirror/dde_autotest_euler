/**
 * 用例 PMSID: 1503881
 * 用例标题: 【任务栏】【托盘区域】【勿扰模式】托盘区域勿扰模式-取消托盘区域驻留
 * 生成时间: 2026-10-19
 * 用例编写人: UT005571(王艺桥)
 */

describe('1503881-【任务栏】【托盘区域】【勿扰模式】托盘区域勿扰模式-取消托盘区域驻留', () => {
  const SET_DND = (on) => `dde-dconfig --set -a org.deepin.dde.shell -r org.deepin.dde.shell.notification -k dndMode -v ${on}`;
  const SHOW_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 1";
  const HIDE_TRAY = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 setItemOnDock ssb 'Dock_Quick_Plugins' 'dnd-mode-key' 0";
  // 从 Dock1 插件列表解析"勿扰模式"当前是否在托盘区域驻留（true/false）
  const GET_TRAY_VISIBLE = "busctl --user call org.deepin.dde.Dock1 /org/deepin/dde/Dock1 org.deepin.dde.Dock1 plugins | grep -oP '\"dnd-mode-key\".*?\\.svg\"\\s+\\K(true|false)'";

  // 轮询等待托盘区域"勿扰模式"驻留状态达到期望值（确定性校验，规避视觉抖动）
  const waitTrayVisible = async (system, expected, timeoutMs = 600000) => {
    const start = Date.now();
    let last = null;
    while (Date.now() - start < timeoutMs) {
      const out = (await system.exec(GET_TRAY_VISIBLE)).stdout || '';
      last = out.trim();
      if (last === String(expected)) return;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    throw new Error(`任务栏托盘勿扰模式驻留状态校验超时，期望 visible=${expected}，实际=${last}`);
  };

  // 截取任务栏右侧托盘图标区域（排除右侧时钟与桌面指示图标），返回该区域的列灰度均值数组。
  // 说明：视觉模型会把护眼模式等圆形图标误认成月亮图标，因此"托盘图标消失/靠拢"改用像素对比做确定性判定。
  const getTrayProfile = async (system) => {
    const dims = (await system.exec('xdpyinfo | awk \'/dimensions:/{print $2;exit}\'')).stdout.trim();
    const [w, h] = dims.split('x').map(Number);
    const x0 = Math.round(w * 0.78);
    trayProfileX0 = x0;
    const cw = Math.round(w * 0.15);
    // 鼠标移到左上角，避免悬停高亮影响取样
    await system.exec('xdotool mousemove 10 10');
    await new Promise(resolve => setTimeout(resolve, 500));
    await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${w}x${h} -i :0 -frames:v 1 /tmp/tray_probe.png`);
    const out = (await system.exec(`ffmpeg -loglevel error -i /tmp/tray_probe.png -vf "crop=${cw}:24:${x0}:${h - 40},scale=${cw}:1,format=gray" -f rawvideo -pix_fmt gray - | od -An -tu1 -v`)).stdout || '';
    return out.trim().split(/\s+/).map(Number);
  };

  // 对比两次托盘区域列灰度，changed 为差异明显的列数，max 为最大差值
  const diffProfile = (a, b) => {
    const n = Math.min(a.length, b.length);
    let changed = 0;
    let max = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(a[i] - b[i]);
      if (d > 20) changed++;
      if (d > max) max = d;
    }
    return { changed, max, n };
  };

  // 托盘基线（勿扰模式驻留时的托盘图标布局）
  let trayBaseline = [];
  // 托盘取样区域在屏幕上的左边界（用于把 trayBaselineX 换算成剖面数组下标）
  let trayProfileX0 = 0;
  // 勿扰模式图标驻留时的中心横坐标（用于校验"重新勾选后回到原位置"）
  let trayBaselineX = 0;

  // AI 定位偶发解析失败（invalid bbox data），对关键点击做重试
  const tapWithRetry = async (agent, target, times = 3) => {
    let lastError = null;
    for (let i = 0; i < times; i++) {
      try {
        await agent.aiTap(target, { deepThink: true });
        return;
      } catch (error) {
        lastError = error;
        console.log(`点击"${target}"失败（第 ${i + 1} 次）：${error && error.message}`);
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }
    throw lastError;
  };

  // 打开控制中心并进入"个性化 → 桌面和任务栏 → 插件区域"页面
  const openPluginPage = async (uos, agent) => {
    await uos.openApp('控制中心');
    await agent.aiWaitFor("'系统'文字可见", { timeoutMs: 600000 });
    await tapWithRetry(agent, '个性化');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await tapWithRetry(agent, '桌面和任务栏');
    await new Promise(resolve => setTimeout(resolve, 1500));
    await tapWithRetry(agent, '插件区域');
    await agent.aiWaitFor('已进入个性化-桌面和任务栏-插件区域页面，页面列出了可在任务栏插件区域显示的图标开关（如电池、多任务视图、飞行模式等）', { timeoutMs: 600000 });
  };

  // 关闭控制中心：控制中心窗口内部也带有"勿扰模式"的月亮图标，
  // 不关闭时视觉模型会把窗口内的月亮误认为任务栏托盘区域的图标，导致校验误判
  const closeControlCenter = async (system) => {
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 2500));
  };

  // 滚动插件区域列表，用于把"勿扰模式"调整到便于点击的位置
  const scrollPluginList = async (agent, direction, distance) => {
    await agent.aiScroll('插件区域页面中列出各图标开关的列表区域', { direction, distance });
    await new Promise(resolve => setTimeout(resolve, 1200));
  };

  // 点击"勿扰模式"勾选框，并以任务栏托盘驻留状态（确定性状态）确认点击是否真正生效；
  // 未生效时更换描述并微调列表滚动位置重试，最多 3 次，规避点击落点抖动
  const setDndTrayResidencyByUi = async (agent, system, expected) => {
    const targets = ['勿扰模式右侧的勾选框', '勿扰模式这一行最右侧的圆形勾选框', '勿扰模式'];
    let actual = '';
    for (let i = 0; i < targets.length; i++) {
      await agent.aiTap(targets[i], { deepThink: true });
      await new Promise(resolve => setTimeout(resolve, 2000));
      actual = ((await system.exec(GET_TRAY_VISIBLE)).stdout || '').trim();
      console.log(`第 ${i + 1} 次点击"${targets[i]}"后，托盘驻留状态=${actual}（期望 ${expected}）`);
      if (actual === String(expected)) return;
      // 本次点击未生效：微调滚动位置后重试，避免连续命中同一落点
      await scrollPluginList(agent, i === 0 ? 'up' : 'down', 5);
    }
    throw new Error(`点击"勿扰模式"勾选框后托盘驻留状态未变为 ${expected}，实际=${actual}`);
  };

  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    await uos.showDesktop();
    await device.releaseAllKeys();
    // 前置：勿扰模式在任务栏-托盘区域驻留；打开控制中心-个性化-任务栏界面
    await system.exec(SET_DND(false));
    // 先移除再驻留，强制托盘重新展开（托盘默认会回落到"收起态"，月亮图标藏在展开箭头内不可见，
    // 此时视觉断言"托盘区域显示月亮图标"会误判失败）
    await system.exec(HIDE_TRAY);
    await new Promise(resolve => setTimeout(resolve, 1500));
    await system.exec(SHOW_TRAY);
    await new Promise(resolve => setTimeout(resolve, 3000));
    // 确定性确认前置：Dock1 插件列表中勿扰模式处于驻留状态
    await waitTrayVisible(system, true);
    // 记录勿扰模式驻留时的托盘图标布局基线（像素列灰度），用于后续判定图标消失
    trayBaseline = await getTrayProfile(system);
    // 前置确认：勿扰模式正在任务栏-托盘区域驻留，且图标可点击（左键点击能弹出含"勿扰模式设置"的迷你面板）；
    // 同时记录其中心横坐标，用于校验"重新勾选后回到原位置"
    const { leftClickTrayDnd } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    const baseHit = await leftClickTrayDnd(agent, system, device);
    trayBaselineX = baseHit.center.x;
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1200));
    console.log(`勿扰模式图标驻留基线位置: x=${trayBaselineX}`);
    // 前置：打开控制中心，进入 个性化 → 桌面和任务栏 → 插件区域
    await openPluginPage(uos, agent);
  });

  beforeEach(async ({ device }) => {
    console.log('2. beforeEach: 每个测试前的准备');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  test('1503881-【任务栏】【托盘区域】【勿扰模式】托盘区域勿扰模式-取消托盘区域驻留', async ({ agent, uos, system, device }) => {
    // 前置确认：插件区域中"勿扰模式"处于已勾选状态
    // 说明：插件区域列表中"勿扰模式"位于列表下方，不向下滚动则其勾选框不可见，故必须保留该滚动
    await agent.aiScroll('插件区域页面中列出各图标开关的列表区域', { direction: 'down', distance: 20 });
    await new Promise(resolve => setTimeout(resolve, 1000));
    await agent.aiAssert('插件区域页面中，"勿扰模式"的勾选框处于已勾选状态');

    // 步骤1：取消勾选勿扰模式
    console.log('步骤 1: 取消勾选勿扰模式');
    await setDndTrayResidencyByUi(agent, system, false);
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 校验1-1：勿扰模式勾选图标状态改变
    await agent.aiAssert('插件区域页面中，"勿扰模式"的勾选框变为未勾选状态');

    // 校验1-2：任务栏-托盘区域的勿扰模式图标消失，且任务栏其他图标能向左（下）覆盖其位置
    // 先关闭控制中心（其窗口内也有月亮图标，会干扰视觉判断），再用 Dock1 插件列表的驻留状态做确定性判定；
    // 视觉模型会把护眼模式等圆形图标误认成月亮，故"图标消失/其余图标覆盖原位置"改用托盘区域像素对比判定：
    // 移除图标后托盘布局必然变化（差异列数与最大差值均超过阈值），证明图标已消失且其余图标移动覆位
    await closeControlCenter(system);
    await waitTrayVisible(system, false);
    const trayAfterRemove = await getTrayProfile(system);
    const removedDiff = diffProfile(trayBaseline, trayAfterRemove);
    console.log(`移除后托盘布局差异: ${JSON.stringify(removedDiff)}`);
    if (removedDiff.changed < 10 || removedDiff.max < 40) {
      throw new Error(`托盘布局未发生预期变化，勿扰模式图标可能仍在托盘区域: ${JSON.stringify(removedDiff)}`);
    }
    // 校验1-2 补充（方向性）：其余图标向左覆盖被移除图标的位置
    // 说明：以"勿扰模式原槽位（trayBaselineX）在移除后仍被深色图标像素占据"证明左侧图标已补位；
    //       托盘为右对齐布局，图标补位后深色像素总量不会大幅减少（减少量取决于被移除图标的实心程度），
    //       故仅要求深色像素不增加，作为辅助判定
    const darkNear = (p, idx, radius = 12) => {
      let n = 0;
      for (let i = Math.max(0, idx - radius); i < Math.min(p.length, idx + radius); i++) {
        if (p[i] < 205) n++;
      }
      return n;
    };
    const darkCount = (p) => p.filter(v => v < 205).length;
    const baseIdx = trayBaselineX - trayProfileX0;
    console.log(`原槽位索引=${baseIdx}，移除后该槽位深色列=${darkNear(trayAfterRemove, baseIdx)}，` +
      `深色像素 ${darkCount(trayBaseline)} -> ${darkCount(trayAfterRemove)}`);
    if (darkNear(trayAfterRemove, baseIdx) < 5) {
      throw new Error(`勿扰模式图标移除后，其余托盘图标未向左覆盖其位置（原槽位为空）`);
    }
    if (darkCount(trayAfterRemove) > darkCount(trayBaseline)) {
      throw new Error(`托盘图标数量异常增加：深色像素 ${darkCount(trayBaseline)} -> ${darkCount(trayAfterRemove)}`);
    }

    // 步骤2：重新打开控制中心并回到插件区域，勾选勿扰模式
    console.log('步骤 2: 重新勾选勿扰模式');
    await openPluginPage(uos, agent);
    await scrollPluginList(agent, 'down', 20);
    await setDndTrayResidencyByUi(agent, system, true);
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 校验2-1：勿扰模式勾选图标状态改变
    await agent.aiAssert('插件区域页面中，"勿扰模式"的勾选框变为已勾选状态');

    // 校验2-2：任务栏-托盘区域的勿扰模式图标，出现在之前消失的位置上
    // 说明：先用 Dock1 插件列表确认已重新驻留，再用"左键点击 + 迷你面板文案确认"确定性定位图标，
    //       比对其中心横坐标是否回到驻留基线位置（容差 1 个槽位≈30px）。
    //       不用托盘像素基线比对：实测重渲染后托盘展开箭头字形会有单点差异（changed=4/max=64），会误判
    await closeControlCenter(system);
    await waitTrayVisible(system, true);
    const { leftClickTrayDnd: locateDnd } = await import(`${process.env.TESTCASE_DIR}midscene_dde/common/common.ts`);
    const restoreHit = await locateDnd(agent, system, device);
    const restoreX = restoreHit.center.x;
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 1200));
    console.log(`恢复后勿扰模式图标位置: x=${restoreX}，驻留基线位置: x=${trayBaselineX}`);
    if (Math.abs(restoreX - trayBaselineX) > 30) {
      throw new Error(`勿扰模式图标未回到之前消失的位置: 驻留基线x=${trayBaselineX}，恢复后x=${restoreX}`);
    }

  }, { timeout: 600000, tags: ['1503881', 'level3'] });

  afterEach(async ({ device }) => {
    console.log('3. afterEach: 每个测试后的清理');
    await device.pressKey('Escape');
    await new Promise(resolve => setTimeout(resolve, 500));
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('4. afterAll: 清理测试套件');
    // 恢复勿扰模式为关闭状态，并恢复托盘图标默认非驻留状态
    await system.exec(SET_DND(false));
    await system.exec(HIDE_TRAY);
    await system.exec('killall dde-control-center 2>/dev/null || true');
    await new Promise(resolve => setTimeout(resolve, 2000));
    await uos.showDesktop();
  });
});
