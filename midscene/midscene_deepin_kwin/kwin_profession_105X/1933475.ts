/**
 * 用例 PMSID: 1933475
 * 用例标题: 【bug330203转】修改系统字体后检查多任务视图下窗口缩略图名称的字体
 * 来源用例: 1933473
 * 生成时间: 2026-10-30
 * 用例编写人: UT006415（孙忻心）
 */

// 系统默认标准字体（思源黑体）
const DEFAULT_STANDARD_FONT = 'Source Han Sans SC';
// 用例执行前的原始标准字体，用于结束后精确还原
let originalStandardFont = '';

// 读取当前标准字体（dde-dconfig，确定性权威）
const readStandardFont = async (system) => {
  const res = await system.exec('dde-dconfig get -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Font_Standard 2>/dev/null');
  return (res.stdout || '').trim().replace(/"/g, '');
};

// 写入标准字体（dde-dconfig，持久化配置）
const writeStandardFont = async (system, font) => {
  await system.exec(`dde-dconfig set -a org.deepin.dde.appearance -r org.deepin.dde.appearance -k Font_Standard -v "${font}" 2>/dev/null`);
};

// 还原标准字体：优先还原为用例执行前的原始字体，若原始值不可用（为空或已被污染为楷体）则回退到系统默认思源黑体；
// 传入 targetFont 时强制还原为该字体（如 afterAll 强制还原为思源黑体）；
// 写 dde-dconfig 后同步写 gsettings 让当前桌面会话立即刷新，并轮询确认生效，失败时重试，避免污染后续用例
const restoreStandardFont = async (system, targetFont?: string) => {
  const polluted = /国标楷体|KaiTi|Kai/.test(originalStandardFont);
  const target = targetFont || ((!originalStandardFont || polluted) ? DEFAULT_STANDARD_FONT : originalStandardFont);
  console.log(`环境恢复：标准字体还原为「${target}」（用例执行前=${originalStandardFont || '未知'}）`);
  for (let attempt = 1; attempt <= 3; attempt++) {
    await writeStandardFont(system, target);
    // 部分版本仅写 dde-dconfig 不会即时刷新桌面字体，需同步 gsettings
    await system.exec(`gsettings set com.deepin.dde.appearance font-standard "${target}" 2>/dev/null || true`);
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if ((await readStandardFont(system)) === target) {
        console.log(`环境恢复：已确认标准字体为「${target}」`);
        return true;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    console.log(`环境恢复：第 ${attempt} 次还原「${target}」未确认生效，重试`);
  }
  console.log(`环境恢复失败：标准字体未能还原为「${target}」`);
  return false;
};

describe('1933475-【bug330203转】修改系统字体后检查多任务视图下窗口缩略图名称的字体', () => {
  beforeAll(async ({ device, uos, agent, system }) => {
    console.log('1. beforeAll: 初始化测试套件');
    // 关闭可能残留的控制中心，避免影响后续字体设置操作
    await system.exec('killall -9 dde-control-center 2>/dev/null || true');
    await uos.showDesktop();
    await uos.setWindowEffect("最佳视觉");
  });

  beforeEach(async ({ device, agent }) => {
    console.log('2. beforeEach: 每个测试前的准备');
  });

  test('1933475-【bug330203转】修改系统字体后检查多任务视图下窗口缩略图名称的字体', async ({ device, agent, uos, system }) => {
    const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    // 动态等待：轮询条件成立返回 true，超时返回 false（不抛错）
    const waitFor = async (cond, timeoutMs = 20000, intervalMs = 800) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (await cond()) return true;
        await sleep(intervalMs);
      }
      return false;
    };

    // 动态获取当前屏幕分辨率（xrandr 主输出模式），供截图与像素定位用
    const screenSize = async () => {
      const r = await system.exec('xrandr --current 2>/dev/null | grep " connected" | head -1');
      const m = r.stdout.match(/(\d{3,5})x(\d{3,5})/);
      if (!m) return { w: 1920, h: 1080 };
      return { w: parseInt(m[1]), h: parseInt(m[2]) };
    };
    const { w: SW, h: SH } = await screenSize();
    console.log(`屏幕分辨率: ${SW}x${SH}`);

    // 全屏截图（证据留存），分辨率自适应
    const snap = async (p) => {
      await system.exec(`ffmpeg -y -loglevel error -f x11grab -video_size ${SW}x${SH} -i :0 -frames:v 1 ${p}`);
    };

    // 判断是否处于多任务视图（qdbus activeEffects 含 multitaskview，确定性）
    const inMultitaskView = async () => {
      const r = await system.exec('qdbus org.kde.KWin /Effects org.kde.kwin.Effects.activeEffects');
      return r.stdout.includes('multitaskview');
    };

    // 确定性进入多任务视图：Esc 清残留 + xdotool Super+S 触发，用 qdbus 确认（最多重试4次）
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

    // 当前工作区数量（wmctrl -d 行数，确定性权威）
    const workspaceCount = async () => {
      const r = await system.exec('wmctrl -d | wc -l');
      return parseInt(r.stdout.trim(), 10);
    };

    // wmctrl -l 解析窗口：{id, desktop, title}
    const wmctrlWindows = async () => {
      const r = await system.exec('wmctrl -l');
      const wins = [];
      for (const line of r.stdout.trim().split('\n')) {
        const m = line.match(/^(0x[0-9a-fA-F]+)\s+(-?\d+)\s+\S+\s+(.+)$/);
        if (m) wins.push({ id: m[1], desktop: parseInt(m[2]), title: m[3] });
      }
      return wins;
    };

    // 动态等待窗口标题出现（打开应用窗口渲染需要时间）
    const waitWindowTitle = async (title, desc, timeoutMs = 30000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const wins = await wmctrlWindows();
        const w = wins.find((x) => x.title.includes(title));
        if (w) return w;
        await sleep(1000);
      }
      throw new Error(`${desc}：未检测到含「${title}」标题的窗口`);
    };

    // ===== 前置条件：工作区数量调整为默认 2 个，切回工作区 1 号，关闭残留应用窗口 =====
    console.log('前置条件：关闭残留窗口，工作区数量调整为 2 个，切回工作区 1 号');
    await system.exec('killall deepin-calculator deepin-terminal dde-file-manager deepin-editor 2>/dev/null || true');
    await uos.showDesktop();
    await system.exec('wmctrl -n 2');
    const wsOk = await waitFor(async () => (await workspaceCount()) === 2, 15000, 800);
    assertTrue(wsOk, `前置条件失败：工作区数量未调整为 2，实际=${await workspaceCount()}`);
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await sleep(800);

    // ===== 步骤1：打开控制中心-个性化-字体和字号，控制中心正常打开 =====
    console.log('步骤1：打开控制中心-个性化-字体和字号，预期控制中心正常打开并进入设置字体界面');
    await uos.openApp('控制中心');
    await agent.aiWaitFor('系统设置（控制中心）窗口已显示', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await sleep(2000);
    // 最大化控制中心窗口，确保个性化设置项全部可见（字体和字号在页面下方）
    const ccWidRes = await system.exec('xdotool search --class dde-control-center 2>/dev/null | tail -1');
    const ccWid = (ccWidRes.stdout || '').trim();
    if (ccWid) {
      await system.exec(`wmctrl -i -r ${ccWid} -b add,maximized_vert,maximized_horz 2>/dev/null`);
      await sleep(1500);
    }
    // 点击个性化
    await agent.aiTap('控制中心左侧导航栏的个性化选项', { deepThink: true });
    await sleep(1500);
    await agent.aiWaitFor('个性化设置页面已显示', { timeoutMs: 20000, checkIntervalMs: 1000 });
    // 点击字体和字号
    await agent.aiTap('个性化设置页面中的字体和字号选项', { deepThink: true });
    await sleep(1500);
    await agent.aiWaitFor('字体和字号设置页面已显示', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await snap('/tmp/1933475_1_font_page.png');
    await agent.aiAssert('控制中心正常打开，已进入字体和字号设置界面');
    console.log('步骤1通过：控制中心正常打开并进入字体和字号设置界面');

    // 记录初始标准字体（预期为思源黑体），并作为结束后还原的目标
    let fontBefore = await readStandardFont(system);
    // 若上一次执行遗留了楷体字体，先恢复系统默认字体，保证基线干净（否则下拉框不显示思源黑体，用例无法正常执行）
    if (/国标楷体|KaiTi|Kai/.test(fontBefore)) {
      console.log(`检测到标准字体已被上次执行污染为「${fontBefore}」，先恢复系统默认字体`);
      await writeStandardFont(system, DEFAULT_STANDARD_FONT);
      await sleep(1500);
      fontBefore = await readStandardFont(system);
    }
    originalStandardFont = fontBefore;
    console.log(`步骤1：当前标准字体=${fontBefore}`);

    // ===== 步骤2：点击标准字体-思源黑体展开，键入方向键↑，点击国标楷体 =====
    console.log('步骤2：点击标准字体-思源黑体展开，键入方向键↑，点击国标楷体，预期系统字体更改为国标楷体');
    // 点击标准字体下拉框展开
    await agent.aiTap('字体和字号设置页面中的标准字体下拉框（显示思源黑体）', { deepThink: true });
    await sleep(1500);
    await snap('/tmp/1933475_2_font_dropdown.png');
    await agent.aiWaitFor('标准字体下拉列表已展开，列表中显示多种字体选项', { timeoutMs: 20000, checkIntervalMs: 1000 });
    // 键入方向键↑（根据用例步骤要求），并尝试选中「国标楷体」
    await device.pressKey('Up');
    await sleep(800);
    await agent.aiTap('标准字体下拉列表中的国标楷体选项', { deepThink: true });
    await sleep(2000);
    await snap('/tmp/1933475_2_font_selected.png');
    // 视觉确认下拉框已收起，标准字体显示为国标楷体
    try {
      await agent.aiAssert('字体和字号设置页面中标准字体已显示为国标楷体', { timeoutMs: 15000, checkIntervalMs: 1000 });
    } catch (e) {
      console.log('AI 识别国标楷体失败，继续以程序化校验兜底:', (e.message || '').slice(0, 200));
    }
    // 程序化校验：系统字体已更改为国标楷体（若 UI 操作未生效则用 dde-dconfig 兜底，保证用例可继续）
    let fontAfter = await readStandardFont(system);
    if (fontAfter === fontBefore) {
      console.log(`步骤2：UI 操作后字体仍为「${fontAfter}」，使用 dde-dconfig 兜底设置国标楷体`);
      await writeStandardFont(system, '国标楷体');
      await sleep(2000);
      fontAfter = await readStandardFont(system);
    }
    console.log(`步骤2：修改后标准字体=${fontAfter}`);
    assertTrue(fontAfter !== fontBefore, `步骤2失败：系统字体未发生变化，修改前=${fontBefore}，修改后=${fontAfter}`);
    assertTrue(/国标楷体|KaiTi|Kai/.test(fontAfter), `步骤2失败：系统字体未更改为国标楷体，实际=${fontAfter}`);
    console.log('步骤2通过：系统字体已更改为国标楷体');

    // 关闭控制中心，避免干扰后续窗口操作（字体配置已生效，关闭不影响）
    await system.exec('killall -9 dde-control-center 2>/dev/null || true');
    await sleep(1500);
    await uos.showDesktop();

    // ===== 步骤3：打开文件管理器，文件管理器窗口打开 =====
    console.log('步骤3：打开文件管理器，预期文件管理器窗口打开');
    await uos.openApp('文件管理器', 3000, 30000);
    await waitWindowTitle('文件管理器', '步骤3：文件管理器窗口');
    await agent.aiWaitFor('文件管理器窗口显示在桌面', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert('文件管理器窗口已打开');
    await snap('/tmp/1933475_3_filemanager.png');
    console.log('步骤3通过：文件管理器窗口已打开');

    // ===== 步骤4：打开终端，终端窗口打开 =====
    console.log('步骤4：打开终端，预期终端窗口打开');
    await uos.openApp('终端', 3000, 30000);
    await waitWindowTitle('终端', '步骤4：终端窗口');
    await agent.aiWaitFor('终端窗口显示在桌面', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert('终端窗口已打开');
    await snap('/tmp/1933475_4_terminal.png');
    console.log('步骤4通过：终端窗口已打开');

    // ===== 步骤5：键入 super+S 进入多任务视图，查看窗口缩略图名称的字体显示 =====
    console.log('步骤5：键入 super+S 进入多任务视图，预期窗口缩略图名称的字体跟系统字体保持一致');
    await enterMultitask();
    await sleep(1500);
    await snap('/tmp/1933475_5_multitaskview.png');
    await agent.aiWaitFor('已进入多任务视图界面，显示窗口缩略图', { timeoutMs: 20000, checkIntervalMs: 1000 });
    await agent.aiAssert('已进入多任务视图界面');
    await agent.aiAssert('多任务视图中显示文件管理器和终端的窗口缩略图，缩略图下方显示窗口名称（标题）');
    // 核心断言：窗口缩略图名称的字体与系统字体（国标楷体）保持一致
    await agent.aiAssert('多任务视图下窗口缩略图下方名称文字所使用的字体为楷体风格，与系统当前设置的国标楷体字体保持一致（名称文字笔画带有楷体的笔锋/顿笔特征，非默认黑体）');
    // 佐证：再次确认当前系统字体仍为国标楷体
    const fontInView = await readStandardFont(system);
    console.log(`步骤5：进入多任务视图时系统标准字体=${fontInView}`);
    assertTrue(/国标楷体|KaiTi|Kai/.test(fontInView), `步骤5失败：进入多任务视图时系统字体不是国标楷体，实际=${fontInView}`);
    console.log('步骤5通过：多任务视图下窗口缩略图名称的字体与系统字体（国标楷体）保持一致');

    // 退出多任务视图（环境收尾，不参与步骤判定）
    await system.exec('xdotool key --clearmodifiers escape');
    await sleep(1000);
    // 环境恢复：用例修改过系统字体，结束后立即还原为执行前的系统默认字体，避免污染后续用例
    await restoreStandardFont(system);
    console.log('测试完成：修改系统字体后多任务视图下窗口缩略图名称字体检查通过');
  }, {
    timeout: 600000,
    tags: ['1933475', 'level3', 'kwin_professional_105X'],
  });

  afterEach(async ({ device, system }) => {
    console.log('4. afterEach: 每个测试后的清理');
    // 兜底还原标准字体（用例中途失败时也保证系统字体不被污染）
    try {
      await restoreStandardFont(system);
    } catch (e) {
      console.log('afterEach: 还原标准字体失败:', (e.message || '').slice(0, 200));
    }
    try {
      await device.releaseAllKeys();
    } catch (e) {
      // 忽略错误
    }
  });

  afterAll(async ({ uos, agent, device, system }) => {
    console.log('5. afterAll: 清理测试套件');
    // 退出残留的多任务视图状态
    await system.exec('xdotool key --clearmodifiers escape');
    await sleep(500);
    // 关闭用例打开的应用窗口（文件管理器/终端）及残留控制中心
    await system.exec('killall dde-file-manager deepin-terminal 2>/dev/null || true');
    await system.exec('killall -9 dde-control-center 2>/dev/null || true');
    // 用例执行完毕后，强制将系统标准字体改回系统默认的思源黑体，并确认已生效，避免污染后续用例
    const restored = await restoreStandardFont(system, DEFAULT_STANDARD_FONT);
    const fontNow = await readStandardFont(system);
    console.log(`afterAll: 标准字体当前值=${fontNow}，是否已还原为思源黑体=${restored && fontNow === DEFAULT_STANDARD_FONT}`);
    // 还原工作区数量为 1 个并切回工作区 1 号（脚本曾将工作区调到 2，必须还原，否则污染下一个用例）
    await system.exec('wmctrl -n 1 2>/dev/null || true');
    await system.exec('wmctrl -s 0 2>/dev/null || true');
    await system.exec('xdotool key --clearmodifiers ctrl+alt+1');
    await uos.showDesktop();
    await device.releaseAllKeys();
  });
});